const { Router } = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const validate = require('../../middleware/validate');
const authenticate = require('../../middleware/authenticate');
const requirePermission = require('../../middleware/requirePermission');
const { ok } = require('../../shared/response');
const schemas = require('./adminUsers.schemas');
const service = require('./adminUsers.service');

const router = Router();

// Every admin route needs an ACTIVE account that holds the approved ADMIN role (account.approve).
router.use(authenticate, requirePermission('account.approve'));

// GET /api/v1/admin/users?status=PENDING&accountType=FACULTY&q=&page=&pageSize=
router.get(
  '/users',
  validate({ query: schemas.listQuery }),
  asyncHandler(async (req, res) => {
    const { users, meta } = await service.listUsers(req.validated.query);
    ok(res, users, meta);
  }),
);

// GET /api/v1/admin/users/:userId
router.get(
  '/users/:userId',
  validate({ params: schemas.userIdParams }),
  asyncHandler(async (req, res) => {
    ok(res, { user: await service.getUser(req.validated.params.userId) });
  }),
);

// POST /api/v1/admin/users/:userId/approve   { roles?: ["SUPERVISOR","EXAMINER"] }
router.post(
  '/users/:userId/approve',
  validate({ params: schemas.userIdParams, body: schemas.approveBody }),
  asyncHandler(async (req, res) => {
    const user = await service.approve(req.user, req.validated.params.userId, req.validated.body, {
      ip: req.ip,
    });
    ok(res, { user });
  }),
);

// POST /api/v1/admin/users/:userId/reject   { reason }
router.post(
  '/users/:userId/reject',
  validate({ params: schemas.userIdParams, body: schemas.reasonBody }),
  asyncHandler(async (req, res) => {
    const user = await service.reject(req.user, req.validated.params.userId, req.validated.body, {
      ip: req.ip,
    });
    ok(res, { user });
  }),
);

// POST /api/v1/admin/users/:userId/revoke   { reason }
router.post(
  '/users/:userId/revoke',
  validate({ params: schemas.userIdParams, body: schemas.reasonBody }),
  asyncHandler(async (req, res) => {
    const user = await service.revoke(req.user, req.validated.params.userId, req.validated.body, {
      ip: req.ip,
    });
    ok(res, { user });
  }),
);

module.exports = router;
