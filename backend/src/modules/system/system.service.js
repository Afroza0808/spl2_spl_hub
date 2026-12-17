const config = require('../../config/env');
const { db } = require('../../config/db');

// Shows that browser -> API -> MySQL works, and whether migrations/seeds have been applied.
async function getStatus({ includeCounts = true } = {}) {
  const [rows] = await db.raw('SELECT VERSION() AS version');
  const status = {
    name: 'SPL Hub',
    apiVersion: config.version,
    environment: config.env,
    database: { connected: true, name: config.db.name, serverVersion: rows[0].version },
  };

  if (includeCounts) {
    try {
      const [{ roles }] = await db('roles').count({ roles: '*' });
      const [{ permissions }] = await db('permissions').count({ permissions: '*' });
      status.foundation = {
        migrated: true,
        roles: Number(roles),
        permissions: Number(permissions),
      };
    } catch (err) {
      if (err && err.code === 'ER_NO_SUCH_TABLE') {
        status.foundation = { migrated: false, roles: 0, permissions: 0 };
      } else {
        throw err;
      }
    }
  }
  return status;
}

module.exports = { getStatus };
