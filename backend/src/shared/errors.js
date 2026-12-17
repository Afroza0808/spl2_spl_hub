// Application errors carry an HTTP status and a stable machine-readable code.
// Codes are part of the API contract (Blueprint I.3, K.3).
class AppError extends Error {
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace?.(this, AppError);
  }
}

const badRequest = (message = 'Bad request', code = 'BAD_REQUEST', details) =>
  new AppError(400, code, message, details);
const validationError = (details, message = 'Request validation failed') =>
  new AppError(400, 'VALIDATION_ERROR', message, details);
const unauthorized = (message = 'Authentication required', code = 'UNAUTHENTICATED') =>
  new AppError(401, code, message);
const forbidden = (message = 'You do not have access to this resource', code = 'FORBIDDEN') =>
  new AppError(403, code, message);
// Project-level objects the user may not know about return 404, not 403 (Blueprint F.1).
const notFound = (message = 'Resource not found', code = 'NOT_FOUND') =>
  new AppError(404, code, message);
const conflict = (message = 'State conflict', code = 'CONFLICT', details) =>
  new AppError(409, code, message, details);
const unprocessable = (message, code = 'BUSINESS_RULE_VIOLATION', details) =>
  new AppError(422, code, message, details);
const notImplemented = (message = 'Not implemented yet') =>
  new AppError(501, 'NOT_IMPLEMENTED', message);

module.exports = {
  AppError,
  badRequest,
  validationError,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  unprocessable,
  notImplemented,
};
