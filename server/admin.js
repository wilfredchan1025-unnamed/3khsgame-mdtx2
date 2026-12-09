'use strict';

const crypto = require('crypto');
const {
  DB_PATH,
  TURSO_DATABASE_URL,
  TURSO_AUTH_TOKEN,
  ACHIEVEMENTS,
  SHOP_CATALOG,
  VALID_OVERTIME_STAMPS,
  OVERTIME_ROUTE_TO_STAMP
} = require('./config');
const { createDatabase, initDatabase, withTransaction } = require('./db');

const ACH_MAP = Object.freeze(
  ACHIEVEMENTS.reduce((acc, a) => {
    acc[a.id] = a;
    return acc;
  }, Object.create(null))
);

const SHOP_ITEM_MAP = Object.freeze(
  SHOP_CATALOG.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, Object.create(null))
);

async function buildLegitCosmeticKeys(dbOrTx, userId) {
  const keys = new Set([
    'CARD_BACK:default',
    'UNIT_FRAME:default',
    'BOARD_SKIN:default'
  ]);
  const achRows = await dbOrTx.all('SELECT achievement_id FROM user_achievements WHERE user_id = ?', userId);
  for (const r of achRows) {
    const ach = ACH_MAP[r.achievement_id];
    if (!ach) continue;
    if (ach.rewardType === 'cardBack') keys.add(`CARD_BACK:${ach.rewardId}`);
    else if (ach.rewardType === 'frame') keys.add(`UNIT_FRAME:${ach.rewardId}`);
    else if (ach.rewardType === 'title') keys.add(`TITLE:${ach.rewardId}`);
  }
  return keys;
}

async function listUsers(db) {
  const rows = await db.all(
    `SELECT u.id, u.username, u.is_guest,
            w.coins, w.total_earned, w.total_spent,
            s.total_matches, s.total_wins
     FROM users u
     JOIN wallets w ON w.user_id = u.id
     JOIN user_stats s ON s.user_id = u.id
     ORDER BY u.id ASC`
  );

  return rows.map(r => ({
    id: r.id,
    username: r.username,
    isGuest: Boolean(r.is_guest),
    coins: r.coins,
    totalEarned: r.total_earned,
    totalSpent: r.total_spent,
    totalMatches: r.total_matches,
    totalWins: r.total_wins
  }));
}

