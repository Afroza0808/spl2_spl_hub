// Full authentication flows against a real MySQL. Runs only when RUN_DB_TESTS=true
// (npm run test:db). Test accounts use the e-mail prefix "it-" and are cleaned up before/after.
const run = process.env.RUN_DB_TESTS === 'true' ? describe : describe.skip;

run('authentication flows (integration)', () => {
  const request = require('supertest');
  const app = require('../src/app');
  const { db, closeDb } = require('../src/config/db');
  const { hashPassword } = require('../src/shared/security/password');
  const { outbox } = require('../src/modules/mail/mail.service');
  const { bootstrapAdmin } = require('../src/modules/auth/bootstrapAdmin');

  const CSRF = { 'X-Requested-With': 'spl-hub' };
  const PW = 'Passw0rd123';
  let seq = 0;
  const email = (tag) => `it-${tag}-${Date.now().toString(36)}-${seq++}@example.test`;
  const roll = () => String(100000000 + Math.floor(Math.random() * 899999999));

  async function cleanup() {
    const ids =
      (await db('users').where('email', 'like', 'it-%@example.test').pluck('user_id')) || [];
    if (ids.length === 0) return;
    await db('sessions').whereIn('user_id', ids).del();
    await db('password_reset_tokens').whereIn('user_id', ids).del();
    await db('audit_logs').whereIn('actor_id', ids).del();
    await db('user_roles').whereIn('user_id', ids).orWhereIn('decided_by', ids).del();
    await db('student_profiles').whereIn('user_id', ids).del();
    await db('faculty_profiles').whereIn('user_id', ids).del();
    await db('admin_profiles').whereIn('user_id', ids).del();
    await db('users').whereIn('user_id', ids).del();
  }

  const api = (agent) => ({
    post: (url, body) => agent.post(`/api/v1${url}`).set(CSRF).send(body),
    get: (url) => agent.get(`/api/v1${url}`),
  });
  const newAgent = () => api(request.agent(app));

  const registerStudent = (a, over = {}) =>
    a.post('/auth/register', {
      accountType: 'STUDENT',
      email: email('s'),
      password: PW,
      fullName: 'Student Test',
      rollNo: roll(),
      batchNo: 16,
      ...over,
    });
  const registerFaculty = (a, over = {}) =>
    a.post('/auth/register', {
      accountType: 'FACULTY',
      email: email('f'),
      password: PW,
      fullName: 'Faculty Test',
      facultyRole: 'BOTH',
      designation: 'Professor',
      ...over,
    });

  // Creates an ACTIVE, approved admin directly in the DB (what the bootstrap command does).
  async function makeAdmin() {
    const e = email('admin');
    const [id] = await db('users').insert({
      email: e,
      password_hash: await hashPassword(PW),
      full_name: 'Admin Test',
      account_type: 'ADMIN',
      account_status: 'ACTIVE',
    });
    const role = await db('roles').where({ code: 'ADMIN' }).first();
    await db('user_roles').insert({ user_id: id, role_id: role.role_id, status: 'APPROVED' });
    await db('admin_profiles').insert({
      user_id: id,
      office: 'IIT',
      justification: 'integration test',
    });
    return { id, email: e };
  }
  async function loggedInAdmin() {
    const admin = await makeAdmin();
    const a = newAgent();
    expect((await a.post('/auth/login', { email: admin.email, password: PW })).status).toBe(200);
    return { a, admin };
  }

  beforeAll(async () => {
    await db.migrate.latest();
    await db.seed.run();
    await cleanup();
  });
  afterAll(async () => {
    await cleanup();
    await closeDb();
  });

  describe('registration', () => {
    it('registers a student: ACTIVE, STUDENT role approved, bcrypt hash stored', async () => {
      const e = email('s');
      const res = await registerStudent(newAgent(), { email: e.toUpperCase() });
      expect(res.status).toBe(201);
      expect(res.body.data.user).toMatchObject({
        email: e,
        accountType: 'STUDENT',
        status: 'ACTIVE',
        requiresApproval: false,
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.headers['set-cookie']).toBeUndefined(); // registration does not log in
      const row = await db('users').where({ email: e }).first();
      expect(row.password_hash).toMatch(/^\$2[aby]\$/);
      expect(row.password_hash).not.toContain(PW);
      const roles = await db('user_roles').where({ user_id: row.user_id });
      expect(roles).toHaveLength(1);
      expect(roles[0].status).toBe('APPROVED');
    });

    it('rejects duplicate e-mail (case-insensitive) and duplicate roll number with 409', async () => {
      const a = newAgent();
      const e = email('dup');
      const r = roll();
      expect((await registerStudent(a, { email: e, rollNo: r })).status).toBe(201);
      const sameEmail = await registerStudent(a, { email: e.toUpperCase() });
      expect(sameEmail.status).toBe(409);
      expect(sameEmail.body.error.code).toBe('REGISTRATION_CONFLICT');
      const sameRoll = await registerStudent(a, { rollNo: r });
      expect(sameRoll.status).toBe(409);
      expect(sameRoll.body.error.code).toBe('REGISTRATION_CONFLICT');
      // identical message: does not reveal which field clashed
      expect(sameRoll.body.error.message).toBe(sameEmail.body.error.message);
    });

    it('rejects a batch that does not exist with 422', async () => {
      const res = await registerStudent(newAgent(), { batchNo: 999 });
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('BATCH_NOT_FOUND');
    });

    it('registers faculty as PENDING with PENDING role rows and no approved roles ("Both" = 2 rows)', async () => {
      const a = newAgent();
      const e = email('f');
      const res = await registerFaculty(a, { email: e, facultyRole: 'BOTH' });
      expect(res.status).toBe(201);
      expect(res.body.data.user).toMatchObject({ status: 'PENDING', requiresApproval: true });
      const user = await db('users').where({ email: e }).first();
      const rows = await db('user_roles as ur')
        .join('roles as r', 'r.role_id', 'ur.role_id')
        .where('ur.user_id', user.user_id)
        .select('r.code', 'ur.status');
      expect(rows.map((r) => r.code).sort()).toEqual(['EXAMINER', 'SUPERVISOR']);
      expect(rows.every((r) => r.status === 'PENDING')).toBe(true);
    });

    it('registers an Admin request as PENDING without any privileges', async () => {
      const a = newAgent();
      const e = email('adminreq');
      const res = await a.post('/auth/register', {
        accountType: 'ADMIN',
        email: e,
        password: PW,
        fullName: 'Wannabe Admin',
        office: 'IIT Office',
        justification: 'I administer the SPL course',
      });
      expect(res.status).toBe(201);
      expect(res.body.data.user.status).toBe('PENDING');
      expect((await a.post('/auth/login', { email: e, password: PW })).status).toBe(200);
      const me = await a.get('/me');
      expect(me.body.data.user.permissions).toEqual([]);
      expect(me.body.data.user.roles).toEqual([]);
      expect(me.body.data.user.pendingRoles).toEqual(['ADMIN']);
      expect((await a.get('/admin/users')).status).toBe(403);
    });
  });

  describe('login, /me and logout', () => {
    it('logs a student in with an HTTP-only cookie, serves /me, then logout ends the session', async () => {
      const a = newAgent();
      const e = email('s');
      await registerStudent(a, { email: e });
      const login = await a.post('/auth/login', { email: e, password: PW });
      expect(login.status).toBe(200);
      const cookie = login.headers['set-cookie'].join(';');
      expect(cookie).toMatch(/spl\.sid=/);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
      expect(cookie).not.toMatch(/Secure/i); // Secure is enabled in production only
      expect(login.body.data.user.roles).toEqual(['STUDENT']);
      expect(login.body.data.user.passwordHash).toBeUndefined();

      const me = await a.get('/me');
      expect(me.status).toBe(200);
      expect(me.body.data.user.email).toBe(e);
      expect(me.body.data.user.permissions).toContain('team.manage');

      const out = await a.post('/auth/logout', {});
      expect(out.status).toBe(200);
      expect(out.body.data.loggedOut).toBe(true);
      expect((await a.get('/me')).status).toBe(401);
      expect((await a.post('/auth/logout', {})).status).toBe(200); // idempotent
    });

    it('gives the same generic 401 for a wrong password and an unknown e-mail', async () => {
      const a = newAgent();
      const e = email('s');
      await registerStudent(a, { email: e });
      const wrong = await a.post('/auth/login', { email: e, password: 'Wrong-pass99' });
      const unknown = await a.post('/auth/login', { email: email('none'), password: PW });
      for (const res of [wrong, unknown]) {
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
        expect(res.headers['set-cookie']).toBeUndefined();
      }
      expect(wrong.body.error.message).toBe(unknown.body.error.message);
    });

    it('issues a fresh session id on every login (no session fixation)', async () => {
      const e = email('s');
      await registerStudent(newAgent(), { email: e });
      const first = await request(app)
        .post('/api/v1/auth/login')
        .set(CSRF)
        .send({ email: e, password: PW });
      const second = await request(app)
        .post('/api/v1/auth/login')
        .set(CSRF)
        .send({ email: e, password: PW });
      expect(first.headers['set-cookie'][0].split(';')[0]).not.toBe(
        second.headers['set-cookie'][0].split(';')[0],
      );
    });

    it('stores sessions server-side; the cookie holds no user data', async () => {
      const a = newAgent();
      const e = email('s');
      await registerStudent(a, { email: e });
      const login = await a.post('/auth/login', { email: e, password: PW });
      const cookieValue = decodeURIComponent(login.headers['set-cookie'][0].split(';')[0]);
      expect(cookieValue).not.toContain(e);
      const user = await db('users').where({ email: e }).first();
      expect(await db('sessions').where({ user_id: user.user_id })).toHaveLength(1);
      await a.post('/auth/logout', {});
      expect(await db('sessions').where({ user_id: user.user_id })).toHaveLength(0);
    });

    it('lets a PENDING faculty log in but grants no privileges and blocks protected routes', async () => {
      const a = newAgent();
      const e = email('f');
      await registerFaculty(a, { email: e });
      expect((await a.post('/auth/login', { email: e, password: PW })).status).toBe(200);
      const me = await a.get('/me');
      expect(me.body.data.user).toMatchObject({
        status: 'PENDING',
        roles: [],
        permissions: [],
      });
      expect(me.body.data.user.pendingRoles.sort()).toEqual(['EXAMINER', 'SUPERVISOR']);
      const admin = await a.get('/admin/users');
      expect(admin.status).toBe(403);
      expect(admin.body.error.code).toBe('ACCOUNT_PENDING');
      expect((await a.get('/system/status')).status).toBe(403);
    });
  });

  describe('admin approval', () => {
    it('is denied to non-admins (student 403 FORBIDDEN) and anonymous users (401)', async () => {
      const a = newAgent();
      const e = email('s');
      await registerStudent(a, { email: e });
      await a.post('/auth/login', { email: e, password: PW });
      const res = await a.get('/admin/users');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect((await newAgent().get('/admin/users')).status).toBe(401);
      expect((await a.post('/admin/users/1/approve', {})).status).toBe(403);
    });

    it('lists pending requests and approves faculty with the requested roles', async () => {
      const { a: admin } = await loggedInAdmin();
      const fa = newAgent();
      const fe = email('f');
      const reg = await registerFaculty(fa, { email: fe, facultyRole: 'BOTH' });
      const id = reg.body.data.user.id;

      const list = await admin.get('/admin/users?status=PENDING&accountType=FACULTY&q=it-f');
      expect(list.status).toBe(200);
      expect(list.body.meta).toMatchObject({ page: 1 });
      const row = list.body.data.find((u) => u.id === id);
      expect(row.pendingRoles.sort()).toEqual(['EXAMINER', 'SUPERVISOR']);

      await fa.post('/auth/login', { email: fe, password: PW });
      const res = await admin.post(`/admin/users/${id}/approve`, {});
      expect(res.status).toBe(200);
      expect(res.body.data.user).toMatchObject({ status: 'ACTIVE' });
      expect(res.body.data.user.roles.sort()).toEqual(['EXAMINER', 'SUPERVISOR']);

      // The existing faculty session sees the new privileges immediately (read from DB per request).
      const me = await fa.get('/me');
      expect(me.body.data.user.status).toBe('ACTIVE');
      expect(me.body.data.user.permissions.length).toBeGreaterThan(0);
      expect((await fa.get('/admin/users')).status).toBe(403); // approved faculty are still not admins

      const audit = await db('audit_logs').where({
        action: 'admin.account_approved',
        entity_id: id,
      });
      expect(audit).toHaveLength(1);
    });

    it('lets the admin grant fewer roles than requested', async () => {
      const { a: admin } = await loggedInAdmin();
      const fe = email('f');
      const id = (await registerFaculty(newAgent(), { email: fe, facultyRole: 'BOTH' })).body.data
        .user.id;
      const res = await admin.post(`/admin/users/${id}/approve`, { roles: ['SUPERVISOR'] });
      expect(res.body.data.user.roles).toEqual(['SUPERVISOR']);
      const ex = await db('user_roles as ur')
        .join('roles as r', 'r.role_id', 'ur.role_id')
        .where({ 'ur.user_id': id, 'r.code': 'EXAMINER' })
        .first('ur.status');
      expect(ex.status).toBe('REJECTED');
    });

    it('approves an Admin request and the new Admin can then use admin routes', async () => {
      const { a: admin } = await loggedInAdmin();
      const na = newAgent();
      const ne = email('adminreq');
      const id = (
        await na.post('/auth/register', {
          accountType: 'ADMIN',
          email: ne,
          password: PW,
          fullName: 'New Admin',
          office: 'IIT',
          justification: 'Deputy coordinator of SPL',
        })
      ).body.data.user.id;
      await na.post('/auth/login', { email: ne, password: PW });
      expect((await na.get('/admin/users')).status).toBe(403);
      expect((await admin.post(`/admin/users/${id}/approve`, {})).status).toBe(200);
      expect((await na.get('/admin/users')).status).toBe(200);
    });

    it('rejects with a reason; the applicant sees it only after a correct password', async () => {
      const { a: admin } = await loggedInAdmin();
      const fe = email('f');
      const id = (await registerFaculty(newAgent(), { email: fe })).body.data.user.id;
      expect((await admin.post(`/admin/users/${id}/reject`, { reason: 'no' })).status).toBe(400);
      const res = await admin.post(`/admin/users/${id}/reject`, { reason: 'Not a faculty member' });
      expect(res.status).toBe(200);
      expect(res.body.data.user.status).toBe('REJECTED');
      const a = newAgent();
      const bad = await a.post('/auth/login', { email: fe, password: 'Wrong-pass99' });
      expect(bad.body.error.code).toBe('INVALID_CREDENTIALS');
      const login = await a.post('/auth/login', { email: fe, password: PW });
      expect(login.status).toBe(403);
      expect(login.body.error.code).toBe('ACCOUNT_REJECTED');
      expect(login.body.error.message).toContain('Not a faculty member');
      expect((await a.get('/me')).status).toBe(401);
    });

    it('cannot decide the same request twice, approve students, or approve unknown users', async () => {
      const { a: admin } = await loggedInAdmin();
      const id = (await registerFaculty(newAgent())).body.data.user.id;
      await admin.post(`/admin/users/${id}/approve`, {});
      const again = await admin.post(`/admin/users/${id}/approve`, {});
      expect(again.status).toBe(409);
      expect(again.body.error.code).toBe('ACCOUNT_NOT_PENDING');
      const sid = (await registerStudent(newAgent())).body.data.user.id;
      expect((await admin.post(`/admin/users/${sid}/approve`, {})).status).toBe(409);
      expect((await admin.post('/admin/users/99999999/approve', {})).status).toBe(404);
      expect((await admin.post(`/admin/users/${id}/approve`, { roles: ['ADMIN'] })).status).toBe(
        400,
      );
    });

    it('revokes access immediately: session ends, login blocked, self-revoke refused', async () => {
      const { a: admin, admin: adminRow } = await loggedInAdmin();
      const fa = newAgent();
      const fe = email('f');
      const id = (await registerFaculty(fa, { email: fe })).body.data.user.id;
      await admin.post(`/admin/users/${id}/approve`, {});
      await fa.post('/auth/login', { email: fe, password: PW });
      expect((await fa.get('/me')).status).toBe(200);

      const res = await admin.post(`/admin/users/${id}/revoke`, { reason: 'Left the institute' });
      expect(res.status).toBe(200);
      expect(res.body.data.user.status).toBe('SUSPENDED');
      expect(res.body.data.user.roles).toEqual([]);
      expect((await fa.get('/me')).status).toBe(401);
      const login = await newAgent().post('/auth/login', { email: fe, password: PW });
      expect(login.status).toBe(403);
      expect(login.body.error.code).toBe('ACCOUNT_SUSPENDED');

      const self = await admin.post(`/admin/users/${adminRow.id}/revoke`, {
        reason: 'testing self',
      });
      expect(self.status).toBe(422);
      expect(self.body.error.code).toBe('SELF_REVOKE_FORBIDDEN');
    });
  });

  describe('forgot / reset password', () => {
    const lastLink = () => outbox[outbox.length - 1];
    const tokenOf = (link) => new URL(link).searchParams.get('token');

    it('answers identically for known and unknown e-mails and mails a link only for real accounts', async () => {
      const a = newAgent();
      const e = email('s');
      await registerStudent(a, { email: e });
      const before = outbox.length;
      const known = await a.post('/auth/forgot-password', { email: e });
      const unknown = await a.post('/auth/forgot-password', { email: email('none') });
      expect(known.status).toBe(200);
      expect(unknown.status).toBe(200);
      expect(known.body).toEqual(unknown.body);
      expect(outbox.length).toBe(before + 1);
      expect(lastLink().to).toBe(e);
      expect(lastLink().link).toMatch(/\/reset-password\?token=/);
    });

    it('resets the password once; old password and old sessions stop working', async () => {
      const e = email('s');
      const a = newAgent();
      await registerStudent(a, { email: e });
      await a.post('/auth/login', { email: e, password: PW });
      await a.post('/auth/forgot-password', { email: e });
      const token = tokenOf(lastLink().link);

      const user = await db('users').where({ email: e }).first();
      const stored = await db('password_reset_tokens').where({ user_id: user.user_id }).first();
      expect(stored.token_hash).not.toBe(token); // only the hash is stored
      expect(stored.token_hash).toMatch(/^[0-9a-f]{64}$/);

      const weak = await a.post('/auth/reset-password', { token, password: 'weak' });
      expect(weak.status).toBe(400);

      const NEW = 'Brand-new-pass42';
      const ok = await a.post('/auth/reset-password', { token, password: NEW });
      expect(ok.status).toBe(200);
      expect((await a.get('/me')).status).toBe(401); // existing session was ended
      expect((await newAgent().post('/auth/login', { email: e, password: PW })).status).toBe(401);
      expect((await newAgent().post('/auth/login', { email: e, password: NEW })).status).toBe(200);

      const reuse = await a.post('/auth/reset-password', { token, password: 'Another-pass77' });
      expect(reuse.status).toBe(400);
      expect(reuse.body.error.code).toBe('INVALID_RESET_TOKEN');
    });

    it('rejects expired, unknown and superseded tokens', async () => {
      const e = email('s');
      const a = newAgent();
      await registerStudent(a, { email: e });

      await a.post('/auth/forgot-password', { email: e });
      const first = tokenOf(lastLink().link);
      await a.post('/auth/forgot-password', { email: e });
      const second = tokenOf(lastLink().link);
      const superseded = await a.post('/auth/reset-password', {
        token: first,
        password: 'Newpass-1234',
      });
      expect(superseded.body.error.code).toBe('INVALID_RESET_TOKEN');

      const user = await db('users').where({ email: e }).first();
      await db('password_reset_tokens')
        .where({ user_id: user.user_id })
        .whereNull('used_at')
        .update({ expires_at: new Date(Date.now() - 1000) });
      const expired = await a.post('/auth/reset-password', {
        token: second,
        password: 'Newpass-1234',
      });
      expect(expired.status).toBe(400);
      expect(expired.body.error.code).toBe('INVALID_RESET_TOKEN');

      const unknown = await a.post('/auth/reset-password', {
        token: 'x'.repeat(43),
        password: 'Newpass-1234',
      });
      expect(unknown.body.error.code).toBe('INVALID_RESET_TOKEN');
    });

    it('does not send reset links for rejected or suspended accounts', async () => {
      const { a: admin } = await loggedInAdmin();
      const fe = email('f');
      const id = (await registerFaculty(newAgent(), { email: fe })).body.data.user.id;
      await admin.post(`/admin/users/${id}/reject`, { reason: 'Not eligible here' });
      const before = outbox.length;
      expect((await newAgent().post('/auth/forgot-password', { email: fe })).status).toBe(200);
      expect(outbox.length).toBe(before);
    });
  });

  describe('first-Admin bootstrap', () => {
    it('refuses a second bootstrap unless explicitly allowed, and rejects weak input', async () => {
      await makeAdmin(); // guarantees an ACTIVE admin exists
      await expect(
        bootstrapAdmin({ email: email('boot'), name: 'Boot Admin', password: PW }),
      ).rejects.toThrow(/active Admin already exists/);
      await expect(
        bootstrapAdmin({ email: 'bad', name: 'B', password: 'weak' }, { allowAdditional: true }),
      ).rejects.toThrow(/Invalid input/);
    });

    it('creates an ACTIVE admin with an approved ADMIN role that can sign in', async () => {
      const e = email('boot');
      const created = await bootstrapAdmin(
        { email: e, name: 'Boot Admin', password: PW },
        { allowAdditional: true },
      );
      expect(created.email).toBe(e);
      const a = newAgent();
      expect((await a.post('/auth/login', { email: e, password: PW })).status).toBe(200);
      expect((await a.get('/admin/users')).status).toBe(200);
      await expect(
        bootstrapAdmin({ email: e, name: 'Boot Admin', password: PW }, { allowAdditional: true }),
      ).rejects.toThrow(/already exists/);
    });
  });
});
