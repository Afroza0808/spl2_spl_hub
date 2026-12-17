const request = require('supertest');

jest.mock('../src/config/db', () => ({
  db: jest.fn(),
  pingDb: jest.fn(),
  closeDb: jest.fn(),
}));
jest.mock('../src/modules/system/system.service', () => ({
  getStatus: jest.fn(),
}));

// /system/status is Admin-only since Phase 2; authentication itself is covered in auth.*.test.js.
jest.mock('../src/middleware/authenticate', () => {
  const pass = (req, _res, next) => {
    req.user = { id: 1, permissions: ['account.approve'] };
    next();
  };
  pass.allowInactive = pass;
  return pass;
});

const { pingDb } = require('../src/config/db');
const { getStatus } = require('../src/modules/system/system.service');
const app = require('../src/app');

describe('GET /health', () => {
  it('returns 200 and database "up" when MySQL is reachable', async () => {
    pingDb.mockResolvedValueOnce();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.checks.database).toBe('up');
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('returns 503 and "degraded" when MySQL is unreachable', async () => {
    pingDb.mockRejectedValueOnce(new Error('connect ECONNREFUSED'));
    const res = await request(app).get('/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.checks.database).toBe('down');
  });
});

describe('GET /api/v1/system/status', () => {
  it('wraps the result in the { data } envelope', async () => {
    getStatus.mockResolvedValueOnce({ name: 'SPL Hub', database: { connected: true } });
    const res = await request(app).get('/api/v1/system/status');
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('SPL Hub');
    expect(getStatus).toHaveBeenLastCalledWith({ includeCounts: true });
  });

  it('validates query parameters with the standard error shape', async () => {
    const res = await request(app).get('/api/v1/system/status?includeCounts=maybe');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0]).toMatchObject({ in: 'query', path: 'includeCounts' });
  });
});

describe('error handling', () => {
  it('returns ROUTE_NOT_FOUND for unknown routes', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
    expect(res.body.error.requestId).toBeTruthy();
  });

  it('returns INVALID_JSON for malformed JSON bodies', async () => {
    const res = await request(app)
      .post('/api/v1/anything')
      .set('Content-Type', 'application/json')
      .send('{ not json');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('turns unexpected failures into a safe 500 without a stack trace', async () => {
    getStatus.mockRejectedValueOnce(new Error('boom'));
    const res = await request(app).get('/api/v1/system/status');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\.js/);
  });
});
