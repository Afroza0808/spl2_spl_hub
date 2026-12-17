const { z } = require('zod');
const { db } = require('../../config/db');
const { passwordSchema, hashPassword } = require('../../shared/security/password');
const audit = require('../audit/audit.service');
const repo = require('./auth.repository');

const input = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  name: z.string().trim().min(2).max(150),
  password: passwordSchema,
});

// First-Admin bootstrap (Blueprint OD-23). Runs only from the server command line
// (npm run admin:create); there is NO HTTP endpoint that can create an active Admin out of nothing.
// Later Admins register through the normal form and are approved by an existing Admin.
async function bootstrapAdmin(raw, { allowAdditional = false } = {}) {
  const parsed = input.safeParse(raw);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid input - ${msg}`);
  }
  const { email, name, password } = parsed.data;
  const passwordHash = await hashPassword(password);

  return db.transaction(async (trx) => {
    if (await repo.findUserByEmail(email, trx)) {
      throw new Error(`An account with email ${email} already exists`);
    }
    const [{ n }] = await trx('users')
      .where({ account_type: 'ADMIN', account_status: 'ACTIVE' })
      .count({ n: '*' });
    if (Number(n) > 0 && !allowAdditional) {
      throw new Error(
        'An active Admin already exists. Approve new Admins in the app, or pass --allow-additional to force this command.',
      );
    }
    const roles = await repo.roleIdsByCode(['ADMIN'], trx);
    const [id] = await trx('users').insert({
      email,
      password_hash: passwordHash,
      full_name: name,
      account_type: 'ADMIN',
      account_status: 'ACTIVE',
    });
    await trx('admin_profiles').insert({
      user_id: id,
      office: 'IIT, University of Dhaka',
      justification: 'Created with the server bootstrap command',
    });
    await trx('user_roles').insert({
      user_id: id,
      role_id: roles.get('ADMIN'),
      status: 'APPROVED',
      decided_at: new Date(),
      decision_reason: 'Bootstrap command',
    });
    await audit.record(
      { actorId: id, action: 'admin.bootstrap', entityType: 'user', entityId: id },
      trx,
    );
    return { id, email };
  });
}

module.exports = { bootstrapAdmin };
