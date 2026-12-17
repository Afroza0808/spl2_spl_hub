// Development / test convenience: a few batches so students can register before the Phase 3
// batch-management screens exist. Skipped in production. Idempotent.
exports.seed = async (knex) => {
  if (process.env.NODE_ENV === 'production') return;
  const batches = [
    { batch_no: 16, label: 'Batch 16' },
    { batch_no: 17, label: 'Batch 17' },
    { batch_no: 18, label: 'Batch 18' },
  ];
  for (const b of batches) {
    const exists = await knex('batches').where({ batch_no: b.batch_no }).first();
    if (!exists) await knex('batches').insert(b);
  }
};