async function auditUsers(db, { minCoins = 0 } = {}) {
  const rows = await db.all(
    `SELECT u.id, u.username, u.is_guest,
            w.coins, w.total_earned, w.total_spent,
            s.total_matches, s.total_wins, s.campaign_normal, s.campaign_hard, s.campaign_overtime10
     FROM users u
     JOIN wallets w ON w.user_id = u.id
     JOIN user_stats s ON s.user_id = u.id
     ORDER BY u.id ASC`
  );

  const audited = [];
  let suspiciousCount = 0;

  for (const r of rows) {
    const reasons = [];
    const ledgerRow = await db.get('SELECT COALESCE(SUM(delta), 0) AS sum_delta FROM coin_ledger WHERE user_id = ?', r.id);
    const ledgerSum = ledgerRow ? Number(ledgerRow.sum_delta) : 0;
    if (ledgerSum !== r.coins) {
      reasons.push(`流水帳總和(${ledgerSum})與錢包餘額(${r.coins})不符`);
    }

    const achRow = await db.get(
      'SELECT COUNT(*) AS cnt FROM user_achievements WHERE user_id = ? AND achievement_id NOT LIKE ?',
      r.id,
      'ach_%'
    );
    const achCount = achRow ? Number(achRow.cnt) : 0;
    const bonusRow = await db.get(
      "SELECT COALESCE(SUM(delta), 0) AS sum_bonus FROM coin_ledger WHERE user_id = ? AND reason IN ('DAILY_BONUS', 'ONE_TIME_BONUS', 'ADMIN_BONUS', 'ADMIN_ADJUST') AND delta > 0",
      r.id
    );
    const bonusLedgerSum = bonusRow ? Number(bonusRow.sum_bonus) : 0;

    const over10 = r.campaign_overtime10 || 0;
    const hasActivity = (r.total_matches > 0) || (r.campaign_normal > 0) || (r.campaign_hard > 0) || (over10 > 0) || (achCount > 0) || (bonusLedgerSum > 0);
    const theoreticalMax = hasActivity
      ? (r.total_matches * 125 + r.campaign_normal * 170 + r.campaign_hard * 270 + over10 * 1200 + achCount * 100 + bonusLedgerSum + 300)
      : 0;

    if (r.total_earned > theoreticalMax || r.coins > theoreticalMax) {
      reasons.push(`累積或持有銅錢超出理論上限(${theoreticalMax})`);
    }

    const legitKeys = await buildLegitCosmeticKeys(db, r.id);
    const purchasedKeys = new Set();
    const purRows = await db.all('SELECT item_id FROM shop_purchases WHERE user_id = ?', r.id);
    for (const p of purRows) {
      const item = SHOP_ITEM_MAP[p.item_id];
      if (item) purchasedKeys.add(`${item.category}:${item.cosmeticId}`);
    }

    const cosRows = await db.all('SELECT category, cosmetic_id FROM user_cosmetics WHERE user_id = ?', r.id);
    let unpurchasedCosmetics = 0;
    for (const c of cosRows) {
      const k = `${c.category}:${c.cosmetic_id}`;
      if (!legitKeys.has(k) && !purchasedKeys.has(k)) {
        unpurchasedCosmetics += 1;
      }
    }
    if (unpurchasedCosmetics > 0) {
      reasons.push(`存在 ${unpurchasedCosmetics} 項無購買/成就來源的外觀`);
    }

    if (minCoins > 0 && r.coins >= minCoins) {
      reasons.push(`餘額達到篩選門檻(>=${minCoins})`);
    }

    const suspicious = reasons.length > 0;
    if (suspicious) suspiciousCount += 1;

    audited.push({
      id: r.id,
      username: r.username,
      isGuest: Boolean(r.is_guest),
      coins: r.coins,
      totalEarned: r.total_earned,
      totalSpent: r.total_spent,
      ledgerSum,
      theoreticalMax,
      unpurchasedCosmetics,
      suspicious,
      reasons
    });
  }

  return {
    totalUsers: rows.length,
    suspiciousCount,
    users: audited
  };
}

async function resetWallet(db, username, { coins = 0, reason = 'ADMIN_ADJUST' } = {}) {
  const targetCoins = Math.floor(Number(coins));
  if (!Number.isSafeInteger(targetCoins) || targetCoins < 0) {
    return { ok: false, error: '目標銅錢必須為非負整數' };
  }
  if (typeof username !== 'string' || !username.trim()) {
    return { ok: false, error: '請指定帳號名稱' };
  }
  const cleanName = username.trim();

  return withTransaction(db, async (tx) => {
    const user = await tx.get('SELECT id, username FROM users WHERE username = ?', cleanName);
    if (!user) return { ok: false, error: `找不到指定帳號：${cleanName}` };

    const wallet = await tx.get('SELECT coins, total_earned, total_spent FROM wallets WHERE user_id = ?', user.id);
    const previousCoins = wallet ? wallet.coins : 0;
    const delta = targetCoins - previousCoins;
    const nextTotalEarned = Math.max(targetCoins + (wallet ? wallet.total_spent : 0), delta > 0 ? (wallet.total_earned + delta) : targetCoins);
    const now = Date.now();

    await tx.run(
      'UPDATE wallets SET coins = ?, total_earned = ? WHERE user_id = ?',
      targetCoins,
      nextTotalEarned,
      user.id
    );

    const refId = `admin:reset:${user.id}:${now}:${crypto.randomBytes(4).toString('hex')}`;
    await tx.run(
      'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      user.id,
      delta,
      targetCoins,
      reason,
      refId,
      JSON.stringify({ previousCoins, targetCoins }),
      now
    );

    const delSess = await tx.run('DELETE FROM sessions WHERE user_id = ?', user.id);
    return {
      ok: true,
      username: user.username,
      previousCoins,
      newCoins: targetCoins,
      delta,
      sessionsRevoked: delSess.changes
    };
  });
}

