const { applyTableDefaults } = require('../src/db/timestamps');

// Phase 2 (additive). Append-only audit trail (Blueprint H.3 / F.7). No updates, no deletes.
exports.up = (knex) =>
  knex.schema.createTable('audit_logs', (table) => {
    applyTableDefaults(table);
    table.bigIncrements('log_id');
    table.bigInteger('actor_id').unsigned().nullable().index();
    table.string('action', 64).notNullable().index();
    table.string('entity_type', 64).nullable();
    table.bigInteger('entity_id').unsigned().nullable();
    table.text('metadata_json').nullable();
    table.string('ip', 64).nullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.foreign('actor_id').references('users.user_id').onDelete('RESTRICT');
  });

exports.down = (knex) => knex.schema.dropTableIfExists('audit_logs');
