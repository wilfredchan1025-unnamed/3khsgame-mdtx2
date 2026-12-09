'use strict';

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    password_salt TEXT,
    is_guest INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)',
  `CREATE TABLE IF NOT EXISTS wallets (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    coins INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0),
    total_earned INTEGER NOT NULL DEFAULT 0 CHECK (total_earned >= 0),
    total_spent INTEGER NOT NULL DEFAULT 0 CHECK (total_spent >= 0),
    win_streak INTEGER NOT NULL DEFAULT 0,
    daily_date TEXT NOT NULL DEFAULT '',
    daily_first_win_claimed INTEGER NOT NULL DEFAULT 0,
    daily_matches_today INTEGER NOT NULL DEFAULT 0,
    daily_three_claimed INTEGER NOT NULL DEFAULT 0,
    daily_bonus_date TEXT NOT NULL DEFAULT '',
    daily_bonus_claims INTEGER NOT NULL DEFAULT 0,
    one_time_bonus_claimed INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS user_stats (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    total_matches INTEGER NOT NULL DEFAULT 0,
    total_wins INTEGER NOT NULL DEFAULT 0,
    max_turn_damage_ever INTEGER NOT NULL DEFAULT 0,
    total_comebacks INTEGER NOT NULL DEFAULT 0,
    total_burn_kills INTEGER NOT NULL DEFAULT 0,
    win_shu INTEGER NOT NULL DEFAULT 0,
    win_wei INTEGER NOT NULL DEFAULT 0,
    win_wu INTEGER NOT NULL DEFAULT 0,
    win_qun INTEGER NOT NULL DEFAULT 0,
    campaign_normal INTEGER NOT NULL DEFAULT 0,
    campaign_hard INTEGER NOT NULL DEFAULT 0,
    campaign_overtime10 INTEGER NOT NULL DEFAULT 0,
    campaign_factions_json TEXT NOT NULL DEFAULT '[]',
    overtime_stamps_json TEXT NOT NULL DEFAULT '[]',
    last_overtime_route_id TEXT NOT NULL DEFAULT '',
    unlocked_stamps_json TEXT NOT NULL DEFAULT '[]',
    equipped_card_back TEXT NOT NULL DEFAULT 'default',
    equipped_frame TEXT NOT NULL DEFAULT 'default',
    equipped_board_skin TEXT NOT NULL DEFAULT 'default',
    equipped_title TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS user_cosmetics (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    cosmetic_id TEXT NOT NULL,
    unlocked_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, category, cosmetic_id)
  )`,
  `CREATE TABLE IF NOT EXISTS user_achievements (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    achievement_id TEXT NOT NULL,
    unlocked_at TEXT NOT NULL,
    PRIMARY KEY (user_id, achievement_id)
  )`,
  `CREATE TABLE IF NOT EXISTS coin_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    delta INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    reason TEXT NOT NULL,
    ref_id TEXT UNIQUE,
    meta_json TEXT,
    created_at INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_coin_ledger_user ON coin_ledger(user_id, id DESC)',
  `CREATE TABLE IF NOT EXISTS shop_purchases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id TEXT NOT NULL,
    price_paid INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_shop_purchases_user ON shop_purchases(user_id, id ASC)',
  `CREATE TABLE IF NOT EXISTS match_sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode TEXT NOT NULL,
    p0_faction TEXT NOT NULL,
    p1_faction TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    winner TEXT,
    earned_coins INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS campaign_sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode TEXT NOT NULL,
    faction TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    victory INTEGER,
    cleared_stages INTEGER NOT NULL DEFAULT 0,
    earned_coins INTEGER NOT NULL DEFAULT 0
  )`
];

