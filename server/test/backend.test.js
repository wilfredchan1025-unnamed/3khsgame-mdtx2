'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const { DatabaseSync } = require('node:sqlite');
const { createApp } = require('../index');
const admin = require('../admin');

class CookieClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }

  _updateCookies(resp) {
    const setCookies = typeof resp.headers.getSetCookie === 'function'
      ? resp.headers.getSetCookie()
      : (resp.headers.get('set-cookie') ? [resp.headers.get('set-cookie')] : []);
    for (const sc of setCookies) {
      if (!sc) continue;
      const firstPart = sc.split(';')[0];
      const eq = firstPart.indexOf('=');
      if (eq <= 0) continue;
      const name = firstPart.slice(0, eq).trim();
      const val = firstPart.slice(eq + 1).trim();
      if (!val || /max-age=0/i.test(sc)) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
      }
    }
  }

  _cookieHeader() {
    if (this.cookies.size === 0) return undefined;
    return Array.from(this.cookies.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
  }

  async request(method, path, body) {
    const headers = {};
    const cookie = this._cookieHeader();
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const resp = await fetch(this.baseUrl + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    this._updateCookies(resp);

    const ct = resp.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await resp.json() : await resp.text();
    return { status: resp.status, data, headers: resp.headers };
  }

  get(path) { return this.request('GET', path); }
  post(path, body = {}) { return this.request('POST', path, body); }
}

async function startTestApp(opts = {}) {
  const app = createApp(Object.assign({
    dbPath: ':memory:',
    disableRateLimit: true,
    minMatchDurationMs: 0,
    scryptOptions: { N: 1024, r: 8, p: 1 }
  }, opts));
  try {
    await app.ready;
    await new Promise((resolve, reject) => {
      app.server.once('error', reject);
      app.server.listen(0, '127.0.0.1', () => {
        app.server.off('error', reject);
        resolve();
      });
    });
    const addr = app.server.address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    return { app, baseUrl };
  } catch (err) {
    await app.close();
    throw err;
  }
}

test('健康檢查、靜態檔存取與路徑穿越防禦', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const client = new CookieClient(baseUrl);
    const health = await client.get('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);

    const indexResp = await client.get('/');
    assert.equal(indexResp.status, 200);
    assert.match(indexResp.data, /紙上兵鋒/);

    const jsResp = await client.get('/js/api.js');
    assert.equal(jsResp.status, 200);
    assert.match(jsResp.data, /Sanguo\.Api/);

    // 禁止存取後端原始碼、package.json 與路徑穿越
    const blocked1 = await client.get('/server/db.js');
    assert.equal(blocked1.status, 403);
    const blocked2 = await client.get('/%2e%2e/package.json');
    assert.equal(blocked2.status, 403);
    const blocked3 = await client.get('/package.json');
    assert.equal(blocked3.status, 403);
  } finally {
    await app.close();
  }
});

test('帳號註冊、登入、登出、訪客建立與升級保留銅錢', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const client = new CookieClient(baseUrl);

    // 註冊
    const reg = await client.post('/api/auth/register', { username: '諸葛孔明', password: 'password123' });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.ok, true);
    assert.equal(reg.data.user.username, '諸葛孔明');
    assert.equal(reg.data.user.isGuest, false);

    // 重複帳號應被拒絕 409
    const dupClient = new CookieClient(baseUrl);
    const dup = await dupClient.post('/api/auth/register', { username: '諸葛孔明', password: 'password123' });
    assert.equal(dup.status, 409);

    // 檢查 /api/auth/me
    const me = await client.get('/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.data.authenticated, true);
    assert.equal(me.data.user.username, '諸葛孔明');

    // 登出後未授權
    const out = await client.post('/api/auth/logout');
    assert.equal(out.status, 200);
    const meAfter = await client.get('/api/auth/me');
    assert.equal(meAfter.data.authenticated, false);

    // 錯誤密碼登入應回傳 401
    const badLogin = await client.post('/api/auth/login', { username: '諸葛孔明', password: 'wrongpassword' });
    assert.equal(badLogin.status, 401);

    // 正確密碼登入
    const goodLogin = await client.post('/api/auth/login', { username: '諸葛孔明', password: 'password123' });
    assert.equal(goodLogin.status, 200);
    assert.equal(goodLogin.data.user.username, '諸葛孔明');

    // 訪客建立 -> 打一場拿 80 銅錢 -> 升級正式帳號應保留 80 銅錢
    const guest = new CookieClient(baseUrl);
    const gRes = await guest.post('/api/auth/guest');
    assert.equal(gRes.status, 201);
    assert.equal(gRes.data.user.isGuest, true);

    const mStart = await guest.post('/api/matches/start', { mode: 'AI', p0Faction: 'SHU', p1Faction: 'WEI' });
    assert.equal(mStart.status, 200);
    const mFin = await guest.post('/api/matches/finish', { matchId: mStart.data.matchId, won: true, turnNumber: 6, finalHp: 20 });
    assert.equal(mFin.status, 200);
    assert.equal(mFin.data.earnedCoins, 80);

    const upg = await guest.post('/api/auth/upgrade', { username: '趙子龍', password: 'secretpassword' });
    assert.equal(upg.status, 200);
    assert.equal(upg.data.user.isGuest, false);
    assert.equal(upg.data.user.username, '趙子龍');
    assert.equal(upg.data.profile.wallet.coins, 80);
  } finally {
    await app.close();
  }
});

