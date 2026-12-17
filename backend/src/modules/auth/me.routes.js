const { Router } = require('express');
const authenticate = require('../../middleware/authenticate');
const { ok } = require('../../shared/response');

const router = Router();

// GET /api/v1/me  - current user, roles, permissions. Also available to PENDING accounts so the
// UI can show the "awaiting approval" page (permissions are empty until approval).
router.get('/', authenticate.allowInactive, (req, res) => ok(res, { user: req.user }));

module.exports = router;