function createLocalSqliteAdapter(dbPath) {
  const isMemory = dbPath === ':memory:';
  if (!isMemory) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const raw = new DatabaseSync(dbPath);
  if (!isMemory) {
    try {
      raw.exec('PRAGMA journal_mode = WAL;');
    } catch (_) {}
  }
  raw.exec('PRAGMA foreign_keys = ON;');
  raw.exec('PRAGMA busy_timeout = 5000;');

  let txTail = Promise.resolve();

  const runner = {
    async get(sql, ...params) {
      const row = raw.prepare(sql).get(...params);
      return row ? Object.assign({}, row) : undefined;
    },
    async all(sql, ...params) {
      return raw.prepare(sql).all(...params).map(r => Object.assign({}, r));
    },
    async run(sql, ...params) {
      const info = raw.prepare(sql).run(...params);
      return {
        changes: Number(info.changes || 0),
        lastInsertRowid: info.lastInsertRowid !== undefined ? Number(info.lastInsertRowid) : 0
      };
    }
  };

  return {
    kind: 'sqlite',
    isRemote: false,
    raw,
    get: runner.get,
    all: runner.all,
    run: runner.run,
    async execStatements(stmts) {
      for (const s of stmts) {
        raw.exec(s);
      }
    },
    transaction(fn) {
      const runTx = async () => {
        raw.exec('BEGIN IMMEDIATE');
        try {
          const result = await fn(runner);
          raw.exec('COMMIT');
          return result;
        } catch (err) {
          try {
            raw.exec('ROLLBACK');
          } catch (_) {}
          throw err;
        }
      };
      const next = txTail.then(runTx, runTx);
      txTail = next.catch(() => {});
      return next;
    },
    close() {
      try {
        raw.close();
      } catch (_) {}
    }
  };
}

function encodeArg(val) {
  if (val === null || val === undefined) return { type: 'null' };
  if (typeof val === 'boolean') return { type: 'integer', value: val ? '1' : '0' };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { type: 'null' };
    if (Number.isInteger(val)) return { type: 'integer', value: String(val) };
    return { type: 'float', value: val };
  }
  if (Buffer.isBuffer(val) || val instanceof Uint8Array) {
    return { type: 'blob', base64: Buffer.from(val).toString('base64') };
  }
  return { type: 'text', value: String(val) };
}

function decodeValue(cell) {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer') return Number(cell.value);
  if (cell.type === 'float') return Number(cell.value);
  if (cell.type === 'blob') return Buffer.from(cell.base64 || '', 'base64');
  if (cell.type === 'text') return String(cell.value);
  return cell.value !== undefined ? cell.value : null;
}

function decodeRows(result) {
  const cols = Array.isArray(result && result.cols) ? result.cols : [];
  const rows = Array.isArray(result && result.rows) ? result.rows : [];
  return rows.map(row => {
    const obj = {};
    for (let i = 0; i < cols.length; i++) {
      const colName = cols[i] && cols[i].name ? cols[i].name : `col_${i}`;
      obj[colName] = decodeValue(row[i]);
    }
    return obj;
  });
}

