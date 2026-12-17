const { forbidden } = require('../shared/errors');

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

// CSRF defence for cookie-based sessions: every state-changing request must carry the custom
// header below. A cross-site form or <img> cannot set it, and a cross-origin fetch that tries
// triggers a CORS preflight, which only our own allowed origin passes. SameSite=Lax cookies add
// a second layer. The React client (src/api/http.js) and Postman collection send it automatically.
const HEADER = 'x-requested-with';
const VALUE = 'spl-hub';

module.exports = function csrfGuard(req, _res, next) {
  if (SAFE.has(req.method)) return next();
  if (req.get(HEADER) === VALUE) return next();
  return next(forbidden('Missing or invalid CSRF header', 'CSRF_REJECTED'));
};
module.exports.HEADER_NAME = 'X-Requested-With';
module.exports.HEADER_VALUE = VALUE;
