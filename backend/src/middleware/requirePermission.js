const { unauthorized, forbidden } = require('../shared/errors');

// Permission check against role_permissions via the user's APPROVED roles (Blueprint F.4, H.6).
// Deny by default. Usage: router.get('/x', authenticate, requirePermission('account.approve'), handler)
// Several codes mean "any of these".
module.exports = function requirePermission(...codes) {
  if (codes.length === 0) throw new Error('requirePermission needs at least one permission code');
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    const granted = new Set(req.user.permissions || []);
    if (codes.some((c) => granted.has(c))) return next();
    return next(forbidden());
  };
};
