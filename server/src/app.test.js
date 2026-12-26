const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('./app');

test('API returns a clear error for JSON bodies over the configured limit', async (context) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'A'.repeat(33 * 1024) }),
  });
  const payload = await response.json();

  assert.equal(response.status, 413);
  assert.equal(payload.error.code, 'PAYLOAD_TOO_LARGE');
});

test('health endpoint reports database readiness', async (context) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
  const payload = await response.json();

  assert.equal(response.status, 503);
  assert.deepEqual(payload, { status: 'unavailable', database: 'disconnected' });
});

test('API errors use consistent JSON for malformed bodies and unknown routes', async (context) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const malformedResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"email":',
  });
  const malformedPayload = await malformedResponse.json();
  const missingResponse = await fetch(`${baseUrl}/api/unknown`);
  const missingPayload = await missingResponse.json();

  assert.equal(malformedResponse.status, 400);
  assert.equal(malformedPayload.error.code, 'INVALID_JSON');
  assert.equal(missingResponse.status, 404);
  assert.equal(missingPayload.error.code, 'NOT_FOUND');
});
