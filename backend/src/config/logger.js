const pino = require('pino');
const config = require('./env');

const logger = pino({
  level: config.logLevel,
  base: { service: config.appName },
  redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
  ...(config.env === 'development'
    ? {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'SYS:HH:MM:ss' },
        },
      }
    : {}),
});

module.exports = logger;
