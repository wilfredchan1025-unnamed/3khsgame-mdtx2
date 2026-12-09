'use strict';

const crypto = require('crypto');
const {
  MIN_MATCH_DURATION_MS,
  VALID_FACTIONS,
  VALID_MATCH_MODES,
  VALID_CAMPAIGN_MODES,
  VALID_OVERTIME_ROUTES,
  VALID_OVERTIME_STAMPS,
  OVERTIME_ROUTE_TO_STAMP,
  STAGE_COIN_CURVE,
  DAILY_BONUS_COINS,
  ONE_TIME_BONUS_COINS,
  ONE_TIME_BONUS_ID,
  SHOP_CATALOG,
  ACHIEVEMENTS
} = require('./config');
const { withTransaction } = require('./db');

const ACHIEVEMENT_MAP = Object.freeze(
  ACHIEVEMENTS.reduce((acc, a) => {
    acc[a.id] = a;
    return acc;
  }, Object.create(null))
);

function getTodayStr() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function clampInt(val, min, max, fallback = min) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

const LOCAL_SIGN_SECRET = Buffer.from([
  0x53, 0x61, 0x6e, 0x67, 0x75, 0x6f, 0x5f, 0x33, 0x6b,
  0x4d, 0x44, 0x54, 0x58, 0x5f, 0x76, 0x34, 0x30, 0x21
]).toString('utf8') + '7c9a3f1b6e428d55';

function canonicalStringify(val) {
  if (val === null || typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(canonicalStringify).join(',') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalStringify(val[k])).join(',') + '}';
}

function verifyLocalProfileEnvelope(envelope) {
  if (!envelope || typeof envelope !== 'object') return false;
  if (Number(envelope.v) !== 3 || !envelope.data || typeof envelope.data !== 'object') return false;
  if (typeof envelope.sig !== 'string' || !/^[0-9a-f]{64}$/i.test(envelope.sig)) return false;
  const expected = crypto
    .createHash('sha256')
    .update(LOCAL_SIGN_SECRET + '::' + canonicalStringify(envelope.data) + '::3')
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(envelope.sig.toLowerCase(), 'hex'));
}

async function getOwnedCosmeticSets(dbOrTx, userId) {
  const rows = await dbOrTx.all('SELECT category, cosmetic_id FROM user_cosmetics WHERE user_id = ?', userId);
  const sets = {
    CARD_BACK: new Set(['default']),
    UNIT_FRAME: new Set(['default']),
    BOARD_SKIN: new Set(['default']),
    TITLE: new Set()
  };
  for (const r of rows) {
    if (sets[r.category]) {
      sets[r.category].add(r.cosmetic_id);
    }
  }
  return sets;
}

function isCosmeticOwnedInSets(sets, category, cosmeticId) {
  return Boolean(sets[category] && sets[category].has(cosmeticId));
}

function getDailyDeal(ownedSets, dateStr = getTodayStr()) {
  const eligible = SHOP_CATALOG.filter(
    item => item.dailyEligible && !isCosmeticOwnedInSets(ownedSets, item.category, item.cosmeticId)
  );
  if (eligible.length === 0) return null;
  const idx = hashStr(dateStr) % eligible.length;
  const item = eligible[idx];
  return {
    date: dateStr,
    item,
    discount: 0.8,
    salePrice: Math.round(item.price * 0.8)
  };
}