async function clawbackUser(db, username, { revokeShopCosmetics = true, targetCoins = 0, reason = 'ADMIN_CLAWBACK' } = {}) {
  const safeTargetCoins = Math.floor(Number(targetCoins));
  if (!Number.isSafeInteger(safeTargetCoins) || safeTargetCoins < 0) {
    return { ok: false, error: '目標銅錢必須為非負整數' };
  }
  if (typeof username !== 'string' || !username.trim()) {
    return { ok: false, error: '請指定帳號名稱' };
  }
  const cleanName = username.trim();

  return withTransaction(db, async (tx) => {
    const user = await tx.get('SELECT id, username FROM users WHERE username = ?', cleanName);
    if (!user) return { ok: false, error: `找不到指定帳號：${cleanName}` };

    const wallet = await tx.get('SELECT coins, total_earned, total_spent FROM wallets WHERE user_id = ?', user.id);
    const previousCoins = wallet ? wallet.coins : 0;
    const revokedCosmetics = [];

    if (revokeShopCosmetics) {
      const legitKeys = await buildLegitCosmeticKeys(tx, user.id);
      const cosRows = await tx.all('SELECT category, cosmetic_id FROM user_cosmetics WHERE user_id = ?', user.id);

      for (const c of cosRows) {
        const key = `${c.category}:${c.cosmetic_id}`;
        if (!legitKeys.has(key)) {
          await tx.run(
            'DELETE FROM user_cosmetics WHERE user_id = ? AND category = ? AND cosmetic_id = ?',
            user.id,
            c.category,
            c.cosmetic_id
          );
          revokedCosmetics.push({ category: c.category, cosmeticId: c.cosmetic_id });
        }
      }

      await tx.run('DELETE FROM shop_purchases WHERE user_id = ?', user.id);

      const stats = await tx.get(
        'SELECT equipped_card_back, equipped_frame, equipped_board_skin, equipped_title FROM user_stats WHERE user_id = ?',
        user.id
      );
      if (stats) {
        const nextCardBack = legitKeys.has(`CARD_BACK:${stats.equipped_card_back}`) ? stats.equipped_card_back : 'default';
        const nextFrame = legitKeys.has(`UNIT_FRAME:${stats.equipped_frame}`) ? stats.equipped_frame : 'default';
        const nextBoard = legitKeys.has(`BOARD_SKIN:${stats.equipped_board_skin}`) ? stats.equipped_board_skin : 'default';
        const nextTitle = (stats.equipped_title && legitKeys.has(`TITLE:${stats.equipped_title}`)) ? stats.equipped_title : '';
        await tx.run(
          'UPDATE user_stats SET equipped_card_back = ?, equipped_frame = ?, equipped_board_skin = ?, equipped_title = ? WHERE user_id = ?',
          nextCardBack,
          nextFrame,
          nextBoard,
          nextTitle,
          user.id
        );
      }
    }

    const nextSpent = revokeShopCosmetics ? 0 : (wallet ? wallet.total_spent : 0);
    const nextEarned = safeTargetCoins + nextSpent;
    await tx.run(
      'UPDATE wallets SET coins = ?, total_spent = ?, total_earned = ? WHERE user_id = ?',
      safeTargetCoins,
      nextSpent,
      nextEarned,
      user.id
    );

    const now = Date.now();
    const delta = safeTargetCoins - previousCoins;
    const refId = `admin:clawback:${user.id}:${now}:${crypto.randomBytes(4).toString('hex')}`;
    await tx.run(
      'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      user.id,
      delta,
      safeTargetCoins,
      reason,
      refId,
      JSON.stringify({ revokedCount: revokedCosmetics.length, previousCoins }),
      now
    );

    const delSess = await tx.run('DELETE FROM sessions WHERE user_id = ?', user.id);
    return {
      ok: true,
      username: user.username,
      previousCoins,
      newCoins: safeTargetCoins,
      revokedCosmetics,
      sessionsRevoked: delSess.changes
    };
  });
}

