const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const pinoHttp = require('pino-http');
const { randomUUID } = require('crypto');
const config = require('./config/env');
const logger = require('./config/logger');
const healthRoutes = require('./modules/health/health.routes');
const apiRoutes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { sessionMiddleware } = require('./modules/auth/session');
const csrfGuard = require('./middleware/csrfGuard');

function createApp() {
  const app = express();

  if (config.isProduction) app.set('trust proxy', 1); // Render sits behind a proxy
  app.disable('x-powered-by');

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = req.headers['x-request-id'] || randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url === '/health' },
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, credentials: true }));
  app.use(express.json({ limit: '1mb' }));

  app.use('/health', healthRoutes);
  // Session cookie + CSRF header check apply to the API only (not /health).
  app.use('/api/v1', sessionMiddleware, csrfGuard, apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = createApp();
module.exports.createApp = createApp;
