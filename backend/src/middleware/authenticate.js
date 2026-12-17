const { unauthorized, forbidden } = require('../shared/errors');
const asyncHandler = require('../shared/asyncHandler');
const config = require('../config/env');
const { clearCookieOptions } = require('../modules/auth/session');
const { loadUserContext } = require('../modules/auth/auth.repository');

// Session authentication (Blueprint F.2, I.4). The session only holds the user id; the account
// status, roles and permissions are re-read from the database on EVERY request, so an approval,
// rejection or suspension takes effect immediately and a session never carries privileges.
//
//   authenticate                 -> requires an ACTIVE account (else 401 / 403)
//   authenticate.allowInactive   -> also lets PENDING accounts through (used by GET /me only)
const ACCOUNT_ERRORS = {
  PENDING: ['ACCOUNT_PENDING', 'Your account is awaiting IIT Admin approval'],
  REJECTED: ['ACCOUNT_REJECTED', 'Your account request was rejected'],
  SUSPENDED: ['ACCOUNT_SUSPENDED', 'Your account has been suspended'],
};

function destroySession(req, res) {
  return new Promise((resolve) => {
    req.session.destroy(() => {
      res.clearCookie(config.auth.sessionCookieName, clearCookieOptions);
      resolve();
    });
  });
}

function build({ allowPending }) {
  return asyncHandler(async (req, res, next) => {
    const userId = req.session && req.session.userId;
    if (!userId) throw unauthorized();

    const user = await loadUserContext(userId);
    if (!user || user.status === 'REJECTED' || user.status === 'SUSPENDED') {
      await destroySession(req, res);
      throw unauthorized('Your session is no longer valid', 'SESSION_INVALID');
    }
    if (user.status !== 'ACTIVE' && !(allowPending && user.status === 'PENDING')) {
      const [code, message] = ACCOUNT_ERRORS[user.status] || ACCOUNT_ERRORS.PENDING;
      throw forbidden(message, code);
    }
    req.user = user;
    next();
  });
}

const authenticate = build({ allowPending: false });
authenticate.allowInactive = build({ allowPending: true });
module.exports = authenticate;