async function getFullProfile(dbOrTx, userId) {
  const wallet = await dbOrTx.get('SELECT * FROM wallets WHERE user_id = ?', userId);
  const stats = await dbOrTx.get('SELECT * FROM user_stats WHERE user_id = ?', userId);
  if (!wallet || !stats) return null;

  const cosRows = await dbOrTx.all(
    'SELECT category, cosmetic_id FROM user_cosmetics WHERE user_id = ? ORDER BY unlocked_at ASC',
    userId
  );
  const achRows = await dbOrTx.all(
    'SELECT achievement_id, unlocked_at FROM user_achievements WHERE user_id = ?',
    userId
  );
  const purRows = await dbOrTx.all(
    'SELECT item_id, price_paid, created_at FROM shop_purchases WHERE user_id = ? ORDER BY id ASC',
    userId
  );

  const cardBacks = new Set(['default']);
  const frames = new Set(['default']);
  const boardSkins = new Set(['default']);
  const titles = new Set();

  for (const r of cosRows) {
    if (r.category === 'CARD_BACK') cardBacks.add(r.cosmetic_id);
    else if (r.category === 'UNIT_FRAME') frames.add(r.cosmetic_id);
    else if (r.category === 'BOARD_SKIN') boardSkins.add(r.cosmetic_id);
    else if (r.category === 'TITLE') titles.add(r.cosmetic_id);
  }

  const achievements = {};
  for (const r of achRows) {
    achievements[r.achievement_id] = { unlockedAt: r.unlocked_at };
  }

  let factionsCleared = [];
  try {
    const parsed = JSON.parse(stats.campaign_factions_json || '[]');
    if (Array.isArray(parsed)) factionsCleared = parsed;
  } catch (_) {}

  let unlockedOvertimeStamps = [];
  try {
    const parsed = JSON.parse(stats.overtime_stamps_json || '[]');
    if (Array.isArray(parsed)) {
      unlockedOvertimeStamps = Array.from(new Set(parsed.filter(id => VALID_OVERTIME_STAMPS.includes(id))));
    }
  } catch (_) {}
  const canSelectOvertimeRoute = VALID_OVERTIME_STAMPS.every(id => unlockedOvertimeStamps.includes(id));

  let unlockedStamps = [];
  try {
    const parsed = JSON.parse(stats.unlocked_stamps_json || '[]');
    if (Array.isArray(parsed)) unlockedStamps = Array.from(new Set(parsed.filter(s => typeof s === 'string' && s)));
  } catch (_) {}
  for (const r of achRows) {
    const ach = ACHIEVEMENT_MAP[r.achievement_id];
    if (ach && ach.rewardType === 'stamp' && !unlockedStamps.includes(ach.rewardId)) {
      unlockedStamps.push(ach.rewardId);
    }
  }

  return {
    schemaVersion: 3,
    factionWins: {
      SHU: stats.win_shu,
      WEI: stats.win_wei,
      WU: stats.win_wu,
      QUN: stats.win_qun
    },
    campaignClears: {
      normal: stats.campaign_normal,
      hard: stats.campaign_hard,
      overtime10: stats.campaign_overtime10 || 0,
      factionsCleared,
      rewardedRunIds: []
    },
    expeditionUnlocks: {
      clearedMain7: (stats.campaign_hard || 0) > 0,
      clearedOvertime10: (stats.campaign_overtime10 || 0) > 0,
      legendaryStarterSeal: canSelectOvertimeRoute,
      unlockedOvertimeStamps,
      canSelectOvertimeRoute,
      lastOvertimeRouteId: stats.last_overtime_route_id || null
    },
    lifetime: {
      totalMatches: stats.total_matches,
      totalWins: stats.total_wins,
      maxTurnDamageEver: stats.max_turn_damage_ever,
      totalComebacks: stats.total_comebacks,
      totalBurnKills: stats.total_burn_kills
    },
    wallet: {
      coins: wallet.coins,
      totalEarned: wallet.total_earned,
      totalSpent: wallet.total_spent,
      winStreak: wallet.win_streak,
      dailyDate: wallet.daily_date,
      dailyFirstWinClaimed: Boolean(wallet.daily_first_win_claimed),
      dailyMatchesToday: wallet.daily_matches_today,
      dailyThreeClaimed: Boolean(wallet.daily_three_claimed),
      dailyBonusDate: wallet.daily_bonus_date || '',
      dailyBonusClaims: wallet.daily_bonus_claims || 0,
      oneTimeBonusClaimed: Boolean(wallet.one_time_bonus_claimed)
    },
    shop: {
      purchasedLog: purRows.map(r => ({
        itemId: r.item_id,
        pricePaid: r.price_paid,
        at: r.created_at
      }))
    },
    achievements,
    cosmetics: {
      unlockedCardBacks: Array.from(cardBacks),
      unlockedFrames: Array.from(frames),
      unlockedBoardSkins: Array.from(boardSkins),
      unlockedTitles: Array.from(titles),
      unlockedStamps,
      equippedCardBack: stats.equipped_card_back || 'default',
      equippedFrame: stats.equipped_frame || 'default',
      equippedBoardSkin: stats.equipped_board_skin || 'default',
      equippedTitle: stats.equipped_title || ''
    }
  };
}

async function buyShopItem(db, userId, itemId) {
  if (typeof itemId !== 'string' || !itemId) {
    return { ok: false, status: 400, error: '無效的商品編號' };
  }
  const item = SHOP_CATALOG.find(x => x.id === itemId);
  if (!item) {
    return { ok: false, status: 404, error: '找不到該商品' };
  }

  return withTransaction(db, async (tx) => {
    const ownedSets = await getOwnedCosmeticSets(tx, userId);
    if (isCosmeticOwnedInSets(ownedSets, item.category, item.cosmeticId)) {
      return { ok: false, status: 409, error: '已擁有此外觀' };
    }

    const deal = getDailyDeal(ownedSets, getTodayStr());
    const finalPrice = (deal && deal.item.id === item.id) ? deal.salePrice : item.price;

    const upd = await tx.run(
      'UPDATE wallets SET coins = coins - ?, total_spent = total_spent + ? WHERE user_id = ? AND coins >= ?',
      finalPrice,
      finalPrice,
      userId,
      finalPrice
    );

    if (upd.changes === 0) {
      return { ok: false, status: 400, error: `銅錢不足（需要 ${finalPrice} 銅錢）` };
    }

    const now = Date.now();
    const walletAfter = await tx.get('SELECT coins FROM wallets WHERE user_id = ?', userId);
    const coinsLeft = walletAfter ? walletAfter.coins : 0;

    await tx.run(
      'INSERT INTO user_cosmetics (user_id, category, cosmetic_id, unlocked_at) VALUES (?, ?, ?, ?)',
      userId,
      item.category,
      item.cosmeticId,
      now
    );

    await tx.run(
      'INSERT INTO shop_purchases (user_id, item_id, price_paid, created_at) VALUES (?, ?, ?, ?)',
      userId,
      item.id,
      finalPrice,
      now
    );

    await tx.run(
      'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      userId,
      -finalPrice,
      coinsLeft,
      'SHOP_BUY',
      `shop:${userId}:${item.id}`,
      JSON.stringify({ itemId: item.id, name: item.name }),
      now
    );

    const profile = await getFullProfile(tx, userId);
    return {
      ok: true,
      item,
      pricePaid: finalPrice,
      coinsLeft,
      profile
    };
  });
}

