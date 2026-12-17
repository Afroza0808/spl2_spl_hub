const { ROLES, PERMISSIONS, ROLE_PERMISSIONS } = require('../src/db/catalog/rolesPermissions');

// Idempotent: safe to run any number of times (npm run db:seed).
exports.seed = async (knex) => {
  await knex('roles').insert(ROLES).onConflict('code').merge(['name', 'description']);
  await knex('permissions').insert(PERMISSIONS).onConflict('code').merge(['description']);

  const roles = await knex('roles').select('role_id', 'code');
  const permissions = await knex('permissions').select('permission_id', 'code');
  const roleId = Object.fromEntries(roles.map((r) => [r.code, r.role_id]));
  const permissionId = Object.fromEntries(permissions.map((p) => [p.code, p.permission_id]));

  const links = [];
  for (const [roleCode, codes] of Object.entries(ROLE_PERMISSIONS)) {
    for (const code of codes) {
      links.push({ role_id: roleId[roleCode], permission_id: permissionId[code] });
    }
  }
  await knex('role_permissions').insert(links).onConflict(['role_id', 'permission_id']).ignore();
};
