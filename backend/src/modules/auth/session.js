const session = require('express-session');
const config = require('../../config/env');
const { db } = require('../../config/db');
const KnexSessionStore = require('./sessionStore');

const store = new KnexSessionStore({ db, ttlMs: config.auth.sessionTtlMs });

// Server-side session; the browser only holds an opaque, signed, HTTP-only cookie.
const sessionMiddleware = session({
  name: config.auth.sessionCookieName,
  secret: config.auth.sessionSecret,
  store,
  resave: false,
  saveUninitialized: false, // no cookie is issued until someone logs in
  rolling: true, // idle timeout: every request extends the session
  cookie: {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    domain: config.auth.cookieDomain,
    path: '/',
    maxAge: config.auth.sessionTtlMs,
  },
});

const clearCookieOptions = {
  httpOnly: true,
  secure: config.auth.cookieSecure,
  sameSite: config.auth.cookieSameSite,
  domain: config.auth.cookieDomain,
  path: '/',
};

module.exports = { sessionMiddleware, sessionStore: store, clearCookieOptions };
