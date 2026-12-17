const { applyTableDefaults } = require('../src/db/timestamps');

// Phase 2 (additive). Single-use, expiring password reset tokens. Only a SHA-256 hash is stored.
exports.up = (knex) =>
  knex.schema.createTable('password_reset_tokens', (table) => {
    applyTableDefaults(table);
    table.bigIncrements('token_id');
    table.bigInteger('user_id').unsigned().notNullable().index();
    table.specificType('token_hash', 'CHAR(64)').notNullable().unique();
    table.timestamp('expires_at').notNullable();
    table.timestamp('used_at').nullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.foreign('user_id').references('users.user_id').onDelete('RESTRICT');
  });

exports.down = (knex) => knex.schema.dropTableIfExists('password_reset_tokens');
