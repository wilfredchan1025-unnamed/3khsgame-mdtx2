'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const { URL } = require('url');

const config = require('./config');
const { createDatabase, initDatabase } = require('./db');
const auth = require('./auth');
const economy = require('./economy');

const ROOT_DIR = path.resolve(__dirname, '..');
const ALLOWED_STATIC_DIRS = new Set(['css', 'js', 'assets']);
const MAX_BODY_BYTES = 64 * 1024;

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
});

function setSecurityHeaders(res, isApi) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  if (isApi) {
    res.setHeader('Cache-Control', 'no-store');
  }
}

function sendJson(res, status, payload, extraHeaders = {}) {
  setSecurityHeaders(res, true);
  const body = JSON.stringify(payload);
  res.writeHead(status, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  }, extraHeaders));
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    let aborted = false;

    req.on('data', chunk => {
      if (aborted) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        aborted = true;
        const err = new Error('請求內容過大');
        err.status = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          const err = new Error('JSON 格式須為物件');
          err.status = 400;
          reject(err);
          return;
        }
        resolve(parsed);
      } catch (_) {
        const err = new Error('無效的 JSON 格式');
        err.status = 400;
        reject(err);
      }
    });

    req.on('error', err => {
      if (!aborted) reject(err);
    });
  });
}

function createRateLimiter(maxPerWindow = 120, windowMs = 60 * 1000) {
  const buckets = new Map();
  return function isAllowed(ip) {
    const now = Date.now();
    const key = ip || 'unknown';
    let entry = buckets.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }
    entry.count += 1;
    if (buckets.size > 5000) {
      for (const [k, v] of buckets.entries()) {
        if (now >= v.resetAt) buckets.delete(k);
      }
    }
    return entry.count <= maxPerWindow;
  };
}

function resolveSafeStaticPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (_) {
    return { status: 400 };
  }
  if (decoded.includes('\0') || decoded.includes('\\')) {
    return { status: 403 };
  }
  const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  if (!rel || rel.includes('..')) {
    return { status: 403 };
  }

  const parts = rel.split('/');
  if (rel !== 'index.html' && !ALLOWED_STATIC_DIRS.has(parts[0])) {
    return { status: 403 };
  }

  const fullPath = path.resolve(ROOT_DIR, rel);
  if (fullPath !== ROOT_DIR && !fullPath.startsWith(ROOT_DIR + path.sep)) {
    return { status: 403 };
  }
  return { status: 200, fullPath };
}

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { ok: false, error: '不支援的請求方法' });
    return;
  }

  const resolved = resolveSafeStaticPath(pathname);
  if (resolved.status !== 200) {
    setSecurityHeaders(res, false);
    res.writeHead(resolved.status, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(resolved.status === 403 ? 'Forbidden' : 'Bad Request');
    return;
  }

  fs.stat(resolved.fullPath, (err, st) => {
    if (err || !st.isFile()) {
      setSecurityHeaders(res, false);
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(resolved.fullPath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    setSecurityHeaders(res, false);
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': st.size
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(resolved.fullPath).pipe(res);
  });
}

function isHttpsRequest(req, trustProxy) {
  if (config.COOKIE_SECURE) return true;
  if (req && req.socket && req.socket.encrypted) return true;
  if (trustProxy && req && req.headers) {
    const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
    if (proto.split(',')[0].trim() === 'https') return true;
  }
  return false;
}

function getClientIp(req, trustProxy) {
  if (trustProxy && req && req.headers && req.headers['x-forwarded-for']) {
    const first = String(req.headers['x-forwarded-for']).split(',')[0].trim();
    if (first) return first;
  }
  return (req && req.socket && req.socket.remoteAddress) || 'unknown';
}

function applyCorsHeaders(req, res, corsOrigins) {
  if (!Array.isArray(corsOrigins) || corsOrigins.length === 0) return { allowed: false, crossOrigin: false };
  const origin = req && req.headers && req.headers.origin;
  if (!origin || typeof origin !== 'string') return { allowed: false, crossOrigin: false };
  const normalized = origin.trim().replace(/\/+$/, '');
  if (!corsOrigins.includes(normalized)) return { allowed: false, crossOrigin: false };

  res.setHeader('Access-Control-Allow-Origin', normalized);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Origin');

  const host = req.headers.host || '';
  const sameHost = host && (normalized === `http://${host}` || normalized === `https://${host}`);
  return { allowed: true, crossOrigin: !sameHost };
}

function createApp(options = {}) {
  const dbPath = options.dbPath || config.DB_PATH;
  const tursoUrl = options.tursoUrl !== undefined
    ? options.tursoUrl
    : (options.dbPath ? '' : config.TURSO_DATABASE_URL);
  const tursoAuthToken = options.tursoAuthToken !== undefined
    ? options.tursoAuthToken
    : (options.dbPath ? '' : config.TURSO_AUTH_TOKEN);

  const db = createDatabase({ dbPath, tursoUrl, tursoAuthToken });
  const ready = initDatabase(db);
  const trustProxy = typeof options.trustProxy === 'boolean' ? options.trustProxy : config.TRUST_PROXY;
  const corsOrigins = Array.isArray(options.corsOrigins) ? options.corsOrigins : config.CORS_ORIGINS;
  const checkRate = options.disableRateLimit ? () => true : createRateLimiter(120, 60 * 1000);
  const authOptions = options.scryptOptions ? { scryptOptions: options.scryptOptions } : undefined;
  const economyOptions = {
    minMatchDurationMs: typeof options.minMatchDurationMs === 'number'
      ? options.minMatchDurationMs
      : config.MIN_MATCH_DURATION_MS
  };

  async function handleApi(req, res, parsedUrl) {
    await ready;
    const pathname = parsedUrl.pathname;
    const method = req.method || 'GET';
    const corsInfo = applyCorsHeaders(req, res, corsOrigins);

    if (method === 'OPTIONS') {
      setSecurityHeaders(res, true);
      res.writeHead(corsInfo.allowed ? 204 : 403);
      res.end();
      return;
    }

    const cookieOpts = {
      secure: isHttpsRequest(req, trustProxy),
      sameSite: corsInfo.crossOrigin ? 'None' : 'Lax'
    };

    if (method === 'POST' && !checkRate(getClientIp(req, trustProxy))) {
      return sendJson(res, 429, { ok: false, error: '請求過於頻繁，請稍後再試' });
    }

    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, db: db.kind, time: Date.now() });
    }

    if (method === 'GET' && pathname === '/api/auth/me') {
      const user = await auth.getSessionUser(db, req);
      return sendJson(res, 200, { ok: true, authenticated: Boolean(user), user });
    }

    if (method === 'POST' && pathname === '/api/auth/register') {
      const body = await readJsonBody(req);
      const r = await auth.registerUser(db, body.username, body.password, authOptions);
      if (!r.ok) return sendJson(res, r.status, { ok: false, error: r.error });
      let migration = null;
      if (body && body.localEnvelope) {
        migration = await economy.importLocalProfile(db, r.user.id, body.localEnvelope);
      }
      const profile = await economy.getFullProfile(db, r.user.id);
      return sendJson(res, 201, { ok: true, user: r.user, profile, migration }, {
        'Set-Cookie': auth.buildSessionCookie(r.token, cookieOpts)
      });
    }

    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJsonBody(req);
      const r = await auth.loginUser(db, body.username, body.password, authOptions);
      if (!r.ok) return sendJson(res, r.status, { ok: false, error: r.error });
      const profile = await economy.getFullProfile(db, r.user.id);
      return sendJson(res, 200, { ok: true, user: r.user, profile }, {
        'Set-Cookie': auth.buildSessionCookie(r.token, cookieOpts)
      });
    }

    if (method === 'POST' && pathname === '/api/auth/guest') {
      const body = await readJsonBody(req);
      const r = await auth.createGuestUser(db);
      let migration = null;
      if (body && body.localEnvelope) {
        migration = await economy.importLocalProfile(db, r.user.id, body.localEnvelope);
      }
      const profile = await economy.getFullProfile(db, r.user.id);
      return sendJson(res, 201, { ok: true, user: r.user, profile, migration }, {
        'Set-Cookie': auth.buildSessionCookie(r.token, cookieOpts)
      });
    }

    if (method === 'POST' && pathname === '/api/auth/logout') {
      await auth.destroySession(db, req);
      return sendJson(res, 200, { ok: true }, {
        'Set-Cookie': auth.buildClearCookie(cookieOpts)
      });
    }

    // 以下端點均需登入驗證
    const user = await auth.getSessionUser(db, req);
    if (!user) {
      return sendJson(res, 401, { ok: false, error: '請先登入帳號' });
    }

    if (method === 'POST' && pathname === '/api/auth/upgrade') {
      const body = await readJsonBody(req);
      const r = await auth.upgradeGuestUser(db, user.id, body.username, body.password, authOptions);
      if (!r.ok) return sendJson(res, r.status, { ok: false, error: r.error });
      const profile = await economy.getFullProfile(db, user.id);
      return sendJson(res, 200, { ok: true, user: r.user, profile });
    }

    if (method === 'GET' && pathname === '/api/profile') {
      const profile = await economy.getFullProfile(db, user.id);
      return sendJson(res, 200, { ok: true, profile });
    }

    if (method === 'GET' && pathname === '/api/profile/ledger') {
      const limit = parsedUrl.searchParams.get('limit') || '30';
      const ledger = await economy.getCoinLedger(db, user.id, limit);
      return sendJson(res, 200, { ok: true, ledger });
    }

    if (method === 'POST' && pathname === '/api/profile/equip') {
      const body = await readJsonBody(req);
      const r = await economy.equipCosmetic(db, user.id, body);
      if (!r.ok) return sendJson(res, r.status, { ok: false, error: r.error });
      return sendJson(res, 200, { ok: true, profile: r.profile });
    }

    if (method === 'POST' && pathname === '/api/wallet/daily-bonus') {
      const r = await economy.claimDailyBonus(db, user.id);
      if (!r.ok) return sendJson(res, r.status, { ok: false, error: r.error });
      return sendJson(res, 200, r);
    }

    if (method === 'POST' && pathname === '/api/wallet/one-time-bonus') {
      const r = await economy.claimOneTimeBonus(db, user.id);
      if (!r.ok) return sendJson(res, r.status, { ok: false, error: r.error });
      return sendJson(res, 200, r);
    }

    if (method === 'POST' && pathname === '/api/shop/buy') {
      const body = await readJsonBody(req);
      const r = await economy.buyShopItem(db, user.id, body.itemId);
      if (!r.ok) return sendJson(res, r.status, { ok: false, error: r.error });
      return sendJson(res, 200, {
        ok: true,
        item: r.item,
        pricePaid: r.pricePaid,
        coinsLeft: r.coinsLeft,
        profile: r.profile
      });
    }

    if (method === 'POST' && pathname === '/api/matches/start') {
      const body = await readJsonBody(req);
      const r = await economy.startMatchSession(db, user.id, body);
      return sendJson(res, 200, r);
    }

    if (method === 'POST' && pathname === '/api/matches/finish') {
      const body = await readJsonBody(req);
      const r = await economy.finishMatchSession(db, user.id, body, economyOptions);
      if (!r.ok) return sendJson(res, r.status, { ok: false, error: r.error });
      return sendJson(res, 200, r);
    }

    if (method === 'POST' && pathname === '/api/campaign/start') {
      const body = await readJsonBody(req);
      const r = await economy.startCampaignSession(db, user.id, body);
      return sendJson(res, 200, r);
    }

    if (method === 'POST' && pathname === '/api/campaign/finish') {
      const body = await readJsonBody(req);
      const r = await economy.finishCampaignSession(db, user.id, body);
      if (!r.ok) return sendJson(res, r.status, { ok: false, error: r.error });
      return sendJson(res, 200, r);
    }

    if (method === 'POST' && pathname === '/api/achievements/unlock-hidden') {
      const body = await readJsonBody(req);
      const r = await economy.unlockHiddenAchievements(db, user.id, body && body.achievementIds);
      if (!r.ok) return sendJson(res, r.status || 400, { ok: false, error: r.error || '成就同步失敗' });
      return sendJson(res, 200, r);
    }

    return sendJson(res, 404, { ok: false, error: '找不到對應的 API 路徑' });
  }

  const server = http.createServer((req, res) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    } catch (_) {
      return sendJson(res, 400, { ok: false, error: '無效的請求網址' });
    }

    if (parsedUrl.pathname.startsWith('/api/')) {
      handleApi(req, res, parsedUrl).catch(err => {
        const status = (err && err.status) || 500;
        const msg = status >= 500 ? '伺服器內部錯誤' : (err.message || '請求格式錯誤');
        if (status >= 500) console.error('[API Error]', err);
        if (!res.headersSent) {
          sendJson(res, status, { ok: false, error: msg });
        }
      });
      return;
    }

    serveStatic(req, res, parsedUrl.pathname);
  });

  function close() {
    return new Promise(resolve => {
      if (typeof server.closeAllConnections === 'function') {
        server.closeAllConnections();
      }
      if (!server.listening) {
        try { db.close(); } catch (_) {}
        resolve();
        return;
      }
      server.close(() => {
        try { db.close(); } catch (_) {}
        resolve();
      });
    });
  }

  return { server, db, ready, close };
}

if (require.main === module) {
  const { server, db, ready, close } = createApp();
  ready.then(() => {
    server.listen(config.PORT, config.HOST, () => {
      console.log(`《三國·謀定天下》後端伺服器已啟動：http://${config.HOST}:${config.PORT}`);
      console.log(db.isRemote
        ? `資料庫模式：Turso 雲端永久資料庫 (${config.TURSO_DATABASE_URL})`
        : `資料庫路徑：${config.DB_PATH}`
      );
    });
  }).catch(err => {
    console.error('資料庫初始化失敗，伺服器無法啟動：', err);
    process.exit(1);
  });

  let shuttingDown = false;
  const handleShutdown = (sig) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`收到 ${sig} 訊號，正在安全關閉伺服器與資料庫…`);
    close().then(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
}

module.exports = {
  createApp
};
