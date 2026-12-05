'use strict';

const crypto = require('crypto');
const {
  MIN_MATCH_DURATION_MS,
  VALID_FACTIONS,
  VALID_MATCH_MODES,
  VALID_CAMPAIGN_MODES,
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

  return {
    schemaVersion: 2,
    factionWins: {
      SHU: stats.win_shu,
      WEI: stats.win_wei,
      WU: stats.win_wu,
      QUN: stats.win_qun
    },
    campaignClears: {
      normal: stats.campaign_normal,
      hard: stats.campaign_hard,
      factionsCleared,
      rewardedRunIds: []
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
      if (won && finalHp >= 25) await unlockAchievementTx(tx, userId, 'clean_win_25', newlyUnlocked, now);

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
    const maxStages = session.mode === 'CRUSADE' ? 5 : 7;
    const cleared = clampInt(payload.clearedStages, 0, maxStages, 0);
    const victory = Boolean(payload.victory) && cleared >= maxStages;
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
    const clearBonus = victory ? (session.mode === 'CRUSADE' ? 40 : 80) : 0;
    const leftoverBonus = Math.min(30, Math.floor(leftoverGold * 0.1));
    const settlementCoins = stageCoins + clearBonus + leftoverBonus;

    const newlyUnlocked = [];
    if (victory) {
      const stats = await tx.get('SELECT campaign_normal, campaign_hard, campaign_factions_json FROM user_stats WHERE user_id = ?', userId);
      let campNormal = stats.campaign_normal;
      let campHard = stats.campaign_hard;
      let factionsCleared = [];
      try {
        const parsed = JSON.parse(stats.campaign_factions_json || '[]');
        if (Array.isArray(parsed)) factionsCleared = parsed;
      } catch (_) {}

      if (session.mode === 'CRUSADE') {
        campNormal += 1;
        await unlockAchievementTx(tx, userId, 'campaign_normal', newlyUnlocked, now);
      } else {
        campHard += 1;
        await unlockAchievementTx(tx, userId, 'campaign_hard', newlyUnlocked, now);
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
        'UPDATE user_stats SET campaign_normal = ?, campaign_hard = ?, campaign_factions_json = ? WHERE user_id = ?',
        campNormal,
        campHard,
        JSON.stringify(factionsCleared),
        userId
      );
    }

    const achCoins = newlyUnlocked.length * 100;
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
      earnedCoins: totalEarnedCoins,
      settlementCoins,
      achCoins,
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

module.exports = {
  getTodayStr,
  getDailyDeal,
  getFullProfile,
  buyShopItem,
  equipCosmetic,
  claimDailyBonus,
  claimOneTimeBonus,
  startMatchSession,
  finishMatchSession,
  startCampaignSession,
  finishCampaignSession,
  getCoinLedger
};