async function equipCosmetic(db, userId, { category, cosmeticId }) {
  const validCategories = ['CARD_BACK', 'UNIT_FRAME', 'BOARD_SKIN', 'TITLE'];
  if (!validCategories.includes(category) || typeof cosmeticId !== 'string') {
    return { ok: false, status: 400, error: '無效的外觀類別或編號' };
  }

  const isDefault = (category === 'TITLE' && cosmeticId === '') || (category !== 'TITLE' && cosmeticId === 'default');
  if (!isDefault) {
    const owned = await db.get(
      'SELECT 1 AS found FROM user_cosmetics WHERE user_id = ? AND category = ? AND cosmetic_id = ?',
      userId,
      category,
      cosmeticId
    );
    if (!owned) {
      return { ok: false, status: 403, error: '尚未擁有此外觀' };
    }
  }

  if (category === 'CARD_BACK') {
    await db.run('UPDATE user_stats SET equipped_card_back = ? WHERE user_id = ?', cosmeticId, userId);
  } else if (category === 'UNIT_FRAME') {
    await db.run('UPDATE user_stats SET equipped_frame = ? WHERE user_id = ?', cosmeticId, userId);
  } else if (category === 'BOARD_SKIN') {
    await db.run('UPDATE user_stats SET equipped_board_skin = ? WHERE user_id = ?', cosmeticId, userId);
  } else if (category === 'TITLE') {
    await db.run('UPDATE user_stats SET equipped_title = ? WHERE user_id = ?', cosmeticId, userId);
  }

  return { ok: true, profile: await getFullProfile(db, userId) };
}

async function unlockAchievementTx(tx, userId, achId, newlyUnlocked, nowMs) {
  const ach = ACHIEVEMENT_MAP[achId];
  if (!ach) return false;
  const existing = await tx.get(
    'SELECT 1 AS found FROM user_achievements WHERE user_id = ? AND achievement_id = ?',
    userId,
    achId
  );
  if (existing) return false;

  const isoNow = new Date(nowMs).toISOString();
  await tx.run(
    'INSERT INTO user_achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)',
    userId,
    achId,
    isoNow
  );

  let category = null;
  if (ach.rewardType === 'cardBack') category = 'CARD_BACK';
  else if (ach.rewardType === 'frame') category = 'UNIT_FRAME';
  else if (ach.rewardType === 'title') category = 'TITLE';

  if (category) {
    await tx.run(
      'INSERT OR IGNORE INTO user_cosmetics (user_id, category, cosmetic_id, unlocked_at) VALUES (?, ?, ?, ?)',
      userId,
      category,
      ach.rewardId,
      nowMs
    );

    if (category === 'TITLE') {
      await tx.run(
        "UPDATE user_stats SET equipped_title = ? WHERE user_id = ? AND (equipped_title IS NULL OR equipped_title = '')",
        ach.rewardId,
        userId
      );
    }
  } else if (ach.rewardType === 'stamp' && ach.rewardId) {
    const stRow = await tx.get('SELECT unlocked_stamps_json FROM user_stats WHERE user_id = ?', userId);
    let stamps = [];
    try {
      const parsed = JSON.parse((stRow && stRow.unlocked_stamps_json) || '[]');
      if (Array.isArray(parsed)) stamps = parsed;
    } catch (_) {}
    if (!stamps.includes(ach.rewardId)) {
      stamps.push(ach.rewardId);
      await tx.run('UPDATE user_stats SET unlocked_stamps_json = ? WHERE user_id = ?', JSON.stringify(stamps), userId);
    }
  }

  newlyUnlocked.push(ach);
  return true;
}

async function startMatchSession(db, userId, { mode = 'AI', p0Faction = 'SHU', p1Faction = 'WEI' } = {}) {
  const safeMode = VALID_MATCH_MODES.includes(mode) ? mode : 'AI';
  const safeP0 = VALID_FACTIONS.includes(p0Faction) ? p0Faction : 'SHU';
  const safeP1 = VALID_FACTIONS.includes(p1Faction) ? p1Faction : 'WEI';
  const matchId = 'match_' + crypto.randomBytes(8).toString('hex');
  const now = Date.now();

  await db.run(
    'INSERT INTO match_sessions (id, user_id, mode, p0_faction, p1_faction, status, started_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    matchId,
    userId,
    safeMode,
    safeP0,
    safeP1,
    'IN_PROGRESS',
    now
  );

  return { ok: true, matchId };
}