function createTursoHttpAdapter(tursoUrl, authToken) {
  const baseUrl = String(tursoUrl || '')
    .trim()
    .replace(/^libsql:\/\//i, 'https://')
    .replace(/\/+$/, '');

  async function postPipeline(requests, baton = null, targetBaseUrl = baseUrl) {
    const resp = await fetch(`${targetBaseUrl}/v2/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ baton, requests })
    });

    const text = await resp.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch (_) {
      json = null;
    }

    if (!resp.ok || !json || !Array.isArray(json.results)) {
      const msg = (json && json.error) || text || `Turso HTTP ${resp.status}`;
      const err = new Error(String(msg));
      err.status = resp.status;
      throw err;
    }

    for (const item of json.results) {
      if (item && item.type === 'error') {
        const msg = (item.error && item.error.message) || 'Turso SQL 執行錯誤';
        const err = new Error(msg);
        if (item.error && item.error.code) err.code = item.error.code;
        throw err;
      }
    }

    return json;
  }

  function makeExecutor(getBaton, setBaton, getUrl, setUrl, autoClose) {
    async function execSingle(sql, params) {
      const requests = [
        {
          type: 'execute',
          stmt: {
            sql,
            args: params.map(encodeArg)
          }
        }
      ];
      if (autoClose) requests.push({ type: 'close' });

      const json = await postPipeline(requests, getBaton(), getUrl());
      if (!autoClose) {
        if (json.baton !== undefined) setBaton(json.baton);
        if (json.base_url) setUrl(String(json.base_url).replace(/\/+$/, ''));
      }
      const res = json.results[0] && json.results[0].response && json.results[0].response.result;
      return res || { cols: [], rows: [], affected_row_count: 0, last_insert_rowid: null };
    }

    return {
      async get(sql, ...params) {
        const res = await execSingle(sql, params);
        const rows = decodeRows(res);
        return rows[0];
      },
      async all(sql, ...params) {
        const res = await execSingle(sql, params);
        return decodeRows(res);
      },
      async run(sql, ...params) {
        const res = await execSingle(sql, params);
        return {
          changes: Number(res.affected_row_count || 0),
          lastInsertRowid: res.last_insert_rowid !== null && res.last_insert_rowid !== undefined
            ? Number(res.last_insert_rowid)
            : 0
        };
      }
    };
  }

  const stateless = makeExecutor(
    () => null,
    () => {},
    () => baseUrl,
    () => {},
    true
  );

  let txTail = Promise.resolve();

  return {
    kind: 'turso',
    isRemote: true,
    get: stateless.get,
    all: stateless.all,
    run: stateless.run,
    async execStatements(stmts) {
      const requests = stmts.map(sql => ({
        type: 'execute',
        stmt: { sql, args: [] }
      }));
      requests.push({ type: 'close' });
      await postPipeline(requests, null, baseUrl);
    },
    transaction(fn) {
      const runTx = async () => {
        let baton = null;
        let stickyUrl = baseUrl;

        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const beginJson = await postPipeline(
              [{ type: 'execute', stmt: { sql: 'BEGIN IMMEDIATE', args: [] } }],
              null,
              baseUrl
            );
            baton = beginJson.baton || null;
            if (beginJson.base_url) {
              stickyUrl = String(beginJson.base_url).replace(/\/+$/, '');
            }
            break;
          } catch (err) {
            const msg = String((err && err.message) || '');
            const isBusy = msg.includes('BUSY') || msg.includes('locked');
            if (!isBusy || attempt === 3) throw err;
            await new Promise(r => setTimeout(r, 30 * attempt));
          }
        }

        const tx = makeExecutor(
          () => baton,
          (b) => { baton = b; },
          () => stickyUrl,
          (u) => { stickyUrl = u; },
          false
        );

        try {
          const result = await fn(tx);
          await postPipeline(
            [{ type: 'execute', stmt: { sql: 'COMMIT', args: [] } }, { type: 'close' }],
            baton,
            stickyUrl
          );
          return result;
        } catch (err) {
          try {
            await postPipeline(
              [{ type: 'execute', stmt: { sql: 'ROLLBACK', args: [] } }, { type: 'close' }],
              baton,
              stickyUrl
            );
          } catch (_) {}
          throw err;
        }
      };

      const next = txTail.then(runTx, runTx);
      txTail = next.catch(() => {});
      return next;
    },
    close() {}
  };
}

function createDatabase({ dbPath, tursoUrl, tursoAuthToken } = {}) {
  if (tursoUrl && tursoAuthToken) {
    return createTursoHttpAdapter(tursoUrl, tursoAuthToken);
  }
  return createLocalSqliteAdapter(dbPath);
}

async function ensureColumn(db, table, col, ddl) {
  const cols = await db.all(`PRAGMA table_info(${table})`);
  if (!cols.some(c => c.name === col)) {
    await db.run(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}

async function initDatabase(db) {
  await db.execStatements(['PRAGMA foreign_keys = ON', ...SCHEMA_STATEMENTS]);
  await ensureColumn(db, 'wallets', 'daily_bonus_date', "daily_bonus_date TEXT NOT NULL DEFAULT ''");
  await ensureColumn(db, 'wallets', 'daily_bonus_claims', 'daily_bonus_claims INTEGER NOT NULL DEFAULT 0');
  await ensureColumn(db, 'wallets', 'one_time_bonus_claimed', 'one_time_bonus_claimed INTEGER NOT NULL DEFAULT 0');
  await ensureColumn(db, 'user_stats', 'campaign_overtime10', 'campaign_overtime10 INTEGER NOT NULL DEFAULT 0');
  await ensureColumn(db, 'user_stats', 'overtime_stamps_json', "overtime_stamps_json TEXT NOT NULL DEFAULT '[]'");
  await ensureColumn(db, 'user_stats', 'last_overtime_route_id', "last_overtime_route_id TEXT NOT NULL DEFAULT ''");
  await ensureColumn(db, 'user_stats', 'unlocked_stamps_json', "unlocked_stamps_json TEXT NOT NULL DEFAULT '[]'");
  return db;
}

function withTransaction(db, fn) {
  return db.transaction(fn);
}

module.exports = {
  SCHEMA_STATEMENTS,
  createDatabase,
  initDatabase,
  withTransaction
};
