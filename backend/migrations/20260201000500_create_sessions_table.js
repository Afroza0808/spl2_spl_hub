const { applyTableDefaults } = require('../src/db/timestamps');

// Phase 2 (additive). Server-side sessions for express-session (see src/modules/auth/sessionStore.js).
// The cookie holds only the opaque session id; user_id lets us end every session of a user
// (suspension, password reset).
exports.up = (knex) =>
  knex.schema.createTable('sessions', (table) => {
    applyTableDefaults(table);
    table.string('session_id', 128).primary();
    table.bigInteger('user_id').unsigned().nullable().index();
    table.text('data', 'mediumtext').notNullable();
    table.timestamp('expires_at').notNullable().index();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.foreign('user_id').references('users.user_id').onDelete('RESTRICT');
  });

exports.down = (knex) => knex.schema.dropTableIfExists('sessions');
