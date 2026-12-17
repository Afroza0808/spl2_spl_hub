const { db } = require('../../config/db');
const logger = require('../../config/logger');

// Append-only audit trail. Never store passwords, tokens or reset links in metadata.
async function record(
  { actorId = null, action, entityType = null, entityId = null, metadata = null, ip = null },
  executor = db,
) {
  await executor('audit_logs').insert({
    actor_id: actorId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata_json: metadata ? JSON.stringify(metadata) : null,
    ip,
  });
}

// For events recorded outside a transaction where an audit failure must not break the request.
async function recordQuietly(entry) {
  try {
    await record(entry);
  } catch (err) {
    logger.error({ err, action: entry.action }, 'failed to write audit log');
  }
}

module.exports = { record, recordQuietly };
