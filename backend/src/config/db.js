const knex = require('knex');
const knexConfig = require('../../knexfile');
const config = require('./env');

// One pool per process. Connections are opened lazily on the first query.
const db = knex(knexConfig[config.env]);

async function pingDb() {
  await db.raw('SELECT 1');
}

async function closeDb() {
  await db.destroy();
}

module.exports = { db, pingDb, closeDb };
