// First-Admin bootstrap:  npm run admin:create -- --email you@iit.du.ac.bd --name "Your Name"
// The password is read from --password, BOOTSTRAP_ADMIN_PASSWORD, or typed at a hidden prompt.
const readline = require('readline');
const config = require('../src/config/env');
const { closeDb } = require('../src/config/db');
const { bootstrapAdmin } = require('../src/modules/auth/bootstrapAdmin');

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    rl._writeToOutput = (s) => {
      if (s.includes(question)) process.stdout.write(s);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

(async () => {
  try {
    const b = config.auth.bootstrapAdmin;
    const email = arg('email') || b.email;
    const name = arg('name') || b.name;
    let password = arg('password') || b.password;
    if (!password && process.stdin.isTTY) password = await promptHidden('Password (hidden): ');
    if (!email || !name || !password) {
      throw new Error(
        'Missing values. Provide --email, --name and a password (--password, BOOTSTRAP_ADMIN_PASSWORD or the prompt).',
      );
    }
    const admin = await bootstrapAdmin(
      { email, name, password },
      { allowAdditional: process.argv.includes('--allow-additional') },
    );
    console.log(`Admin created: ${admin.email} (user_id ${admin.id}). You can sign in now.`);
  } catch (err) {
    console.error(`Could not create the admin: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
})();
