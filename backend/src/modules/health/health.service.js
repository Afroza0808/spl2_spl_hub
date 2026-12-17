const config = require('../../config/env');
const { pingDb } = require('../../config/db');

async function getHealth() {
  let database = 'up';
  try {
    await pingDb();
  } catch {
    database = 'down';
  }
  return {
    status: database === 'up' ? 'ok' : 'degraded',
    service: config.appName,
    version: config.version,
    environment: config.env,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    checks: { database },
  };
}

module.exports = { getHealth };
