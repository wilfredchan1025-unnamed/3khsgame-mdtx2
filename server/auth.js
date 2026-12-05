'use strict';

const crypto = require('crypto');
const { COOKIE_NAME, SESSION_TTL_MS } = require('./config');
const { withTransaction } = require('./db');

const USERNAME_RE = /^[\u4e00-\u9fff\u3400-\u4dbfA-Za-z0-9_-]{2,20}$/;

function validateUsername(raw) {
  if (typeof raw !== 'string') return { ok: false, error: '請輸入帳號名稱' };
  const name = raw.trim();
  if (name.length < 2 || name.length > 20) {
    return { ok: false, error: '帳號名稱須為 2 至 20 個字元' };
  }
  if (!USERNAME_RE.test(name)) {
    return { ok: false, error: '帳號名稱僅限中英文、數字、底線與減號' };
  }
  return { ok: true, value: name };
}

function validatePassword(raw) {
  if (typeof raw !== 'string') return { ok: false, error: '請輸入密碼' };
  if (raw.length < 6 || raw.length > 64) {
    return { ok: false, error: '密碼長度須為 6 至 64 個字元' };
  }
  return { ok: true, value: raw };
}

function hashPassword(password, scryptOptions) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = (scryptOptions
    ? crypto.scryptSync(password, salt, 64, scryptOptions)
    : crypto.scryptSync(password, salt, 64)
  ).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash, scryptOptions) {
  if (!salt || !expectedHash) return false;
  const actualBuf = scryptOptions
    ? crypto.scryptSync(password, salt, 64, scryptOptions)
    : crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function createSessionRecord(dbOrTx, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  await dbOrTx.run(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    tokenHash,
    userId,
    expiresAt,
    now
  );
  return { token, expiresAt };
}

async function initUserRecords(dbOrTx, userId) {
  const now = Date.now();
  await dbOrTx.run('INSERT INTO wallets (user_id) VALUES (?)', userId);
  await dbOrTx.run('INSERT INTO user_stats (user_id) VALUES (?)', userId);
  const cosSql = 'INSERT OR IGNORE INTO user_cosmetics (user_id, category, cosmetic_id, unlocked_at) VALUES (?, ?, ?, ?)';
  await dbOrTx.run(cosSql, userId, 'CARD_BACK', 'default', now);
  await dbOrTx.run(cosSql, userId, 'UNIT_FRAME', 'default', now);
  await dbOrTx.run(cosSql, userId, 'BOARD_SKIN', 'default', now);
}

async function registerUser(db, rawUsername, rawPassword, options) {
  const uCheck = validateUsername(rawUsername);
  if (!uCheck.ok) return { ok: false, status: 400, error: uCheck.error };
  const pCheck = validatePassword(rawPassword);
  if (!pCheck.ok) return { ok: false, status: 400, error: pCheck.error };

  const username = uCheck.value;
  const existing = await db.get('SELECT id FROM users WHERE username = ?', username);
  if (existing) {
    return { ok: false, status: 409, error: '此帳號名稱已被使用' };
  }

  const { salt, hash } = hashPassword(pCheck.value, options && options.scryptOptions);
  const now = Date.now();

  try {
    return await withTransaction(db, async (tx) => {
      const info = await tx.run(
        'INSERT INTO users (username, password_hash, password_salt, is_guest, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)',
        username,
        hash,
        salt,
        now,
        now
      );
      const userId = Number(info.lastInsertRowid);
      await initUserRecords(tx, userId);
      const { token } = await createSessionRecord(tx, userId);
      return {
        ok: true,
        token,
        user: { id: userId, username, isGuest: false }
      };
    });
  } catch (err) {
    if (err && String(err.message).includes('UNIQUE')) {
      return { ok: false, status: 409, error: '此帳號名稱已被使用' };
    }
    throw err;
  }
}

async function loginUser(db, rawUsername, rawPassword, options) {
  if (typeof rawUsername !== 'string' || typeof rawPassword !== 'string') {
    return { ok: false, status: 400, error: '請輸入帳號與密碼' };
  }
  const username = rawUsername.trim();
  if (!username || !rawPassword) {
    return { ok: false, status: 400, error: '請輸入帳號與密碼' };
  }

  const row = await db.get(
    'SELECT id, username, password_hash, password_salt, is_guest FROM users WHERE username = ?',
    username
  );

  if (!row || !verifyPassword(rawPassword, row.password_salt, row.password_hash, options && options.scryptOptions)) {
    return { ok: false, status: 401, error: '帳號或密碼錯誤' };
  }

  const { token } = await createSessionRecord(db, row.id);
  return {
    ok: true,
    token,
    user: { id: row.id, username: row.username, isGuest: Boolean(row.is_guest) }
  };
}

async function createGuestUser(db) {
  const now = Date.now();
  return withTransaction(db, async (tx) => {
    let guestName = '';
    for (let i = 0; i < 8; i++) {
      const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
      const candidate = `訪客_${suffix}`;
      const dup = await tx.get('SELECT id FROM users WHERE username = ?', candidate);
      if (!dup) {
        guestName = candidate;
        break;
      }
    }
    if (!guestName) {
      guestName = `訪客_${now.toString(36).slice(-6).toUpperCase()}`;
    }
    const info = await tx.run(
      'INSERT INTO users (username, password_hash, password_salt, is_guest, created_at, updated_at) VALUES (?, NULL, NULL, 1, ?, ?)',
      guestName,
      now,
      now
    );
    const userId = Number(info.lastInsertRowid);
    await initUserRecords(tx, userId);
    const { token } = await createSessionRecord(tx, userId);
    return {
      ok: true,
      token,
      user: { id: userId, username: guestName, isGuest: true }
    };
  });
}

async function upgradeGuestUser(db, userId, rawUsername, rawPassword, options) {
  const uCheck = validateUsername(rawUsername);
  if (!uCheck.ok) return { ok: false, status: 400, error: uCheck.error };
  const pCheck = validatePassword(rawPassword);
  if (!pCheck.ok) return { ok: false, status: 400, error: pCheck.error };

  const current = await db.get('SELECT id, username, is_guest FROM users WHERE id = ?', userId);
  if (!current) return { ok: false, status: 404, error: '找不到使用者帳號' };
  if (!current.is_guest) return { ok: false, status: 400, error: '此帳號已經是正式帳號' };

  const username = uCheck.value;
  const conflict = await db.get('SELECT id FROM users WHERE username = ? AND id != ?', username, userId);
  if (conflict) return { ok: false, status: 409, error: '此帳號名稱已被使用' };

  const { salt, hash } = hashPassword(pCheck.value, options && options.scryptOptions);
  const now = Date.now();
  try {
    await db.run(
      'UPDATE users SET username = ?, password_hash = ?, password_salt = ?, is_guest = 0, updated_at = ? WHERE id = ?',
      username,
      hash,
      salt,
      now,
      userId
    );
    return {
      ok: true,
      user: { id: userId, username, isGuest: false }
    };
  } catch (err) {
    if (err && String(err.message).includes('UNIQUE')) {
      return { ok: false, status: 409, error: '此帳號名稱已被使用' };
    }
    throw err;
  }
}

function parseCookies(req) {
  const out = Object.create(null);
  const header = req && req.headers && req.headers.cookie;
  if (!header || typeof header !== 'string') return out;
  const parts = header.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch (_) {
      out[key] = val;
    }
  }
  return out;
}

