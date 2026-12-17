const { Router } = require('express');
const { z } = require('zod');
const asyncHandler = require('../../shared/asyncHandler');
const validate = require('../../middleware/validate');
const { ok } = require('../../shared/response');
const authenticate = require('../../middleware/authenticate');
const requirePermission = require('../../middleware/requirePermission');
const { getStatus } = require('./system.service');

const router = Router();

const statusQuery = z.object({
  includeCounts: z.enum(['true', 'false']).default('true'),
});

// GET /api/v1/system/status  (Phase 2: restricted to Admins; it exposes environment details)
router.get(
  '/status',
  authenticate,
  requirePermission('account.approve'),
  validate({ query: statusQuery }),
  asyncHandler(async (req, res) => {
    const data = await getStatus({ includeCounts: req.validated.query.includeCounts === 'true' });
    ok(res, data);
  }),
);

module.exports = router;
