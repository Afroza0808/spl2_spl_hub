const crypto = require('crypto');
console.log('Add this to backend/.env (or to your hosting provider settings):\n');
console.log(`SESSION_SECRET=${crypto.randomBytes(48).toString('base64url')}`);
