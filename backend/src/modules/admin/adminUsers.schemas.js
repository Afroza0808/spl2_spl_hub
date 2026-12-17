const { z } = require('zod');
const { paginationQuery } = require('../../shared/pagination');

const userIdParams = z.object({ userId: z.coerce.number().int().positive() });

const listQuery = paginationQuery.extend({
  status: z.enum(['PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED']).optional(),
  accountType: z.enum(['STUDENT', 'FACULTY', 'ADMIN']).optional(),
  q: z.string().trim().max(100).optional(),
});

const approveBody = z
  .object({
    // Optional: grant a different set of faculty roles than the applicant asked for.
    roles: z
      .array(z.enum(['SUPERVISOR', 'EXAMINER']))
      .min(1)
      .max(2)
      .optional(),
  })
  .strict();

const reasonBody = z
  .object({ reason: z.string().trim().min(5, 'Give a reason (at least 5 characters)').max(255) })
  .strict();

module.exports = { userIdParams, listQuery, approveBody, reasonBody };
