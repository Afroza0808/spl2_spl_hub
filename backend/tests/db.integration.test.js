// Runs only when RUN_DB_TESTS=true (CI sets it; locally: set RUN_DB_TESTS=true && npm test).
// Requires a reachable MySQL with the database created (npm run db:create).
const run = process.env.RUN_DB_TESTS === 'true' ? describe : describe.skip;

run('database foundation (integration)', () => {
  const { db, closeDb } = require('../src/config/db');

  beforeAll(async () => {
    await db.migrate.latest();
    await db.seed.run();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('creates the foundation tables', async () => {
    for (const table of ['users', 'roles', 'permissions', 'role_permissions']) {
      expect(await db.schema.hasTable(table)).toBe(true);
    }
  });

  it('seeds all roles and is idempotent', async () => {
    await db.seed.run();
    const [{ n }] = await db('roles').count({ n: '*' });
    expect(Number(n)).toBe(6);
    const [{ links }] = await db('role_permissions').count({ links: '*' });
    expect(Number(links)).toBeGreaterThan(20);
  });

  it('enforces unique user email', async () => {
    const row = {
      email: 'dup@example.test',
      password_hash: 'x',
      full_name: 'Dup',
      account_type: 'STUDENT',
    };
    await db('users').where({ email: row.email }).del();
    await db('users').insert(row);
    await expect(db('users').insert(row)).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' });
    await db('users').where({ email: row.email }).del();
  });
});