test('未登入存取受保護端點全部回傳 401', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const anon = new CookieClient(baseUrl);
    const endpoints = [
      ['GET', '/api/profile'],
      ['GET', '/api/profile/ledger'],
      ['POST', '/api/profile/equip'],
      ['POST', '/api/wallet/daily-bonus'],
      ['POST', '/api/wallet/one-time-bonus'],
      ['POST', '/api/shop/buy'],
      ['POST', '/api/matches/start'],
      ['POST', '/api/matches/finish'],
      ['POST', '/api/campaign/start'],
      ['POST', '/api/campaign/finish'],
      ['POST', '/api/auth/upgrade']
    ];
    for (const [method, path] of endpoints) {
      const r = await anon.request(method, path, method === 'POST' ? {} : undefined);
      assert.equal(r.status, 401, `${method} ${path} 應回傳 401`);
    }
  } finally {
    await app.close();
  }
});

test('對局發獎生命週期、重複領獎阻擋與時間過短防護', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const client = new CookieClient(baseUrl);
    await client.post('/api/auth/register', { username: '周公瑾', password: 'password123' });

    const start = await client.post('/api/matches/start', { mode: 'AI', p0Faction: 'WU', p1Faction: 'WEI' });
    assert.equal(start.status, 200);
    const matchId = start.data.matchId;

    const fin1 = await client.post('/api/matches/finish', {
      matchId,
      won: true,
      turnNumber: 8,
      finalHp: 26,
      maxTurnDamage: 22
    });
    assert.equal(fin1.status, 200);
    assert.equal(fin1.data.earnedCoins, 80); // 30 勝 + 50 每日首勝
    assert.equal(fin1.data.profile.wallet.coins, 80);
    assert.equal(fin1.data.profile.factionWins.WU, 1);
    assert.ok(fin1.data.profile.achievements.burst_20, '應解鎖一騎當千成就');
    assert.ok(fin1.data.profile.achievements.clean_win_25, '應解鎖兵不血刃成就');

    // 重複提交同一 matchId 應回傳 409 且銅錢不變
    const finDup = await client.post('/api/matches/finish', { matchId, won: true, turnNumber: 8 });
    assert.equal(finDup.status, 409);

    // 未知 matchId 應回傳 404
    const finUnknown = await client.post('/api/matches/finish', { matchId: 'match_fake_123', won: true, turnNumber: 8 });
    assert.equal(finUnknown.status, 404);

    // 查流水帳
    const ledger = await client.get('/api/profile/ledger');
    assert.equal(ledger.status, 200);
    assert.equal(ledger.data.ledger.length, 1);
    assert.equal(ledger.data.ledger[0].delta, 80);
    assert.equal(ledger.data.ledger[0].reason, 'MATCH_WIN');
  } finally {
    await app.close();
  }
});

test('對局時間過短防瞬刷驗證', async () => {
  const { app, baseUrl } = await startTestApp({ minMatchDurationMs: 60000 });
  try {
    const client = new CookieClient(baseUrl);
    await client.post('/api/auth/guest');
    const start = await client.post('/api/matches/start', { mode: 'AI', p0Faction: 'SHU', p1Faction: 'WEI' });
    const fin = await client.post('/api/matches/finish', { matchId: start.data.matchId, won: true, turnNumber: 5 });
    assert.equal(fin.status, 200);
    assert.equal(fin.data.earnedCoins, 0);
    assert.ok(fin.data.warning);
    assert.equal(fin.data.profile.wallet.coins, 0);
  } finally {
    await app.close();
  }
});

test('北伐結算依伺服器重算銅錢、忽略偽造金額並阻擋重複提交', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const client = new CookieClient(baseUrl);
    await client.post('/api/auth/register', { username: '姜伯約', password: 'password123' });

    const start = await client.post('/api/campaign/start', { mode: 'CRUSADE', faction: 'SHU' });
    assert.equal(start.status, 200);
    const runId = start.data.runId;

    // 嘗試傳入偽造 totalCoins: 999999，伺服器必須忽略並自行計算
    const fin = await client.post('/api/campaign/finish', {
      runId,
      victory: true,
      clearedStages: 5,
      leftoverGold: 200,
      relicCount: 4,
      totalCoins: 999999
    });
    assert.equal(fin.status, 200);
    // 5關曲線(5+8+12+18+25=68) + 討伐通關(40) + 剩餘軍資(min(30, 20)=20) = 128
    // 新解鎖 2 個成就 (campaign_normal, campaign_4_relics) * 100 = 200 -> 總計 328
    assert.equal(fin.data.settlementCoins, 128);
    assert.equal(fin.data.achCoins, 200);
    assert.equal(fin.data.earnedCoins, 328);
    assert.equal(fin.data.profile.wallet.coins, 328);

    // 重複提交同一 runId 應被拒絕 409
    const finDup = await client.post('/api/campaign/finish', {
      runId,
      victory: true,
      clearedStages: 5
    });
    assert.equal(finDup.status, 409);
  } finally {
    await app.close();
  }
});