async function getSessionUser(db, req) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token || typeof token !== 'string' || token.length < 16) return null;

  const tokenHash = hashToken(token);
  const now = Date.now();
  const row = await db.get(
    `SELECT u.id, u.username, u.is_guest, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    tokenHash
  );

  if (!row) return null;
  if (row.expires_at <= now) {
    await db.run('DELETE FROM sessions WHERE token_hash = ?', tokenHash);
    return null;
  }
  return {
    id: row.id,
    username: row.username,
    isGuest: Boolean(row.is_guest)
  };
}

async function destroySession(db, req) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token || typeof token !== 'string') return;
  await db.run('DELETE FROM sessions WHERE token_hash = ?', hashToken(token));
}

function buildSessionCookie(token, maxAgeOrOpts = {}) {
  const opts = (typeof maxAgeOrOpts === 'number')
    ? { maxAgeSec: maxAgeOrOpts }
    : (maxAgeOrOpts || {});
  const maxAge = typeof opts.maxAgeSec === 'number'
    ? Math.max(0, Math.floor(opts.maxAgeSec))
    : Math.floor(SESSION_TTL_MS / 1000);
  const sameSite = opts.sameSite === 'None' ? 'None' : 'Lax';
  const secure = Boolean(opts.secure) || sameSite === 'None';
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=${sameSite}; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

function buildClearCookie(opts = {}) {
  const sameSite = opts.sameSite === 'None' ? 'None' : 'Lax';
  const secure = Boolean(opts.secure) || sameSite === 'None';
  return `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=${sameSite}; Max-Age=0${secure ? '; Secure' : ''}`;
}

module.exports = {
  initUserRecords,
  registerUser,
  loginUser,
  createGuestUser,
  upgradeGuestUser,
  getSessionUser,
  destroySession,
  parseCookies,
  buildSessionCookie,
  buildClearCookie
};
