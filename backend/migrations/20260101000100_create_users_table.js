const { addTimestamps, applyTableDefaults } = require('../src/db/timestamps');

// Foundation for Phase 2 (authentication). Columns follow Blueprint H.3.1 so that
// Phase 2 only adds related tables (profiles, user_roles) and does not alter this one.
exports.up = async (knex) => {
  await knex.schema.createTable('users', (table) => {
    applyTableDefaults(table);
    table.bigIncrements('user_id');
    table.string('email', 255).notNullable().unique();
    table.string('password_hash', 255).notNullable();
    table.string('full_name', 150).notNullable();
    table.enu('account_type', ['STUDENT', 'FACULTY', 'ADMIN']).notNullable();
    table
      .enu('account_status', ['PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED'])
      .notNullable()
      .defaultTo('PENDING');
    table.timestamp('email_verified_at').nullable();
    addTimestamps(knex, table);
  });
};

exports.down = (knex) => knex.schema.dropTableIfExists('users');