test('商店購買防竄改、重複購買與裝備權限驗證', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const client = new CookieClient(baseUrl);
    await client.post('/api/auth/register', { username: '司馬仲達', password: 'password123' });

    // 餘額為 0 購買應失敗 400
    const poorBuy = await client.post('/api/shop/buy', { itemId: 'shop_title_strategist', price: 0 });
    assert.equal(poorBuy.status, 400);

    // 透過對局與北伐獲得超過 150 銅錢 (328 銅錢)
    const cStart = await client.post('/api/campaign/start', { mode: 'CRUSADE', faction: 'WEI' });
    await client.post('/api/campaign/finish', { runId: cStart.data.runId, victory: true, clearedStages: 5, leftoverGold: 200 });
    // 68 + 40 + 20 + 100 (campaign_normal) = 228 銅錢

    // 裝備尚未擁有的外觀應回傳 403
    const unownedEquip = await client.post('/api/profile/equip', { category: 'TITLE', cosmeticId: '國士無雙' });
    assert.equal(unownedEquip.status, 403);

    // 購買「稱號：國士無雙」（即使請求夾帶 price: 1，伺服器仍按原價 150 扣款）
    const buyOk = await client.post('/api/shop/buy', { itemId: 'shop_title_strategist', price: 1 });
    assert.equal(buyOk.status, 200);
    assert.equal(buyOk.data.pricePaid, 150);
    assert.equal(buyOk.data.coinsLeft, 78);
    assert.ok(buyOk.data.profile.cosmetics.unlockedTitles.includes('國士無雙'));

    // 重複購買應回傳 409
    const buyDup = await client.post('/api/shop/buy', { itemId: 'shop_title_strategist' });
    assert.equal(buyDup.status, 409);

    // 購買後應可成功裝備
    const eqOk = await client.post('/api/profile/equip', { category: 'TITLE', cosmeticId: '國士無雙' });
    assert.equal(eqOk.status, 200);
    assert.equal(eqOk.data.profile.cosmetics.equippedTitle, '國士無雙');
  } finally {
    await app.close();
  }
});

test('並發雙重消費防護（Race Condition）：餘額僅夠 1 件時並發購買 5 次最多成功 1 次', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const client = new CookieClient(baseUrl);
    await client.post('/api/auth/register', { username: '呂奉先', password: 'password123' });

    // 先取得剛好 160 銅錢（1 場討伐勝利 = 68 + 40 + 0 + 100 = 208 銅錢，足夠買 1 件 150 稱號，不夠買第 2 件）
    const cStart = await client.post('/api/campaign/start', { mode: 'CRUSADE', faction: 'QUN' });
    const cFin = await client.post('/api/campaign/finish', { runId: cStart.data.runId, victory: true, clearedStages: 5, leftoverGold: 0 });
    assert.equal(cFin.data.profile.wallet.coins, 208);

    const targets = [
      'shop_title_strategist',
      'shop_title_unrivaled',
      'shop_title_strategist',
      'shop_title_unrivaled',
      'shop_title_strategist'
    ];

    const results = await Promise.all(
      targets.map(itemId => client.post('/api/shop/buy', { itemId }))
    );

    const successes = results.filter(r => r.status === 200);
    assert.equal(successes.length, 1, '並發購買最多只能成功 1 次');

    const prof = await client.get('/api/profile');
    assert.equal(prof.data.profile.wallet.coins, 58, '剩餘銅錢必須為 208 - 150 = 58');
    assert.ok(prof.data.profile.wallet.coins >= 0, '銅錢不得為負數');
  } finally {
    await app.close();
  }
});

