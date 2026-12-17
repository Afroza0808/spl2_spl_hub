const session = require('express-session');

// express-session store backed by the MySQL `sessions` table through Knex.
// Dates are always passed as JS Dates (never SQL NOW()) so that reads and writes use the same
// UTC conversion regardless of the MySQL server time zone.
class KnexSessionStore extends session.Store {
  constructor({ db, ttlMs }) {
    super();
    this.db = db;
    this.ttlMs = ttlMs;
  }

  #expiry(sess) {
    return sess && sess.cookie && sess.cookie.expires
      ? new Date(sess.cookie.expires)
      : new Date(Date.now() + this.ttlMs);
  }

  get(sid, cb) {
    this.db('sessions')
      .where({ session_id: sid })
      .where('expires_at', '>', new Date())
      .first()
      .then((row) => cb(null, row ? JSON.parse(row.data) : null))
      .catch(cb);
  }

  set(sid, sess, cb) {
    const row = {
      session_id: sid,
      user_id: sess.userId || null,
      data: JSON.stringify(sess),
      expires_at: this.#expiry(sess),
    };
    this.db('sessions')
      .insert(row)
      .onConflict('session_id')
      .merge(['user_id', 'data', 'expires_at'])
      .then(() => cb && cb(null))
      .catch((err) => cb && cb(err));
  }

  touch(sid, sess, cb) {
    this.db('sessions')
      .where({ session_id: sid })
      .update({ expires_at: this.#expiry(sess) })
      .then(() => cb && cb(null))
      .catch((err) => cb && cb(err));
  }

  destroy(sid, cb) {
    this.db('sessions')
      .where({ session_id: sid })
      .del()
      .then(() => cb && cb(null))
      .catch((err) => cb && cb(err));
  }

  // End every session of a user (suspension, password reset).
  async destroyAllForUser(userId, executor = this.db) {
    return executor('sessions').where({ user_id: userId }).del();
  }

  // Housekeeping; called at startup and hourly by server.js.
  async purgeExpired() {
    return this.db('sessions').where('expires_at', '<', new Date()).del();
  }
}

module.exports = KnexSessionStore;
