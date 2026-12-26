const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const authenticate = require('./auth');

function authenticateHeader(authorization) {
  const req = {
    get: () => authorization,
  };
  let error;
  authenticate(req, {}, (nextError) => {
    error = nextError;
  });
  return { req, error };
}

test('authentication accepts the case-insensitive bearer scheme', (context) => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-secret';
  context.after(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  const token = jwt.sign({ sub: '507f1f77bcf86cd799439011' }, process.env.JWT_SECRET);
  const { req, error } = authenticateHeader(`bEaReR ${token}`);

  assert.equal(error, undefined);
  assert.equal(req.userId, '507f1f77bcf86cd799439011');
});

test('authentication rejects malformed bearer headers and invalid tokens', (context) => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-secret';
  context.after(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  assert.equal(authenticateHeader('Bearer').error.code, 'AUTH_REQUIRED');
  assert.equal(authenticateHeader('Basic abc').error.code, 'AUTH_REQUIRED');
  assert.equal(authenticateHeader('Bearer invalid').error.code, 'INVALID_TOKEN');
});