test('管理員稽核（auditUsers）、一鍵回收（clawbackUser）與餘額重設（resetWallet）', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    // 1. 建立正常玩家「關雲長」並取得合法首勝 80 銅錢
    const legitClient = new CookieClient(baseUrl);
    await legitClient.post('/api/auth/register', { username: '關雲長', password: 'password123' });
    const m1 = await legitClient.post('/api/matches/start', { mode: 'AI', p0Faction: 'SHU', p1Faction: 'WEI' });
    await legitClient.post('/api/matches/finish', { matchId: m1.data.matchId, won: true, turnNumber: 6, finalHp: 20 });

    // 2. 建立作弊玩家「張翼德」，取得合法成就（一騎當千 burst_20 -> 破軍血墨框）後，模擬資料庫遭異常灌水並買光商店外觀
    const hackerClient = new CookieClient(baseUrl);
    const reg = await hackerClient.post('/api/auth/register', { username: '張翼德', password: 'password123' });
    const hackerId = reg.data.user.id;
    const m2 = await hackerClient.post('/api/matches/start', { mode: 'AI', p0Faction: 'SHU', p1Faction: 'WEI' });
    await hackerClient.post('/api/matches/finish', { matchId: m2.data.matchId, won: true, turnNumber: 6, finalHp: 20, maxTurnDamage: 24 });

    // 模擬異常灌水並透過商店購買稱號與卡背並裝備
    await app.db.run('UPDATE wallets SET coins = 999999, total_earned = 999999 WHERE user_id = ?', hackerId);
    const buy1 = await hackerClient.post('/api/shop/buy', { itemId: 'shop_title_strategist' });
    assert.equal(buy1.status, 200);
    const buy2 = await hackerClient.post('/api/shop/buy', { itemId: 'shop_cb_shu_jade' });
    assert.equal(buy2.status, 200);
    await hackerClient.post('/api/profile/equip', { category: 'CARD_BACK', cosmeticId: 'shop_shu_jade' });
    await hackerClient.post('/api/profile/equip', { category: 'TITLE', cosmeticId: '國士無雙' });

    // 3. 執行 auditUsers：正常玩家不得被誤判，作弊玩家必須被標記
    const report = await admin.auditUsers(app.db);
    assert.equal(report.totalUsers, 2);
    assert.equal(report.suspiciousCount, 1);
    const legitAudit = report.users.find(u => u.username === '關雲長');
    const hackerAudit = report.users.find(u => u.username === '張翼德');
    assert.equal(legitAudit.suspicious, false, '正常玩家不應被誤判');
    assert.equal(hackerAudit.suspicious, true, '灌水帳號應被標記異常');
    assert.ok(hackerAudit.reasons.some(r => r.includes('流水帳總和') || r.includes('超出理論上限')));

    // 4. 執行 clawbackUser：歸零銅錢、撤銷商店外觀與裝備、保留成就外觀、踢下線
    const cb = await admin.clawbackUser(app.db, '張翼德');
    assert.equal(cb.ok, true);
    assert.equal(cb.newCoins, 0);
    assert.equal(cb.revokedCosmetics.length, 2, '應撤銷 2 件商店購得外觀');
    assert.ok(cb.sessionsRevoked >= 1, '應撤銷登入工作階段');

    // 原本的 Cookie 應立即失效 (401)
    const kicked = await hackerClient.get('/api/profile');
    assert.equal(kicked.status, 401);

    // 重新登入後檢查：銅錢為 0、商店外觀已收回、裝備回到 default、但成就外觀 blood_ink 仍完整保留、流水帳留有 ADMIN_CLAWBACK
    const relogin = await hackerClient.post('/api/auth/login', { username: '張翼德', password: 'password123' });
    assert.equal(relogin.status, 200);
    const profAfter = relogin.data.profile;
    assert.equal(profAfter.wallet.coins, 0);
    assert.equal(profAfter.cosmetics.equippedCardBack, 'default');
    assert.equal(profAfter.cosmetics.equippedTitle, '');
    assert.ok(!profAfter.cosmetics.unlockedCardBacks.includes('shop_shu_jade'));
    assert.ok(!profAfter.cosmetics.unlockedTitles.includes('國士無雙'));
    assert.ok(profAfter.cosmetics.unlockedFrames.includes('blood_ink'), '合法成就獎勵邊框應完整保留');

    const ledgerAfter = await hackerClient.get('/api/profile/ledger');
    assert.equal(ledgerAfter.data.ledger[0].reason, 'ADMIN_CLAWBACK');

    // 5. 測試 resetWallet 調整餘額並踢下線
    const rw = await admin.resetWallet(app.db, '張翼德', { coins: 50 });
    assert.equal(rw.ok, true);
    assert.equal(rw.newCoins, 50);
    const kicked2 = await hackerClient.get('/api/profile');
    assert.equal(kicked2.status, 401);

    // 6. 測試 transferAchievements 將合法成就與獎勵外觀轉移至新註冊帳號，且不觸發稽核異常
    const newClient = new CookieClient(baseUrl);
    await newClient.post('/api/auth/register', { username: '馬孟起', password: 'password123' });
    const tr = await admin.transferAchievements(app.db, '張翼德', '馬孟起', { withCoins: true });
    assert.equal(tr.ok, true);
    assert.ok(tr.transferred.includes('burst_20'), '應轉移一騎當千成就');
    assert.ok(tr.coinsGranted >= 100, '補發成就銅錢應 >= 100');

    const newProf = await newClient.get('/api/profile');
    assert.equal(newProf.status, 200);
    assert.ok(newProf.data.profile.achievements.burst_20, '新帳號應擁有轉移後的成就');
    assert.ok(newProf.data.profile.cosmetics.unlockedFrames.includes('blood_ink'), '新帳號應解鎖對應成就邊框');
    assert.equal(newProf.data.profile.wallet.coins, tr.coinsGranted);

    // 再次轉移應略過已擁有的成就
    const trDup = await admin.transferAchievements(app.db, '張翼德', '馬孟起', { withCoins: true });
    assert.equal(trDup.ok, true);
    assert.equal(trDup.transferred.length, 0);
    assert.equal(trDup.coinsGranted, 0);

    const auditAfterTransfer = await admin.auditUsers(app.db);
    const newAudit = auditAfterTransfer.users.find(u => u.username === '馬孟起');
    assert.equal(newAudit.suspicious, false, '轉移成就後的新帳號不應被稽核標記異常');
  } finally {
    await app.close();
  }
});

test('每日免費軍餉領取與並發防刷測試（0 對局新手不被誤判）', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const client = new CookieClient(baseUrl);
    await client.post('/api/auth/register', { username: '黃月英', password: 'password123' });

    // 未登入不可領取
    const anon = new CookieClient(baseUrl);
    const anonRes = await anon.post('/api/wallet/daily-bonus');
    assert.equal(anonRes.status, 401);

    // 同時並發 5 次領取請求，最多僅 1 次成功
    const results = await Promise.all(
      Array.from({ length: 5 }, () => client.post('/api/wallet/daily-bonus'))
    );
    const okList = results.filter(r => r.status === 200);
    const conflictList = results.filter(r => r.status === 409);
    assert.equal(okList.length, 1, '同日並發領取最多成功 1 次');
    assert.equal(conflictList.length, 4, '其餘並發請求應回傳 409');
    assert.equal(okList[0].data.bonusCoins, 50);
    assert.equal(okList[0].data.profile.wallet.coins, 50);
    assert.equal(okList[0].data.profile.wallet.dailyBonusClaims, 1);

    // 驗證流水帳僅 1 筆 DAILY_BONUS
    const ledger = await client.get('/api/profile/ledger');
    assert.equal(ledger.status, 200);
    assert.equal(ledger.data.ledger.length, 1);
    assert.equal(ledger.data.ledger[0].reason, 'DAILY_BONUS');
    assert.equal(ledger.data.ledger[0].delta, 50);

    // 0 對局新手領取每日免費軍餉後，稽核不應誤判為異常
    const audit = await admin.auditUsers(app.db);
    assert.equal(audit.suspiciousCount, 0, '合法領取每日免費軍餉的新手不應被稽核誤判');
  } finally {
    await app.close();
  }
});

