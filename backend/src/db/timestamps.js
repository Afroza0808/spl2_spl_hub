// Standard created_at / updated_at columns used by every table (Blueprint H.1).
// updated_at refreshes automatically on UPDATE (MySQL ON UPDATE CURRENT_TIMESTAMP).
function addTimestamps(knex, table) {
  table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  table
    .timestamp('updated_at')
    .notNullable()
    .defaultTo(knex.raw('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'));
}

// MySQL table defaults: InnoDB + utf8mb4 (Blueprint H.1).
function applyTableDefaults(table) {
  table.engine('InnoDB');
  table.charset('utf8mb4');
  table.collate('utf8mb4_unicode_ci');
}

module.exports = { addTimestamps, applyTableDefaults };