async function finishMatchSession(db, userId, payload = {}, options = {}) {
  const matchId = payload && payload.matchId;
  if (typeof matchId !== 'string' || !matchId) {
    return { ok: false, status: 400, error: '缺少對局編號 matchId' };
  }

  const minDurationMs = typeof options.minMatchDurationMs === 'number'
    ? Math.max(0, options.minMatchDurationMs)
    : MIN_MATCH_DURATION_MS;

  return withTransaction(db, async (tx) => {
    const session = await tx.get('SELECT * FROM match_sessions WHERE id = ? AND user_id = ?', matchId, userId);
    if (!session) {
      return { ok: false, status: 404, error: '找不到對應的對局紀錄' };
    }
    if (session.status !== 'IN_PROGRESS') {
      return { ok: false, status: 409, error: '此對局已結算過，不可重複領獎' };
    }

    const now = Date.now();
    const won = Boolean(payload.won);
    const isDraw = Boolean(payload.isDraw);
    const turnNumber = clampInt(payload.turnNumber, 1, 200, 1);
    const finalHp = clampInt(payload.finalHp, -50, 50, won ? 10 : 0);
    const maxTurnDamage = clampInt(payload.maxTurnDamage, 0, 200, 0);
    const maxTurnBurnKills = clampInt(payload.maxTurnBurnKills, 0, 15, 0);
    const comebacks = clampInt(payload.comebacks, 0, 10, 0);
    const minHp = clampInt(payload.minHp, -50, 50, 30);
    const triggeredDefenseLine = Boolean(payload.triggeredDefenseLine);
    const luanwuEmptyHandHit = Boolean(payload.luanwuEmptyHandHit);
    const taoyuanTrio = Boolean(payload.taoyuanTrio);

    const winnerTag = isDraw ? 'DRAW' : (won ? 'PLAYER' : 'OPPONENT');
    const durationOk = (now - session.started_at) >= minDurationMs;

    const mark = await tx.run(
      "UPDATE match_sessions SET status = 'FINISHED', finished_at = ?, winner = ? WHERE id = ? AND user_id = ? AND status = 'IN_PROGRESS'",
      now,
      winnerTag,
      matchId,
      userId
    );

    if (mark.changes === 0) {
      return { ok: false, status: 409, error: '此對局已結算過，不可重複領獎' };
    }

    const newlyUnlocked = [];
    let earnedCoins = 0;
    let warning = null;

    if (!durationOk) {
      warning = '對局時間過短，本次不予發放銅錢與戰績獎勵';
    } else {
      const stats = await tx.get('SELECT * FROM user_stats WHERE user_id = ?', userId);
      const nextMatches = stats.total_matches + 1;
      const nextWins = stats.total_wins + (won ? 1 : 0);
      const nextMaxTurnDmg = Math.max(stats.max_turn_damage_ever, maxTurnDamage);
      const nextComebacks = stats.total_comebacks + comebacks;
      const nextBurnKills = stats.total_burn_kills + maxTurnBurnKills;

      let winShu = stats.win_shu;
      let winWei = stats.win_wei;
      let winWu = stats.win_wu;
      let winQun = stats.win_qun;
      if (won) {
        if (session.p0_faction === 'SHU') winShu += 1;
        else if (session.p0_faction === 'WEI') winWei += 1;
        else if (session.p0_faction === 'WU') winWu += 1;
        else if (session.p0_faction === 'QUN') winQun += 1;
      }

      await tx.run(
        `UPDATE user_stats SET
          total_matches = ?, total_wins = ?, max_turn_damage_ever = ?,
          total_comebacks = ?, total_burn_kills = ?,
          win_shu = ?, win_wei = ?, win_wu = ?, win_qun = ?
         WHERE user_id = ?`,
        nextMatches,
        nextWins,
        nextMaxTurnDmg,
        nextComebacks,
        nextBurnKills,
        winShu,
        winWei,
        winWu,
        winQun,
        userId
      );

      // 成就判定
      if (maxTurnBurnKills >= 3) await unlockAchievementTx(tx, userId, 'burn_kill_3', newlyUnlocked, now);
      if (maxTurnDamage >= 20) await unlockAchievementTx(tx, userId, 'burst_20', newlyUnlocked, now);
      if (won && triggeredDefenseLine && minHp <= 10) await unlockAchievementTx(tx, userId, 'defense_comeback', newlyUnlocked, now);
      if (luanwuEmptyHandHit) await unlockAchievementTx(tx, userId, 'luanwu_empty', newlyUnlocked, now);
      if (taoyuanTrio) await unlockAchievementTx(tx, userId, 'taoyuan_trio', newlyUnlocked, now);
      if (won && finalHp >= (session.mode === 'CAMPAIGN' ? 25 : 20)) await unlockAchievementTx(tx, userId, 'clean_win_25', newlyUnlocked, now);

      if (winShu >= 5) await unlockAchievementTx(tx, userId, 'shu_5', newlyUnlocked, now);
      if (winWei >= 5) await unlockAchievementTx(tx, userId, 'wei_5', newlyUnlocked, now);
      if (winWu >= 5) await unlockAchievementTx(tx, userId, 'wu_5', newlyUnlocked, now);
      if (winQun >= 5) await unlockAchievementTx(tx, userId, 'qun_5', newlyUnlocked, now);
      if (winShu >= 3 && winWei >= 3 && winWu >= 3 && winQun >= 3) {
        await unlockAchievementTx(tx, userId, 'all_factions_3', newlyUnlocked, now);
      }
      if (nextMatches >= 30) await unlockAchievementTx(tx, userId, 'matches_30', newlyUnlocked, now);

      // 銅錢獎勵計算（伺服器權威）
      const wallet = await tx.get('SELECT * FROM wallets WHERE user_id = ?', userId);
      const today = getTodayStr();
      let dailyDate = wallet.daily_date;
      let dailyFirstWin = Boolean(wallet.daily_first_win_claimed);
      let dailyMatches = wallet.daily_matches_today;
      let dailyThree = Boolean(wallet.daily_three_claimed);
      let winStreak = wallet.win_streak;

      if (dailyDate !== today) {
        dailyDate = today;
        dailyFirstWin = false;
        dailyMatches = 0;
        dailyThree = false;
      }

      if (won) {
        winStreak += 1;
        const streakBonus = winStreak >= 2 ? Math.min(15, (winStreak - 1) * 5) : 0;
        earnedCoins += 30 + streakBonus;
        if (!dailyFirstWin) {
          dailyFirstWin = true;
          earnedCoins += 50;
        }
      } else {
        winStreak = 0;
        if (turnNumber >= 4) earnedCoins += 12;
      }

      dailyMatches += 1;
      if (dailyMatches >= 3 && !dailyThree) {
        dailyThree = true;
        earnedCoins += 30;
      }

      earnedCoins = clampInt(earnedCoins, 0, 125, 0);

      await tx.run(
        `UPDATE wallets SET
          coins = coins + ?, total_earned = total_earned + ?,
          win_streak = ?, daily_date = ?,
          daily_first_win_claimed = ?, daily_matches_today = ?, daily_three_claimed = ?
         WHERE user_id = ?`,
        earnedCoins,
        earnedCoins,
        winStreak,
        dailyDate,
        dailyFirstWin ? 1 : 0,
        dailyMatches,
        dailyThree ? 1 : 0,
        userId
      );

      await tx.run('UPDATE match_sessions SET earned_coins = ? WHERE id = ?', earnedCoins, matchId);

      if (earnedCoins > 0) {
        const wAfter = await tx.get('SELECT coins FROM wallets WHERE user_id = ?', userId);
        await tx.run(
          'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          userId,
          earnedCoins,
          wAfter.coins,
          won ? 'MATCH_WIN' : 'MATCH_PARTICIPATION',
          `match:${matchId}`,
          JSON.stringify({ mode: session.mode, faction: session.p0_faction, turnNumber }),
          now
        );
      }
    }

    return {
      ok: true,
      earnedCoins,
      newlyUnlocked,
      warning,
      profile: await getFullProfile(tx, userId)
    };
  });
}

