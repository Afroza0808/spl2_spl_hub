// Phase 2 (additive). Reason shown to the user for REJECTED / SUSPENDED accounts.
exports.up = (knex) =>
  knex.schema.alterTable('users', (table) => {
    table.string('account_status_reason', 255).nullable().after('account_status');
  });

exports.down = (knex) =>
  knex.schema.alterTable('users', (table) => {
    table.dropColumn('account_status_reason');
  });
