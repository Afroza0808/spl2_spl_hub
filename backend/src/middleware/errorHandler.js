const { ZodError } = require('zod');
const { AppError } = require('../shared/errors');
const config = require('../config/env');

function notFoundHandler(req, _res, next) {
  next(new AppError(404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}

// Central error handler: every failure leaves the API in the same shape
//   { "error": { "code", "message", "details"?, "requestId" } }
function errorHandler(err, req, res, _next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'An unexpected error occurred';
  let details;

  if (err instanceof AppError) {
    status = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed';
    details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  } else if (err && err.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Request body is not valid JSON';
  } else if (err && err.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body is too large';
  }

  const logger = req.log;
  if (status >= 500) {
    if (logger) logger.error({ err }, 'Unhandled error');
  } else if (logger) {
    logger.warn({ code, status }, message);
  }

  if (res.headersSent) return;

  const body = { error: { code, message, requestId: req.id } };
  if (details !== undefined) body.error.details = details;
  // Never leak internals in production; helpful hint locally.
  if (status >= 500 && !config.isProduction && err && err.message) body.error.hint = err.message;
  res.status(status).json(body);
}

module.exports = { notFoundHandler, errorHandler };