async function startCampaignSession(db, userId, { mode = 'EXPEDITION', faction = 'SHU' } = {}) {
  const safeMode = VALID_CAMPAIGN_MODES.includes(mode) ? mode : 'EXPEDITION';
  const safeFaction = VALID_FACTIONS.includes(faction) ? faction : 'SHU';
  const runId = 'crun_' + crypto.randomBytes(8).toString('hex');
  const now = Date.now();

  await db.run(
    'INSERT INTO campaign_sessions (id, user_id, mode, faction, status, started_at) VALUES (?, ?, ?, ?, ?, ?)',
    runId,
    userId,
    safeMode,
    safeFaction,
    'IN_PROGRESS',
    now
  );

  return { ok: true, runId };
}

async function finishCampaignSession(db, userId, payload = {}) {
  const runId = payload && payload.runId;
  if (typeof runId !== 'string' || !runId) {
    return { ok: false, status: 400, error: '缺少北伐編號 runId' };
  }

  return withTransaction(db, async (tx) => {
    const session = await tx.get('SELECT * FROM campaign_sessions WHERE id = ? AND user_id = ?', runId, userId);
    if (!session) {
      return { ok: false, status: 404, error: '找不到對應的北伐紀錄' };
    }
    if (session.status !== 'IN_PROGRESS') {
      return { ok: false, status: 409, error: '此場北伐已結算過，不可重複領獎' };
    }

    const now = Date.now();
    const maxStages = session.mode === 'CRUSADE' ? 5 : 10;
    const cleared = clampInt(payload.clearedStages, 0, maxStages, 0);
    const overtimeDefeatProtection = Boolean(payload.overtimeDefeatProtection);
    const clearedMain7 = session.mode !== 'CRUSADE' && (Boolean(payload.clearedMain7) || cleared >= 7);
    const overtimeVictory = session.mode !== 'CRUSADE'
      && Boolean(payload.overtimeVictory || (payload.victory && cleared >= 10))
      && cleared >= 10
      && !overtimeDefeatProtection;
    const victory = session.mode === 'CRUSADE'
      ? (Boolean(payload.victory) && cleared >= 5)
      : ((Boolean(payload.victory) || clearedMain7) && cleared >= 7);
    const leftoverGold = clampInt(payload.leftoverGold, 0, 9999, 0);
    const relicCount = clampInt(payload.relicCount, 0, 10, 0);

    const mark = await tx.run(
      "UPDATE campaign_sessions SET status = 'FINISHED', finished_at = ?, victory = ?, cleared_stages = ? WHERE id = ? AND user_id = ? AND status = 'IN_PROGRESS'",
      now,
      victory ? 1 : 0,
      cleared,
      runId,
      userId
    );

    if (mark.changes === 0) {
      return { ok: false, status: 409, error: '此場北伐已結算過，不可重複領獎' };
    }

    let stageCoins = 0;
    for (let i = 0; i < cleared && i < STAGE_COIN_CURVE.length; i++) {
      stageCoins += STAGE_COIN_CURVE[i];
    }
    const clearBonus = victory ? (session.mode === 'CRUSADE' ? 40 : (overtimeVictory ? 160 : 80)) : 0;
    const leftoverBonus = Math.min(30, Math.floor(leftoverGold * 0.1));
    const multiplier = overtimeVictory ? 2 : 1;
    const settlementCoins = (stageCoins + clearBonus + leftoverBonus) * multiplier;

    const newlyUnlocked = [];
    if (victory || clearedMain7) {
      const stats = await tx.get(
        'SELECT campaign_normal, campaign_hard, campaign_overtime10, campaign_factions_json, overtime_stamps_json, last_overtime_route_id FROM user_stats WHERE user_id = ?',
        userId
      );
      let campNormal = stats.campaign_normal;
      let campHard = stats.campaign_hard;
      let campOver10 = stats.campaign_overtime10 || 0;
      let factionsCleared = [];
      try {
        const parsed = JSON.parse(stats.campaign_factions_json || '[]');
        if (Array.isArray(parsed)) factionsCleared = parsed;
      } catch (_) {}
      let overtimeStamps = [];
      try {
        const parsed = JSON.parse(stats.overtime_stamps_json || '[]');
        if (Array.isArray(parsed)) overtimeStamps = parsed.filter(id => VALID_OVERTIME_STAMPS.includes(id));
      } catch (_) {}
      let lastRouteId = stats.last_overtime_route_id || '';

      if (session.mode === 'CRUSADE') {
        campNormal += 1;
        await unlockAchievementTx(tx, userId, 'campaign_normal', newlyUnlocked, now);
      } else {
        campHard += 1;
        await unlockAchievementTx(tx, userId, 'campaign_hard', newlyUnlocked, now);
        await unlockAchievementTx(tx, userId, 'expedition_title_restore', newlyUnlocked, now);

        const reqRouteId = typeof payload.overtimeRouteId === 'string' && VALID_OVERTIME_ROUTES.includes(payload.overtimeRouteId)
          ? payload.overtimeRouteId
          : '';
        if (reqRouteId) {
          lastRouteId = reqRouteId;
        }
        if (overtimeVictory) {
          campOver10 += 1;
          const resolvedStamp = (reqRouteId && OVERTIME_ROUTE_TO_STAMP[reqRouteId])
            || (typeof payload.overtimeStampId === 'string' && VALID_OVERTIME_STAMPS.includes(payload.overtimeStampId) ? payload.overtimeStampId : '');
          if (resolvedStamp && !overtimeStamps.includes(resolvedStamp)) {
            overtimeStamps.push(resolvedStamp);
          }
          await unlockAchievementTx(tx, userId, 'expedition_clear_10', newlyUnlocked, now);
        }
      }

      if (VALID_FACTIONS.includes(session.faction) && !factionsCleared.includes(session.faction)) {
        factionsCleared.push(session.faction);
      }
      if (factionsCleared.length >= 4) {
        await unlockAchievementTx(tx, userId, 'campaign_all_4', newlyUnlocked, now);
      }
      if (relicCount >= 4) {
        await unlockAchievementTx(tx, userId, 'campaign_4_relics', newlyUnlocked, now);
      }

      await tx.run(
        `UPDATE user_stats SET
          campaign_normal = ?, campaign_hard = ?, campaign_overtime10 = ?,
          campaign_factions_json = ?, overtime_stamps_json = ?, last_overtime_route_id = ?
         WHERE user_id = ?`,
        campNormal,
        campHard,
        campOver10,
        JSON.stringify(factionsCleared),
        JSON.stringify(Array.from(new Set(overtimeStamps))),
        lastRouteId,
        userId
      );
    }

    const achCoins = newlyUnlocked.filter(a => !a.honorOnly).length * 100;
    const totalEarnedCoins = settlementCoins + achCoins;

    if (totalEarnedCoins > 0) {
      await tx.run(
        'UPDATE wallets SET coins = coins + ?, total_earned = total_earned + ? WHERE user_id = ?',
        totalEarnedCoins,
        totalEarnedCoins,
        userId
      );

      const wAfter = await tx.get('SELECT coins FROM wallets WHERE user_id = ?', userId);
      await tx.run(
        'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        userId,
        totalEarnedCoins,
        wAfter.coins,
        victory ? 'CAMPAIGN_VICTORY' : 'CAMPAIGN_SETTLEMENT',
        `campaign:${runId}`,
        JSON.stringify({ mode: session.mode, faction: session.faction, cleared, settlementCoins, achCoins }),
        now
      );
    }

    await tx.run('UPDATE campaign_sessions SET earned_coins = ? WHERE id = ?', totalEarnedCoins, runId);

    return {
      ok: true,
      overtimeVictory,
      multiplier,
      earnedCoins: totalEarnedCoins,
      settlementCoins,
      achCoins,
      newlyUnlocked,
      profile: await getFullProfile(tx, userId)
    };
  });
}