async function grantAllUsers(db, { coins, bonusId, reason = 'ADMIN_BONUS' } = {}) {
  const amount = Math.floor(Number(coins));
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 10000) {
    return { ok: false, error: '發放銅錢必須為 1 至 10000 的整數' };
  }
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const cleanBonusId = (typeof bonusId === 'string' && bonusId.trim()) ? bonusId.trim() : `grant_${today}`;
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(cleanBonusId)) {
    return { ok: false, error: '活動代碼僅限英數字、底線與減號（1–40 字元）' };
  }

  return withTransaction(db, async (tx) => {
    const users = await tx.all('SELECT id FROM users ORDER BY id ASC');
    let grantedCount = 0;
    let skippedCount = 0;
    const now = Date.now();

    for (const u of users) {
      const refId = `admin_bonus:${cleanBonusId}:${u.id}`;
      const existing = await tx.get('SELECT 1 AS found FROM coin_ledger WHERE ref_id = ?', refId);
      if (existing) {
        skippedCount += 1;
        continue;
      }
      await tx.run('UPDATE wallets SET coins = coins + ?, total_earned = total_earned + ? WHERE user_id = ?', amount, amount, u.id);
      const wAfter = await tx.get('SELECT coins FROM wallets WHERE user_id = ?', u.id);
      await tx.run(
        'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        u.id,
        amount,
        wAfter ? wAfter.coins : amount,
        reason,
        refId,
        JSON.stringify({ bonusId: cleanBonusId }),
        now
      );
      grantedCount += 1;
    }

    return {
      ok: true,
      bonusId: cleanBonusId,
      amount,
      grantedCount,
      skippedCount
    };
  });
}

async function transferAchievements(db, fromUsername, toUsername, { withCoins = false } = {}) {
  const srcName = typeof fromUsername === 'string' ? fromUsername.trim() : '';
  const dstName = typeof toUsername === 'string' ? toUsername.trim() : '';
  if (!srcName || !dstName) {
    return { ok: false, error: '請提供來源帳號與目標帳號名稱' };
  }
  if (srcName === dstName) {
    return { ok: false, error: '來源帳號與目標帳號不可相同' };
  }

  return withTransaction(db, async (tx) => {
    const srcUser = await tx.get('SELECT id, username FROM users WHERE username = ?', srcName);
    if (!srcUser) return { ok: false, error: `找不到來源帳號：${srcName}` };

    const dstUser = await tx.get('SELECT id, username FROM users WHERE username = ?', dstName);
    if (!dstUser) return { ok: false, error: `找不到目標帳號：${dstName}` };

    const srcAchs = await tx.all(
      'SELECT achievement_id, unlocked_at FROM user_achievements WHERE user_id = ? ORDER BY unlocked_at ASC',
      srcUser.id
    );
    const dstExistingRows = await tx.all(
      'SELECT achievement_id FROM user_achievements WHERE user_id = ?',
      dstUser.id
    );
    const dstExisting = new Set(dstExistingRows.map(r => r.achievement_id));

    const now = Date.now();
    const transferred = [];
    const unlockedCosmetics = [];
    let skippedCount = 0;

    for (const row of srcAchs) {
      const ach = ACH_MAP[row.achievement_id];
      if (!ach) {
        skippedCount += 1;
        continue;
      }
      if (dstExisting.has(row.achievement_id)) {
        skippedCount += 1;
        continue;
      }

      await tx.run(
        'INSERT INTO user_achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)',
        dstUser.id,
        row.achievement_id,
        row.unlocked_at
      );
      dstExisting.add(row.achievement_id);
      transferred.push(row.achievement_id);

      let category = null;
      if (ach.rewardType === 'cardBack') category = 'CARD_BACK';
      else if (ach.rewardType === 'frame') category = 'UNIT_FRAME';
      else if (ach.rewardType === 'title') category = 'TITLE';

      if (category) {
        await tx.run(
          'INSERT OR IGNORE INTO user_cosmetics (user_id, category, cosmetic_id, unlocked_at) VALUES (?, ?, ?, ?)',
          dstUser.id,
          category,
          ach.rewardId,
          now
        );
        unlockedCosmetics.push(`${category}:${ach.rewardId}`);

        if (category === 'TITLE') {
          await tx.run(
            "UPDATE user_stats SET equipped_title = ? WHERE user_id = ? AND (equipped_title IS NULL OR equipped_title = '')",
            ach.rewardId,
            dstUser.id
          );
        }
      }
    }

    let coinsGranted = 0;
    if (withCoins && transferred.length > 0) {
      coinsGranted = transferred.length * 100;
      await tx.run(
        'UPDATE wallets SET coins = coins + ?, total_earned = total_earned + ? WHERE user_id = ?',
        coinsGranted,
        coinsGranted,
        dstUser.id
      );
      const wAfter = await tx.get('SELECT coins FROM wallets WHERE user_id = ?', dstUser.id);
      const refId = `admin_ach_transfer:${srcUser.id}->${dstUser.id}:${now}:${crypto.randomBytes(4).toString('hex')}`;
      await tx.run(
        'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        dstUser.id,
        coinsGranted,
        wAfter ? wAfter.coins : coinsGranted,
        'ADMIN_ADJUST',
        refId,
        JSON.stringify({ fromUser: srcUser.username, transferredCount: transferred.length }),
        now
      );
    }

    return {
      ok: true,
      fromUsername: srcUser.username,
      toUsername: dstUser.username,
      transferred,
      skippedCount,
      unlockedCosmetics,
      coinsGranted
    };
  });
}

