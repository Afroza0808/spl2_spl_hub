const { addTimestamps, applyTableDefaults } = require('../src/db/timestamps');

exports.up = async (knex) => {
  await knex.schema.createTable('roles', (table) => {
    applyTableDefaults(table);
    table.bigIncrements('role_id');
    table.string('code', 50).notNullable().unique();
    table.string('name', 100).notNullable();
    table.string('description', 255).nullable();
    addTimestamps(knex, table);
  });

  await knex.schema.createTable('permissions', (table) => {
    applyTableDefaults(table);
    table.bigIncrements('permission_id');
    table.string('code', 100).notNullable().unique();
    table.string('description', 255).nullable();
    addTimestamps(knex, table);
  });

  await knex.schema.createTable('role_permissions', (table) => {
    applyTableDefaults(table);
    table.bigint('role_id').unsigned().notNullable();
    table.bigint('permission_id').unsigned().notNullable();
    table.primary(['role_id', 'permission_id']);
    table.foreign('role_id').references('roles.role_id').onDelete('RESTRICT');
    table.foreign('permission_id').references('permissions.permission_id').onDelete('RESTRICT');
  });
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('role_permissions');
  await knex.schema.dropTableIfExists('permissions');
  await knex.schema.dropTableIfExists('roles');
};
