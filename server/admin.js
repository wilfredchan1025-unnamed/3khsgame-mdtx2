'use strict';

const crypto = require('crypto');
const { DB_PATH, ACHIEVEMENTS, SHOP_CATALOG } = require('./config');
const { openDatabase, withTransaction } = require('./db');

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

function buildLegitCosmeticKeys(db, userId) {
  const keys = new Set([
    'CARD_BACK:default',
    'UNIT_FRAME:default',
    'BOARD_SKIN:default'
  ]);
  const achRows = db.prepare('SELECT achievement_id FROM user_achievements WHERE user_id = ?').all(userId);
  for (const r of achRows) {
    const ach = ACH_MAP[r.achievement_id];
    if (!ach) continue;
    if (ach.rewardType === 'cardBack') keys.add(`CARD_BACK:${ach.rewardId}`);
    else if (ach.rewardType === 'frame') keys.add(`UNIT_FRAME:${ach.rewardId}`);
    else if (ach.rewardType === 'title') keys.add(`TITLE:${ach.rewardId}`);
  }
  return keys;
}

function listUsers(db) {
  const rows = db.prepare(
    `SELECT u.id, u.username, u.is_guest,
            w.coins, w.total_earned, w.total_spent,
            s.total_matches, s.total_wins
     FROM users u
     JOIN wallets w ON w.user_id = u.id
     JOIN user_stats s ON s.user_id = u.id
     ORDER BY u.id ASC`
  ).all();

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

function auditUsers(db, { minCoins = 0 } = {}) {
  const rows = db.prepare(
    `SELECT u.id, u.username, u.is_guest,
            w.coins, w.total_earned, w.total_spent,
            s.total_matches, s.total_wins, s.campaign_normal, s.campaign_hard
     FROM users u
     JOIN wallets w ON w.user_id = u.id
     JOIN user_stats s ON s.user_id = u.id
     ORDER BY u.id ASC`
  ).all();

  const audited = [];
  let suspiciousCount = 0;

  for (const r of rows) {
    const reasons = [];
    const ledgerRow = db.prepare('SELECT COALESCE(SUM(delta), 0) AS sum_delta FROM coin_ledger WHERE user_id = ?').get(r.id);
    const ledgerSum = ledgerRow ? Number(ledgerRow.sum_delta) : 0;
    if (ledgerSum !== r.coins) {
      reasons.push(`流水帳總和(${ledgerSum})與錢包餘額(${r.coins})不符`);
    }

    const achRow = db.prepare('SELECT COUNT(*) AS cnt FROM user_achievements WHERE user_id = ?').get(r.id);
    const achCount = achRow ? Number(achRow.cnt) : 0;
    const bonusRow = db.prepare(
      "SELECT COALESCE(SUM(delta), 0) AS sum_bonus FROM coin_ledger WHERE user_id = ? AND reason IN ('DAILY_BONUS', 'ADMIN_BONUS', 'ADMIN_ADJUST') AND delta > 0"
    ).get(r.id);
    const bonusLedgerSum = bonusRow ? Number(bonusRow.sum_bonus) : 0;

    const hasActivity = (r.total_matches > 0) || (r.campaign_normal > 0) || (r.campaign_hard > 0) || (achCount > 0) || (bonusLedgerSum > 0);
    const theoreticalMax = hasActivity
      ? (r.total_matches * 125 + r.campaign_normal * 170 + r.campaign_hard * 270 + achCount * 100 + bonusLedgerSum + 300)
      : 0;

    if (r.total_earned > theoreticalMax || r.coins > theoreticalMax) {
      reasons.push(`累積或持有銅錢超出理論上限(${theoreticalMax})`);
    }

    const legitKeys = buildLegitCosmeticKeys(db, r.id);
    const purchasedKeys = new Set();
    const purRows = db.prepare('SELECT item_id FROM shop_purchases WHERE user_id = ?').all(r.id);
    for (const p of purRows) {
      const item = SHOP_ITEM_MAP[p.item_id];
      if (item) purchasedKeys.add(`${item.category}:${item.cosmeticId}`);
    }

    const cosRows = db.prepare('SELECT category, cosmetic_id FROM user_cosmetics WHERE user_id = ?').all(r.id);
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

function resetWallet(db, username, { coins = 0, reason = 'ADMIN_ADJUST' } = {}) {
  const targetCoins = Math.floor(Number(coins));
  if (!Number.isSafeInteger(targetCoins) || targetCoins < 0) {
    return { ok: false, error: '目標銅錢必須為非負整數' };
  }
  if (typeof username !== 'string' || !username.trim()) {
    return { ok: false, error: '請指定帳號名稱' };
  }
  const cleanName = username.trim();

  return withTransaction(db, () => {
    const user = db.prepare('SELECT id, username FROM users WHERE username = ?').get(cleanName);
    if (!user) return { ok: false, error: `找不到指定帳號：${cleanName}` };

    const wallet = db.prepare('SELECT coins, total_earned, total_spent FROM wallets WHERE user_id = ?').get(user.id);
    const previousCoins = wallet ? wallet.coins : 0;
    const delta = targetCoins - previousCoins;
    const nextTotalEarned = Math.max(targetCoins + (wallet ? wallet.total_spent : 0), delta > 0 ? (wallet.total_earned + delta) : targetCoins);
    const now = Date.now();

    db.prepare('UPDATE wallets SET coins = ?, total_earned = ? WHERE user_id = ?').run(
      targetCoins,
      nextTotalEarned,
      user.id
    );

    const refId = `admin:reset:${user.id}:${now}:${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(
      'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      user.id,
      delta,
      targetCoins,
      reason,
      refId,
      JSON.stringify({ previousCoins, targetCoins }),
      now
    );

    const delSess = db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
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

function clawbackUser(db, username, { revokeShopCosmetics = true, targetCoins = 0, reason = 'ADMIN_CLAWBACK' } = {}) {
  const safeTargetCoins = Math.floor(Number(targetCoins));
  if (!Number.isSafeInteger(safeTargetCoins) || safeTargetCoins < 0) {
    return { ok: false, error: '目標銅錢必須為非負整數' };
  }
  if (typeof username !== 'string' || !username.trim()) {
    return { ok: false, error: '請指定帳號名稱' };
  }
  const cleanName = username.trim();

  return withTransaction(db, () => {
    const user = db.prepare('SELECT id, username FROM users WHERE username = ?').get(cleanName);
    if (!user) return { ok: false, error: `找不到指定帳號：${cleanName}` };

    const wallet = db.prepare('SELECT coins, total_earned, total_spent FROM wallets WHERE user_id = ?').get(user.id);
    const previousCoins = wallet ? wallet.coins : 0;
    const revokedCosmetics = [];

    if (revokeShopCosmetics) {
      const legitKeys = buildLegitCosmeticKeys(db, user.id);
      const cosRows = db.prepare('SELECT category, cosmetic_id FROM user_cosmetics WHERE user_id = ?').all(user.id);
      const delCos = db.prepare('DELETE FROM user_cosmetics WHERE user_id = ? AND category = ? AND cosmetic_id = ?');

      for (const c of cosRows) {
        const key = `${c.category}:${c.cosmetic_id}`;
        if (!legitKeys.has(key)) {
          delCos.run(user.id, c.category, c.cosmetic_id);
          revokedCosmetics.push({ category: c.category, cosmeticId: c.cosmetic_id });
        }
      }

      db.prepare('DELETE FROM shop_purchases WHERE user_id = ?').run(user.id);

      const stats = db.prepare(
        'SELECT equipped_card_back, equipped_frame, equipped_board_skin, equipped_title FROM user_stats WHERE user_id = ?'
      ).get(user.id);
      if (stats) {
        const nextCardBack = legitKeys.has(`CARD_BACK:${stats.equipped_card_back}`) ? stats.equipped_card_back : 'default';
        const nextFrame = legitKeys.has(`UNIT_FRAME:${stats.equipped_frame}`) ? stats.equipped_frame : 'default';
        const nextBoard = legitKeys.has(`BOARD_SKIN:${stats.equipped_board_skin}`) ? stats.equipped_board_skin : 'default';
        const nextTitle = (stats.equipped_title && legitKeys.has(`TITLE:${stats.equipped_title}`)) ? stats.equipped_title : '';
        db.prepare(
          'UPDATE user_stats SET equipped_card_back = ?, equipped_frame = ?, equipped_board_skin = ?, equipped_title = ? WHERE user_id = ?'
        ).run(nextCardBack, nextFrame, nextBoard, nextTitle, user.id);
      }
    }

    const nextSpent = revokeShopCosmetics ? 0 : (wallet ? wallet.total_spent : 0);
    const nextEarned = safeTargetCoins + nextSpent;
    db.prepare('UPDATE wallets SET coins = ?, total_spent = ?, total_earned = ? WHERE user_id = ?').run(
      safeTargetCoins,
      nextSpent,
      nextEarned,
      user.id
    );

    const now = Date.now();
    const delta = safeTargetCoins - previousCoins;
    const refId = `admin:clawback:${user.id}:${now}:${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(
      'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      user.id,
      delta,
      safeTargetCoins,
      reason,
      refId,
      JSON.stringify({ revokedCount: revokedCosmetics.length, previousCoins }),
      now
    );

    const delSess = db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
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

function grantAllUsers(db, { coins, bonusId, reason = 'ADMIN_BONUS' } = {}) {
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

  return withTransaction(db, () => {
    const users = db.prepare('SELECT id FROM users ORDER BY id ASC').all();
    const checkDup = db.prepare('SELECT 1 AS found FROM coin_ledger WHERE ref_id = ?');
    const updWallet = db.prepare('UPDATE wallets SET coins = coins + ?, total_earned = total_earned + ? WHERE user_id = ?');
    const getCoins = db.prepare('SELECT coins FROM wallets WHERE user_id = ?');
    const insLedger = db.prepare(
      'INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );

    let grantedCount = 0;
    let skippedCount = 0;
    const now = Date.now();

    for (const u of users) {
      const refId = `admin_bonus:${cleanBonusId}:${u.id}`;
      if (checkDup.get(refId)) {
        skippedCount += 1;
        continue;
      }
      updWallet.run(amount, amount, u.id);
      const wAfter = getCoins.get(u.id);
      insLedger.run(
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

function printUsage() {
  console.log(`《三國·謀定天下》後端管理員稽核與回滾工具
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
      沒收異常銅錢、撤銷商店外觀（保留預設與成就獎勵）並強制踢下線`);
}

function runCli(argv) {
  const cmd = argv[0];
  if (!cmd || cmd === '--help' || cmd === '-h') {
    printUsage();
    return 0;
  }

  const db = openDatabase(DB_PATH);
  try {
    if (cmd === 'list') {
      const users = listUsers(db);
      console.log(`共 ${users.length} 個帳號：`);
      console.table(users);
      return 0;
    }

    if (cmd === 'audit') {
      const minArg = argv.find(a => a.startsWith('--min-coins='));
      const minCoins = minArg ? Math.max(0, Number(minArg.split('=')[1]) || 0) : 0;
      const report = auditUsers(db, { minCoins });
      console.log(`稽核完成：共檢查 ${report.totalUsers} 個帳號，發現 ${report.suspiciousCount} 個異常帳號。`);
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
      const res = grantAllUsers(db, { coins: amount, bonusId });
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
      const res = resetWallet(db, username, { coins: target });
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
      const res = clawbackUser(db, username, {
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

    console.error(`未知指令：${cmd}`);
    printUsage();
    return 1;
  } finally {
    db.close();
  }
}

if (require.main === module) {
  process.exitCode = runCli(process.argv.slice(2));
}

module.exports = {
  listUsers,
  auditUsers,
  grantAllUsers,
  resetWallet,
  clawbackUser
};