async function grantOvertimeStamp(db, username, stampOrRouteId) {
  if (typeof username !== 'string' || !username.trim()) {
    return { ok: false, error: '請提供帳號名稱' };
  }
  const rawKey = String(stampOrRouteId || '').trim();
  const stampId = OVERTIME_ROUTE_TO_STAMP[rawKey] || rawKey;
  if (!VALID_OVERTIME_STAMPS.includes(stampId)) {
    return { ok: false, error: `無效的終章印章代號：${rawKey}（可用：luoyang、wu、seven_stars）` };
  }
  const routeId = Object.keys(OVERTIME_ROUTE_TO_STAMP).find(r => OVERTIME_ROUTE_TO_STAMP[r] === stampId) || 'seven_stars';

  return withTransaction(db, async (tx) => {
    const user = await tx.get('SELECT id, username FROM users WHERE username = ?', username.trim());
    if (!user) {
      return { ok: false, error: `找不到帳號：${username}` };
    }
    const stats = await tx.get(
      'SELECT campaign_hard, campaign_overtime10, overtime_stamps_json FROM user_stats WHERE user_id = ?',
      user.id
    );
    if (!stats) {
      return { ok: false, error: '找不到帳號戰績資料' };
    }

    let overtimeStamps = [];
    try {
      const parsed = JSON.parse(stats.overtime_stamps_json || '[]');
      if (Array.isArray(parsed)) overtimeStamps = parsed.filter(id => VALID_OVERTIME_STAMPS.includes(id));
    } catch (_) {}

    const addedStamp = !overtimeStamps.includes(stampId);
    if (addedStamp) {
      overtimeStamps.push(stampId);
    }
    const campHard = Math.max(1, stats.campaign_hard || 0);
    const campOver10 = addedStamp
      ? Math.max(1, (stats.campaign_overtime10 || 0) + 1)
      : Math.max(1, stats.campaign_overtime10 || 0);

    await tx.run(
      'UPDATE user_stats SET campaign_hard = ?, campaign_overtime10 = ?, overtime_stamps_json = ?, last_overtime_route_id = ? WHERE user_id = ?',
      campHard,
      campOver10,
      JSON.stringify(Array.from(new Set(overtimeStamps))),
      routeId,
      user.id
    );

    const now = Date.now();
    const isoNow = new Date(now).toISOString();
    const newlyUnlocked = [];
    const achToGrant = ['campaign_hard', 'expedition_title_restore', 'expedition_clear_10'];
    for (const achId of achToGrant) {
      const ach = ACH_MAP[achId];
      if (!ach) continue;
      const ins = await tx.run(
        'INSERT OR IGNORE INTO user_achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)',
        user.id,
        achId,
        isoNow
      );
      if (ins.changes > 0) newlyUnlocked.push(achId);
      const category = ach.rewardType === 'frame' ? 'UNIT_FRAME' : (ach.rewardType === 'title' ? 'TITLE' : null);
      if (category) {
        await tx.run(
          'INSERT OR IGNORE INTO user_cosmetics (user_id, category, cosmetic_id, unlocked_at) VALUES (?, ?, ?, ?)',
          user.id,
          category,
          ach.rewardId,
          now
        );
      }
    }

    await tx.run(
      "UPDATE user_stats SET equipped_title = ? WHERE user_id = ? AND (equipped_title IS NULL OR equipped_title = '')",
      '武侯再世',
      user.id
    );

    return {
      ok: true,
      username: user.username,
      stampId,
      addedStamp,
      overtimeStamps: Array.from(new Set(overtimeStamps)),
      newlyUnlocked
    };
  });
}

