const app = require('./app');
const config = require('./config/env');
const logger = require('./config/logger');
const { closeDb } = require('./config/db');
const { sessionStore } = require('./modules/auth/session');

const server = app.listen(config.port, () => {
  logger.info(`SPL Hub API listening on http://localhost:${config.port} (${config.env})`);
});

// Housekeeping: drop expired sessions at start-up and hourly.
const purge = () =>
  sessionStore.purgeExpired().catch((err) => logger.warn({ err }, 'session purge failed'));
purge();
const purgeTimer = setInterval(purge, 60 * 60 * 1000);
purgeTimer.unref();

async function shutdown(signal) {
  logger.info(`${signal} received, shutting down`);
  server.close(async () => {
    try {
      await closeDb();
    } finally {
      process.exit(0);
    }
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => logger.error({ err: reason }, 'Unhandled rejection'));
