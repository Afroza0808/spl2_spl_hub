const { Router } = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const { getHealth } = require('./health.service');

const router = Router();

// GET /health - liveness + database reachability (used by Render health checks).
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const health = await getHealth();
    res.status(health.status === 'ok' ? 200 : 503).json(health);
  }),
);

module.exports = router;
