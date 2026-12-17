const { addTimestamps, applyTableDefaults } = require('../src/db/timestamps');

// Phase 2 (additive). A user's roles with their approval state (Blueprint H.3.1).
// Only APPROVED rows grant anything. "Both" faculty = two rows (SUPERVISOR + EXAMINER) on one account.
exports.up = (knex) =>
  knex.schema.createTable('user_roles', (table) => {
    applyTableDefaults(table);
    table.bigIncrements('user_role_id');
    table.bigInteger('user_id').unsigned().notNullable();
    table.bigInteger('role_id').unsigned().notNullable();
    table
      .enu('status', ['PENDING', 'APPROVED', 'REJECTED', 'REVOKED'])
      .notNullable()
      .defaultTo('PENDING');
    table.timestamp('requested_at').notNullable().defaultTo(knex.fn.now());
    table.bigInteger('decided_by').unsigned().nullable();
    table.timestamp('decided_at').nullable();
    table.string('decision_reason', 255).nullable();
    addTimestamps(knex, table);
    table.unique(['user_id', 'role_id']);
    table.index(['status']);
    table.foreign('user_id').references('users.user_id').onDelete('RESTRICT');
    table.foreign('role_id').references('roles.role_id').onDelete('RESTRICT');
    table.foreign('decided_by').references('users.user_id').onDelete('RESTRICT');
  });

exports.down = (knex) => knex.schema.dropTableIfExists('user_roles');
