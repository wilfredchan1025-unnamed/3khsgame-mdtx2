(function (global) {
  'use strict';

  const Sanguo = global.Sanguo = global.Sanguo || {};
  const STORAGE_KEY = 'sanguo_profile_v37';
  const LEGACY_V36_KEY = 'sanguo_profile_v36';
  const LEGACY_V35_KEY = 'sanguo_profile_v35';
  const ENVELOPE_VERSION = 3;
  const DAILY_BONUS_COINS = 50;
  const ONE_TIME_BONUS_COINS = 500;

  // 混淆組裝密鑰（防止直接字串搜尋與簡單偽造）
  const _K1 = [0x53, 0x61, 0x6e, 0x67, 0x75, 0x6f, 0x5f, 0x33, 0x6b];
  const _K2 = [0x4d, 0x44, 0x54, 0x58, 0x5f, 0x76, 0x34, 0x30, 0x21];
  const _K3 = [0x7c, 0x9a, 0x3f, 0x1b, 0x6e, 0x42, 0x8d, 0x55];

  function getSigningSecret() {
    return _K1.map(c => String.fromCharCode(c)).join('') +
      _K2.map(c => String.fromCharCode(c)).join('') +
      _K3.map(c => c.toString(16).padStart(2, '0')).join('');
  }

  // 純 JS 同步 SHA-256（零外部依賴，支援瀏覽器與 Node.js）
  const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function sha256Hex(str) {
    const utf8 = unescape(encodeURIComponent(str));
    const bytes = [];
    for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i) & 0xff);
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
    bytes.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

    const H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const W = new Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let offset = 0; offset < bytes.length; offset += 64) {
      for (let i = 0; i < 16; i++) {
        const j = offset + i * 4;
        W[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map(v => v.toString(16).padStart(8, '0')).join('');
  }

  function canonicalStringify(val) {
    if (val === null || typeof val !== 'object') return JSON.stringify(val);
    if (Array.isArray(val)) return '[' + val.map(canonicalStringify).join(',') + ']';
    const keys = Object.keys(val).sort();
    return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalStringify(val[k])).join(',') + '}';
  }

  function signPayload(data) {
    const secret = getSigningSecret();
    const body = canonicalStringify(data);
    return sha256Hex(secret + '::' + body + '::' + ENVELOPE_VERSION);
  }

  function verifyPayload(data, sig) {
    if (!data || typeof data !== 'object' || typeof sig !== 'string' || sig.length !== 64) {
      return false;
    }
    return signPayload(data) === sig;
  }

  function deepClone(obj) {
    return obj ? JSON.parse(JSON.stringify(obj)) : obj;
  }

  function deepFreeze(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const val = obj[key];
      if (val && typeof val === 'object' && !Object.isFrozen(val)) {
        deepFreeze(val);
      }
    }
    return obj;
  }

  function toSafeNonNegInt(val, maxVal = 9999999) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(maxVal, Math.floor(n));
  }

  const CARD_BACKS = [
    { id: 'default', name: '宣紙墨韻（預設）', desc: '經典三國水墨紋樣卡背。', unlockText: '預設解鎖', previewClass: 'cb-preview-default' },
    { id: 'shu_bamboo', name: '蜀・臥龍竹影', desc: '翠竹墨韻與漢室赤印交織。', unlockText: '成就【興復漢室】（蜀漢 5 勝）', previewClass: 'cb-preview-shu_bamboo' },
    { id: 'wei_tiger', name: '魏・玄金虎符', desc: '玄藍霸府底紋佐以鎏金虎符。', unlockText: '成就【魏武遺風】（曹魏 5 勝）', previewClass: 'cb-preview-wei_tiger' },
    { id: 'wu_flame', name: '吳・赤壁焰紋', desc: '碧江赤焰交映的江東水師卡背。', unlockText: '成就【江東霸業】（東吳 5 勝）', previewClass: 'cb-preview-wu_flame' },
    { id: 'qun_ink', name: '群・無雙裂墨', desc: '紫金狂草裂墨，盡顯天下群雄之勢。', unlockText: '成就【群雄逐鹿】（群雄 5 勝）', previewClass: 'cb-preview-qun_ink' },
    { id: 'campaign_dragon', name: '北伐・金箔龍印', desc: '金箔蟠龍御印，象徵凱旋歸朝。', unlockText: '成就【初戰告捷】（討伐通關）', previewClass: 'cb-preview-campaign_dragon' },
    { id: 'mountain_river', name: '山河墨韻', desc: '青綠山水與流金星火交融的動態感卡背。', unlockText: '成就【四路北伐】（四勢力皆通關）', previewClass: 'cb-preview-mountain_river' }
  ];

  const UNIT_FRAMES = [
    { id: 'default', name: '素金墨框（預設）', desc: '簡潔沉穩的戰場武將邊框。', unlockText: '預設解鎖', previewClass: 'uf-preview-default' },
    { id: 'gold_dragon', name: '鎏金蟠龍框', desc: '四海歸心的帝王鎏金雙線邊框。', unlockText: '成就【四海歸心】（四勢力各 3 勝）', previewClass: 'uf-preview-gold_dragon' },
    { id: 'crimson_flame', name: '赤焰流光框', desc: '赤壁烈焰熾光環繞的武將框。', unlockText: '成就【火燒連營】（單回合灼燒擊殺 ≥ 3）', previewClass: 'uf-preview-crimson_flame' },
    { id: 'blood_ink', name: '破軍血墨框', desc: '一騎當千的硃砂裂鋒戰框。', unlockText: '成就【一騎當千】（單回合總傷 ≥ 20）', previewClass: 'uf-preview-blood_ink' },
    { id: 'jade_scroll', name: '青玉竹簡框', desc: '溫潤青玉與古簡紋理邊框。', unlockText: '成就【兵不血刃】（國力 ≥ 25 獲勝）', previewClass: 'uf-preview-jade_scroll' },
    { id: 'dark_iron', name: '玄鐵霸業框', desc: '克復中原的厚重玄鐵金釘邊框。', unlockText: '成就【克復中原】（北伐 7 關通關）', previewClass: 'uf-preview-dark_iron' }
  ];

  const ACHIEVEMENTS = [
    // 勢力精通 (5)
    { id: 'shu_5', category: '勢力精通', name: '興復漢室', desc: '使用蜀漢勢力累積獲得 5 場勝利', target: 5, rewardType: 'cardBack', rewardId: 'shu_bamboo', rewardLabel: '卡背【蜀・臥龍竹影】', getVal: p => p.factionWins.SHU || 0 },
    { id: 'wei_5', category: '勢力精通', name: '魏武遺風', desc: '使用曹魏勢力累積獲得 5 場勝利', target: 5, rewardType: 'cardBack', rewardId: 'wei_tiger', rewardLabel: '卡背【魏・玄金虎符】', getVal: p => p.factionWins.WEI || 0 },
    { id: 'wu_5', category: '勢力精通', name: '江東霸業', desc: '使用東吳勢力累積獲得 5 場勝利', target: 5, rewardType: 'cardBack', rewardId: 'wu_flame', rewardLabel: '卡背【吳・赤壁焰紋】', getVal: p => p.factionWins.WU || 0 },
    { id: 'qun_5', category: '勢力精通', name: '群雄逐鹿', desc: '使用群雄勢力累積獲得 5 場勝利', target: 5, rewardType: 'cardBack', rewardId: 'qun_ink', rewardLabel: '卡背【群・無雙裂墨】', getVal: p => p.factionWins.QUN || 0 },
    { id: 'all_factions_3', category: '勢力精通', name: '四海歸心', desc: '蜀、魏、吳、群四勢力皆至少累積 3 勝', target: 4, rewardType: 'frame', rewardId: 'gold_dragon', rewardLabel: '邊框【鎏金蟠龍框】', getVal: p => ['SHU', 'WEI', 'WU', 'QUN'].filter(f => (p.factionWins[f] || 0) >= 3).length },

    // 極限操作 (6)
    { id: 'burn_kill_3', category: '極限操作', name: '火燒連營', desc: '單回合內以灼燒或火攻擊殺 ≥ 3 名敵將', target: 1, rewardType: 'frame', rewardId: 'crimson_flame', rewardLabel: '邊框【赤焰流光框】', getVal: p => p.achievements.burn_kill_3 ? 1 : 0 },
    { id: 'defense_comeback', category: '極限操作', name: '絕地反擊', desc: '觸發國力防線補償且國力曾 ≤ 10 點下逆轉獲勝', target: 1, rewardType: 'title', rewardId: '背水奇謀', rewardLabel: '稱號【背水奇謀】', getVal: p => p.achievements.defense_comeback ? 1 : 0 },
    { id: 'burst_20', category: '極限操作', name: '一騎當千', desc: '單回合累計造成 ≥ 20 點總傷害', target: 20, rewardType: 'frame', rewardId: 'blood_ink', rewardLabel: '邊框【破軍血墨框】', getVal: p => Math.min(20, p.lifetime.maxTurnDamageEver || 0) },
    { id: 'clean_win_25', category: '極限操作', name: '兵不血刃', desc: '以我方國力 ≥ 20 點贏得 1v1 對局（北伐模式需 ≥ 25 點）', target: 1, rewardType: 'frame', rewardId: 'jade_scroll', rewardLabel: '邊框【青玉竹簡框】', getVal: p => p.achievements.clean_win_25 ? 1 : 0 },
    { id: 'luanwu_empty', category: '極限操作', name: '毒士亂武', desc: '使用賈詡【亂武】命中 0 手牌對手觸發全場 2 傷', target: 1, rewardType: 'title', rewardId: '幕後毒士', rewardLabel: '稱號【幕後毒士】', getVal: p => p.achievements.luanwu_empty ? 1 : 0 },
    { id: 'taoyuan_trio', category: '極限操作', name: '桃園結義', desc: '同一場對局中劉備、關羽、張飛同時立於我方戰場', target: 1, rewardType: 'title', rewardId: '桃園同心', rewardLabel: '稱號【桃園同心】', getVal: p => p.achievements.taoyuan_trio ? 1 : 0 },

    // 北伐制霸 (6)
    { id: 'campaign_normal', category: '北伐制霸', name: '初戰告捷', desc: '首次通關「討伐模式（5 關）」（v4.0 開放）', target: 1, rewardType: 'cardBack', rewardId: 'campaign_dragon', rewardLabel: '卡背【北伐・金箔龍印】', getVal: p => Math.min(1, p.campaignClears.normal || 0) },
    { id: 'campaign_hard', category: '北伐制霸', name: '克復中原', desc: '首次通關「北伐模式（7 關）」（v4.0 開放）', target: 1, rewardType: 'frame', rewardId: 'dark_iron', rewardLabel: '邊框【玄鐵霸業框】', getVal: p => Math.min(1, p.campaignClears.hard || 0) },
    { id: 'expedition_title_restore', category: '北伐制霸', name: '興復漢室・北伐', desc: '通關「北伐模式（7 關主線）」或「第 10 關終章」', target: 1, rewardType: 'title', rewardId: '克復中原', rewardLabel: '稱號【克復中原】', getVal: p => Math.min(1, p.campaignClears.hard || 0) },
    { id: 'expedition_clear_10', category: '北伐制霸', name: '星落不滅・逆天改命', desc: '通關「北伐模式第 8～10 關加時終章」', target: 1, rewardType: 'title', rewardId: '武侯再世', rewardLabel: '稱號【武侯再世】＋對應終章印章（三印全亮解鎖傳說起始印璽）', getVal: p => Math.min(1, p.campaignClears.overtime10 || 0) },
    { id: 'campaign_all_4', category: '北伐制霸', name: '四路北伐', desc: '以四大勢力各通關至少 1 次討伐或北伐（v4.0 開放）', target: 4, rewardType: 'cardBack', rewardId: 'mountain_river', rewardLabel: '卡背【山河墨韻】', getVal: p => (p.campaignClears.factionsCleared || []).length },
    { id: 'campaign_4_relics', category: '北伐制霸', name: '運籌帷幄', desc: '單次爬塔持有 4 個軍師秘策並通關（v4.0 開放）', target: 1, rewardType: 'title', rewardId: '臥龍鳳雛', rewardLabel: '稱號【臥龍鳳雛】', getVal: p => p.achievements.campaign_4_relics ? 1 : 0 },

    // 累積里程 (1)
    { id: 'matches_30', category: '累積里程', name: '百戰將軍', desc: '累計完成 30 場對局（含一般對戰與連線）', target: 30, rewardType: 'title', rewardId: '百戰將軍', rewardLabel: '稱號【百戰將軍】', getVal: p => Math.min(30, p.lifetime.totalMatches || 0) }
  ];

  function createDefaultProfile() {
    return {
      schemaVersion: 3,
      factionWins: { SHU: 0, WEI: 0, WU: 0, QUN: 0 },
      campaignClears: { normal: 0, hard: 0, overtime10: 0, factionsCleared: [], rewardedRunIds: [] },
      expeditionUnlocks: {
        clearedMain7: false,
        clearedOvertime10: false,
        legendaryStarterSeal: false,
        unlockedOvertimeStamps: [],
        canSelectOvertimeRoute: false,
        lastOvertimeRouteId: null
      },
      lifetime: {
        totalMatches: 0,
        totalWins: 0,
        maxTurnDamageEver: 0,
        totalComebacks: 0,
        totalBurnKills: 0
      },
      wallet: {
        coins: 0,
        totalEarned: 0,
        totalSpent: 0,
        winStreak: 0,
        dailyDate: '',
        dailyFirstWinClaimed: false,
        dailyMatchesToday: 0,
        dailyThreeClaimed: false,
        dailyBonusDate: '',
        dailyBonusClaims: 0,
        oneTimeBonusClaimed: false
      },
      shop: {
        purchasedLog: []
      },
      achievements: {},
      cosmetics: {
        unlockedCardBacks: ['default'],
        unlockedFrames: ['default'],
        unlockedBoardSkins: ['default'],
        unlockedTitles: [],
        unlockedStamps: [],
        equippedCardBack: 'default',
        equippedFrame: 'default',
        equippedBoardSkin: 'default',
        equippedTitle: ''
      }
    };
  }

  let memoryProfile = null;
  let serverProfile = null;
  let tamperDetected = false;
  let clawbackApplied = false;
  const rewardedGameObjects = new WeakSet();
  const rewardedMatchTokens = new Set();

  if (Sanguo.Api && typeof Sanguo.Api._bindProfileBridge === 'function') {
    Sanguo.Api._bindProfileBridge(
      (prof) => {
        serverProfile = normalizeProfile(prof, { skipWealthAudit: true });
      },
      () => {
        serverProfile = null;
      }
    );
  }

  function validateAndRepairWallet(p) {
    const w = p.wallet;
    w.coins = toSafeNonNegInt(w.coins);
    w.totalEarned = toSafeNonNegInt(w.totalEarned);
    w.totalSpent = toSafeNonNegInt(w.totalSpent);
    w.winStreak = toSafeNonNegInt(w.winStreak, 9999);
    w.dailyMatchesToday = toSafeNonNegInt(w.dailyMatchesToday, 9999);
    w.dailyDate = typeof w.dailyDate === 'string' ? w.dailyDate.slice(0, 16) : '';
    w.dailyFirstWinClaimed = Boolean(w.dailyFirstWinClaimed);
    w.dailyThreeClaimed = Boolean(w.dailyThreeClaimed);
    w.dailyBonusDate = typeof w.dailyBonusDate === 'string' ? w.dailyBonusDate.slice(0, 16) : '';
    w.dailyBonusClaims = toSafeNonNegInt(w.dailyBonusClaims, 3650);
    w.oneTimeBonusClaimed = Boolean(w.oneTimeBonusClaimed);

    // 會計帳本不變量：可用銅錢不得超過 累積獲得 - 累積花費
    const maxAllowed = Math.max(0, w.totalEarned - w.totalSpent);
    if (w.coins > maxAllowed) {
      tamperDetected = true;
      w.coins = maxAllowed;
    }

    // 商店消費紀錄總額不得大於 totalSpent
    const logSpent = (p.shop.purchasedLog || []).reduce((acc, entry) => {
      return acc + toSafeNonNegInt(entry && entry.pricePaid, 100000);
    }, 0);
    if (w.totalSpent < logSpent) {
      tamperDetected = true;
      w.totalSpent = logSpent;
      w.coins = Math.max(0, w.totalEarned - w.totalSpent);
    }
  }

  function computeMaxLegitimateEarned(p) {
    const matches = toSafeNonNegInt(p.lifetime && p.lifetime.totalMatches, 100000);
    const campNormal = toSafeNonNegInt(p.campaignClears && p.campaignClears.normal, 10000);
    const campHard = toSafeNonNegInt(p.campaignClears && p.campaignClears.hard, 10000);
    const campOver10 = toSafeNonNegInt(p.campaignClears && p.campaignClears.overtime10, 10000);
    const achCount = ACHIEVEMENTS.filter(a => Boolean(p.achievements && p.achievements[a.id])).length;
    const bonusClaims = toSafeNonNegInt(p.wallet && p.wallet.dailyBonusClaims, 3650);
    const oneTimeBonus = (p.wallet && p.wallet.oneTimeBonusClaimed) ? ONE_TIME_BONUS_COINS : 0;
    if (matches === 0 && campNormal === 0 && campHard === 0 && campOver10 === 0 && achCount === 0 && bonusClaims === 0 && oneTimeBonus === 0) {
      return 0;
    }
    return matches * 125 + campNormal * 170 + campHard * 270 + campOver10 * 1200 + achCount * 100 + bonusClaims * DAILY_BONUS_COINS + oneTimeBonus + 300;
  }

  function getLegitimateCosmeticSets(p) {
    const cardBacks = new Set(['default']);
    const frames = new Set(['default']);
    const boardSkins = new Set(['default']);
    const titles = new Set();
    const unlockedAch = p.achievements || {};
    for (const ach of ACHIEVEMENTS) {
      if (!unlockedAch[ach.id]) continue;
      if (ach.rewardType === 'cardBack') cardBacks.add(ach.rewardId);
      else if (ach.rewardType === 'frame') frames.add(ach.rewardId);
      else if (ach.rewardType === 'title') titles.add(ach.rewardId);
    }
    const hiddenList = Array.isArray(Sanguo.HIDDEN_ACHIEVEMENTS) ? Sanguo.HIDDEN_ACHIEVEMENTS : [];
    for (const h of hiddenList) {
      if (unlockedAch[h.id] && h.reward && h.reward.type === 'title' && h.reward.value) {
        titles.add(h.reward.value);
      }
    }
    return { cardBacks, frames, boardSkins, titles };
  }

  function auditAndClawbackIllegalWealth(p) {
    const maxPossible = computeMaxLegitimateEarned(p);
    const legit = getLegitimateCosmeticSets(p);

    const extraCardBacks = p.cosmetics.unlockedCardBacks.filter(id => !legit.cardBacks.has(id));
    const extraFrames = p.cosmetics.unlockedFrames.filter(id => !legit.frames.has(id));
    const extraBoardSkins = p.cosmetics.unlockedBoardSkins.filter(id => !legit.boardSkins.has(id));
    const extraTitles = p.cosmetics.unlockedTitles.filter(id => !legit.titles.has(id));
    const shopOnlyCount = extraCardBacks.length + extraFrames.length + extraBoardSkins.length + extraTitles.length;
    const purchaseLogCount = Array.isArray(p.shop.purchasedLog) ? p.shop.purchasedLog.length : 0;

    const isIllegal = (
      p.wallet.totalEarned > maxPossible ||
      p.wallet.coins > maxPossible ||
      p.wallet.totalSpent > maxPossible ||
      shopOnlyCount * 120 > maxPossible ||
      shopOnlyCount > purchaseLogCount
    );

    if (!isIllegal) return false;

    tamperDetected = true;
    clawbackApplied = true;

    p.cosmetics.unlockedCardBacks = p.cosmetics.unlockedCardBacks.filter(id => legit.cardBacks.has(id));
    p.cosmetics.unlockedFrames = p.cosmetics.unlockedFrames.filter(id => legit.frames.has(id));
    p.cosmetics.unlockedBoardSkins = p.cosmetics.unlockedBoardSkins.filter(id => legit.boardSkins.has(id));
    p.cosmetics.unlockedTitles = p.cosmetics.unlockedTitles.filter(id => legit.titles.has(id));

    if (!p.cosmetics.unlockedCardBacks.includes(p.cosmetics.equippedCardBack)) {
      p.cosmetics.equippedCardBack = 'default';
    }
    if (!p.cosmetics.unlockedFrames.includes(p.cosmetics.equippedFrame)) {
      p.cosmetics.equippedFrame = 'default';
    }
    if (!p.cosmetics.unlockedBoardSkins.includes(p.cosmetics.equippedBoardSkin)) {
      p.cosmetics.equippedBoardSkin = 'default';
    }
    if (p.cosmetics.equippedTitle && !p.cosmetics.unlockedTitles.includes(p.cosmetics.equippedTitle)) {
      p.cosmetics.equippedTitle = '';
    }

    p.shop.purchasedLog = [];
    p.wallet.coins = 0;
    p.wallet.totalEarned = 0;
    p.wallet.totalSpent = 0;
    return true;
  }

  function normalizeProfile(raw, opts = {}) {
    const def = createDefaultProfile();
    if (!raw || typeof raw !== 'object') return def;
    const p = Object.assign({}, def, raw);
    p.factionWins = Object.assign({}, def.factionWins, raw.factionWins || {});
    p.campaignClears = Object.assign({}, def.campaignClears, raw.campaignClears || {});
    const VALID_OVERTIME_STAMPS = ['luoyang', 'wu', 'seven_stars'];
    p.expeditionUnlocks = Object.assign({}, def.expeditionUnlocks, raw.expeditionUnlocks || {});
    p.expeditionUnlocks.unlockedOvertimeStamps = Array.from(new Set(
      (Array.isArray(p.expeditionUnlocks.unlockedOvertimeStamps) ? p.expeditionUnlocks.unlockedOvertimeStamps : [])
        .filter(id => VALID_OVERTIME_STAMPS.includes(id))
    ));
    p.expeditionUnlocks.canSelectOvertimeRoute = Boolean(
      p.expeditionUnlocks.canSelectOvertimeRoute ||
      VALID_OVERTIME_STAMPS.every(id => p.expeditionUnlocks.unlockedOvertimeStamps.includes(id))
    );
    p.expeditionUnlocks.legendaryStarterSeal = Boolean(
      p.expeditionUnlocks.legendaryStarterSeal || p.expeditionUnlocks.canSelectOvertimeRoute
    );
    if (!Array.isArray(p.campaignClears.factionsCleared)) p.campaignClears.factionsCleared = [];
    if (!Array.isArray(p.campaignClears.rewardedRunIds)) p.campaignClears.rewardedRunIds = [];
    p.campaignClears.rewardedRunIds = p.campaignClears.rewardedRunIds.slice(-30);
    p.lifetime = Object.assign({}, def.lifetime, raw.lifetime || {});
    p.achievements = Object.assign({}, raw.achievements || {});
    p.cosmetics = Object.assign({}, def.cosmetics, raw.cosmetics || {});
    if (!Array.isArray(p.cosmetics.unlockedCardBacks) || !p.cosmetics.unlockedCardBacks.includes('default')) {
      p.cosmetics.unlockedCardBacks = Array.from(new Set(['default', ...(p.cosmetics.unlockedCardBacks || [])]));
    }
    if (!Array.isArray(p.cosmetics.unlockedFrames) || !p.cosmetics.unlockedFrames.includes('default')) {
      p.cosmetics.unlockedFrames = Array.from(new Set(['default', ...(p.cosmetics.unlockedFrames || [])]));
    }
    if (!Array.isArray(p.cosmetics.unlockedBoardSkins) || !p.cosmetics.unlockedBoardSkins.includes('default')) {
      p.cosmetics.unlockedBoardSkins = Array.from(new Set(['default', ...(p.cosmetics.unlockedBoardSkins || [])]));
    }
    if (!p.cosmetics.equippedBoardSkin) p.cosmetics.equippedBoardSkin = 'default';
    if (!Array.isArray(p.cosmetics.unlockedTitles)) p.cosmetics.unlockedTitles = [];
    if (!Array.isArray(p.cosmetics.unlockedStamps)) p.cosmetics.unlockedStamps = [];
    p.wallet = Object.assign({}, def.wallet, raw.wallet || {});
    p.shop = Object.assign({}, def.shop, raw.shop || {});
    if (!Array.isArray(p.shop.purchasedLog)) p.shop.purchasedLog = [];

    const origSchema = raw.schemaVersion || 1;
    // v4.0 Phase 3: 舊存檔升級至 schemaVersion 2 時，依已解鎖成就自動補發銅錢
    if (origSchema < 2) {
      const achCount = Object.keys(p.achievements || {}).length;
      if (achCount > 0 && p.wallet.totalEarned === 0) {
        const bonus = achCount * 80;
        p.wallet.coins += bonus;
        p.wallet.totalEarned += bonus;
      }
    }

    validateAndRepairWallet(p);

    if (!opts.skipWealthAudit && (origSchema < 3 || opts.forceWealthAudit === true)) {
      auditAndClawbackIllegalWealth(p);
    }
    p.schemaVersion = 3;
    return p;
  }

  function persistProfile(p) {
    memoryProfile = normalizeProfile(p || memoryProfile, { skipWealthAudit: true });
    try {
      if (typeof localStorage !== 'undefined') {
        const envelope = {
          v: ENVELOPE_VERSION,
          data: memoryProfile,
          sig: signPayload(memoryProfile)
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
      }
    } catch (_) {}
    return memoryProfile;
  }

  function loadInternal() {
    if (memoryProfile) return memoryProfile;
    try {
      if (typeof localStorage !== 'undefined') {
        const v37Raw = localStorage.getItem(STORAGE_KEY);
        if (v37Raw) {
          const parsed = JSON.parse(v37Raw);
          if (parsed && parsed.v === ENVELOPE_VERSION && parsed.data && verifyPayload(parsed.data, parsed.sig)) {
            const prevSchema = parsed.data.schemaVersion || 1;
            memoryProfile = normalizeProfile(parsed.data);
            if (prevSchema < 3) {
              persistProfile(memoryProfile);
            }
            return memoryProfile;
          }
          // 新版存檔存在但簽章驗證失敗：判定為遭竄改，絕不降級讀取舊版 key
          tamperDetected = true;
          memoryProfile = createDefaultProfile();
          persistProfile(memoryProfile);
          return memoryProfile;
        }

        // 一次性遷移舊版存檔（僅當 v37 尚未建立時）
        const legacyStr = localStorage.getItem(LEGACY_V36_KEY) || localStorage.getItem(LEGACY_V35_KEY);
        if (legacyStr) {
          const legacyRaw = JSON.parse(legacyStr);
          const migrated = normalizeProfile(legacyRaw, { forceWealthAudit: true });
          memoryProfile = persistProfile(migrated);
          return memoryProfile;
        }
      }
    } catch (_) {
      tamperDetected = true;
    }
    memoryProfile = createDefaultProfile();
    return memoryProfile;
  }

  function getActiveInternal() {
    return serverProfile || loadInternal();
  }

  // 對外只回傳深拷貝並凍結的快照，防止外部直接改寫 memoryProfile
  function load() {
    return deepFreeze(deepClone(getActiveInternal()));
  }

  function isCloudMode() {
    return Boolean(serverProfile);
  }

  function grantReward(p, ach) {
    if (ach.rewardType === 'cardBack') {
      if (!p.cosmetics.unlockedCardBacks.includes(ach.rewardId)) {
        p.cosmetics.unlockedCardBacks.push(ach.rewardId);
      }
    } else if (ach.rewardType === 'frame') {
      if (!p.cosmetics.unlockedFrames.includes(ach.rewardId)) {
        p.cosmetics.unlockedFrames.push(ach.rewardId);
      }
    } else if (ach.rewardType === 'title') {
      if (!p.cosmetics.unlockedTitles.includes(ach.rewardId)) {
        p.cosmetics.unlockedTitles.push(ach.rewardId);
        if (!p.cosmetics.equippedTitle) p.cosmetics.equippedTitle = ach.rewardId;
      }
    } else if (ach.rewardType === 'stamp' && ach.rewardId) {
      if (!Array.isArray(p.cosmetics.unlockedStamps)) p.cosmetics.unlockedStamps = [];
      if (!p.cosmetics.unlockedStamps.includes(ach.rewardId)) {
        p.cosmetics.unlockedStamps.push(ach.rewardId);
      }
    }
  }

  function isAchievementUnlocked(achId) {
    const p = getActiveInternal();
    return Boolean(p && p.achievements && p.achievements[achId]);
  }

  function unlockHiddenAchievements(achDefs = []) {
    if (!Array.isArray(achDefs) || achDefs.length === 0) return [];
    const target = serverProfile || loadInternal();
    const unlockedNow = [];
    const syncIds = [];
    const isoNow = new Date().toISOString();

    for (const def of achDefs) {
      if (!def || !def.id || target.achievements[def.id]) continue;
      target.achievements[def.id] = { unlockedAt: isoNow };
      const rewardObj = def.reward && def.reward.type === 'title'
        ? { rewardType: 'title', rewardId: def.reward.value }
        : (def.reward && def.reward.type === 'stamp' ? { rewardType: 'stamp', rewardId: def.reward.value } : null);
      if (rewardObj) grantReward(target, rewardObj);
      unlockedNow.push(def);
      syncIds.push(def.id);
    }

    if (unlockedNow.length === 0) return [];

    if (serverProfile && Sanguo.Api && typeof Sanguo.Api.isAuthenticated === 'function' && Sanguo.Api.isAuthenticated()) {
      if (typeof Sanguo.Api.unlockHiddenAchievements === 'function') {
        Sanguo.Api.unlockHiddenAchievements(syncIds).catch(() => {});
      }
    } else {
      persistProfile(target);
    }
    return unlockedNow;
  }

  function unlockAchievement(p, achId, newlyUnlocked) {
    if (p.achievements[achId]) return false;
    const ach = ACHIEVEMENTS.find(a => a.id === achId);
    if (!ach) return false;
    p.achievements[achId] = { unlockedAt: new Date().toISOString() };
    grantReward(p, ach);
    if (Array.isArray(newlyUnlocked)) newlyUnlocked.push(ach);
    return true;
  }

  function recordMatchResult(G, humanIdx = 0) {
    if (!G || G.silent || G._profileRecorded || G.isTutorial) return [];
    if (G.phase !== 'GAMEOVER') return [];
    G._profileRecorded = true;

    const me = G.players && G.players[humanIdx];
    const ps = G.stats && G.stats.players && G.stats.players[humanIdx];
    const isWin = G.winner === humanIdx;

    if (serverProfile && Sanguo.Api && typeof Sanguo.Api.isAuthenticated === 'function' && Sanguo.Api.isAuthenticated()) {
      if (G._serverMatchId && !G._serverMatchSubmitted && G.mode !== 'CAMPAIGN') {
        G._serverMatchSubmitted = true;
        Sanguo.Api.finishMatch({
          matchId: G._serverMatchId,
          won: isWin,
          isDraw: G.winner === 'DRAW',
          turnNumber: G.turnNumber || 1,
          finalHp: me ? me.hp : 0,
          maxTurnDamage: ps ? (ps.maxTurnDamage || 0) : 0,
          maxTurnBurnKills: ps ? (ps.maxTurnBurnKills || 0) : 0,
          comebacks: ps ? (ps.comebacks || 0) : 0,
          minHp: ps ? (ps.minHp !== undefined ? ps.minHp : 30) : 30,
          triggeredDefenseLine: Boolean(ps && ps.triggeredDefenseLine),
          luanwuEmptyHandHit: Boolean(ps && ps.luanwuEmptyHandHit),
          taoyuanTrio: Boolean(ps && ps.taoyuanTrio)
        }).then(res => {
          if (res && res.ok) {
            G._earnedCoins = res.earnedCoins || 0;
            G._newAchievements = Array.isArray(res.newlyUnlocked) ? res.newlyUnlocked : [];
            if (global.Sanguo.DevBridge && typeof global.Sanguo.DevBridge.rerender === 'function') {
              global.Sanguo.DevBridge.rerender();
            }
          }
        }).catch(() => {});
      }
      return [];
    }

    const p = loadInternal();
    const newlyUnlocked = [];

    p.lifetime.totalMatches = (p.lifetime.totalMatches || 0) + 1;
    if (isWin) {
      p.lifetime.totalWins = (p.lifetime.totalWins || 0) + 1;
      if (me && me.faction && typeof p.factionWins[me.faction] === 'number') {
        p.factionWins[me.faction] += 1;
      }
    }

    if (ps) {
      if ((ps.maxTurnDamage || 0) > (p.lifetime.maxTurnDamageEver || 0)) {
        p.lifetime.maxTurnDamageEver = ps.maxTurnDamage;
      }
      p.lifetime.totalComebacks = (p.lifetime.totalComebacks || 0) + (ps.comebacks || 0);
      p.lifetime.totalBurnKills = (p.lifetime.totalBurnKills || 0) + (ps.maxTurnBurnKills || 0);

      if ((ps.maxTurnBurnKills || 0) >= 3) unlockAchievement(p, 'burn_kill_3', newlyUnlocked);
      if ((ps.maxTurnDamage || 0) >= 20) unlockAchievement(p, 'burst_20', newlyUnlocked);
      if (isWin && ps.triggeredDefenseLine && (ps.minHp || 30) <= 10) {
        unlockAchievement(p, 'defense_comeback', newlyUnlocked);
      }
      if (ps.luanwuEmptyHandHit) unlockAchievement(p, 'luanwu_empty', newlyUnlocked);
      if (ps.taoyuanTrio) unlockAchievement(p, 'taoyuan_trio', newlyUnlocked);
    }

    const cleanThreshold = G.mode === 'CAMPAIGN' ? 25 : 20;
    if (isWin && me && me.hp >= cleanThreshold) unlockAchievement(p, 'clean_win_25', newlyUnlocked);

    // 累積型成就判定
    if ((p.factionWins.SHU || 0) >= 5) unlockAchievement(p, 'shu_5', newlyUnlocked);
    if ((p.factionWins.WEI || 0) >= 5) unlockAchievement(p, 'wei_5', newlyUnlocked);
    if ((p.factionWins.WU || 0) >= 5) unlockAchievement(p, 'wu_5', newlyUnlocked);
    if ((p.factionWins.QUN || 0) >= 5) unlockAchievement(p, 'qun_5', newlyUnlocked);
    if (['SHU', 'WEI', 'WU', 'QUN'].every(f => (p.factionWins[f] || 0) >= 3)) {
      unlockAchievement(p, 'all_factions_3', newlyUnlocked);
    }
    if ((p.lifetime.totalMatches || 0) >= 30) unlockAchievement(p, 'matches_30', newlyUnlocked);

    persistProfile(p);
    G._newAchievements = newlyUnlocked;
    awardMatchCoins(G, humanIdx);
    return newlyUnlocked;
  }

  function equipCardBack(id) {
    if (serverProfile && Sanguo.Api && typeof Sanguo.Api.isAuthenticated === 'function' && Sanguo.Api.isAuthenticated()) {
      if (!serverProfile.cosmetics.unlockedCardBacks.includes(id)) return false;
      serverProfile.cosmetics.equippedCardBack = id;
      applyCosmeticsToDOM();
      Sanguo.Api.equipCosmetic('CARD_BACK', id).catch(() => {});
      return true;
    }
    const p = loadInternal();
    if (!p.cosmetics.unlockedCardBacks.includes(id)) return false;
    p.cosmetics.equippedCardBack = id;
    persistProfile(p);
    applyCosmeticsToDOM();
    return true;
  }

  function equipFrame(id) {
    if (serverProfile && Sanguo.Api && typeof Sanguo.Api.isAuthenticated === 'function' && Sanguo.Api.isAuthenticated()) {
      if (!serverProfile.cosmetics.unlockedFrames.includes(id)) return false;
      serverProfile.cosmetics.equippedFrame = id;
      applyCosmeticsToDOM();
      Sanguo.Api.equipCosmetic('UNIT_FRAME', id).catch(() => {});
      return true;
    }
    const p = loadInternal();
    if (!p.cosmetics.unlockedFrames.includes(id)) return false;
    p.cosmetics.equippedFrame = id;
    persistProfile(p);
    applyCosmeticsToDOM();
    return true;
  }

  function equipTitle(title) {
    if (serverProfile && Sanguo.Api && typeof Sanguo.Api.isAuthenticated === 'function' && Sanguo.Api.isAuthenticated()) {
      if (title !== '' && !serverProfile.cosmetics.unlockedTitles.includes(title)) return false;
      serverProfile.cosmetics.equippedTitle = title;
      Sanguo.Api.equipCosmetic('TITLE', title).catch(() => {});
      return true;
    }
    const p = loadInternal();
    if (title !== '' && !p.cosmetics.unlockedTitles.includes(title)) return false;
    p.cosmetics.equippedTitle = title;
    persistProfile(p);
    return true;
  }

  function equipBoardSkin(id) {
    if (serverProfile && Sanguo.Api && typeof Sanguo.Api.isAuthenticated === 'function' && Sanguo.Api.isAuthenticated()) {
      if (!serverProfile.cosmetics.unlockedBoardSkins.includes(id)) return false;
      serverProfile.cosmetics.equippedBoardSkin = id;
      applyCosmeticsToDOM();
      Sanguo.Api.equipCosmetic('BOARD_SKIN', id).catch(() => {});
      return true;
    }
    const p = loadInternal();
    if (!p.cosmetics.unlockedBoardSkins.includes(id)) return false;
    p.cosmetics.equippedBoardSkin = id;
    persistProfile(p);
    applyCosmeticsToDOM();
    return true;
  }

  // 專屬商店扣款與解鎖交易（取代外部呼叫 save）
  function purchaseCosmetic(item, expectedPrice) {
    if (!item || typeof item !== 'object' || !item.id || !item.category || !item.cosmeticId) {
      return { ok: false, msg: '商品資料無效' };
    }
    const price = Math.floor(Number(expectedPrice));
    if (!Number.isSafeInteger(price) || price <= 0) {
      return { ok: false, msg: '商品價格異常' };
    }
    // 若商店目錄已載入，交叉核對價格不得低於特惠價（8折）或高於原價
    if (Sanguo.Shop && Array.isArray(Sanguo.Shop.SHOP_CATALOG)) {
      const catalogItem = Sanguo.Shop.SHOP_CATALOG.find(x => x.id === item.id);
      if (!catalogItem) return { ok: false, msg: '找不到該商品' };
      const minValid = catalogItem.dailyEligible ? Math.round(catalogItem.price * 0.8) : catalogItem.price;
      if (price < minValid || price > catalogItem.price) {
        return { ok: false, msg: '價格校驗失敗' };
      }
    }

    const p = loadInternal();
    if (item.category === 'CARD_BACK' && p.cosmetics.unlockedCardBacks.includes(item.cosmeticId)) {
      return { ok: false, msg: '已擁有此外觀' };
    }
    if (item.category === 'UNIT_FRAME' && p.cosmetics.unlockedFrames.includes(item.cosmeticId)) {
      return { ok: false, msg: '已擁有此外觀' };
    }
    if (item.category === 'BOARD_SKIN' && p.cosmetics.unlockedBoardSkins.includes(item.cosmeticId)) {
      return { ok: false, msg: '已擁有此外觀' };
    }
    if (item.category === 'TITLE' && p.cosmetics.unlockedTitles.includes(item.cosmeticId)) {
      return { ok: false, msg: '已擁有此外觀' };
    }

    if ((p.wallet.coins || 0) < price) {
      return { ok: false, msg: `銅錢不足（需要 ${price} 銅錢）` };
    }

    p.wallet.coins -= price;
    p.wallet.totalSpent = (p.wallet.totalSpent || 0) + price;

    if (item.category === 'CARD_BACK') p.cosmetics.unlockedCardBacks.push(item.cosmeticId);
    else if (item.category === 'UNIT_FRAME') p.cosmetics.unlockedFrames.push(item.cosmeticId);
    else if (item.category === 'BOARD_SKIN') p.cosmetics.unlockedBoardSkins.push(item.cosmeticId);
    else if (item.category === 'TITLE') p.cosmetics.unlockedTitles.push(item.cosmeticId);
    else return { ok: false, msg: '未知的商品類型' };

    p.shop.purchasedLog.push({ itemId: item.id, pricePaid: price, at: Date.now() });
    persistProfile(p);
    return { ok: true, coinsLeft: p.wallet.coins };
  }

  function getTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function awardMatchCoins(G, humanIdx = 0) {
    if (!G || typeof G !== 'object' || G.silent || G.isTutorial || G.mode === 'CAMPAIGN' || G._coinsAwarded) return 0;
    if (G.phase !== 'GAMEOVER' || !Array.isArray(G.players) || G.players.length !== 2) return 0;
    if (!Number.isInteger(G.turnNumber) || G.turnNumber < 1 || !G.stats || !Array.isArray(G.stats.players)) return 0;
    if (rewardedGameObjects.has(G)) return 0;
    if (G._matchToken && rewardedMatchTokens.has(G._matchToken)) return 0;

    rewardedGameObjects.add(G);
    if (G._matchToken) rewardedMatchTokens.add(G._matchToken);
    G._coinsAwarded = true;

    const p = loadInternal();
    const today = getTodayStr();
    if (p.wallet.dailyDate !== today) {
      p.wallet.dailyDate = today;
      p.wallet.dailyFirstWinClaimed = false;
      p.wallet.dailyMatchesToday = 0;
      p.wallet.dailyThreeClaimed = false;
    }
    const won = G.winner === humanIdx;
    const turns = G.turnNumber || 0;
    let earned = 0;
    if (won) {
      p.wallet.winStreak = (p.wallet.winStreak || 0) + 1;
      const streakBonus = p.wallet.winStreak >= 2 ? Math.min(15, (p.wallet.winStreak - 1) * 5) : 0;
      earned += 30 + streakBonus;
      if (!p.wallet.dailyFirstWinClaimed) {
        p.wallet.dailyFirstWinClaimed = true;
        earned += 50;
      }
    } else {
      p.wallet.winStreak = 0;
      if (turns >= 4) earned += 12;
    }
    p.wallet.dailyMatchesToday = (p.wallet.dailyMatchesToday || 0) + 1;
    if (p.wallet.dailyMatchesToday >= 3 && !p.wallet.dailyThreeClaimed) {
      p.wallet.dailyThreeClaimed = true;
      earned += 30;
    }
    earned = Math.min(125, Math.max(0, Math.floor(earned)));
    if (earned > 0) {
      p.wallet.coins = (p.wallet.coins || 0) + earned;
      p.wallet.totalEarned = (p.wallet.totalEarned || 0) + earned;
    }
    persistProfile(p);
    G._earnedCoins = earned;
    return earned;
  }

  function recordCampaignCompletion(run, settlement) {
    if (serverProfile && Sanguo.Api && typeof Sanguo.Api.isAuthenticated === 'function' && Sanguo.Api.isAuthenticated()) {
      if (run && run._serverRunId && !run._serverSubmitted) {
        run._serverSubmitted = true;
        Sanguo.Api.finishCampaign({
          runId: run._serverRunId,
          victory: Boolean(settlement && settlement.victory),
          clearedStages: run.clearedStages || 0,
          leftoverGold: run.gold || 0,
          relicCount: Array.isArray(run.relics) ? run.relics.length : 0,
          overtimeVictory: Boolean(settlement && settlement.overtimeVictory),
          overtimeDefeatProtection: Boolean(settlement && settlement.overtimeDefeatProtection),
          overtimeRouteId: (settlement && settlement.overtimeRouteId) || run.overtimeRouteId || null,
          overtimeStampId: (settlement && settlement.overtimeStampId) || null,
          clearedMain7: Boolean(settlement && settlement.clearedMain7)
        }).catch(() => {});
      }
      return { newlyUnlocked: [], coinsNow: serverProfile.wallet.coins, pendingCloud: true };
    }

    const p = loadInternal();
    const newlyUnlocked = [];
    const runKey = run && (run.runId || run.id);
    if (!run || typeof run !== 'object' || typeof runKey !== 'string' || !runKey) {
      return { newlyUnlocked, coinsNow: p.wallet.coins };
    }
    // 防止同一場北伐 runId 重複領取結算銅錢
    if (p.campaignClears.rewardedRunIds.includes(runKey)) {
      return { newlyUnlocked, coinsNow: p.wallet.coins };
    }
    p.campaignClears.rewardedRunIds.push(runKey);
    if (p.campaignClears.rewardedRunIds.length > 30) {
      p.campaignClears.rewardedRunIds = p.campaignClears.rewardedRunIds.slice(-30);
    }

    if (settlement && settlement.totalCoins > 0) {
      const cap = (settlement.overtimeVictory) ? 1200 : 270;
      const safeCoins = Math.min(cap, toSafeNonNegInt(settlement.totalCoins, cap));
      p.wallet.coins = (p.wallet.coins || 0) + safeCoins;
      p.wallet.totalEarned = (p.wallet.totalEarned || 0) + safeCoins;
    }
    if (settlement && (settlement.victory || settlement.clearedMain7) && run) {
      if (run.mode === 'CRUSADE') {
        p.campaignClears.normal = (p.campaignClears.normal || 0) + 1;
        unlockAchievement(p, 'campaign_normal', newlyUnlocked);
      } else {
        p.campaignClears.hard = (p.campaignClears.hard || 0) + 1;
        p.expeditionUnlocks.clearedMain7 = true;
        unlockAchievement(p, 'campaign_hard', newlyUnlocked);
        unlockAchievement(p, 'expedition_title_restore', newlyUnlocked);
        if (run.isOvertime && run.overtimeRouteId) {
          p.expeditionUnlocks.lastOvertimeRouteId = run.overtimeRouteId;
        }
        if (settlement.overtimeVictory && !settlement.overtimeDefeatProtection) {
          p.campaignClears.overtime10 = (p.campaignClears.overtime10 || 0) + 1;
          p.expeditionUnlocks.clearedOvertime10 = true;
          const stampId = settlement.overtimeStampId || (
            run.overtimeRouteId && Sanguo.OvertimeRegistry
              ? Sanguo.OvertimeRegistry.getRoute(run.overtimeRouteId).stampId
              : null
          );
          const VALID_OVERTIME_STAMPS = ['luoyang', 'wu', 'seven_stars'];
          if (!Array.isArray(p.expeditionUnlocks.unlockedOvertimeStamps)) {
            p.expeditionUnlocks.unlockedOvertimeStamps = [];
          }
          if (stampId && VALID_OVERTIME_STAMPS.includes(stampId) && !p.expeditionUnlocks.unlockedOvertimeStamps.includes(stampId)) {
            p.expeditionUnlocks.unlockedOvertimeStamps.push(stampId);
          }
          if (VALID_OVERTIME_STAMPS.every(id => p.expeditionUnlocks.unlockedOvertimeStamps.includes(id))) {
            p.expeditionUnlocks.canSelectOvertimeRoute = true;
            p.expeditionUnlocks.legendaryStarterSeal = true;
          }
          unlockAchievement(p, 'expedition_clear_10', newlyUnlocked);
        }
      }
      if (run.faction && !p.campaignClears.factionsCleared.includes(run.faction)) {
        p.campaignClears.factionsCleared.push(run.faction);
      }
      if (p.campaignClears.factionsCleared.length >= 4) {
        unlockAchievement(p, 'campaign_all_4', newlyUnlocked);
      }
      if (Array.isArray(run.relics) && run.relics.length >= 4) {
        unlockAchievement(p, 'campaign_4_relics', newlyUnlocked);
      }
    }
    // 成就解鎖額外發放銅錢
    if (newlyUnlocked.length > 0) {
      const achCoins = newlyUnlocked.length * 100;
      p.wallet.coins += achCoins;
      p.wallet.totalEarned += achCoins;
    }
    persistProfile(p);
    return { newlyUnlocked, coinsNow: p.wallet.coins };
  }

  function applyCosmeticsToDOM() {
    if (typeof document === 'undefined' || !document.body) return;
    const p = getActiveInternal();
    document.body.dataset.cardBack = p.cosmetics.equippedCardBack || 'default';
    document.body.dataset.unitFrame = p.cosmetics.equippedFrame || 'default';
    document.body.dataset.boardSkin = p.cosmetics.equippedBoardSkin || 'default';
  }

  function exportSaveCode() {
    const p = loadInternal();
    const envelope = {
      v: ENVELOPE_VERSION,
      data: p,
      sig: signPayload(p)
    };
    const json = JSON.stringify(envelope);
    try {
      if (typeof btoa === 'function') {
        return btoa(unescape(encodeURIComponent(json)));
      }
    } catch (_) {}
    return json;
  }

  function importSaveCode(code) {
    if (!code || typeof code !== 'string') return { ok: false, error: '存檔代碼為空' };
    const trimmed = code.trim();
    let parsed = null;
    try {
      parsed = JSON.parse(trimmed);
    } catch (_) {
      try {
        if (typeof atob === 'function') {
          parsed = JSON.parse(decodeURIComponent(escape(atob(trimmed))));
        }
      } catch (e2) {
        return { ok: false, error: '存檔代碼格式不正確，請確認已完整複製。' };
      }
    }
    // 強制檢查簽章封裝，拒絕未簽章或簽章不符的存檔代碼
    if (!parsed || typeof parsed !== 'object' || parsed.v !== ENVELOPE_VERSION || !parsed.data || !verifyPayload(parsed.data, parsed.sig)) {
      return { ok: false, error: '存檔代碼驗證失敗或已遭竄改，無法匯入。' };
    }
    const inner = parsed.data;
    if (!inner || typeof inner !== 'object' || !inner.factionWins || !inner.cosmetics) {
      return { ok: false, error: '存檔內容缺少必要欄位。' };
    }
    const cleaned = normalizeProfile(inner);
    persistProfile(cleaned);
    applyCosmeticsToDOM();
    return { ok: true, profile: load() };
  }

  function getUnlockedCount() {
    const p = getActiveInternal();
    return ACHIEVEMENTS.filter(a => Boolean(p.achievements && p.achievements[a.id])).length;
  }

  function getTamperStatus() {
    return tamperDetected;
  }

  function getClawbackStatus() {
    return clawbackApplied;
  }

  function canClaimDailyBonus() {
    const p = getActiveInternal();
    return ((p.wallet && p.wallet.dailyBonusDate) || '') !== getTodayStr();
  }

  function claimDailyBonus() {
    if (serverProfile && Sanguo.Api && typeof Sanguo.Api.isAuthenticated === 'function' && Sanguo.Api.isAuthenticated()) {
      return { ok: false, error: '雲端帳號模式請使用非同步領取' };
    }
    const p = loadInternal();
    const today = getTodayStr();
    if (p.wallet.dailyBonusDate === today) {
      return { ok: false, error: '今日免費軍餉已領取，請明日再來！' };
    }
    p.wallet.dailyBonusDate = today;
    p.wallet.dailyBonusClaims = toSafeNonNegInt((p.wallet.dailyBonusClaims || 0) + 1, 3650);
    p.wallet.coins = toSafeNonNegInt((p.wallet.coins || 0) + DAILY_BONUS_COINS);
    p.wallet.totalEarned = toSafeNonNegInt((p.wallet.totalEarned || 0) + DAILY_BONUS_COINS);
    persistProfile(p);
    return { ok: true, bonusCoins: DAILY_BONUS_COINS, coinsNow: p.wallet.coins };
  }

  async function claimDailyBonusAsync() {
    const Api = Sanguo.Api;
    if (Api && typeof Api.isAuthenticated === 'function' && Api.isAuthenticated()) {
      return Api.claimDailyBonus();
    }
    return claimDailyBonus();
  }

  function canClaimOneTimeBonus() {
    const p = getActiveInternal();
    return !(p.wallet && p.wallet.oneTimeBonusClaimed);
  }

  function claimOneTimeBonus() {
    if (serverProfile && Sanguo.Api && typeof Sanguo.Api.isAuthenticated === 'function' && Sanguo.Api.isAuthenticated()) {
      return { ok: false, error: '雲端帳號模式請使用非同步領取' };
    }
    const p = loadInternal();
    if (p.wallet.oneTimeBonusClaimed) {
      return { ok: false, error: '一次性 500 銅錢福利已領取過！' };
    }
    p.wallet.oneTimeBonusClaimed = true;
    p.wallet.coins = toSafeNonNegInt((p.wallet.coins || 0) + ONE_TIME_BONUS_COINS);
    p.wallet.totalEarned = toSafeNonNegInt((p.wallet.totalEarned || 0) + ONE_TIME_BONUS_COINS);
    persistProfile(p);
    return { ok: true, bonusCoins: ONE_TIME_BONUS_COINS, coinsNow: p.wallet.coins };
  }

  async function claimOneTimeBonusAsync() {
    const Api = Sanguo.Api;
    if (Api && typeof Api.isAuthenticated === 'function' && Api.isAuthenticated()) {
      return Api.claimOneTimeBonus();
    }
    return claimOneTimeBonus();
  }

  function devGrantCoins(amount) {
    if (serverProfile) {
      return { ok: false, error: '雲端帳號模式不支援本地調幣' };
    }
    if (!global.Sanguo || !global.Sanguo.DevMod || typeof global.Sanguo.DevMod.isAuthorized !== 'function' || !global.Sanguo.DevMod.isAuthorized()) {
      return { ok: false, error: '未授權的開發者操作' };
    }
    const delta = Math.floor(Number(amount) || 0);
    if (delta === 0) return { ok: false, error: '金額無效' };
    const p = loadInternal();
    p.wallet.coins = toSafeNonNegInt((p.wallet.coins || 0) + delta);
    if (delta > 0) {
      p.wallet.totalEarned = toSafeNonNegInt((p.wallet.totalEarned || 0) + delta);
    }
    persistProfile(p);
    return { ok: true, coins: p.wallet.coins };
  }

  function hasLegendaryStarterSeal() {
    const p = getActiveInternal();
    return Boolean(p && p.expeditionUnlocks && p.expeditionUnlocks.legendaryStarterSeal);
  }

  function getUnlockedOvertimeStamps() {
    const p = getActiveInternal();
    return (p && p.expeditionUnlocks && Array.isArray(p.expeditionUnlocks.unlockedOvertimeStamps))
      ? p.expeditionUnlocks.unlockedOvertimeStamps.slice()
      : [];
  }

  function canSelectOvertimeRoute() {
    const p = getActiveInternal();
    return Boolean(p && p.expeditionUnlocks && p.expeditionUnlocks.canSelectOvertimeRoute);
  }

  function getLastOvertimeRouteId() {
    const p = getActiveInternal();
    return (p && p.expeditionUnlocks && p.expeditionUnlocks.lastOvertimeRouteId) || null;
  }

  const MIGRATED_FLAG_KEY = 'sanguo_profile_migrated_v1';

  function getSignedLocalEnvelope() {
    try {
      if (typeof localStorage === 'undefined') return null;
      if (localStorage.getItem(MIGRATED_FLAG_KEY) === '1') return null;
      loadInternal();
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.v !== ENVELOPE_VERSION || !parsed.data || !verifyPayload(parsed.data, parsed.sig)) {
        return null;
      }
      const d = parsed.data;
      const hasProgress = Boolean(
        (d.wallet && (d.wallet.coins > 0 || d.wallet.totalEarned > 0 || d.wallet.oneTimeBonusClaimed)) ||
        (d.lifetime && d.lifetime.totalMatches > 0) ||
        (d.achievements && Object.keys(d.achievements).length > 0) ||
        (d.campaignClears && ((d.campaignClears.normal || 0) + (d.campaignClears.hard || 0)) > 0)
      );
      return hasProgress ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function markLocalProfileMigrated() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MIGRATED_FLAG_KEY, '1');
      }
    } catch (_) {}
  }

  Sanguo.Profile = Object.freeze({
    CARD_BACKS,
    UNIT_FRAMES,
    ACHIEVEMENTS,
    DAILY_BONUS_COINS,
    ONE_TIME_BONUS_COINS,
    load,
    isCloudMode,
    canClaimDailyBonus,
    claimDailyBonus,
    claimDailyBonusAsync,
    canClaimOneTimeBonus,
    claimOneTimeBonus,
    claimOneTimeBonusAsync,
    recordMatchResult,
    equipCardBack,
    equipFrame,
    equipTitle,
    equipBoardSkin,
    purchaseCosmetic,
    awardMatchCoins,
    recordCampaignCompletion,
    hasLegendaryStarterSeal,
    getUnlockedOvertimeStamps,
    canSelectOvertimeRoute,
    getLastOvertimeRouteId,
    applyCosmeticsToDOM,
    exportSaveCode,
    importSaveCode,
    getUnlockedCount,
    isAchievementUnlocked,
    unlockHiddenAchievements,
    getTamperStatus,
    getClawbackStatus,
    devGrantCoins,
    getSignedLocalEnvelope,
    markLocalProfileMigrated
  });
})(typeof window !== 'undefined' ? window : globalThis);
