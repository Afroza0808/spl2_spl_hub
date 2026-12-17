const crypto = require('crypto');

// Opaque random tokens (password reset). Only the SHA-256 hash is stored in the database.
const generateToken = () => crypto.randomBytes(32).toString('base64url');
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

module.exports = { generateToken, hashToken };
