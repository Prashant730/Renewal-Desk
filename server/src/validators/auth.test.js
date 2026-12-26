const test = require('node:test');
const assert = require('node:assert/strict');
const { validateLogin, validateRegistration } = require('./auth');

test('registration accepts a valid name, email, and password', () => {
  assert.deepEqual(
    validateRegistration({ name: 'A User', email: 'a@example.com', password: 'password123' }),
    [],
  );
});

test('registration rejects malformed email and a short password', () => {
  const errors = validateRegistration({ name: 'A User', email: 'invalid', password: 'short' });
  assert.equal(errors.length, 2);
});

test('login requires a valid email and a non-empty password', () => {
  assert.deepEqual(validateLogin({ email: 'a@example.com', password: 'password123' }), []);
  assert.equal(validateLogin({ email: 'bad', password: '' }).length, 2);
});