test('全服一次性 500 銅錢福利領取、並發防重複與稽核驗證', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const client = new CookieClient(baseUrl);
    const reg = await client.post('/api/auth/register', { username: '馬孟起', password: 'password123' });
    assert.equal(reg.data.profile.wallet.oneTimeBonusClaimed, false);

    // 未登入不可領取
    const anon = new CookieClient(baseUrl);
    const anonRes = await anon.post('/api/wallet/one-time-bonus');
    assert.equal(anonRes.status, 401);

    // 同時並發 5 次領取請求，最多僅 1 次成功
    const results = await Promise.all(
      Array.from({ length: 5 }, () => client.post('/api/wallet/one-time-bonus'))
    );
    const okList = results.filter(r => r.status === 200);
    const conflictList = results.filter(r => r.status === 409);
    assert.equal(okList.length, 1, '並發領取一次性福利最多成功 1 次');
    assert.equal(conflictList.length, 4, '其餘並發請求應回傳 409');
    assert.equal(okList[0].data.bonusCoins, 500);
    assert.equal(okList[0].data.profile.wallet.coins, 500);
    assert.equal(okList[0].data.profile.wallet.oneTimeBonusClaimed, true);

    // 再次單獨領取必須回傳 409
    const secondTry = await client.post('/api/wallet/one-time-bonus');
    assert.equal(secondTry.status, 409);

    // 訪客帳號亦可領取一次 500 銅錢
    const guest = new CookieClient(baseUrl);
    const gReg = await guest.post('/api/auth/guest');
    assert.equal(gReg.data.profile.wallet.oneTimeBonusClaimed, false);
    const gBonus = await guest.post('/api/wallet/one-time-bonus');
    assert.equal(gBonus.status, 200);
    assert.equal(gBonus.data.profile.wallet.coins, 500);
    assert.equal(gBonus.data.profile.wallet.oneTimeBonusClaimed, true);

    // 領取後的 500 銅錢可正常用於商店購買
    const buy = await client.post('/api/shop/buy', { itemId: 'shop_title_strategist' });
    assert.equal(buy.status, 200);
    assert.equal(buy.data.coinsLeft, 350);

    // 驗證流水帳紀錄
    const ledger = await client.get('/api/profile/ledger');
    assert.equal(ledger.status, 200);
    assert.ok(ledger.data.ledger.some(r => r.reason === 'ONE_TIME_BONUS' && r.delta === 500));

    // 0 對局新手領取 500 銅錢後，稽核不應誤判為異常
    const audit = await admin.auditUsers(app.db);
    assert.equal(audit.suspiciousCount, 0, '合法領取一次性 500 銅錢福利的玩家不應被稽核誤判');
  } finally {
    await app.close();
  }
});

test('管理員全服發放免費銅錢（grantAllUsers）與冪等防重複發放', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const c1 = new CookieClient(baseUrl);
    const c2 = new CookieClient(baseUrl);
    await c1.post('/api/auth/register', { username: '孫仲謀', password: 'password123' });
    await c2.post('/api/auth/register', { username: '陸伯言', password: 'password123' });

    const g1 = await admin.grantAllUsers(app.db, { coins: 100, bonusId: 'launch_gift' });
    assert.equal(g1.ok, true);
    assert.equal(g1.grantedCount, 2);
    assert.equal(g1.skippedCount, 0);

    const p1 = await c1.get('/api/profile');
    const p2 = await c2.get('/api/profile');
    assert.equal(p1.data.profile.wallet.coins, 100);
    assert.equal(p2.data.profile.wallet.coins, 100);

    const ledger1 = await c1.get('/api/profile/ledger');
    assert.equal(ledger1.data.ledger[0].reason, 'ADMIN_BONUS');
    assert.equal(ledger1.data.ledger[0].delta, 100);

    // 相同活動代碼再次執行必須略過不重複發放
    const g2 = await admin.grantAllUsers(app.db, { coins: 100, bonusId: 'launch_gift' });
    assert.equal(g2.ok, true);
    assert.equal(g2.grantedCount, 0);
    assert.equal(g2.skippedCount, 2);

    // 稽核不可誤判全服贈禮帳號
    const audit = await admin.auditUsers(app.db);
    assert.equal(audit.suspiciousCount, 0);
  } finally {
    await app.close();
  }
});

test('雲端部署安全：反向代理 HTTPS Cookie 與 CORS 白名單驗證', async () => {
  const { app, baseUrl } = await startTestApp({
    trustProxy: true,
    corsOrigins: ['https://example.github.io']
  });
  try {
    // 1. 反向代理攜帶 X-Forwarded-Proto: https 時，Set-Cookie 應自動加上 Secure
    const httpsResp = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https'
      },
      body: JSON.stringify({ username: '龐士元', password: 'password123' })
    });
    assert.equal(httpsResp.status, 201);
    const httpsCookie = httpsResp.headers.get('set-cookie') || '';
    assert.match(httpsCookie, /;\s*Secure/i, 'HTTPS 代理應加上 Secure Cookie 屬性');
    assert.match(httpsCookie, /SameSite=Lax/i);

    // 2. 合法 CORS 來源預檢 OPTIONS 應回傳 204 與允許標頭
    const preflightOk = await fetch(baseUrl + '/api/auth/me', {
      method: 'OPTIONS',
      headers: { Origin: 'https://example.github.io' }
    });
    assert.equal(preflightOk.status, 204);
    assert.equal(preflightOk.headers.get('access-control-allow-origin'), 'https://example.github.io');
    assert.equal(preflightOk.headers.get('access-control-allow-credentials'), 'true');

    // 3. 合法跨來源登入應回傳 SameSite=None; Secure
    const corsLogin = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://example.github.io'
      },
      body: JSON.stringify({ username: '龐士元', password: 'password123' })
    });
    assert.equal(corsLogin.status, 200);
    assert.equal(corsLogin.headers.get('access-control-allow-origin'), 'https://example.github.io');
    const corsCookie = corsLogin.headers.get('set-cookie') || '';
    assert.match(corsCookie, /SameSite=None/i);
    assert.match(corsCookie, /;\s*Secure/i);

    // 4. 未授權來源不得回傳 Access-Control-Allow-Origin，OPTIONS 應回傳 403
    const preflightBad = await fetch(baseUrl + '/api/auth/me', {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example.com' }
    });
    assert.equal(preflightBad.status, 403);
    assert.equal(preflightBad.headers.get('access-control-allow-origin'), null);
  } finally {
    await app.close();
  }
});