async function unlockHiddenAchievements(db, userId, achievementIds = []) {
  if (!Array.isArray(achievementIds) || achievementIds.length === 0) {
    return { ok: false, status: 400, error: '缺少隱藏成就編號' };
  }
  const uniqueValid = Array.from(new Set(
    achievementIds.filter(id => typeof id === 'string' && ACHIEVEMENT_MAP[id] && ACHIEVEMENT_MAP[id].honorOnly)
  ));
  if (uniqueValid.length === 0) {
    return { ok: false, status: 400, error: '無效的隱藏成就編號' };
  }

  return withTransaction(db, async (tx) => {
    const now = Date.now();
    const newlyUnlocked = [];
    for (const achId of uniqueValid) {
      await unlockAchievementTx(tx, userId, achId, newlyUnlocked, now);
    }
    return {
      ok: true,
      newlyUnlocked,
      profile: await getFullProfile(tx, userId)
    };
  });
}

async function claimDailyBonus(db, userId) {
  return withTransaction(db, async (tx) => {
    const today = getTodayStr();
    const upd = await tx.run(
      `UPDATE wallets
       SET coins = coins + ?, total_earned = total_earned + ?,
           daily_bonus_date = ?, daily_bonus_claims = daily_bonus_claims + 1
       WHERE user_id = ? AND daily_bonus_date != ?`,
      DAILY_BONUS_COINS,
      DAILY_BONUS_COINS,
      today,
      userId,
      today
    );

    if (upd.changes === 0) {
      return { ok: false, status: 409, error: '今日免費軍餉已領取，請明日再來！' };
    }

    const now = Date.now();
    const wAfter = await tx.get('SELECT coins FROM wallets WHERE user_id = ?', userId);
    const coinsNow = wAfter ? wAfter.coins : DAILY_BONUS_COINS;

    await tx.run(
      'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      userId,
      DAILY_BONUS_COINS,
      coinsNow,
      'DAILY_BONUS',
      `daily_bonus:${userId}:${today}`,
      JSON.stringify({ date: today }),
      now
    );

    return {
      ok: true,
      bonusCoins: DAILY_BONUS_COINS,
      coinsNow,
      profile: await getFullProfile(tx, userId)
    };
  });
}

