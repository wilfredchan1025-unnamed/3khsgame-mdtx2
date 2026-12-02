(function (global) {
  'use strict';

  const Sanguo = global.Sanguo = global.Sanguo || {};
  const STORAGE_KEY = 'sanguo_profile_v36';
  const LEGACY_KEY = 'sanguo_profile_v35';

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
    { id: 'clean_win_25', category: '極限操作', name: '兵不血刃', desc: '以我方國力 ≥ 25 點贏得一場對局', target: 1, rewardType: 'frame', rewardId: 'jade_scroll', rewardLabel: '邊框【青玉竹簡框】', getVal: p => p.achievements.clean_win_25 ? 1 : 0 },
    { id: 'luanwu_empty', category: '極限操作', name: '毒士亂武', desc: '使用賈詡【亂武】命中 0 手牌對手觸發全場 2 傷', target: 1, rewardType: 'title', rewardId: '幕後毒士', rewardLabel: '稱號【幕後毒士】', getVal: p => p.achievements.luanwu_empty ? 1 : 0 },
    { id: 'taoyuan_trio', category: '極限操作', name: '桃園結義', desc: '同一場對局中劉備、關羽、張飛同時立於我方戰場', target: 1, rewardType: 'title', rewardId: '桃園同心', rewardLabel: '稱號【桃園同心】', getVal: p => p.achievements.taoyuan_trio ? 1 : 0 },

    // 北伐制霸 (4，預留 v4.0 爬塔連動)
    { id: 'campaign_normal', category: '北伐制霸', name: '初戰告捷', desc: '首次通關「討伐模式（5 關）」（v4.0 開放）', target: 1, rewardType: 'cardBack', rewardId: 'campaign_dragon', rewardLabel: '卡背【北伐・金箔龍印】', getVal: p => Math.min(1, p.campaignClears.normal || 0) },
    { id: 'campaign_hard', category: '北伐制霸', name: '克復中原', desc: '首次通關「北伐模式（7 關）」（v4.0 開放）', target: 1, rewardType: 'frame', rewardId: 'dark_iron', rewardLabel: '邊框【玄鐵霸業框】', getVal: p => Math.min(1, p.campaignClears.hard || 0) },
    { id: 'campaign_all_4', category: '北伐制霸', name: '四路北伐', desc: '以四大勢力各通關至少 1 次討伐或北伐（v4.0 開放）', target: 4, rewardType: 'cardBack', rewardId: 'mountain_river', rewardLabel: '卡背【山河墨韻】', getVal: p => (p.campaignClears.factionsCleared || []).length },
    { id: 'campaign_4_relics', category: '北伐制霸', name: '運籌帷幄', desc: '單次爬塔持有 4 個軍師秘策並通關（v4.0 開放）', target: 1, rewardType: 'title', rewardId: '臥龍鳳雛', rewardLabel: '稱號【臥龍鳳雛】', getVal: p => p.achievements.campaign_4_relics ? 1 : 0 },

    // 累積里程 (1)
    { id: 'matches_30', category: '累積里程', name: '百戰將軍', desc: '累計完成 30 場對局（含一般對戰與連線）', target: 30, rewardType: 'title', rewardId: '百戰將軍', rewardLabel: '稱號【百戰將軍】', getVal: p => Math.min(30, p.lifetime.totalMatches || 0) }
  ];

  function createDefaultProfile() {
    return {
      schemaVersion: 2,
      factionWins: { SHU: 0, WEI: 0, WU: 0, QUN: 0 },
      campaignClears: { normal: 0, hard: 0, factionsCleared: [] },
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
        dailyThreeClaimed: false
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
        equippedCardBack: 'default',
        equippedFrame: 'default',
        equippedBoardSkin: 'default',
        equippedTitle: ''
      }
    };
  }

  let memoryProfile = null;

  function normalizeProfile(raw) {
    const def = createDefaultProfile();
    if (!raw || typeof raw !== 'object') return def;
    const p = Object.assign({}, def, raw);
    p.factionWins = Object.assign({}, def.factionWins, raw.factionWins || {});
    p.campaignClears = Object.assign({}, def.campaignClears, raw.campaignClears || {});
    if (!Array.isArray(p.campaignClears.factionsCleared)) p.campaignClears.factionsCleared = [];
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
    p.wallet = Object.assign({}, def.wallet, raw.wallet || {});
    p.shop = Object.assign({}, def.shop, raw.shop || {});
    if (!Array.isArray(p.shop.purchasedLog)) p.shop.purchasedLog = [];
    // v4.0 Phase 3: 舊存檔升級至 schemaVersion 2 時，依已解鎖成就自動補發銅錢
    if ((raw.schemaVersion || 1) < 2) {
      const achCount = Object.keys(p.achievements || {}).length;
      if (achCount > 0 && p.wallet.totalEarned === 0) {
        const bonus = achCount * 80;
        p.wallet.coins += bonus;
        p.wallet.totalEarned += bonus;
      }
      p.schemaVersion = 2;
    }
    return p;
  }

  function load() {
    if (memoryProfile) return memoryProfile;
    try {
      if (typeof localStorage !== 'undefined') {
        const str = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
        if (str) {
          memoryProfile = normalizeProfile(JSON.parse(str));
          return memoryProfile;
        }
      }
    } catch (_) {}
    memoryProfile = createDefaultProfile();
    return memoryProfile;
  }

  function save(p) {
    memoryProfile = normalizeProfile(p || memoryProfile);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryProfile));
      }
    } catch (_) {}
    return memoryProfile;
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
    }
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

    const p = load();
    const newlyUnlocked = [];
    const me = G.players && G.players[humanIdx];
    const ps = G.stats && G.stats.players && G.stats.players[humanIdx];
    const isWin = G.winner === humanIdx;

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

    if (isWin && me && me.hp >= 25) unlockAchievement(p, 'clean_win_25', newlyUnlocked);

    // 累積型成就判定
    if ((p.factionWins.SHU || 0) >= 5) unlockAchievement(p, 'shu_5', newlyUnlocked);
    if ((p.factionWins.WEI || 0) >= 5) unlockAchievement(p, 'wei_5', newlyUnlocked);
    if ((p.factionWins.WU || 0) >= 5) unlockAchievement(p, 'wu_5', newlyUnlocked);
    if ((p.factionWins.QUN || 0) >= 5) unlockAchievement(p, 'qun_5', newlyUnlocked);
    if (['SHU', 'WEI', 'WU', 'QUN'].every(f => (p.factionWins[f] || 0) >= 3)) {
      unlockAchievement(p, 'all_factions_3', newlyUnlocked);
    }
    if ((p.lifetime.totalMatches || 0) >= 30) unlockAchievement(p, 'matches_30', newlyUnlocked);

    save(p);
    G._newAchievements = newlyUnlocked;
    return newlyUnlocked;
  }

  function equipCardBack(id) {
    const p = load();
    if (!p.cosmetics.unlockedCardBacks.includes(id)) return false;
    p.cosmetics.equippedCardBack = id;
    save(p);
    applyCosmeticsToDOM();
    return true;
  }

  function equipFrame(id) {
    const p = load();
    if (!p.cosmetics.unlockedFrames.includes(id)) return false;
    p.cosmetics.equippedFrame = id;
    save(p);
    applyCosmeticsToDOM();
    return true;
  }

  function equipTitle(title) {
    const p = load();
    if (title !== '' && !p.cosmetics.unlockedTitles.includes(title)) return false;
    p.cosmetics.equippedTitle = title;
    save(p);
    return true;
  }

  function equipBoardSkin(id) {
    const p = load();
    if (!p.cosmetics.unlockedBoardSkins.includes(id)) return false;
    p.cosmetics.equippedBoardSkin = id;
    save(p);
    applyCosmeticsToDOM();
    return true;
  }

  function addCoins(amount) {
    const amt = Math.max(0, Math.floor(Number(amount) || 0));
    if (amt <= 0) return 0;
    const p = load();
    p.wallet.coins = (p.wallet.coins || 0) + amt;
    p.wallet.totalEarned = (p.wallet.totalEarned || 0) + amt;
    save(p);
    return amt;
  }

  function getTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function awardMatchCoins(G, humanIdx = 0) {
    if (!G || G.silent || G.isTutorial || G.mode === 'CAMPAIGN' || G._coinsAwarded) return 0;
    G._coinsAwarded = true;
    const p = load();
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
    if (earned > 0) {
      p.wallet.coins = (p.wallet.coins || 0) + earned;
      p.wallet.totalEarned = (p.wallet.totalEarned || 0) + earned;
    }
    save(p);
    G._earnedCoins = earned;
    return earned;
  }

  function recordCampaignCompletion(run, settlement) {
    const p = load();
    const newlyUnlocked = [];
    if (settlement && settlement.totalCoins > 0) {
      p.wallet.coins = (p.wallet.coins || 0) + settlement.totalCoins;
      p.wallet.totalEarned = (p.wallet.totalEarned || 0) + settlement.totalCoins;
    }
    if (settlement && settlement.victory && run) {
      if (run.mode === 'CRUSADE') {
        p.campaignClears.normal = (p.campaignClears.normal || 0) + 1;
        unlockAchievement(p, 'campaign_normal', newlyUnlocked);
      } else {
        p.campaignClears.hard = (p.campaignClears.hard || 0) + 1;
        unlockAchievement(p, 'campaign_hard', newlyUnlocked);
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
    save(p);
    return { newlyUnlocked, coinsNow: p.wallet.coins };
  }

  function applyCosmeticsToDOM() {
    if (typeof document === 'undefined' || !document.body) return;
    const p = load();
    document.body.dataset.cardBack = p.cosmetics.equippedCardBack || 'default';
    document.body.dataset.unitFrame = p.cosmetics.equippedFrame || 'default';
    document.body.dataset.boardSkin = p.cosmetics.equippedBoardSkin || 'default';
  }

  function exportSaveCode() {
    const p = load();
    const json = JSON.stringify(p);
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
    if (!parsed || typeof parsed !== 'object' || !parsed.factionWins || !parsed.cosmetics) {
      return { ok: false, error: '存檔內容缺少必要欄位。' };
    }
    save(parsed);
    applyCosmeticsToDOM();
    return { ok: true, profile: load() };
  }

  function getUnlockedCount() {
    const p = load();
    return Object.keys(p.achievements || {}).length;
  }

  Sanguo.Profile = {
    CARD_BACKS,
    UNIT_FRAMES,
    ACHIEVEMENTS,
    load,
    save,
    recordMatchResult,
    equipCardBack,
    equipFrame,
    equipTitle,
    equipBoardSkin,
    addCoins,
    awardMatchCoins,
    recordCampaignCompletion,
    applyCosmeticsToDOM,
    exportSaveCode,
    importSaveCode,
    getUnlockedCount
  };
})(window);