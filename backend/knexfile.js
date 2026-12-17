// Knex CLI configuration (used by `npm run db:*`) and by src/config/db.js at runtime.
const path = require('path');
const config = require('./src/config/env');

const base = {
  client: 'mysql2',
  connection: {
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.name,
    ...config.db.options,
    charset: 'utf8mb4',
    timezone: 'Z', // all timestamps are stored and read in UTC (Blueprint H.1)
  },
  pool: { min: 0, max: 10 },
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    tableName: 'knex_migrations',
  },
  seeds: {
    directory: path.join(__dirname, 'seeds'),
  },
};

module.exports = {
  development: base,
  test: base,
  production: base,
};
