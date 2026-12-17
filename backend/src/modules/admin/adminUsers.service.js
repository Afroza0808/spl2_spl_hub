const { db } = require('../../config/db');
const { notFound, conflict, unprocessable } = require('../../shared/errors');
const { buildMeta, toOffset } = require('../../shared/pagination');
const audit = require('../audit/audit.service');
const { sessionStore } = require('../auth/session');
const repo = require('../auth/auth.repository');

const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');

async function listUsers(query) {
  const base = db('users').modify((qb) => {
    if (query.status) qb.where('account_status', query.status);
    if (query.accountType) qb.where('account_type', query.accountType);
    if (query.q) {
      const like = `%${escapeLike(query.q)}%`;
      qb.where((w) => w.where('email', 'like', like).orWhere('full_name', 'like', like));
    }
  });
  const [{ total }] = await base.clone().count({ total: '*' });
  const rows = await base
    .clone()
    .select('user_id', 'email', 'full_name', 'account_type', 'account_status', 'created_at')
    .orderBy('created_at', 'desc')
    .orderBy('user_id', 'desc')
    .limit(toOffset(query).limit)
    .offset(toOffset(query).offset);

  const ids = rows.map((r) => r.user_id);
  const roleRows = ids.length
    ? await db('user_roles as ur')
        .join('roles as r', 'r.role_id', 'ur.role_id')
        .whereIn('ur.user_id', ids)
        .select('ur.user_id', 'r.code', 'ur.status')
    : [];

  const users = rows.map((r) => ({
    id: r.user_id,
    email: r.email,
    fullName: r.full_name,
    accountType: r.account_type,
    status: r.account_status,
    createdAt: r.created_at,
    roles: roleRows
      .filter((x) => x.user_id === r.user_id && x.status === 'APPROVED')
      .map((x) => x.code),
    pendingRoles: roleRows
      .filter((x) => x.user_id === r.user_id && x.status === 'PENDING')
      .map((x) => x.code),
  }));
  return { users, meta: buildMeta(query, Number(total)) };
}

async function getUser(userId) {
  const user = await repo.loadUserContext(userId);
  if (!user) throw notFound('User not found', 'USER_NOT_FOUND');
  return user;
}

// Locks the target row so two admins cannot decide the same request twice.
async function lockUser(trx, userId) {
  const row = await trx('users').where({ user_id: userId }).forUpdate().first();
  if (!row) throw notFound('User not found', 'USER_NOT_FOUND');
  return row;
}

async function approve(actor, userId, { roles }, { ip }) {
  await db.transaction(async (trx) => {
    const target = await lockUser(trx, userId);
    if (target.user_id === actor.id) {
      throw unprocessable('You cannot approve your own account', 'SELF_APPROVAL_FORBIDDEN');
    }
    if (target.account_status !== 'PENDING') {
      throw conflict('Only accounts awaiting approval can be approved', 'ACCOUNT_NOT_PENDING');
    }
    if (target.account_type === 'STUDENT') {
      throw unprocessable('Student accounts do not need approval', 'APPROVAL_NOT_APPLICABLE');
    }

    let grant;
    if (target.account_type === 'ADMIN') {
      if (roles)
        throw unprocessable('Admin accounts are granted the ADMIN role only', 'INVALID_ROLES');
      grant = ['ADMIN'];
    } else {
      const requested = await trx('user_roles as ur')
        .join('roles as r', 'r.role_id', 'ur.role_id')
        .where({ 'ur.user_id': userId, 'ur.status': 'PENDING' })
        .pluck('r.code');
      grant = roles && roles.length ? [...new Set(roles)] : requested;
    }

    const roleIds = await repo.roleIdsByCode(grant, trx);
    const now = new Date();
    // Roles that were requested but are not granted become REJECTED.
    await trx('user_roles')
      .where({ user_id: userId, status: 'PENDING' })
      .whereNotIn('role_id', [...roleIds.values()])
      .update({
        status: 'REJECTED',
        decided_by: actor.id,
        decided_at: now,
        decision_reason: 'Not granted by IIT Admin',
      });
    for (const code of grant) {
      await trx('user_roles')
        .insert({
          user_id: userId,
          role_id: roleIds.get(code),
          status: 'APPROVED',
          decided_by: actor.id,
          decided_at: now,
        })
        .onConflict(['user_id', 'role_id'])
        .merge(['status', 'decided_by', 'decided_at', 'decision_reason']);
    }
    await trx('user_roles')
      .where({ user_id: userId })
      .whereIn('role_id', [...roleIds.values()])
      .update({ decision_reason: null });
    await trx('users')
      .where({ user_id: userId })
      .update({ account_status: 'ACTIVE', account_status_reason: null });

    await audit.record(
      {
        actorId: actor.id,
        action: 'admin.account_approved',
        entityType: 'user',
        entityId: userId,
        metadata: { roles: grant },
        ip,
      },
      trx,
    );
  });
  return getUser(userId);
}

async function reject(actor, userId, { reason }, { ip }) {
  await db.transaction(async (trx) => {
    const target = await lockUser(trx, userId);
    if (target.user_id === actor.id) {
      throw unprocessable('You cannot reject your own account', 'SELF_APPROVAL_FORBIDDEN');
    }
    if (target.account_status !== 'PENDING' || target.account_type === 'STUDENT') {
      throw conflict('Only pending Faculty/Admin requests can be rejected', 'ACCOUNT_NOT_PENDING');
    }
    await trx('users')
      .where({ user_id: userId })
      .update({ account_status: 'REJECTED', account_status_reason: reason });
    await trx('user_roles').where({ user_id: userId, status: 'PENDING' }).update({
      status: 'REJECTED',
      decided_by: actor.id,
      decided_at: new Date(),
      decision_reason: reason,
    });
    await sessionStore.destroyAllForUser(userId, trx);
    await audit.record(
      {
        actorId: actor.id,
        action: 'admin.account_rejected',
        entityType: 'user',
        entityId: userId,
        metadata: { reason },
        ip,
      },
      trx,
    );
  });
  return getUser(userId);
}

// "Revoke" = suspend an ACTIVE account: roles become REVOKED, all sessions end immediately.
async function revoke(actor, userId, { reason }, { ip }) {
  await db.transaction(async (trx) => {
    const target = await lockUser(trx, userId);
    if (target.user_id === actor.id) {
      throw unprocessable('You cannot revoke your own account', 'SELF_REVOKE_FORBIDDEN');
    }
    if (target.account_status !== 'ACTIVE') {
      throw conflict('Only active accounts can be revoked', 'ACCOUNT_NOT_ACTIVE');
    }
    if (target.account_type === 'ADMIN') {
      const [{ n }] = await trx('users')
        .where({ account_type: 'ADMIN', account_status: 'ACTIVE' })
        .count({ n: '*' });
      if (Number(n) <= 1) {
        throw unprocessable('The last active Admin cannot be revoked', 'LAST_ADMIN');
      }
    }
    await trx('users')
      .where({ user_id: userId })
      .update({ account_status: 'SUSPENDED', account_status_reason: reason });
    await trx('user_roles').where({ user_id: userId, status: 'APPROVED' }).update({
      status: 'REVOKED',
      decided_by: actor.id,
      decided_at: new Date(),
      decision_reason: reason,
    });
    await sessionStore.destroyAllForUser(userId, trx);
    await audit.record(
      {
        actorId: actor.id,
        action: 'admin.account_revoked',
        entityType: 'user',
        entityId: userId,
        metadata: { reason },
        ip,
      },
      trx,
    );
  });
  return getUser(userId);
}

module.exports = { listUsers, getUser, approve, reject, revoke };
