const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const HttpError = require('../middleware/httpError');
const { validateLogin, validateRegistration } = require('../validators/auth');

const router = express.Router();

function createToken(userId) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required');
  }
  return jwt.sign(
    { sub: userId.toString() },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' },
  );
}

router.post('/register', async (req, res) => {
  const errors = validateRegistration(req.body || {});
  if (errors.length) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'The request contains invalid data', errors);
  }

  const passwordHash = await bcrypt.hash(req.body.password, 12);
  const user = await User.create({
    name: req.body.name.trim(),
    email: req.body.email.trim().toLowerCase(),
    passwordHash,
  });

  res.status(201).json({
    user: { id: user.id, name: user.name, email: user.email },
    token: createToken(user.id),
  });
});

router.post('/login', async (req, res) => {
  const errors = validateLogin(req.body || {});
  if (errors.length) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'The request contains invalid data', errors);
  }

  const user = await User.findOne({ email: req.body.email.trim().toLowerCase() })
    .select('+passwordHash');
  const passwordMatches = user && await bcrypt.compare(req.body.password, user.passwordHash);
  if (!passwordMatches) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }

  res.json({
    user: { id: user.id, name: user.name, email: user.email },
    token: createToken(user.id),
  });
});

module.exports = router;