async function claimOneTimeBonus(db, userId) {
  return withTransaction(db, async (tx) => {
    const upd = await tx.run(
      `UPDATE wallets
       SET coins = coins + ?, total_earned = total_earned + ?,
           one_time_bonus_claimed = 1
       WHERE user_id = ? AND one_time_bonus_claimed = 0`,
      ONE_TIME_BONUS_COINS,
      ONE_TIME_BONUS_COINS,
      userId
    );

    if (upd.changes === 0) {
      return { ok: false, status: 409, error: '一次性 500 銅錢福利已領取過！' };
    }

    const now = Date.now();
    const wAfter = await tx.get('SELECT coins FROM wallets WHERE user_id = ?', userId);
    const coinsNow = wAfter ? wAfter.coins : ONE_TIME_BONUS_COINS;

    await tx.run(
      'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      userId,
      ONE_TIME_BONUS_COINS,
      coinsNow,
      'ONE_TIME_BONUS',
      `one_time_bonus:${userId}`,
      JSON.stringify({ bonusId: ONE_TIME_BONUS_ID }),
      now
    );

    return {
      ok: true,
      bonusCoins: ONE_TIME_BONUS_COINS,
      coinsNow,
      profile: await getFullProfile(tx, userId)
    };
  });
}

async function getCoinLedger(db, userId, limit = 30) {
  const safeLimit = clampInt(limit, 1, 100, 30);
  const rows = await db.all(
    'SELECT id, delta, balance_after, reason, ref_id, meta_json, created_at FROM coin_ledger WHERE user_id = ? ORDER BY id DESC LIMIT ?',
    userId,
    safeLimit
  );
  return rows.map(r => ({
    id: r.id,
    delta: r.delta,
    balanceAfter: r.balance_after,
    reason: r.reason,
    refId: r.ref_id,
    meta: r.meta_json ? JSON.parse(r.meta_json) : null,
    createdAt: r.created_at
  }));
}