function printUsage() {
  console.log(`《三國·謀定天下》後端管理員稽核與回滾工具（支援本機 SQLite 與 Turso 雲端資料庫）
用法：
  node server/admin.js list
      列出所有資料庫帳號與銅錢統計
  node server/admin.js audit [--min-coins=N]
      稽核流水帳不一致、超額收益或異常外觀帳號
  node server/admin.js grant-all <銅錢數量> [活動代碼]
      發放免費銅錢給全體帳號（同活動代碼不重複發放）
  node server/admin.js reset-wallet <帳號> [目標銅錢]
      調整指定帳號銅錢餘額（預設歸零）並撤銷登入憑證
  node server/admin.js clawback <帳號> [--keep-cosmetics] [--coins=N]
      沒收異常銅錢、撤銷商店外觀（保留預設與成就獎勵）並強制踢下線
  node server/admin.js transfer-achievements <來源帳號> <目標帳號> [--with-coins]
      將來源帳號的合法成就與對應獎勵外觀（卡背/邊框/稱號）轉移至目標帳號（加 --with-coins 可補發對應銅錢）
  node server/admin.js grant-overtime-stamp <帳號> <luoyang|wu|seven_stars>
      補登指定帳號的北伐第 10 關終章印章（luoyang／wu／seven_stars）與稱號【武侯再世】／【克復中原】`);
}

