const config = require('../../config/env');
const { db } = require('../../config/db');
const {
  conflict,
  unauthorized,
  forbidden,
  unprocessable,
  badRequest,
} = require('../../shared/errors');
const { hashPassword, verifyPassword } = require('../../shared/security/password');
const { generateToken, hashToken } = require('../../shared/security/tokens');
const audit = require('../audit/audit.service');
const mail = require('../mail/mail.service');
const { sessionStore, clearCookieOptions } = require('./session');
const repo = require('./auth.repository');

const REGISTRATION_CONFLICT = () =>
  conflict(
    'An account with these details already exists. Try signing in or resetting your password.',
    'REGISTRATION_CONFLICT',
  );

const promisify = (fn) =>
  new Promise((resolve, reject) => fn((err) => (err ? reject(err) : resolve())));

// ---------------------------------------------------------------- registration (F-01)
async function register(input, { ip }) {
  if (input.accountType === 'ADMIN' && !config.auth.allowAdminRegistrationRequests) {
    throw forbidden('Admin account requests are disabled', 'ADMIN_REGISTRATION_DISABLED');
  }

  const passwordHash = await hashPassword(input.password);
  const isStudent = input.accountType === 'STUDENT';
  const now = new Date();

  try {
    const userId = await db.transaction(async (trx) => {
      if (await repo.findUserByEmail(input.email, trx)) throw REGISTRATION_CONFLICT();

      let batch = null;
      if (isStudent) {
        batch = await trx('batches').where({ batch_no: input.batchNo }).first();
        if (!batch) throw unprocessable('Selected batch does not exist', 'BATCH_NOT_FOUND');
        if (await trx('student_profiles').where({ roll_no: input.rollNo }).first()) {
          throw REGISTRATION_CONFLICT();
        }
      }

      // The account type only describes WHAT the person applies to be. It never grants anything:
      // Faculty and Admin accounts start PENDING with PENDING role rows (no permissions until
      // approved). Student activation is the interim rule for OD-18 (no email verification yet).
      const [id] = await trx('users').insert({
        email: input.email,
        password_hash: passwordHash,
        full_name: input.fullName,
        account_type: input.accountType,
        account_status: isStudent ? 'ACTIVE' : 'PENDING',
      });

      if (isStudent) {
        await trx('student_profiles').insert({
          user_id: id,
          roll_no: input.rollNo,
          batch_id: batch.batch_id,
          phone: input.phone || null,
        });
        const roles = await repo.roleIdsByCode(['STUDENT'], trx);
        await trx('user_roles').insert({
          user_id: id,
          role_id: roles.get('STUDENT'),
          status: 'APPROVED',
          decided_at: now,
          decision_reason: 'Student self-registration (OD-18 interim rule)',
        });
      } else if (input.accountType === 'FACULTY') {
        await trx('faculty_profiles').insert({
          user_id: id,
          requested_faculty_role: input.facultyRole,
          designation: input.designation,
          phone: input.phone || null,
        });
        const codes =
          input.facultyRole === 'BOTH' ? ['SUPERVISOR', 'EXAMINER'] : [input.facultyRole];
        const roles = await repo.roleIdsByCode(codes, trx);
        await trx('user_roles').insert(
          codes.map((code) => ({ user_id: id, role_id: roles.get(code), status: 'PENDING' })),
        );
      } else {
        await trx('admin_profiles').insert({
          user_id: id,
          office: input.office,
          justification: input.justification,
          phone: input.phone || null,
        });
        const roles = await repo.roleIdsByCode(['ADMIN'], trx);
        await trx('user_roles').insert({
          user_id: id,
          role_id: roles.get('ADMIN'),
          status: 'PENDING',
        });
      }

      await audit.record(
        {
          actorId: id,
          action: 'auth.register',
          entityType: 'user',
          entityId: id,
          metadata: { accountType: input.accountType },
          ip,
        },
        trx,
      );
      return id;
    });

    const user = await repo.loadUserContext(userId);
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      accountType: user.accountType,
      status: user.status,
      requiresApproval: user.status === 'PENDING',
    };
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') throw REGISTRATION_CONFLICT(); // concurrent duplicate
    throw err;
  }
}

