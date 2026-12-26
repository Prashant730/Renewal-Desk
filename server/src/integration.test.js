const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const app = require('./app');
const Renewal = require('./models/Renewal');
const User = require('./models/User');

function utcDateOffset(days) {
  const now = new Date();
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days));
  return date.toISOString().slice(0, 10);
}

function makeRenewal(overrides = {}) {
  return {
    name: 'Example domain',
    type: 'domain',
    provider: 'Cloudflare',
    identifier: 'example.com',
    renewalDate: utcDateOffset(14),
    cost: { amount: 12.5, currency: 'usd' },
    status: 'active',
    autoRenew: true,
    notes: 'Primary production domain',
    ...overrides,
  };
}

async function apiJson(baseUrl, path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = response.status === 204 ? null : await response.json();
  return { response, payload };
}

test('MongoDB integration: auth, renewal CRUD persistence, user isolation, and due-date filters', async (t) => {
  const explicitUri = process.env.TEST_MONGODB_URI;
  const runId = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const dbUri = explicitUri || `mongodb://127.0.0.1:27017/renewal_desk_test_${runId.replace(/-/g, '_')}`;
  const originalSecret = process.env.JWT_SECRET;
  const createdUserIds = [];

  try {
    await mongoose.connect(dbUri, { serverSelectionTimeoutMS: 2500 });
  } catch (error) {
    if (explicitUri) {
      throw new Error(`Failed to connect to TEST_MONGODB_URI: ${error.message}`);
    }
    t.skip(`Local MongoDB is unavailable (${error.message}); set TEST_MONGODB_URI to run DB integration tests`);
    return;
  }

  process.env.JWT_SECRET = 'integration-test-secret';
  await User.init();
  await Renewal.init();

  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });

    if (mongoose.connection.readyState === 1) {
      if (explicitUri) {
        if (createdUserIds.length) {
          await Renewal.deleteMany({ userId: { $in: createdUserIds } });
          await User.deleteMany({ _id: { $in: createdUserIds } });
        }
      } else {
        await mongoose.connection.dropDatabase();
      }
      await mongoose.disconnect();
    }

    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  await t.test('health endpoint reports connected when MongoDB is ready', async () => {
    const { response, payload } = await apiJson(baseUrl, '/api/health');
    assert.equal(response.status, 200);
    assert.deepEqual(payload, { status: 'ok', database: 'connected' });
  });

  const userAEmail = `alice-${runId}@example.com`;
  const userAPassword = 'StrongPassword123!';
  const userBEmail = `bob-${runId}@example.com`;
  const userBPassword = 'AnotherPassword456!';
  let userA;
  let userB;

  await t.test('register persists hashed credentials, normalizes fields, and rejects duplicate emails', async () => {
    const regA = await apiJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: '  Alice Example  ', email: `  ${userAEmail.toUpperCase()}  `, password: userAPassword },
    });
    assert.equal(regA.response.status, 201);
    assert.equal(regA.payload.user.name, 'Alice Example');
    assert.equal(regA.payload.user.email, userAEmail);
    assert.equal('passwordHash' in regA.payload.user, false);
    assert.ok(regA.payload.token);
    userA = regA.payload;
    createdUserIds.push(userA.user.id);

    const savedUser = await User.findById(userA.user.id).select('+passwordHash');
    assert.ok(savedUser);
    assert.equal(savedUser.email, userAEmail);
    assert.notEqual(savedUser.passwordHash, userAPassword);
    assert.match(savedUser.passwordHash, /^\$2[aby]\$/);

    const duplicate = await apiJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Duplicate Alice', email: userAEmail.toUpperCase(), password: userAPassword },
    });
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.payload.error.code, 'DUPLICATE_EMAIL');

    const regB = await apiJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Bob Example', email: userBEmail, password: userBPassword },
    });
    assert.equal(regB.response.status, 201);
    userB = regB.payload;
    createdUserIds.push(userB.user.id);
  });

  await t.test('login authenticates persisted users and rejects wrong credentials', async () => {
    const valid = await apiJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: userAEmail, password: userAPassword },
    });
    assert.equal(valid.response.status, 200);
    assert.equal(valid.payload.user.id, userA.user.id);
    assert.equal('passwordHash' in valid.payload.user, false);
    assert.ok(valid.payload.token);

    const wrongPassword = await apiJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: userAEmail, password: 'WrongPassword!' },
    });
    assert.equal(wrongPassword.response.status, 401);
    assert.equal(wrongPassword.payload.error.code, 'INVALID_CREDENTIALS');

    const missingUser = await apiJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: `missing-${runId}@example.com`, password: userAPassword },
    });
    assert.equal(missingUser.response.status, 401);
    assert.equal(missingUser.payload.error.code, 'INVALID_CREDENTIALS');
  });

  await t.test('renewal routes require auth and reject client-supplied userId', async () => {
    const unauth = await apiJson(baseUrl, '/api/renewals');
    assert.equal(unauth.response.status, 401);
    assert.equal(unauth.payload.error.code, 'AUTH_REQUIRED');

    const injected = await apiJson(baseUrl, '/api/renewals', {
      method: 'POST',
      token: userA.token,
      body: makeRenewal({ userId: userB.user.id }),
    });
    assert.equal(injected.response.status, 400);
    assert.equal(injected.payload.error.code, 'VALIDATION_ERROR');

    const badId = await apiJson(baseUrl, '/api/renewals/not-an-object-id', {
      token: userA.token,
    });
    assert.equal(badId.response.status, 400);
    assert.equal(badId.payload.error.code, 'INVALID_ID');
  });

  let aliceRenewalId;

  await t.test('renewal create, read, update, patch, and delete persist in MongoDB', async () => {
    const created = await apiJson(baseUrl, '/api/renewals', {
      method: 'POST',
      token: userA.token,
      body: makeRenewal({
        name: '  Production domain  ',
        cost: { amount: 15.99, currency: 'usd' },
      }),
    });
    assert.equal(created.response.status, 201);
    aliceRenewalId = created.payload.renewal._id;
    assert.equal(created.payload.renewal.userId, userA.user.id);
    assert.equal(created.payload.renewal.name, 'Production domain');
    assert.equal(created.payload.renewal.cost.currency, 'USD');

    const inDbAfterCreate = await Renewal.findById(aliceRenewalId);
    assert.ok(inDbAfterCreate);
    assert.equal(inDbAfterCreate.userId.toString(), userA.user.id);

    const fetched = await apiJson(baseUrl, `/api/renewals/${aliceRenewalId}`, {
      token: userA.token,
    });
    assert.equal(fetched.response.status, 200);
    assert.equal(fetched.payload.renewal.name, 'Production domain');

    const updated = await apiJson(baseUrl, `/api/renewals/${aliceRenewalId}`, {
      method: 'PUT',
      token: userA.token,
      body: makeRenewal({
        name: 'Updated production domain',
        provider: 'Namecheap',
        cost: { amount: 22.5, currency: 'eur' },
        status: 'renewed',
        autoRenew: false,
        notes: 'Moved registrar',
      }),
    });
    assert.equal(updated.response.status, 200);
    assert.equal(updated.payload.renewal.name, 'Updated production domain');
    assert.equal(updated.payload.renewal.provider, 'Namecheap');
    assert.equal(updated.payload.renewal.cost.currency, 'EUR');
    assert.equal(updated.payload.renewal.status, 'renewed');
    assert.equal(updated.payload.renewal.autoRenew, false);

    const inDbAfterPut = await Renewal.findById(aliceRenewalId);
    assert.equal(inDbAfterPut.name, 'Updated production domain');
    assert.equal(inDbAfterPut.cost.amount, 22.5);
    assert.equal(inDbAfterPut.notes, 'Moved registrar');

    const patched = await apiJson(baseUrl, `/api/renewals/${aliceRenewalId}`, {
      method: 'PATCH',
      token: userA.token,
      body: { status: 'active' },
    });
    assert.equal(patched.response.status, 200);
    assert.equal(patched.payload.renewal.status, 'active');
    assert.equal(patched.payload.renewal.name, 'Updated production domain');

    const inDbAfterPatch = await Renewal.findById(aliceRenewalId);
    assert.equal(inDbAfterPatch.status, 'active');
    assert.equal(inDbAfterPatch.provider, 'Namecheap');
  });

  await t.test('one user cannot list, read, edit, patch, or delete another user record', async () => {
    const bobCreate = await apiJson(baseUrl, '/api/renewals', {
      method: 'POST',
      token: userB.token,
      body: makeRenewal({ name: 'Bob SSL cert', type: 'ssl', identifier: 'bob.example' }),
    });
    assert.equal(bobCreate.response.status, 201);
    const bobRenewalId = bobCreate.payload.renewal._id;

    const bobList = await apiJson(baseUrl, '/api/renewals', { token: userB.token });
    assert.equal(bobList.response.status, 200);
    assert.deepEqual(bobList.payload.renewals.map((r) => r._id), [bobRenewalId]);

    const aliceList = await apiJson(baseUrl, '/api/renewals', { token: userA.token });
    assert.equal(aliceList.response.status, 200);
    assert.deepEqual(aliceList.payload.renewals.map((r) => r._id), [aliceRenewalId]);

    const bobGetAlice = await apiJson(baseUrl, `/api/renewals/${aliceRenewalId}`, {
      token: userB.token,
    });
    assert.equal(bobGetAlice.response.status, 404);

    const bobPutAlice = await apiJson(baseUrl, `/api/renewals/${aliceRenewalId}`, {
      method: 'PUT',
      token: userB.token,
      body: makeRenewal({ name: 'Hijacked' }),
    });
    assert.equal(bobPutAlice.response.status, 404);

    const bobPatchAlice = await apiJson(baseUrl, `/api/renewals/${aliceRenewalId}`, {
      method: 'PATCH',
      token: userB.token,
      body: { notes: 'Hijacked' },
    });
    assert.equal(bobPatchAlice.response.status, 404);

    const bobDeleteAlice = await apiJson(baseUrl, `/api/renewals/${aliceRenewalId}`, {
      method: 'DELETE',
      token: userB.token,
    });
    assert.equal(bobDeleteAlice.response.status, 404);

    const aliceStillIntact = await Renewal.findById(aliceRenewalId);
    assert.ok(aliceStillIntact);
    assert.equal(aliceStillIntact.name, 'Updated production domain');
    assert.equal(aliceStillIntact.notes, 'Moved registrar');

    const aliceDelete = await apiJson(baseUrl, `/api/renewals/${aliceRenewalId}`, {
      method: 'DELETE',
      token: userA.token,
    });
    assert.equal(aliceDelete.response.status, 204);
    assert.equal(await Renewal.findById(aliceRenewalId), null);

    const aliceGetDeleted = await apiJson(baseUrl, `/api/renewals/${aliceRenewalId}`, {
      token: userA.token,
    });
    assert.equal(aliceGetDeleted.response.status, 404);
  });

  await t.test('dueWithinDays filters active, user-scoped renewals inside the UTC window', async () => {
    const fixtures = [
      { token: userA.token, name: 'Yesterday active', renewalDate: utcDateOffset(-1), status: 'active' },
      { token: userA.token, name: 'Today active', renewalDate: utcDateOffset(0), status: 'active' },
      { token: userA.token, name: 'Day 7 active', renewalDate: utcDateOffset(7), status: 'active' },
      { token: userA.token, name: 'Day 8 active', renewalDate: utcDateOffset(8), status: 'active' },
      { token: userA.token, name: 'Today renewed', renewalDate: utcDateOffset(0), status: 'renewed' },
      { token: userA.token, name: 'Today cancelled', renewalDate: utcDateOffset(0), status: 'cancelled' },
      { token: userB.token, name: 'Bob today active', renewalDate: utcDateOffset(0), status: 'active' },
    ];

    for (const fixture of fixtures) {
      const { token, ...body } = fixture;
      const result = await apiJson(baseUrl, '/api/renewals', {
        method: 'POST',
        token,
        body: makeRenewal(body),
      });
      assert.equal(result.response.status, 201);
    }

    const dueToday = await apiJson(baseUrl, '/api/renewals?dueWithinDays=0', {
      token: userA.token,
    });
    assert.equal(dueToday.response.status, 200);
    assert.deepEqual(dueToday.payload.renewals.map((r) => r.name), ['Today active']);

    const dueIn7 = await apiJson(baseUrl, '/api/renewals?dueWithinDays=7', {
      token: userA.token,
    });
    assert.equal(dueIn7.response.status, 200);
    assert.deepEqual(
      dueIn7.payload.renewals.map((r) => r.name),
      ['Today active', 'Day 7 active'],
    );
  });
});