async function importLocalProfile(db, userId, localEnvelope) {
  if (!verifyLocalProfileEnvelope(localEnvelope)) {
    return { ok: false, imported: false, reason: 'invalid_signature' };
  }

  const data = localEnvelope.data;
  return withTransaction(db, async (tx) => {
    const alreadyMigrated = await tx.get(
      'SELECT 1 AS found FROM coin_ledger WHERE ref_id = ?',
      `migrate:${userId}`
    );
    if (alreadyMigrated) {
      return { ok: false, imported: false, reason: 'already_migrated' };
    }

    const wallet = await tx.get('SELECT * FROM wallets WHERE user_id = ?', userId);
    const stats = await tx.get('SELECT * FROM user_stats WHERE user_id = ?', userId);
    if (!wallet || !stats || stats.total_matches > 0 || wallet.total_earned > 0 || wallet.coins > 0) {
      return { ok: false, imported: false, reason: 'account_not_empty' };
    }

    const lt = data.lifetime || {};
    const fw = data.factionWins || {};
    const cc = data.campaignClears || {};
    const w = data.wallet || {};

    const totalMatches = clampInt(lt.totalMatches, 0, 5000, 0);
    const totalWins = clampInt(lt.totalWins, 0, totalMatches, 0);
    const maxTurnDamageEver = clampInt(lt.maxTurnDamageEver, 0, 200, 0);
    const totalComebacks = clampInt(lt.totalComebacks, 0, totalWins, 0);
    const totalBurnKills = clampInt(lt.totalBurnKills, 0, totalMatches * 10, 0);

    let winShu = clampInt(fw.SHU, 0, totalWins, 0);
    let winWei = clampInt(fw.WEI, 0, Math.max(0, totalWins - winShu), 0);
    let winWu = clampInt(fw.WU, 0, Math.max(0, totalWins - winShu - winWei), 0);
    let winQun = clampInt(fw.QUN, 0, Math.max(0, totalWins - winShu - winWei - winWu), 0);

    const campNormal = clampInt(cc.normal, 0, 500, 0);
    const campHard = clampInt(cc.hard, 0, 500, 0);
    const campOver10 = clampInt(cc.overtime10, 0, 500, 0);
    const rawFactions = Array.isArray(cc.factionsCleared) ? cc.factionsCleared : [];
    const factionsCleared = Array.from(new Set(rawFactions.filter(f => VALID_FACTIONS.includes(f))));

    const eu = data.expeditionUnlocks || {};
    const rawStamps = Array.isArray(eu.unlockedOvertimeStamps) ? eu.unlockedOvertimeStamps : [];
    const overtimeStamps = Array.from(new Set(rawStamps.filter(id => VALID_OVERTIME_STAMPS.includes(id))));
    const lastOvertimeRouteId = (typeof eu.lastOvertimeRouteId === 'string' && VALID_OVERTIME_ROUTES.includes(eu.lastOvertimeRouteId))
      ? eu.lastOvertimeRouteId
      : '';

    const validAchIds = Object.keys(data.achievements || {}).filter(id => Boolean(ACHIEVEMENT_MAP[id]));
    const coinAchCount = validAchIds.filter(id => !ACHIEVEMENT_MAP[id].honorOnly).length;
    const oneTimeBonusClaimed = Boolean(w.oneTimeBonusClaimed);
    const dailyBonusClaims = clampInt(w.dailyBonusClaims, 0, 3650, 0);

    const hasAnyProgress = totalMatches > 0 || campNormal > 0 || campHard > 0 || campOver10 > 0 || validAchIds.length > 0 || oneTimeBonusClaimed || dailyBonusClaims > 0;
    const rawCoins = clampInt(w.coins, 0, 15000, 0);
    if (!hasAnyProgress && rawCoins === 0) {
      return { ok: true, imported: false, reason: 'empty_local_profile' };
    }

    const maxLegitEarned = Math.min(
      30000,
      totalMatches * 125 +
        campNormal * 170 +
        campHard * 270 +
        campOver10 * 1200 +
        coinAchCount * 100 +
        Math.min(30, dailyBonusClaims) * DAILY_BONUS_COINS +
        (oneTimeBonusClaimed ? ONE_TIME_BONUS_COINS : 0) +
        300
    );
    const maxCap = hasAnyProgress ? Math.min(15000, maxLegitEarned) : 0;
    const importedCoins = clampInt(w.coins, 0, maxCap, 0);
    const importedTotalSpent = clampInt(w.totalSpent, 0, maxCap, 0);
    const importedTotalEarned = Math.max(
      importedCoins + importedTotalSpent,
      clampInt(w.totalEarned, 0, maxLegitEarned, 0)
    );

    const cos = data.cosmetics || {};
    const eqCb = typeof cos.equippedCardBack === 'string' ? cos.equippedCardBack : 'default';
    const eqFr = typeof cos.equippedFrame === 'string' ? cos.equippedFrame : 'default';
    const eqBg = typeof cos.equippedBoardSkin === 'string' ? cos.equippedBoardSkin : 'default';
    const eqTi = typeof cos.equippedTitle === 'string' ? cos.equippedTitle : '';

    await tx.run(
      `UPDATE user_stats SET
        total_matches = ?, total_wins = ?, max_turn_damage_ever = ?,
        total_comebacks = ?, total_burn_kills = ?,
        win_shu = ?, win_wei = ?, win_wu = ?, win_qun = ?,
        campaign_normal = ?, campaign_hard = ?, campaign_overtime10 = ?,
        campaign_factions_json = ?, overtime_stamps_json = ?, last_overtime_route_id = ?
       WHERE user_id = ?`,
      totalMatches,
      totalWins,
      maxTurnDamageEver,
      totalComebacks,
      totalBurnKills,
      winShu,
      winWei,
      winWu,
      winQun,
      campNormal,
      campHard,
      campOver10,
      JSON.stringify(factionsCleared),
      JSON.stringify(overtimeStamps),
      lastOvertimeRouteId,
      userId
    );

    await tx.run(
      `UPDATE wallets SET
        coins = ?, total_earned = ?, total_spent = ?,
        win_streak = ?, daily_bonus_claims = ?, one_time_bonus_claimed = ?
       WHERE user_id = ?`,
      importedCoins,
      importedTotalEarned,
      importedTotalSpent,
      clampInt(w.winStreak, 0, 100, 0),
      dailyBonusClaims,
      oneTimeBonusClaimed ? 1 : 0,
      userId
    );

    const now = Date.now();
    const unlockedAchList = [];
    for (const achId of validAchIds) {
      await unlockAchievementTx(tx, userId, achId, unlockedAchList, now);
    }

    // 匯入商店購買紀錄對應的合法外觀（上限不超過 totalSpent）
    let spentQuota = importedTotalSpent;
    const purchaseLog = (data.shop && Array.isArray(data.shop.purchasedLog)) ? data.shop.purchasedLog : [];
    for (const entry of purchaseLog) {
      if (!entry || typeof entry.itemId !== 'string') continue;
      const item = SHOP_CATALOG.find(x => x.id === entry.itemId);
      if (!item) continue;
      const minCost = Math.round(item.price * 0.8);
      if (spentQuota < minCost) continue;
      spentQuota -= minCost;
      await tx.run(
        'INSERT OR IGNORE INTO user_cosmetics (user_id, category, cosmetic_id, unlocked_at) VALUES (?, ?, ?, ?)',
        userId,
        item.category,
        item.cosmeticId,
        now
      );
      await tx.run(
        'INSERT INTO shop_purchases (user_id, item_id, price_paid, created_at) VALUES (?, ?, ?, ?)',
        userId,
        item.id,
        clampInt(entry.pricePaid, minCost, item.price, item.price),
        now
      );
    }

    // 套用本機原本裝備中且已持有的外觀
    const ownedSets = await getOwnedCosmeticSets(tx, userId);
    const finalCb = isCosmeticOwnedInSets(ownedSets, 'CARD_BACK', eqCb) ? eqCb : 'default';
    const finalFr = isCosmeticOwnedInSets(ownedSets, 'UNIT_FRAME', eqFr) ? eqFr : 'default';
    const finalBg = isCosmeticOwnedInSets(ownedSets, 'BOARD_SKIN', eqBg) ? eqBg : 'default';
    const finalTi = (eqTi === '' || isCosmeticOwnedInSets(ownedSets, 'TITLE', eqTi)) ? eqTi : '';
    await tx.run(
      'UPDATE user_stats SET equipped_card_back = ?, equipped_frame = ?, equipped_board_skin = ?, equipped_title = ? WHERE user_id = ?',
      finalCb,
      finalFr,
      finalBg,
      finalTi,
      userId
    );

    await tx.run(
      'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      userId,
      importedCoins,
      importedCoins,
      'LOCAL_MIGRATION',
      `migrate:${userId}`,
      JSON.stringify({ matches: totalMatches, achievements: validAchIds.length }),
      now
    );

    return {
      ok: true,
      imported: true,
      importedCoins,
      importedAchievementsCount: validAchIds.length
    };
  });
}

module.exports = {
  getTodayStr,
  getDailyDeal,
  getFullProfile,
  buyShopItem,
  equipCosmetic,
  claimDailyBonus,
  claimOneTimeBonus,
  importLocalProfile,
  unlockHiddenAchievements,
  startMatchSession,
  finishMatchSession,
  startCampaignSession,
  finishCampaignSession,
  getCoinLedger
};
