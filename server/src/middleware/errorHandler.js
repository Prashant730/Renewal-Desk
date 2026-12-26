const HttpError = require('./httpError');

function notFound(req, res, next) {
  next(new HttpError(404, 'NOT_FOUND', 'The requested resource was not found'));
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof HttpError) {
    const body = { error: { code: error.code, message: error.message } };
    if (error.details) {
      body.error.details = error.details;
    }
    return res.status(error.status).json(body);
  }
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The request contains invalid data',
        details: Object.values(error.errors).map((item) => item.message),
      },
    });
  }
  if (error.code === 11000) {
    return res.status(409).json({
      error: { code: 'DUPLICATE_EMAIL', message: 'An account with this email already exists' },
    });
  }
  if (error.name === 'CastError') {
    return res.status(400).json({
      error: { code: 'INVALID_ID', message: 'The supplied identifier is malformed' },
    });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body exceeds the 32 KB limit' },
    });
  }
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'The request body must contain valid JSON' },
    });
  }

  console.error(error);
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
  });
}

module.exports = { errorHandler, notFound };