async function runCli(argv) {
  const cmd = argv[0];
  if (!cmd || cmd === '--help' || cmd === '-h') {
    printUsage();
    return 0;
  }

  const db = createDatabase({
    dbPath: DB_PATH,
    tursoUrl: TURSO_DATABASE_URL,
    tursoAuthToken: TURSO_AUTH_TOKEN
  });
  await initDatabase(db);
  try {
    if (cmd === 'list') {
      const users = await listUsers(db);
      console.log(`共 ${users.length} 個帳號（模式：${db.kind}）：`);
      console.table(users);
      return 0;
    }

    if (cmd === 'audit') {
      const minArg = argv.find(a => a.startsWith('--min-coins='));
      const minCoins = minArg ? Math.max(0, Number(minArg.split('=')[1]) || 0) : 0;
      const report = await auditUsers(db, { minCoins });
      console.log(`稽核完成（模式：${db.kind}）：共檢查 ${report.totalUsers} 個帳號，發現 ${report.suspiciousCount} 個異常帳號。`);
      const flagged = report.users.filter(u => u.suspicious);
      if (flagged.length > 0) {
        console.table(flagged.map(u => ({
          id: u.id,
          username: u.username,
          coins: u.coins,
          ledgerSum: u.ledgerSum,
          maxAllowed: u.theoreticalMax,
          reasons: u.reasons.join('；')
        })));
      }
      return 0;
    }

    if (cmd === 'grant-all') {
      const amount = argv[1];
      const bonusId = argv[2];
      if (!amount) {
        console.error('錯誤：請提供發放銅錢數量。');
        printUsage();
        return 1;
      }
      const res = await grantAllUsers(db, { coins: amount, bonusId });
      if (!res.ok) {
        console.error(`失敗：${res.error}`);
        return 1;
      }
      console.log(
        `全服免費發放完成（活動代碼：${res.bonusId}，金額：+${res.amount} 銅錢）：` +
        `成功發放 ${res.grantedCount} 個帳號，略過已領取 ${res.skippedCount} 個帳號。`
      );
      return 0;
    }

    if (cmd === 'reset-wallet') {
      const username = argv[1];
      const target = argv[2] !== undefined ? Number(argv[2]) : 0;
      if (!username) {
        console.error('錯誤：請提供帳號名稱。');
        printUsage();
        return 1;
      }
      const res = await resetWallet(db, username, { coins: target });
      if (!res.ok) {
        console.error(`失敗：${res.error}`);
        return 1;
      }
      console.log(`已調整【${res.username}】餘額：${res.previousCoins} -> ${res.newCoins}（已強制登出 ${res.sessionsRevoked} 個工作階段）`);
      return 0;
    }

    if (cmd === 'clawback') {
      const username = argv[1];
      if (!username || username.startsWith('--')) {
        console.error('錯誤：請提供帳號名稱。');
        printUsage();
        return 1;
      }
      const keepCosmetics = argv.includes('--keep-cosmetics');
      const coinsArg = argv.find(a => a.startsWith('--coins='));
      const targetCoins = coinsArg ? Number(coinsArg.split('=')[1]) : 0;
      const res = await clawbackUser(db, username, {
        revokeShopCosmetics: !keepCosmetics,
        targetCoins
      });
      if (!res.ok) {
        console.error(`失敗：${res.error}`);
        return 1;
      }
      console.log(
        `已完成對【${res.username}】的回收：銅錢 ${res.previousCoins} -> ${res.newCoins}，` +
        `撤銷外觀 ${res.revokedCosmetics.length} 項，強制登出 ${res.sessionsRevoked} 個工作階段。`
      );
      return 0;
    }

    if (cmd === 'transfer-achievements') {
      const fromUsername = argv[1];
      const toUsername = argv[2];
      if (!fromUsername || !toUsername || fromUsername.startsWith('--') || toUsername.startsWith('--')) {
        console.error('錯誤：請提供來源帳號與目標帳號名稱。');
        printUsage();
        return 1;
      }
      const withCoins = argv.includes('--with-coins');
      const res = await transferAchievements(db, fromUsername, toUsername, { withCoins });
      if (!res.ok) {
        console.error(`失敗：${res.error}`);
        return 1;
      }
      console.log(
        `已完成成就轉移（${res.fromUsername} -> ${res.toUsername}）：` +
        `成功轉移 ${res.transferred.length} 項成就，略過已擁有/無效 ${res.skippedCount} 項，` +
        `解鎖外觀 ${res.unlockedCosmetics.length} 項` +
        (res.coinsGranted > 0 ? `，補發 ${res.coinsGranted} 銅錢。` : '。')
      );
      return 0;
    }

    if (cmd === 'grant-overtime-stamp') {
      const username = argv[1];
      const stampArg = argv[2];
      if (!username || !stampArg || username.startsWith('--')) {
        console.error('錯誤：請提供帳號名稱與印章代號（luoyang／wu／seven_stars）。');
        printUsage();
        return 1;
      }
      const res = await grantOvertimeStamp(db, username, stampArg);
      if (!res.ok) {
        console.error(`失敗：${res.error}`);
        return 1;
      }
      console.log(
        `已為【${res.username}】補登終章印章【${res.stampId}】（${res.addedStamp ? '新增' : '原本已持有'}），` +
        `目前已集齊印章：[${res.overtimeStamps.join(', ')}]，新解鎖成就：${res.newlyUnlocked.length} 項。`
      );
      return 0;
    }

    console.error(`未知指令：${cmd}`);
    printUsage();
    return 1;
  } finally {
    db.close();
  }
}

if (require.main === module) {
  runCli(process.argv.slice(2))
    .then(code => { process.exitCode = code; })
    .catch(err => {
      console.error('執行錯誤：', err);
      process.exitCode = 1;
    });
}

module.exports = {
  listUsers,
  auditUsers,
  grantAllUsers,
  resetWallet,
  clawbackUser,
  transferAchievements,
  grantOvertimeStamp
};