// ---------------------------------------------------------------- login / logout (F-02)
async function login({ email, password }, req) {
  const row = await repo.findUserByEmail(email);
  // Always run bcrypt (dummy hash for unknown emails) so timing does not reveal which emails exist.
  const passwordOk = await verifyPassword(password, row && row.password_hash);

  if (!row || !passwordOk) {
    await audit.recordQuietly({
      actorId: row ? row.user_id : null,
      action: 'auth.login_failed',
      entityType: 'user',
      entityId: row ? row.user_id : null,
      metadata: row ? null : { reason: 'unknown_email' },
      ip: req.ip,
    });
    throw unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  // Status messages are revealed only after the CORRECT password (Blueprint F-02).
  if (row.account_status === 'REJECTED') {
    throw forbidden(
      `Your account request was rejected${row.account_status_reason ? `: ${row.account_status_reason}` : ''}`,
      'ACCOUNT_REJECTED',
    );
  }
  if (row.account_status === 'SUSPENDED') {
    throw forbidden('Your account has been suspended. Contact IIT Admin.', 'ACCOUNT_SUSPENDED');
  }

  // New session id on every login (prevents session fixation).
  await promisify((cb) => req.session.regenerate(cb));
  req.session.userId = row.user_id;
  await promisify((cb) => req.session.save(cb));

  await audit.recordQuietly({
    actorId: row.user_id,
    action: 'auth.login',
    entityType: 'user',
    entityId: row.user_id,
    ip: req.ip,
  });
  return repo.loadUserContext(row.user_id);
}

async function logout(req, res) {
  const userId = req.session && req.session.userId;
  if (req.session) await promisify((cb) => req.session.destroy(cb));
  res.clearCookie(config.auth.sessionCookieName, clearCookieOptions);
  if (userId) {
    await audit.recordQuietly({
      actorId: userId,
      action: 'auth.logout',
      entityType: 'user',
      entityId: userId,
      ip: req.ip,
    });
  }
}

// ---------------------------------------------------------------- password reset (F-02)
// Always succeeds from the caller's point of view, so the endpoint cannot be used to discover
// which emails are registered.
async function requestPasswordReset(email, { ip }) {
  const user = await repo.findUserByEmail(email);
  if (!user || !['ACTIVE', 'PENDING'].includes(user.account_status)) return;

  const token = generateToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.auth.passwordResetTtlMs);

  await db.transaction(async (trx) => {
    // Only the newest link works: expire any earlier unused ones.
    await trx('password_reset_tokens')
      .where({ user_id: user.user_id })
      .whereNull('used_at')
      .update({ used_at: now });
    await trx('password_reset_tokens').insert({
      user_id: user.user_id,
      token_hash: hashToken(token),
      expires_at: expiresAt,
    });
    await audit.record(
      {
        actorId: user.user_id,
        action: 'auth.password_reset_requested',
        entityType: 'user',
        entityId: user.user_id,
        ip,
      },
      trx,
    );
  });

  await mail.sendPasswordReset({
    to: user.email,
    name: user.full_name,
    link: `${config.auth.appUrl}/reset-password?token=${encodeURIComponent(token)}`,
    expiresInMinutes: Math.round(config.auth.passwordResetTtlMs / 60000),
  });
}

async function resetPassword({ token, password }, { ip }) {
  const invalid = () =>
    badRequest('This reset link is invalid, expired or already used', 'INVALID_RESET_TOKEN');
  const tokenHash = hashToken(token);
  const passwordHash = await hashPassword(password);
  const now = new Date();

  await db.transaction(async (trx) => {
    // Atomic claim: only one request can flip used_at from NULL, so a link works exactly once.
    const claimed = await trx('password_reset_tokens')
      .where({ token_hash: tokenHash })
      .whereNull('used_at')
      .where('expires_at', '>', now)
      .update({ used_at: now });
    if (claimed !== 1) throw invalid();

    const { user_id: userId } = await trx('password_reset_tokens')
      .where({ token_hash: tokenHash })
      .first('user_id');
    await trx('users').where({ user_id: userId }).update({ password_hash: passwordHash });
    // Sign the user out everywhere: whoever held the old password loses access.
    await sessionStore.destroyAllForUser(userId, trx);
    await audit.record(
      {
        actorId: userId,
        action: 'auth.password_reset',
        entityType: 'user',
        entityId: userId,
        ip,
      },
      trx,
    );
  });
}

module.exports = { register, login, logout, requestPasswordReset, resetPassword };
