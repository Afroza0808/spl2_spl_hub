// Auth tests that need no database: guards, validation, CSRF header, password policy,
// token helpers, permission middleware and rate limiting.
const express = require('express');
const request = require('supertest');
const app = require('../src/app');
const csrfGuard = require('../src/middleware/csrfGuard');
const requirePermission = require('../src/middleware/requirePermission');
const { createLimiter } = require('../src/middleware/rateLimit');
const { errorHandler } = require('../src/middleware/errorHandler');
const { passwordSchema, hashPassword, verifyPassword } = require('../src/shared/security/password');
const { generateToken, hashToken } = require('../src/shared/security/tokens');
const { closeDb } = require('../src/config/db');

const CSRF = { 'X-Requested-With': 'spl-hub' };
const validStudent = {
  accountType: 'STUDENT',
  email: 'a@example.test',
  password: 'Passw0rd123',
  fullName: 'Student One',
  rollNo: '1234',
  batchNo: 16,
};

afterAll(() => closeDb());

describe('route guards (no session)', () => {
  it.each(['/api/v1/me', '/api/v1/system/status', '/api/v1/admin/users'])(
    'GET %s returns 401 UNAUTHENTICATED',
    async (path) => {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
      expect(res.headers['set-cookie']).toBeUndefined(); // no session cookie for anonymous users
    },
  );
});

describe('CSRF header', () => {
  it('rejects state-changing requests without X-Requested-With', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.co', password: 'x' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
  });

  it('lets safe methods through and accepts the header', () => {
    const next = jest.fn();
    csrfGuard({ method: 'GET', get: () => undefined }, {}, next);
    csrfGuard({ method: 'POST', get: () => 'spl-hub' }, {}, next);
    expect(next).toHaveBeenNthCalledWith(1);
    expect(next).toHaveBeenNthCalledWith(2);
  });
});

describe('POST /auth/register validation', () => {
  const post = (body) => request(app).post('/api/v1/auth/register').set(CSRF).send(body);

  it('rejects an unknown account type (no SUPERVISOR/EXAMINER/anything-else registration)', async () => {
    const res = await post({ ...validStudent, accountType: 'SUPERVISOR' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects privilege-carrying fields (roles, accountStatus, isAdmin)', async () => {
    for (const extra of [{ roles: ['ADMIN'] }, { accountStatus: 'ACTIVE' }, { isAdmin: true }]) {
      const res = await post({ ...validStudent, ...extra });
      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body.error.details)).toMatch(/Unrecognized key/);
    }
  });

  it('enforces the password policy', async () => {
    for (const password of ['short1', 'longenoughbutnodigits', '1234567890123']) {
      const res = await post({ ...validStudent, password });
      expect(res.status).toBe(400);
      expect(res.body.error.details.some((d) => d.path === 'password')).toBe(true);
    }
  });

  it('validates student, faculty and admin specific fields', async () => {
    let res = await post({ ...validStudent, rollNo: 'abc', batchNo: undefined });
    expect(res.body.error.details.map((d) => d.path)).toEqual(
      expect.arrayContaining(['rollNo', 'batchNo']),
    );
    res = await post({
      accountType: 'FACULTY',
      email: 'f@example.test',
      password: 'Passw0rd123',
      fullName: 'Faculty',
      facultyRole: 'ADMIN',
      designation: 'Professor',
    });
    expect(res.body.error.details.map((d) => d.path)).toContain('facultyRole');
    res = await post({
      accountType: 'ADMIN',
      email: 'x@example.test',
      password: 'Passw0rd123',
      fullName: 'Admin',
    });
    expect(res.body.error.details.map((d) => d.path)).toEqual(
      expect.arrayContaining(['office', 'justification']),
    );
  });

  it('rejects malformed email', async () => {
    const res = await post({ ...validStudent, email: 'not-an-email' });
    expect(res.status).toBe(400);
  });
});

describe('other auth endpoint validation', () => {
  it('login requires email and password', async () => {
    const res = await request(app).post('/api/v1/auth/login').set(CSRF).send({ email: 'x' });
    expect(res.status).toBe(400);
  });
  it('forgot-password requires a valid email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .set(CSRF)
      .send({ email: 'x' });
    expect(res.status).toBe(400);
  });
  it('reset-password requires a token and a policy-compliant password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .set(CSRF)
      .send({ token: 'short', password: 'weak' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.path)).toEqual(
      expect.arrayContaining(['token', 'password']),
    );
  });
});

describe('password hashing (bcrypt)', () => {
  it('hashes with bcrypt, never stores plaintext, and verifies', async () => {
    const hash = await hashPassword('Passw0rd123');
    expect(hash).toMatch(/^\$2[aby]\$\d{2}\$/);
    expect(hash).not.toContain('Passw0rd123');
    expect(await verifyPassword('Passw0rd123', hash)).toBe(true);
    expect(await verifyPassword('Wrong-pass1', hash)).toBe(false);
    expect(await verifyPassword('Passw0rd123', undefined)).toBe(false); // unknown user path
  });
  it('accepts a compliant password and rejects 73+ characters', () => {
    expect(passwordSchema.safeParse('Passw0rd123').success).toBe(true);
    expect(passwordSchema.safeParse(`a1${'x'.repeat(71)}`).success).toBe(false);
  });
});

describe('reset tokens', () => {
  it('are random, URL-safe, and stored only as SHA-256 hashes', () => {
    const a = generateToken();
    expect(a).not.toBe(generateToken());
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).not.toContain(a);
  });
});

describe('requirePermission', () => {
  it('denies by default, allows granted permissions, 401 without a user', () => {
    const next = jest.fn();
    requirePermission('account.approve')({}, {}, next);
    expect(next.mock.calls[0][0].statusCode).toBe(401);
    requirePermission('account.approve')({ user: { permissions: [] } }, {}, next);
    expect(next.mock.calls[1][0].statusCode).toBe(403);
    requirePermission('account.approve')({ user: { permissions: ['account.approve'] } }, {}, next);
    expect(next.mock.calls[2][0]).toBeUndefined();
    requirePermission('a', 'b')({ user: { permissions: ['b'] } }, {}, next);
    expect(next.mock.calls[3][0]).toBeUndefined();
  });
});

describe('rate limiting', () => {
  it('returns 429 TOO_MANY_REQUESTS in the standard envelope after the limit', async () => {
    const tiny = express();
    tiny.post('/x', createLimiter({ max: 2, windowMs: 60000, enabled: true }), (_q, r) =>
      r.json({}),
    );
    tiny.use(errorHandler);
    await request(tiny).post('/x');
    await request(tiny).post('/x');
    const res = await request(tiny).post('/x');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});
