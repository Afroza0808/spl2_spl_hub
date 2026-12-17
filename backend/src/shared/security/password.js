const bcrypt = require('bcryptjs');
const { z } = require('zod');
const config = require('../../config/env');

// Password policy (OD-23 interim): 10-72 characters, at least one letter and one digit.
// 72 is bcrypt's input limit; longer passwords would be silently truncated.
const passwordSchema = z
  .string({ required_error: 'Password is required' })
  .min(10, 'Password must be at least 10 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one digit');

const hashPassword = (plain) => bcrypt.hash(plain, config.auth.bcryptRounds);

// A valid hash of a random value, used so that a login for an unknown email costs the same
// time as one for a known email (prevents account enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', config.auth.bcryptRounds);

async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash || DUMMY_HASH).then((match) => Boolean(hash) && match);
}

module.exports = { passwordSchema, hashPassword, verifyPassword };
