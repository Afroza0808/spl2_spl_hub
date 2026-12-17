// Creates the database if it does not exist (knex cannot migrate into a missing database).
// Usage: npm run db:create
const mysql = require('mysql2/promise');
const config = require('../src/config/env');

async function main() {
  const connection = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    ...config.db.options,
  });
  try {
    // DB_NAME is validated against /^[A-Za-z0-9_]+$/ in env.js, so interpolation is safe.
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${config.db.name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    console.log(`Database "${config.db.name}" is ready.`);
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error(`Could not create database: ${err.message}`);
  console.error(
    'Check that MySQL is running and that DB_HOST / DB_USER / DB_PASSWORD in backend/.env are correct.',
  );
  process.exit(1);
});
