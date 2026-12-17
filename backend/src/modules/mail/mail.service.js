const config = require('../../config/env');
const logger = require('../../config/logger');

// The email channel is an Open Decision (Blueprint OD-22). Until it is decided, no external
// email service is integrated:
//   console - prints the reset link to the API log (development convenience only)
//   none    - sends nothing (production default; the link is never logged)
// Under Jest, messages are captured in `outbox` so tests can read the reset link.
const outbox = [];

async function sendPasswordReset({ to, name, link, expiresInMinutes }) {
  if (config.isTest) {
    outbox.push({ to, name, link, expiresInMinutes });
    return;
  }
  if (config.auth.mailTransport === 'console') {
    logger.info({ to, expiresInMinutes }, `[DEV MAIL] Password reset link for ${name}: ${link}`);
    return;
  }
  logger.warn({ to }, 'Password reset requested but no email channel is configured (OD-22)');
}

module.exports = { sendPasswordReset, outbox };
