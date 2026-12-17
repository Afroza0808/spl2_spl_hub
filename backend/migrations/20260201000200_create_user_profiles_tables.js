const { addTimestamps, applyTableDefaults } = require('../src/db/timestamps');

// Phase 2 (additive). One profile table per account type; PK is the user_id (1:1 with users).
exports.up = async (knex) => {
  await knex.schema.createTable('student_profiles', (table) => {
    applyTableDefaults(table);
    table.bigInteger('user_id').unsigned().primary();
    table.string('roll_no', 20).notNullable().unique();
    table.bigInteger('batch_id').unsigned().notNullable();
    table.string('phone', 30).nullable();
    addTimestamps(knex, table);
    table.foreign('user_id').references('users.user_id').onDelete('RESTRICT');
    table.foreign('batch_id').references('batches.batch_id').onDelete('RESTRICT');
  });

  await knex.schema.createTable('faculty_profiles', (table) => {
    applyTableDefaults(table);
    table.bigInteger('user_id').unsigned().primary();
    table.enu('requested_faculty_role', ['SUPERVISOR', 'EXAMINER', 'BOTH']).notNullable();
    table.string('designation', 120).notNullable();
    table.string('phone', 30).nullable();
    addTimestamps(knex, table);
    table.foreign('user_id').references('users.user_id').onDelete('RESTRICT');
  });

  await knex.schema.createTable('admin_profiles', (table) => {
    applyTableDefaults(table);
    table.bigInteger('user_id').unsigned().primary();
    table.string('office', 150).notNullable();
    table.string('justification', 500).notNullable();
    table.string('phone', 30).nullable();
    addTimestamps(knex, table);
    table.foreign('user_id').references('users.user_id').onDelete('RESTRICT');
  });
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('admin_profiles');
  await knex.schema.dropTableIfExists('faculty_profiles');
  await knex.schema.dropTableIfExists('student_profiles');
};
