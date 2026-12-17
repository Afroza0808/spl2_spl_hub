const { db } = require('../../config/db');

const findUserByEmail = (email, executor = db) =>
  executor('users').whereRaw('LOWER(email) = ?', [email]).first();

// Everything the API needs to know about a user, in one place. Permissions are computed from
// APPROVED roles only, and only while the account is ACTIVE (deny by default).
async function loadUserContext(userId, executor = db) {
  const user = await executor('users').where({ user_id: userId }).first();
  if (!user) return null;

  const roleRows = await executor('user_roles as ur')
    .join('roles as r', 'r.role_id', 'ur.role_id')
    .where('ur.user_id', userId)
    .select('r.code', 'ur.status');
  const roles = roleRows.filter((r) => r.status === 'APPROVED').map((r) => r.code);
  const pendingRoles = roleRows.filter((r) => r.status === 'PENDING').map((r) => r.code);

  let permissions = [];
  if (user.account_status === 'ACTIVE' && roles.length > 0) {
    const rows = await executor('user_roles as ur')
      .join('role_permissions as rp', 'rp.role_id', 'ur.role_id')
      .join('permissions as p', 'p.permission_id', 'rp.permission_id')
      .where({ 'ur.user_id': userId, 'ur.status': 'APPROVED' })
      .distinct('p.code');
    permissions = rows.map((p) => p.code).sort();
  }

  const profile = await loadProfile(user, executor);
  return {
    id: user.user_id,
    email: user.email,
    fullName: user.full_name,
    accountType: user.account_type,
    status: user.account_status,
    statusReason: user.account_status_reason || null,
    roles: roles.sort(),
    pendingRoles: pendingRoles.sort(),
    permissions,
    profile,
    createdAt: user.created_at,
  };
}

async function loadProfile(user, executor = db) {
  if (user.account_type === 'STUDENT') {
    const p = await executor('student_profiles as sp')
      .join('batches as b', 'b.batch_id', 'sp.batch_id')
      .where('sp.user_id', user.user_id)
      .first('sp.roll_no', 'b.batch_no', 'sp.phone');
    return p ? { rollNo: p.roll_no, batchNo: p.batch_no, phone: p.phone } : null;
  }
  if (user.account_type === 'FACULTY') {
    const p = await executor('faculty_profiles').where({ user_id: user.user_id }).first();
    return p
      ? {
          requestedFacultyRole: p.requested_faculty_role,
          designation: p.designation,
          phone: p.phone,
        }
      : null;
  }
  const p = await executor('admin_profiles').where({ user_id: user.user_id }).first();
  return p ? { office: p.office, justification: p.justification, phone: p.phone } : null;
}

async function roleIdsByCode(codes, executor = db) {
  const rows = await executor('roles').whereIn('code', codes).select('role_id', 'code');
  const map = new Map(rows.map((r) => [r.code, r.role_id]));
  for (const code of codes) {
    if (!map.has(code)) throw new Error(`Role ${code} is not seeded. Run: npm run db:seed`);
  }
  return map;
}

module.exports = { findUserByEmail, loadUserContext, roleIdsByCode };
