const { addTimestamps, applyTableDefaults } = require('../src/db/timestamps');

// Phase 2 (additive). Minimal batches table so students can register with a batch (Blueprint H.3.2).
// Batch management screens arrive in Phase 3.
exports.up = (knex) =>
  knex.schema.createTable('batches', (table) => {
    applyTableDefaults(table);
    table.bigIncrements('batch_id');
    table.integer('batch_no').unsigned().notNullable().unique();
    table.string('label', 100).notNullable();
    addTimestamps(knex, table);
  });

exports.down = (knex) => knex.schema.dropTableIfExists('batches');
