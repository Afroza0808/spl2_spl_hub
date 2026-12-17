const { rateLimit } = require('express-rate-limit');
const config = require('../config/env');
const { AppError } = require('../shared/errors');

// Per-IP limiter returning the standard error envelope (HTTP 429, TOO_MANY_REQUESTS).
function createLimiter({
  max = config.auth.rateLimitMax,
  windowMs = config.auth.rateLimitWindowMs,
  enabled = config.auth.rateLimitEnabled,
  skipSuccessfulRequests = false,
} = {}) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests,
    skip: () => !enabled,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'TOO_MANY_REQUESTS', 'Too many attempts. Please try again later.')),
  });
}

module.exports = {
  createLimiter,
  // Failed logins only count (successful ones are skipped).
  loginLimiter: createLimiter({ skipSuccessfulRequests: true }),
  registerLimiter: createLimiter({ max: 20 }),
  passwordResetLimiter: createLimiter({ max: 10 }),
};
