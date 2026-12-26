const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const Renewal = require('../models/Renewal');
const { errorHandler } = require('../middleware/errorHandler');
const renewalRoutes = require('./renewals');

test('due date filter starts at midnight UTC so renewals due today are included', async (context) => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-secret';
  context.after(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  let capturedFilter;
  context.mock.method(Renewal, 'find', (filter) => {
    capturedFilter = filter;
    return { sort: async () => [] };
  });

  const app = express();
  app.use('/api/renewals', renewalRoutes);
  app.use(errorHandler);
  const server = app.listen(0);
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));

  const token = jwt.sign({ sub: '507f1f77bcf86cd799439011' }, process.env.JWT_SECRET);
  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/api/renewals?dueWithinDays=7`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const payload = await response.json();
  const now = new Date();
  const expectedStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  assert.equal(response.status, 200);
  assert.deepEqual(payload, { renewals: [] });
  assert.equal(capturedFilter.renewalDate.$gte.getTime(), expectedStart);
});
