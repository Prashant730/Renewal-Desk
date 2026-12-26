const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegistration(body) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name || name.length > 100) {
    errors.push('Name is required and must be at most 100 characters');
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    errors.push('A valid email address is required');
  }
  if (password.length < 8 || password.length > 128) {
    errors.push('Password must be between 8 and 128 characters');
  }
  return errors;
}

function validateLogin(body) {
  const errors = [];
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    errors.push('A valid email address is required');
  }
  if (!password || password.length > 128) {
    errors.push('Password is required and must be at most 128 characters');
  }
  return errors;
}

module.exports = { validateLogin, validateRegistration };
