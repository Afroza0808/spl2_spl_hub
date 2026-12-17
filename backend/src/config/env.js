const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');
const pkg = require('../../package.json');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DB_HOST: z.string().min(1).default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USER: z.string().min(1).default('root'),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z
    .string()
    .regex(/^[A-Za-z0-9_]+$/, 'DB_NAME may contain only letters, digits and underscores')
    .default('spl_hub'),
  // MySQL 8 uses caching_sha2_password; over a non-TLS local connection the client must be allowed
  // to fetch the server's public key. Default: allowed in development/test, off in production.
  DB_ALLOW_PUBLIC_KEY_RETRIEVAL: z.enum(['true', 'false']).optional(),
  DB_SSL: z.enum(['true', 'false']).default('false'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  // --- Phase 2: sessions, cookies, passwords, reset links, rate limits ---
  SESSION_SECRET: z.string().optional(),
  SESSION_TTL_HOURS: z.coerce.number().positive().default(8),
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  COOKIE_DOMAIN: z.string().optional(),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).optional(),
  APP_URL: z.string().url().default('http://localhost:5173'),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
  MAIL_TRANSPORT: z.enum(['console', 'none']).optional(),
  ALLOW_ADMIN_REGISTRATION_REQUESTS: z.enum(['true', 'false']).default('true'),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  AUTH_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  RATE_LIMIT_IN_TEST: z.enum(['true', 'false']).default('false'),
  BOOTSTRAP_ADMIN_EMAIL: z.string().optional(),
  BOOTSTRAP_ADMIN_NAME: z.string().optional(),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
}
const env = parsed.data;
const isProduction = env.NODE_ENV === 'production';
const isTest = env.NODE_ENV === 'test';

// Session secret: mandatory in production (>= 32 chars); a fixed, clearly-labelled dev value otherwise
// so that restarting nodemon does not sign everybody out.
const DEV_SESSION_SECRET = 'dev-only-session-secret-change-me-0123456789';
if (isProduction && (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32)) {
  throw new Error(
    'Invalid environment configuration:\n  - SESSION_SECRET: required in production, at least 32 characters (run: npm run secrets:generate)',
  );
}
if (env.SESSION_SECRET && env.SESSION_SECRET.length < 32) {
  throw new Error('Invalid environment configuration:\n  - SESSION_SECRET: at least 32 characters');
}
const cookieSecure = env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : isProduction;
if (env.COOKIE_SAME_SITE === 'none' && !cookieSecure) {
  throw new Error(
    'Invalid environment configuration:\n  - COOKIE_SAME_SITE=none requires COOKIE_SECURE=true',
  );
}

module.exports = Object.freeze({
  appName: 'spl-hub-backend',
  version: pkg.version,
  env: env.NODE_ENV,
  isProduction,
  isTest,
  port: env.PORT,
  corsOrigins: env.CORS_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  logLevel: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  db: Object.freeze({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    name: env.DB_NAME,
    // Extra mysql2 connection options shared by the app, knex CLI and db:create.
    options: Object.freeze({
      allowPublicKeyRetrieval: env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL
        ? env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true'
        : !isProduction,
      ...(env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: true } } : {}),
    }),
  }),
  auth: Object.freeze({
    sessionSecret: env.SESSION_SECRET || DEV_SESSION_SECRET,
    sessionCookieName: 'spl.sid',
    sessionTtlMs: Math.round(env.SESSION_TTL_HOURS * 3600 * 1000),
    cookieSecure,
    cookieSameSite: env.COOKIE_SAME_SITE,
    cookieDomain: env.COOKIE_DOMAIN || undefined,
    bcryptRounds: env.BCRYPT_ROUNDS ?? (isTest ? 4 : 12),
    appUrl: env.APP_URL.replace(/\/$/, ''),
    passwordResetTtlMs: env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000,
    mailTransport: env.MAIL_TRANSPORT || (isProduction ? 'none' : 'console'),
    allowAdminRegistrationRequests: env.ALLOW_ADMIN_REGISTRATION_REQUESTS === 'true',
    rateLimitMax: env.AUTH_RATE_LIMIT_MAX,
    rateLimitWindowMs: env.AUTH_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
    rateLimitEnabled: !isTest || env.RATE_LIMIT_IN_TEST === 'true',
    bootstrapAdmin: Object.freeze({
      email: env.BOOTSTRAP_ADMIN_EMAIL,
      name: env.BOOTSTRAP_ADMIN_NAME,
      password: env.BOOTSTRAP_ADMIN_PASSWORD,
    }),
  }),
});
