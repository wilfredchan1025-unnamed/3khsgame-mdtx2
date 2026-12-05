'use strict';

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  password_salt TEXT,
  is_guest INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS wallets (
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
  daily_bonus_claims INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_stats (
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
  campaign_factions_json TEXT NOT NULL DEFAULT '[]',
  equipped_card_back TEXT NOT NULL DEFAULT 'default',
  equipped_frame TEXT NOT NULL DEFAULT 'default',
  equipped_board_skin TEXT NOT NULL DEFAULT 'default',
  equipped_title TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS user_cosmetics (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  cosmetic_id TEXT NOT NULL,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, category, cosmetic_id)
);

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL,
  unlocked_at TEXT NOT NULL,
  PRIMARY KEY (user_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS coin_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reason TEXT NOT NULL,
  ref_id TEXT UNIQUE,
  meta_json TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_coin_ledger_user ON coin_ledger(user_id, id DESC);

CREATE TABLE IF NOT EXISTS shop_purchases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  price_paid INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shop_purchases_user ON shop_purchases(user_id, id ASC);

CREATE TABLE IF NOT EXISTS match_sessions (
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
);

CREATE TABLE IF NOT EXISTS campaign_sessions (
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
);
`;

function ensureColumn(db, table, col, ddl) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some(c => c.name === col)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}

function openDatabase(dbPath) {
  const isMemory = dbPath === ':memory:';
  if (!isMemory) {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  if (!isMemory) {
    try {
      db.exec('PRAGMA journal_mode = WAL;');
    } catch (_) {}
  }
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA_SQL);
  ensureColumn(db, 'wallets', 'daily_bonus_date', "daily_bonus_date TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'wallets', 'daily_bonus_claims', 'daily_bonus_claims INTEGER NOT NULL DEFAULT 0');
  return db;
}

function withTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch (_) {}
    throw err;
  }
}

module.exports = {
  openDatabase,
  withTransaction
};
