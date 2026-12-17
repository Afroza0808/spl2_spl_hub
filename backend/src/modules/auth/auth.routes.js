const { Router } = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const validate = require('../../middleware/validate');
const {
  loginLimiter,
  registerLimiter,
  passwordResetLimiter,
} = require('../../middleware/rateLimit');
const { ok, created } = require('../../shared/response');
const schemas = require('./auth.schemas');
const service = require('./auth.service');

const router = Router();

// POST /api/v1/auth/register
router.post(
  '/register',
  registerLimiter,
  validate({ body: schemas.registerBody }),
  asyncHandler(async (req, res) => {
    const user = await service.register(req.validated.body, { ip: req.ip });
    created(res, { user });
  }),
);

// POST /api/v1/auth/login
router.post(
  '/login',
  loginLimiter,
  validate({ body: schemas.loginBody }),
  asyncHandler(async (req, res) => {
    const user = await service.login(req.validated.body, req);
    ok(res, { user });
  }),
);

// POST /api/v1/auth/logout   (idempotent)
router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    await service.logout(req, res);
    ok(res, { loggedOut: true });
  }),
);

// POST /api/v1/auth/forgot-password   (always the same answer)
router.post(
  '/forgot-password',
  passwordResetLimiter,
  validate({ body: schemas.forgotPasswordBody }),
  asyncHandler(async (req, res) => {
    await service.requestPasswordReset(req.validated.body.email, { ip: req.ip });
    ok(res, {
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
  }),
);

// POST /api/v1/auth/reset-password
router.post(
  '/reset-password',
  passwordResetLimiter,
  validate({ body: schemas.resetPasswordBody }),
  asyncHandler(async (req, res) => {
    await service.resetPassword(req.validated.body, { ip: req.ip });
    ok(res, { passwordReset: true });
  }),
);

module.exports = router;
