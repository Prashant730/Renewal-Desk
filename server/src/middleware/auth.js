const jwt = require('jsonwebtoken');
const HttpError = require('./httpError');

function authenticate(req, res, next) {
  const authorization = req.get('authorization') || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new HttpError(401, 'AUTH_REQUIRED', 'A bearer token is required'));
  }
  if (!process.env.JWT_SECRET) {
    return next(new Error('JWT_SECRET is required'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload || typeof payload === 'string' || !payload.sub) {
      return next(new HttpError(401, 'INVALID_TOKEN', 'The token is invalid'));
    }
    req.userId = payload.sub;
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return next(new HttpError(401, 'INVALID_TOKEN', 'The token is invalid or expired'));
    }
    return next(error);
  }
}

module.exports = authenticate;
