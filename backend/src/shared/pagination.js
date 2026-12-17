const { z } = require('zod');

// Shared query schema for list endpoints: ?page=&pageSize=  (Blueprint I.3)
const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

function toOffset({ page, pageSize }) {
  return { limit: pageSize, offset: (page - 1) * pageSize };
}

function buildMeta({ page, pageSize }, total) {
  return { page, pageSize, total };
}

module.exports = { paginationQuery, toOffset, buildMeta };