function startMockTursoServer(expectedToken = 'test-token') {
  const rawDb = new DatabaseSync(':memory:');
  rawDb.exec('PRAGMA foreign_keys = ON');
  let batonSeq = 0;
  const activeBatons = new Set();

  function decodeArg(arg) {
    if (!arg || arg.type === 'null') return null;
    if (arg.type === 'integer') return Number(arg.value);
    if (arg.type === 'float') return Number(arg.value);
    if (arg.type === 'blob') return Buffer.from(arg.base64 || '', 'base64');
    return String(arg.value);
  }

  function encodeCell(val) {
    if (val === null || val === undefined) return { type: 'null' };
    if (typeof val === 'number') {
      return Number.isInteger(val)
        ? { type: 'integer', value: String(val) }
        : { type: 'float', value: val };
    }
    if (Buffer.isBuffer(val) || val instanceof Uint8Array) {
      return { type: 'blob', base64: Buffer.from(val).toString('base64') };
    }
    return { type: 'text', value: String(val) };
  }

  const srv = http.createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/v2/pipeline') {
      res.writeHead(404);
      res.end();
      return;
    }
    if (req.headers.authorization !== `Bearer ${expectedToken}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const reqs = Array.isArray(payload.requests) ? payload.requests : [];
      let baton = payload.baton || null;
      const results = [];
      let closed = false;

      for (const item of reqs) {
        if (item.type === 'close') {
          if (baton) activeBatons.delete(baton);
          baton = null;
          closed = true;
          results.push({ type: 'ok', response: { type: 'close' } });
          continue;
        }
        if (item.type === 'execute') {
          try {
            const sql = item.stmt.sql;
            const args = (item.stmt.args || []).map(decodeArg);
            const prep = rawDb.prepare(sql);
            const colsMeta = prep.columns();
            if (colsMeta.length > 0) {
              const rawRows = prep.all(...args);
              const cols = colsMeta.map(c => ({ name: c.name, decltype: c.type || null }));
              const rows = rawRows.map(r => colsMeta.map(c => encodeCell(r[c.name])));
              results.push({
                type: 'ok',
                response: {
                  type: 'execute',
                  result: { cols, rows, affected_row_count: 0, last_insert_rowid: null }
                }
              });
            } else {
              const info = prep.run(...args);
              results.push({
                type: 'ok',
                response: {
                  type: 'execute',
                  result: {
                    cols: [],
                    rows: [],
                    affected_row_count: Number(info.changes || 0),
                    last_insert_rowid: info.lastInsertRowid !== undefined ? String(info.lastInsertRowid) : null
                  }
                }
              });
            }
          } catch (err) {
            results.push({
              type: 'error',
              error: { message: err.message, code: 'SQL_ERROR' }
            });
          }
        }
      }

      if (!closed && !baton) {
        baton = `baton_${++batonSeq}`;
        activeBatons.add(baton);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ baton: closed ? null : baton, results }));
    });
  });

  return new Promise(resolve => {
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise(r => {
          if (typeof srv.closeAllConnections === 'function') {
            srv.closeAllConnections();
          }
          srv.close(() => {
            try { rawDb.close(); } catch (_) {}
            r();
          });
        })
      });
    });
  });
}

test('Turso HTTP v2 Pipeline 雲端資料庫適配器端對端驗證', async () => {
  const mockTurso = await startMockTursoServer('test-token');
  let app;
  try {
    const started = await startTestApp({
      tursoUrl: mockTurso.url,
      tursoAuthToken: 'test-token'
    });
    app = started.app;
    const baseUrl = started.baseUrl;
    const client = new CookieClient(baseUrl);

    // 1. /api/health 應回傳 db: 'turso'
    const health = await client.get('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.db, 'turso');

    // 2. 註冊帳號
    const reg = await client.post('/api/auth/register', { username: '郭奉孝', password: 'password123' });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.username, '郭奉孝');

    // 3. 並發領取每日免費軍餉 (+50)
    const bonusReqs = await Promise.all(Array.from({ length: 4 }, () => client.post('/api/wallet/daily-bonus')));
    assert.equal(bonusReqs.filter(r => r.status === 200).length, 1);
    assert.equal(bonusReqs.filter(r => r.status === 409).length, 3);

    // 4. 對局開局與結算 (+80)
    const ms = await client.post('/api/matches/start', { mode: 'AI', p0Faction: 'WEI', p1Faction: 'SHU' });
    assert.equal(ms.status, 200);
    const mf = await client.post('/api/matches/finish', { matchId: ms.data.matchId, won: true, turnNumber: 6, finalHp: 22 });
    assert.equal(mf.status, 200);
    assert.equal(mf.data.earnedCoins, 80);

    // 5. 北伐開局與結算 (+68 + 40 + 20 + 100 = 228)
    const cs = await client.post('/api/campaign/start', { mode: 'CRUSADE', faction: 'WEI' });
    assert.equal(cs.status, 200);
    const cf = await client.post('/api/campaign/finish', { runId: cs.data.runId, victory: true, clearedStages: 5, leftoverGold: 200 });
    assert.equal(cf.status, 200);
    assert.equal(cf.data.earnedCoins, 228);

    // 6. 商店購買 (-150)，總餘額應為 50 + 80 + 228 - 150 = 208
    const buy = await client.post('/api/shop/buy', { itemId: 'shop_title_strategist' });
    assert.equal(buy.status, 200);
    assert.equal(buy.data.coinsLeft, 208);

    // 7. 管理員稽核（透過 Turso HTTP）應為 0 異常
    const audit = await admin.auditUsers(app.db);
    assert.equal(audit.totalUsers, 1);
    assert.equal(audit.suspiciousCount, 0);
  } finally {
    if (app) await app.close();
    await mockTurso.close();
  }
});

function signLocalEnvelopeForTest(data) {
  const secret = Buffer.from([
    0x53, 0x61, 0x6e, 0x67, 0x75, 0x6f, 0x5f, 0x33, 0x6b,
    0x4d, 0x44, 0x54, 0x58, 0x5f, 0x76, 0x34, 0x30, 0x21
  ]).toString('utf8') + '7c9a3f1b6e428d55';
  const canon = (val) => {
    if (val === null || typeof val !== 'object') return JSON.stringify(val);
    if (Array.isArray(val)) return '[' + val.map(canon).join(',') + ']';
    const keys = Object.keys(val).sort();
    return '{' + keys.map(k => JSON.stringify(k) + ':' + canon(val[k])).join(',') + '}';
  };
  const sig = crypto.createHash('sha256').update(secret + '::' + canon(data) + '::3').digest('hex');
  return { v: 3, data: JSON.parse(JSON.stringify(data)), sig };
}

test('v4.4：本機進度簽章匯入（訪客／註冊皆保留銅錢與成就、竄改拒絕）與 1v1 20 國力兵不血刃', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const sampleData = {
      wallet: { coins: 180, totalEarned: 180, totalSpent: 0 },
      lifetime: { totalMatches: 3, wins: 2, bestWinStreak: 2, campaignVictories: 1 },
      achievements: { shu_5: 1700000000000, campaign_normal: 1700000000100 },
      cosmetics: {
        ownedCardBacks: ['default'],
        ownedUnitFrames: ['default'],
        ownedBoardSkins: ['default'],
        ownedTitles: []
      },
      equipped: { cardBack: 'default', unitFrame: 'default', boardSkin: 'default', title: null },
      campaignClears: { normal: 1, hard: 0 }
    };

    // 1. 竄改簽章應被忽略（不得入帳本機銅錢）
    const tampered = signLocalEnvelopeForTest(sampleData);
    tampered.data.wallet.coins = 9999;
    const gTamper = new CookieClient(baseUrl);
    const rTamper = await gTamper.post('/api/auth/guest', { localEnvelope: tampered });
    assert.equal(rTamper.status, 201);
    assert.equal(rTamper.data.profile.wallet.coins, 0, '遭竄改之本機簽章不得匯入任何銅錢');

    // 2. 合法簽章於訪客建立時匯入（並可升級為正式帳號保留）
    const validEnv1 = signLocalEnvelopeForTest(sampleData);
    const guestClient = new CookieClient(baseUrl);
    const gOk = await guestClient.post('/api/auth/guest', { localEnvelope: validEnv1 });
    assert.equal(gOk.status, 201);
    assert.equal(gOk.data.profile.wallet.coins, 180);
    assert.ok(gOk.data.profile.achievements.campaign_normal);
    assert.ok(gOk.data.profile.achievements.shu_5);
    assert.equal(gOk.data.profile.campaignClears.normal, 1);

    const up = await guestClient.post('/api/auth/upgrade', { username: '雲端遷徙將軍', password: 'password123' });
    assert.equal(up.status, 200);
    assert.equal(up.data.profile.wallet.coins, 180);

    // 3. 合法簽章於註冊新帳號時匯入 + 1v1 finalHp=20 觸發 clean_win_25
    const validEnv2 = signLocalEnvelopeForTest(sampleData);
    const regClient = new CookieClient(baseUrl);
    const regRes = await regClient.post('/api/auth/register', {
      username: '曹子文將軍',
      password: 'password123',
      localEnvelope: validEnv2
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.data.profile.wallet.coins, 180);
    assert.ok(regRes.data.profile.achievements.campaign_normal);
    assert.ok(regRes.data.profile.achievements.shu_5);

    // 1v1 AI 對戰以 finalHp=20 勝出應解鎖 clean_win_25（25 血起始，門檻 20）
    const ms = await regClient.post('/api/matches/start', { mode: 'AI', p0Faction: 'WEI', p1Faction: 'SHU' });
    assert.equal(ms.status, 200);
    const mf = await regClient.post('/api/matches/finish', { matchId: ms.data.matchId, won: true, turnNumber: 8, finalHp: 20 });
    assert.equal(mf.status, 200);
    assert.ok(mf.data.profile.achievements.clean_win_25, '1v1 國力 20 勝出應解鎖兵不血刃成就');

    const audit = await admin.auditUsers(app.db);
    assert.equal(audit.suspiciousCount, 0);
  } finally {
    await app.close();
  }
});

test('v4.5：北伐第 8～10 關終章結算（雙倍銅錢、武侯再世／克復中原稱號、三印全亮解鎖起始印璽）與《武侯印譜》隱藏成就', async () => {
  const { app, baseUrl } = await startTestApp();
  try {
    const client = new CookieClient(baseUrl);
    await client.post('/api/auth/register', { username: '諸葛孔明', password: 'password123' });

    // 1. 首次通關洛陽線第 10 關
    const c1 = await client.post('/api/campaign/start', { mode: 'EXPEDITION', faction: 'SHU' });
    assert.equal(c1.status, 200);
    const f1 = await client.post('/api/campaign/finish', {
      runId: c1.data.runId,
      victory: true,
      clearedStages: 10,
      leftoverGold: 200,
      relicCount: 4,
      overtimeVictory: true,
      overtimeRouteId: 'luoyang_234',
      overtimeStampId: 'luoyang',
      clearedMain7: true
    });
    assert.equal(f1.status, 200);
    // 10關曲線 = 5+8+12+18+25+35+50+65+80+100 = 398; +160+20 = 578; *2 = 1156
    assert.equal(f1.data.overtimeVictory, true);
    assert.equal(f1.data.multiplier, 2);
    assert.equal(f1.data.settlementCoins, 1156);
    // 解鎖成就：campaign_hard, expedition_title_restore, expedition_clear_10, campaign_4_relics -> 4 * 100 = 400
    assert.equal(f1.data.achCoins, 400);
    assert.equal(f1.data.earnedCoins, 1556);
    const prof1 = f1.data.profile;
    assert.ok(prof1.achievements.expedition_title_restore, '應解鎖【克復中原】稱號成就');
    assert.ok(prof1.achievements.expedition_clear_10, '應解鎖【武侯再世】稱號成就');
    assert.ok(prof1.cosmetics.unlockedTitles.includes('克復中原'));
    assert.ok(prof1.cosmetics.unlockedTitles.includes('武侯再世'));
    assert.deepEqual(prof1.expeditionUnlocks.unlockedOvertimeStamps, ['luoyang']);
    assert.equal(prof1.expeditionUnlocks.canSelectOvertimeRoute, false, '僅 1 印尚未解鎖自選終章');
    assert.equal(prof1.expeditionUnlocks.legendaryStarterSeal, false, '僅 1 印不得提前解鎖傳說起始印璽');

    // 2. 通關東吳線與七星線集齊三印 -> 解鎖 canSelectOvertimeRoute 與 legendaryStarterSeal
    const c2 = await client.post('/api/campaign/start', { mode: 'EXPEDITION', faction: 'WEI' });
    const f2 = await client.post('/api/campaign/finish', {
      runId: c2.data.runId, victory: true, clearedStages: 10, leftoverGold: 0,
      overtimeVictory: true, overtimeRouteId: 'wu_betrayal', clearedMain7: true
    });
    assert.equal(f2.status, 200);
    assert.equal(f2.data.profile.expeditionUnlocks.legendaryStarterSeal, false);

    const c3 = await client.post('/api/campaign/start', { mode: 'EXPEDITION', faction: 'WU' });
    const f3 = await client.post('/api/campaign/finish', {
      runId: c3.data.runId, victory: true, clearedStages: 10, leftoverGold: 0,
      overtimeVictory: true, overtimeRouteId: 'seven_stars', clearedMain7: true
    });
    assert.equal(f3.status, 200);
    const prof3 = f3.data.profile;
    assert.deepEqual(prof3.expeditionUnlocks.unlockedOvertimeStamps, ['luoyang', 'wu', 'seven_stars']);
    assert.equal(prof3.expeditionUnlocks.canSelectOvertimeRoute, true, '三印全亮應解鎖自選終章');
    assert.equal(prof3.expeditionUnlocks.legendaryStarterSeal, true, '三印全亮應同時解鎖傳說起始印璽');

    // 3. 隱藏成就解鎖：純榮譽 0 銅錢（拒絕公開／無效 ID）
    const coinsBeforeHidden = prof3.wallet.coins;
    const badHidden = await client.post('/api/achievements/unlock-hidden', { achievementIds: ['campaign_normal', 'fake_id'] });
    assert.equal(badHidden.status, 400);

    const hiddenRes = await client.post('/api/achievements/unlock-hidden', {
      achievementIds: ['ach_empty_fort', 'ach_white_robe_broken']
    });
    assert.equal(hiddenRes.status, 200);
    assert.equal(hiddenRes.data.profile.wallet.coins, coinsBeforeHidden, '隱藏成就不得發放任何銅錢');
    assert.ok(hiddenRes.data.profile.achievements.ach_empty_fort);
    assert.ok(hiddenRes.data.profile.achievements.ach_white_robe_broken);
    assert.ok(hiddenRes.data.profile.cosmetics.unlockedTitles.includes('空城計師'));
    assert.ok(hiddenRes.data.profile.cosmetics.unlockedStamps.includes('天水伏龍'));

    // 裝備隱藏稱號
    const eqHidden = await client.post('/api/profile/equip', { category: 'TITLE', cosmeticId: '空城計師' });
    assert.equal(eqHidden.status, 200);
    assert.equal(eqHidden.data.profile.cosmetics.equippedTitle, '空城計師');

    // 4. 管理員稽核（含第 10 關雙倍銅錢與隱藏成就）應為 0 異常
    const audit = await admin.auditUsers(app.db);
    assert.equal(audit.suspiciousCount, 0, JSON.stringify(audit));

    // 5. 管理員補發終章印章指令（冪等性與稽核通過）
    const retroClient = new CookieClient(baseUrl);
    await retroClient.post('/api/auth/register', { username: '補登將軍', password: 'password123' });
    const g1 = await admin.grantOvertimeStamp(app.db, '補登將軍', 'wu');
    assert.equal(g1.ok, true);
    assert.equal(g1.addedStamp, true);
    assert.deepEqual(g1.overtimeStamps, ['wu']);
    const g2 = await admin.grantOvertimeStamp(app.db, '補登將軍', 'wu');
    assert.equal(g2.ok, true);
    assert.equal(g2.addedStamp, false, '重複補發應保持冪等');
    const retroProf = await retroClient.get('/api/profile');
    assert.ok(retroProf.data.profile.cosmetics.unlockedTitles.includes('武侯再世'));
    assert.ok(retroProf.data.profile.cosmetics.unlockedTitles.includes('克復中原'));
    assert.deepEqual(retroProf.data.profile.expeditionUnlocks.unlockedOvertimeStamps, ['wu']);
    const auditAfter = await admin.auditUsers(app.db);
    assert.equal(auditAfter.suspiciousCount, 0);
  } finally {
    await app.close();
  }
});
