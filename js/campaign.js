(function (global) {
  'use strict';

  const SCHEMA_VERSION = 2;
  const STORAGE_KEY = 'sanguo_campaign_v40';
  const MIN_DECK_SIZE_FOR_REMOVAL = 18;
  const MAX_RELICS = 5;
  const INITIAL_HP = 30;
  const INITIAL_GOLD = 100;
  const POST_BATTLE_HEAL_RATIO = 0.30;
  const STAGE_COIN_CURVE = [5, 8, 12, 18, 25, 35, 50, 65, 80, 100];

  // ==========================================
  // 1. 決定性種子偽隨機 (mulberry32)
  // ==========================================
  function createRng(seed) {
    let a = (seed >>> 0) || 1;
    return function next() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function nextSeed(run) {
    run.rngStep = (run.rngStep || 0) + 1;
    return ((run.runSeed || 20261202) + run.rngStep * 2654435761) >>> 0;
  }

  function shuffleWithRng(list, rng) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  // ==========================================
  // 2. 7 層名將 Boss 路線定義（對齊 v3.8.1 卡池）
  // ==========================================
  const BOSS_STAGES = [
    {
      stageNo: 1,
      id: 'boss_huaxiong',
      name: '汜水先鋒・華雄',
      theme: '西涼快攻',
      faction: 'QUN',
      aiDifficulty: 'easy',
      hp: 18,
      passiveId: 'yaowu_xiandeng',
      passiveName: '耀武先登',
      passiveDesc: 'Boss 首張登場的 ≤3 費武將獲得 +1 攻擊。',
      rewardGold: 65,
      signatureCards: ['qun_huaxiong', 'qun_dongzhuo']
    },
    {
      stageNo: 2,
      id: 'boss_zhangjiao',
      name: '太平天公・張角',
      theme: '黃巾鋪場',
      faction: 'QUN',
      aiDifficulty: 'easy',
      hp: 22,
      passiveId: 'cangtian_yisi',
      passiveName: '蒼天已死',
      passiveDesc: '偶數回合結束若 Boss 場上有空位，自動召喚 1 名 2/2「黃巾力士」。',
      rewardGold: 55,
      signatureCards: ['qun_zhangjiao', 'qun_hetaihou']
    },
    {
      stageNo: 3,
      id: 'boss_yuanshao',
      name: '河北盟主・袁紹',
      theme: '四世三公・顏良文醜',
      faction: 'QUN',
      aiDifficulty: 'normal',
      hp: 25,
      passiveId: 'sishi_sangong',
      passiveName: '四世三公',
      passiveDesc: 'Boss 每回合首張武將獲 +1 臨時護甲；顏良、文醜同場各 +1 攻。',
      rewardGold: 75,
      signatureCards: ['qun_yuanshao', 'qun_yanliang', 'qun_wenchou']
    },
    {
      stageNo: 4,
      id: 'boss_dongzhuo_liru',
      name: '西涼毒士・董卓＆賈詡＆李儒',
      theme: '群雄毒謀',
      faction: 'QUN',
      aiDifficulty: 'normal',
      hp: 28,
      passiveId: 'luanwu_yuwei',
      passiveName: '亂武餘威',
      passiveDesc: '場上武將陣亡時，最左友軍本回合 -1 攻；第 2 回合起使我方最左武將中毒。',
      rewardGold: 110,
      signatureCards: ['qun_dongzhuo', 'qun_jiaxu', 'qun_liru', 'qun_hetaihou']
    },
    {
      stageNo: 5,
      id: 'boss_chibi_wu',
      name: '赤壁聯軍・周瑜＆陸遜＆孫尚香',
      theme: '江東熾焰',
      faction: 'WU',
      aiDifficulty: 'hard',
      hp: 30,
      passiveId: 'chibi_dongfeng',
      passiveName: '赤壁東風',
      passiveDesc: '全場灼燒傷害 +1；第 3 回合 Boss 將「連環計」洗入手牌。',
      rewardGold: 85,
      signatureCards: ['wu_zhouyu', 'wu_luxun', 'wu_sunshangxiang', 'wu_lusu']
    },
    {
      stageNo: 6,
      id: 'boss_wei_court',
      name: '魏武霸府・曹操＆司馬懿＆荀彧',
      theme: '中原控場',
      faction: 'WEI',
      aiDifficulty: 'hard',
      hp: 33,
      passiveId: 'weicai_shiju',
      passiveName: '唯才是舉',
      passiveDesc: 'Boss 儲備糧草上限 +2；回合結束若有餘糧則抽 1 張牌（每場上限 4 次）。',
      rewardGold: 95,
      signatureCards: ['wei_caocao', 'wei_simayi', 'wei_xunyu', 'wei_zhenji']
    },
    {
      stageNo: 7,
      id: 'boss_hulao_lubu',
      name: '虎牢無雙・呂布＆貂蟬＆陳宮',
      theme: '天下無雙（終極 Boss）',
      faction: 'QUN',
      aiDifficulty: 'master',
      hp: 36,
      passiveId: 'fangtian_huaji',
      passiveName: '方天畫戟',
      passiveDesc: '第 4 回合呂布必入手；每 3 回合 Boss 全軍 +1 攻且首攻貫穿（保留【無謀】弱點）。',
      rewardGold: 130,
      signatureCards: ['qun_lubu', 'qun_diaochan', 'qun_chengong', 'qun_zhangxiu']
    }
  ];

  // ==========================================
  // 3. 12 款三國軍印寶物（含防爆上限與快取欄位）
  // ==========================================
  const RELICS = [
    {
      id: 'relic_qinggang',
      name: '青釭破甲印',
      rarity: 'COMMON',
      price: 90,
      archetype: '進攻突破',
      desc: '己方武將攻擊帶護甲敵人時傷害 +2 並附帶貫穿。',
      cacheMod: { antiArmorBonus: 2, antiArmorPierce: true }
    },
    {
      id: 'relic_wudoumi',
      name: '五斗米符水',
      rarity: 'COMMON',
      price: 90,
      archetype: '續航容錯',
      desc: '戰勝後回復主公 4 血；若存活 ≥3 名武將再多回 2 血。',
      cacheMod: { postWinHeal: 4, postWinBonusHeal: 2 }
    },
    {
      id: 'relic_bazhen_stone',
      name: '八陣石兵印',
      rarity: 'COMMON',
      price: 90,
      archetype: '站位防守',
      desc: '回合結束時，第 1 格與第 5 格友軍生命上限 +1 並回 1 血。',
      cacheMod: { flankEndTurnHp: 1 }
    },
    {
      id: 'relic_muniu',
      name: '木牛流馬印',
      rarity: 'RARE',
      price: 130,
      archetype: '糧草跳費',
      desc: '開局獲 1 點儲備糧草；糧倉上限 +1。',
      cacheMod: { startReserveFood: 1, reserveFoodCapBonus: 1 }
    },
    {
      id: 'relic_xuantie_chain',
      name: '玄鐵連環印',
      rarity: 'RARE',
      price: 130,
      archetype: '護甲換位',
      desc: '友軍進場或換位時獲 1 點臨時護甲（每回合上限 3 次）。',
      cacheMod: { enterTempArmor: 1, enterTempArmorCap: 3 }
    },
    {
      id: 'relic_chibi_oil',
      name: '赤壁火油罐',
      rarity: 'RARE',
      price: 130,
      archetype: '錦囊直傷',
      desc: '每打出 2 張錦囊，對血量最低的 2 名敵將各造成 1 點傷害。',
      cacheMod: { tacticPairPingDmg: 1 }
    },
    {
      id: 'relic_zhenyu_poison',
      name: '鴆羽毒囊印',
      rarity: 'RARE',
      price: 130,
      archetype: '中毒群雄',
      desc: '敵方中毒扣血 +1；第 1 回合使敵方最左武將中毒。',
      cacheMod: { poisonBonusDmg: 1, startPoisonLeft: true }
    },
    {
      id: 'relic_beishui',
      name: '背水死士印',
      rarity: 'RARE',
      price: 130,
      archetype: '殘血逆轉',
      desc: '「國力防線補償」提前於國力 ≤24 觸發，全體友軍 +2 攻與 +1 臨時護甲。',
      cacheMod: { defenseLineThreshold: 24, defenseLineAtk: 2, defenseLineArmor: 1 }
    },
    {
      id: 'relic_wushuang',
      name: '無雙戰意印',
      rarity: 'RARE',
      price: 130,
      archetype: '擊殺滾雪球',
      desc: '友軍擊殺敵將時自身 +1/+1 並回 1 血（每名武將每回合限 1 次）。',
      cacheMod: { onKillBuff: 1 }
    },
    {
      id: 'relic_yushan',
      name: '隆中羽扇印',
      rarity: 'LEGENDARY',
      price: 180,
      archetype: '錦囊過牌',
      desc: '每回合第 1 張錦囊費用 -1（最低 0 費）並抽 1 張牌。',
      cacheMod: { firstTacticDiscount: 1, firstTacticDraw: 1 }
    },
    {
      id: 'relic_hubao',
      name: '虎豹騎兵符',
      rarity: 'LEGENDARY',
      price: 180,
      archetype: '低費快攻',
      desc: '≤3 費友軍進場 +1 攻，且首次主動攻擊最多受 2 點反擊傷。',
      cacheMod: { lowCostAtkBonus: 1, firstAttackCounterCap: 2 }
    },
    {
      id: 'relic_imperial_seal',
      name: '傳國玉璽（殘印）',
      rarity: 'LEGENDARY',
      price: 180,
      archetype: '雙勢力高費',
      desc: '牌組含 ≥2 勢力時開局多抽 1 張；每場首張 ≥5 費武將回 2 糧草。',
      cacheMod: { dualFactionStartDraw: 1, firstHeavyFoodRefund: 2 }
    }
  ];

  // ==========================================
  // 4. 通用鍛造詞條（含每回合觸發上限）
  // ==========================================
  const FORGE_MODS = [
    { id: 'lightweight', label: '輕裝', desc: '費用 -1（最低 1 費）', costDelta: -1, minCost: 1 },
    { id: 'sharp', label: '銳鋒', desc: '武將攻擊 +2', atkDelta: 2, generalOnly: true },
    { id: 'ironclad', label: '玄甲', desc: '武將生命 +2、護甲 +1', hpDelta: 2, armorDelta: 1, generalOnly: true },
    { id: 'chain_fire', label: '連營', desc: '登場附加全體敵將灼燒 1', onEnterBurnAll: 1, generalOnly: true },
    { id: 'stratagem', label: '奇謀', desc: '打出時抽 1 張牌（每回合同名限 2 次）', onPlayDraw: 1 },
    { id: 'baizhan', label: '百戰', desc: '每親手擊殺 1 名敵將，永久獲得攻擊 +1 並帶到下一關', generalOnly: true },
    { id: 'zaiqi', label: '再起', desc: '首次退場時不消耗，以滿血但費用 +1 的狀態洗回牌庫（每場限 1 次）', generalOnly: true }
  ];

  // ==========================================
  // 5. 宣告式開局主題軍包定義（12 基礎 + 6 主題包）
  // ==========================================
  const STARTER_PACK_DEFS = {
    SHU: [
      { id: 'shu_vanguard', name: '五虎突襲包', desc: '強化前期壓迫、換位與貫穿突破。', keywords: ['突襲', '貫穿', '換位', '攻擊', '關羽', '張飛', '趙雲', '馬超', '魏延'] },
      { id: 'shu_tactics', name: '臥龍八陣包', desc: '以錦囊調度、儲備糧草與控場為核心。', keywords: ['錦囊', '謀略', '糧草', '諸葛亮', '龐統', '黃月英', '抽'] },
      { id: 'shu_guard', name: '仁德鐵壁包', desc: '側重護衛、臨時護甲與續航反打。', keywords: ['護衛', '護甲', '回復', '治療', '劉備', '關平', '王平'] }
    ],
    WEI: [
      { id: 'wei_control', name: '霸府控場包', desc: '結合糧草上限、棄牌與中後期資源壓制。', keywords: ['糧草', '抽', '曹操', '司馬懿', '荀彧', '郭嘉', '錦囊'] },
      { id: 'wei_armor', name: '虎衛玄甲包', desc: '高護甲前排與護衛反擊體系。', keywords: ['護衛', '護甲', '典韋', '許褚', '夏侯惇', '張遼', '曹仁'] },
      { id: 'wei_tempo', name: '奇襲突進包', desc: '低費節奏與點殺收割組合。', keywords: ['傷害', '突襲', '甄姬', '夏侯淵', '張郃', '徐晃'] }
    ],
    WU: [
      { id: 'wu_burn', name: '赤壁烈焰包', desc: '圍繞灼燒與火計建立持續範圍壓制。', keywords: ['灼燒', '火', '周瑜', '陸遜', '黃蓋', '連環'] },
      { id: 'wu_combo', name: '江東連擊包', desc: '利用高頻出牌、連擊與補牌滾起節奏。', keywords: ['抽', '攻擊', '孫尚香', '魯肅', '甘寧', '太史慈', '孫權'] },
      { id: 'wu_defense', name: '長江水師包', desc: '注重防線保護、治療與反擊消耗。', keywords: ['護衛', '護甲', '回復', '周泰', '呂蒙', '大喬', '小喬'] }
    ],
    QUN: [
      { id: 'qun_poison', name: '鴆羽毒謀包', desc: '結合中毒、削弱與手牌干擾壓垮對手。', keywords: ['中毒', '削弱', '賈詡', '李儒', '何太后', '董卓', '棄'] },
      { id: 'qun_aggro', name: '西涼無雙包', desc: '高攻低費前壓與呂布核心斬殺。', keywords: ['攻擊', '貫穿', '突襲', '呂布', '華雄', '張繡', '顏良', '文醜'] },
      { id: 'qun_swarm', name: '黃巾起義包', desc: '鋪場消耗、亡語與群體增益。', keywords: ['召喚', '亡語', '張角', '袁紹', '貂蟬', '陳宮'] }
    ]
  };

  function getConstructibleCardsByFaction(faction) {
    const db = (global.Sanguo && global.Sanguo.CARD_DB) || {};
    const expCards = global.Sanguo && global.Sanguo.ExpeditionCards;
    return Object.values(db).filter(c => {
      if (!c || c.token) return false;
      if (expCards && expCards.isCurseCard && expCards.isCurseCard(c.id)) return false;
      if (c.isTreasure) return false;
      return c.faction === faction;
    });
  }

  /**
   * 宣告式組裝 18 張初始牌組（12 基礎骨幹 + 6 主題軍包）
   * 並經由開局費用曲線驗證器保證：至少 5 張 <= 2 費、至少 4 張 = 3 費。
   */
  function buildOpeningDeck(faction, packId, seed) {
    const rng = createRng(seed || 20261202);
    const pool = getConstructibleCardsByFaction(faction);
    if (!pool.length) return [];

    const packDef = (STARTER_PACK_DEFS[faction] || []).find(p => p.id === packId) || (STARTER_PACK_DEFS[faction] || [])[0];
    const scoreCard = (card) => {
      const hay = `${card.name || ''} ${card.skillName || ''} ${card.text || ''} ${(card.keywords || []).join(' ')}`;
      let score = 0;
      if (packDef && packDef.keywords) {
        for (const kw of packDef.keywords) {
          if (hay.includes(kw)) score += 2;
        }
      }
      return score;
    };

    const lowPool = shuffleWithRng(pool.filter(c => c.cost <= 2), rng);
    const midPool = shuffleWithRng(pool.filter(c => c.cost === 3), rng);
    const highPool = shuffleWithRng(pool.filter(c => c.cost >= 4), rng);
    const themedPool = pool.slice().sort((a, b) => scoreCard(b) - scoreCard(a));

    const deck = [];
    const counts = {};
    const expCards = global.Sanguo && global.Sanguo.ExpeditionCards;
    const addCard = (card) => {
      if (!card) return false;
      const cur = counts[card.id] || 0;
      if (cur >= 2) return false;
      deck.push(
        expCards && expCards.createDeckCardInstance
          ? expCards.createDeckCardInstance(card.id, {}, `init_${seed || 1}`)
          : { instanceId: `ci_init_${deck.length}`, cardId: card.id, atkBonus: 0, hpBonus: 0, costDelta: 0, mods: [], baizhanKills: 0 }
      );
      counts[card.id] = cur + 1;
      return true;
    };

    // 1. 曲線保底：至少 5 張 <= 2 費
    for (let pass = 0; pass < 2 && deck.filter(x => (global.Sanguo.CARD_DB[x.cardId].cost <= 2)).length < 5; pass++) {
      for (const c of lowPool) {
        if (deck.filter(x => (global.Sanguo.CARD_DB[x.cardId].cost <= 2)).length >= 5) break;
        addCard(c);
      }
    }
    // 2. 曲線保底：至少 4 張 = 3 費
    for (let pass = 0; pass < 2 && deck.filter(x => (global.Sanguo.CARD_DB[x.cardId].cost === 3)).length < 4; pass++) {
      for (const c of midPool) {
        if (deck.filter(x => (global.Sanguo.CARD_DB[x.cardId].cost === 3)).length >= 4) break;
        addCard(c);
      }
    }
    // 3. 優先填入 6 張主題軍包高相關牌
    let themedAdded = 0;
    for (const c of themedPool) {
      if (themedAdded >= 6 || deck.length >= 18) break;
      if (addCard(c)) themedAdded++;
    }
    // 4. 以中高費與剩餘勢力牌補滿 18 張
    const filler = shuffleWithRng([...midPool, ...highPool, ...lowPool], rng);
    for (const c of filler) {
      if (deck.length >= 18) break;
      addCard(c);
    }
    // 極端備援
    let idx = 0;
    while (deck.length < 18 && pool.length > 0) {
      const c = pool[idx % pool.length];
      deck.push(
        expCards && expCards.createDeckCardInstance
          ? expCards.createDeckCardInstance(c.id, {}, `init_fb_${seed || 1}`)
          : { instanceId: `ci_fb_${deck.length}`, cardId: c.id, atkBonus: 0, hpBonus: 0, costDelta: 0, mods: [], baizhanKills: 0 }
      );
      idx++;
    }
    return deck;
  }

  function buildBossDeck(stage, seed) {
    if (stage && stage.enemyHandMode === 'intent_only') {
      return [];
    }
    if (stage && stage.enemyHandMode === 'curated_deck' && Array.isArray(stage.curatedDeck)) {
      return stage.curatedDeck.slice();
    }
    const rng = createRng(seed || (stage.stageNo * 9973));
    if (stage && stage.enemyHandMode === 'fodder_only' && Array.isArray(stage.fodderPool) && stage.fodderPool.length > 0) {
      const targetSize = (typeof stage.deckSize === 'number' && stage.deckSize > 0) ? stage.deckSize : 20;
      const deck = [];
      for (let i = 0; i < targetSize; i++) {
        const pick = stage.fodderPool[Math.floor(rng() * stage.fodderPool.length)];
        deck.push(pick);
      }
      return deck;
    }
    const db = (global.Sanguo && global.Sanguo.CARD_DB) || {};
    const pool = getConstructibleCardsByFaction(stage.faction);
    const deck = [];
    const counts = {};
    const addId = (id) => {
      if (!db[id] || db[id].token) return false;
      if ((counts[id] || 0) >= 2) return false;
      deck.push(id);
      counts[id] = (counts[id] || 0) + 1;
      return true;
    };
    for (const sig of (stage.signatureCards || [])) {
      addId(sig);
    }
    const targetSize = (stage && typeof stage.deckSize === 'number') ? stage.deckSize : 24;
    const shuffled = shuffleWithRng(pool, rng);
    for (let pass = 0; pass < 2 && deck.length < targetSize; pass++) {
      for (const c of shuffled) {
        if (deck.length >= targetSize) break;
        addId(c.id);
      }
    }
    return deck;
  }

  // ==========================================
  // 6. O(1) 預編譯快取（供 engine.js 與 ai.js Beam Search 使用）
  // ==========================================
  function buildCampaignCache(run, stage) {
    const cache = {
      antiArmorBonus: 0,
      antiArmorPierce: false,
      postWinHeal: 0,
      postWinBonusHeal: 0,
      flankEndTurnHp: 0,
      startReserveFood: 0,
      reserveFoodCapBonus: 0,
      carryFoodCap: 0,
      enterTempArmor: 0,
      enterTempArmorCap: 0,
      tacticPairPingDmg: 0,
      poisonBonusDmg: 0,
      startPoisonLeft: false,
      defenseLineThreshold: 20,
      defenseLineAtk: 0,
      defenseLineArmor: 0,
      onKillBuff: 0,
      firstTacticDiscount: 0,
      firstTacticDraw: 0,
      lowCostAtkBonus: 0,
      firstAttackCounterCap: 99,
      dualFactionStartDraw: 0,
      firstHeavyFoodRefund: 0,
      bossPassiveId: stage ? stage.passiveId : null,
      bossBurnBonus: (stage && stage.passiveId === 'chibi_dongfeng') ? 1 : 0,
      bossReserveCapBonus: (stage && stage.passiveId === 'weicai_shiju') ? 2 : 0
    };

    const relicIds = (run && Array.isArray(run.relics)) ? run.relics : [];
    for (const rid of relicIds) {
      const r = RELICS.find(item => item.id === rid);
      if (!r || !r.cacheMod) continue;
      const m = r.cacheMod;
      if (m.antiArmorBonus) cache.antiArmorBonus += m.antiArmorBonus;
      if (m.antiArmorPierce) cache.antiArmorPierce = true;
      if (m.postWinHeal) cache.postWinHeal += m.postWinHeal;
      if (m.postWinBonusHeal) cache.postWinBonusHeal += m.postWinBonusHeal;
      if (m.flankEndTurnHp) cache.flankEndTurnHp += m.flankEndTurnHp;
      if (m.startReserveFood) cache.startReserveFood += m.startReserveFood;
      if (m.reserveFoodCapBonus) cache.reserveFoodCapBonus += m.reserveFoodCapBonus;
      if (m.carryFoodCap) cache.carryFoodCap = Math.max(cache.carryFoodCap, m.carryFoodCap);
      if (m.enterTempArmor) cache.enterTempArmor += m.enterTempArmor;
      if (m.enterTempArmorCap) cache.enterTempArmorCap = Math.max(cache.enterTempArmorCap, m.enterTempArmorCap);
      if (m.tacticPairPingDmg) cache.tacticPairPingDmg += m.tacticPairPingDmg;
      if (m.poisonBonusDmg) cache.poisonBonusDmg += m.poisonBonusDmg;
      if (m.startPoisonLeft) cache.startPoisonLeft = true;
      if (m.defenseLineThreshold) cache.defenseLineThreshold = Math.max(cache.defenseLineThreshold, m.defenseLineThreshold);
      if (m.defenseLineAtk) cache.defenseLineAtk += m.defenseLineAtk;
      if (m.defenseLineArmor) cache.defenseLineArmor += m.defenseLineArmor;
      if (m.onKillBuff) cache.onKillBuff += m.onKillBuff;
      if (m.firstTacticDiscount) cache.firstTacticDiscount += m.firstTacticDiscount;
      if (m.firstTacticDraw) cache.firstTacticDraw += m.firstTacticDraw;
      if (m.lowCostAtkBonus) cache.lowCostAtkBonus += m.lowCostAtkBonus;
      if (m.firstAttackCounterCap) cache.firstAttackCounterCap = Math.min(cache.firstAttackCounterCap, m.firstAttackCounterCap);
      if (m.dualFactionStartDraw) cache.dualFactionStartDraw += m.dualFactionStartDraw;
      if (m.firstHeavyFoodRefund) cache.firstHeavyFoodRefund += m.firstHeavyFoodRefund;
    }
    return cache;
  }

  // ==========================================
  // 7. 雙岔行軍節點與行腳商貨架
  // ==========================================
  function getStageRoute(mode, run = null) {
    if (mode === 'CRUSADE') {
      // 討伐模式 5 層：取第 1, 3, 5, 6, 7 層名將
      return [0, 2, 4, 5, 6].map(i => BOSS_STAGES[i]);
    }
    // 新版北伐模式：第 1～7 關主線 + 由種子鎖定之第 8～10 關終章路線
    const mainStages = (global.Sanguo && global.Sanguo.ExpeditionStages && Array.isArray(global.Sanguo.ExpeditionStages.STAGE_DEFS))
      ? global.Sanguo.ExpeditionStages.STAGE_DEFS.slice(0, 7)
      : BOSS_STAGES.slice();
    if (global.Sanguo && global.Sanguo.OvertimeRegistry && typeof global.Sanguo.OvertimeRegistry.getOvertimeStages === 'function') {
      const routeId = (run && run.overtimeRouteId) ? run.overtimeRouteId : 'luoyang_234';
      return mainStages.concat(global.Sanguo.OvertimeRegistry.getOvertimeStages(routeId));
    }
    if (global.Sanguo && global.Sanguo.ExpeditionStages && Array.isArray(global.Sanguo.ExpeditionStages.STAGE_DEFS)) {
      return global.Sanguo.ExpeditionStages.STAGE_DEFS.slice();
    }
    return mainStages;
  }

  function getCurrentStage(run) {
    const route = getStageRoute(run.mode, run);
    return route[run.stageIdx] || null;
  }

  function getNextBossPreview(run) {
    return getCurrentStage(run);
  }

  function generateForkChoices(run) {
    const stageIdx = run.stageIdx;
    const isShopLayer = (stageIdx === 2 || stageIdx === 4 || stageIdx === 6) || (run.mode === 'CRUSADE' && (stageIdx === 1 || stageIdx === 3));
    const leftChoice = {
      id: 'fork_elite_battle',
      side: 'LEFT',
      type: 'ELITE_BATTLE',
      title: '奇襲先鋒營（高風險）',
      desc: '直接進軍下層激戰，敵軍國力 +4，但勝利額外獲得 +35 軍資與免費軍印挑選。',
      tag: '高報酬'
    };
    const rightChoice = isShopLayer
      ? {
          id: 'fork_merchant',
          side: 'RIGHT',
          type: 'SHOP',
          title: '軍需行腳商隊',
          desc: '整備軍容：購買武將、錦囊、軍印，或使用刪卡／醫官回血服務。',
          tag: '商隊補給'
        }
      : {
          id: 'fork_camp_rest',
          side: 'RIGHT',
          type: 'CAMP_REST',
          title: '紮營休整與軍議',
          desc: '回復主公 10 點國力並獲得 35 軍資，穩健準備下一戰。',
          tag: '穩健休整'
        };
    return [leftChoice, rightChoice];
  }

  function generatePostBattleRewards(run) {
    const rng = createRng(nextSeed(run));
    const pool = getConstructibleCardsByFaction(run.faction);
    const picks = shuffleWithRng(pool, rng).slice(0, 3);
    return picks.map(card => {
      const compatibleMods = FORGE_MODS.filter(m => !m.generalOnly || card.type === 'GENERAL');
      const mod = compatibleMods[Math.floor(rng() * compatibleMods.length)] || FORGE_MODS[0];
      return {
        cardId: card.id,
        modId: mod.id,
        modLabel: mod.label,
        modDesc: mod.desc
      };
    });
  }

  function generateShopInventory(run, preserveRelics) {
    const rng = createRng(nextSeed(run));
    const db = (global.Sanguo && global.Sanguo.CARD_DB) || {};
    const allCards = Object.values(db).filter(c => c && !c.token);
    const mainGenerals = shuffleWithRng(allCards.filter(c => c.faction === run.faction && c.type === 'GENERAL'), rng).slice(0, 2);
    const allyGenerals = shuffleWithRng(allCards.filter(c => c.faction !== run.faction && c.type === 'GENERAL'), rng).slice(0, 1);
    const tactics = shuffleWithRng(allCards.filter(c => c.faction === run.faction && c.type === 'TACTIC'), rng).slice(0, 2);

    const cardPrice = (c) => {
      if (c.type === 'TACTIC') return c.cost >= 3 ? 70 : 45;
      if (c.cost <= 3) return 50;
      if (c.cost <= 5) return 75;
      return 110;
    };

    const generalsList = [...mainGenerals, ...allyGenerals].map((c, idx) => ({
      uid: `sg_${run.rngStep}_${idx}_${c.id}`,
      cardId: c.id,
      price: cardPrice(c),
      discounted: false,
      sold: false
    }));
    if (generalsList.length > 0) {
      const discountIdx = Math.floor(rng() * generalsList.length);
      generalsList[discountIdx].discounted = true;
      generalsList[discountIdx].price = Math.max(20, Math.round(generalsList[discountIdx].price * 0.5));
    }

    const tacticsList = tactics.map((c, idx) => ({
      uid: `st_${run.rngStep}_${idx}_${c.id}`,
      cardId: c.id,
      price: cardPrice(c),
      sold: false
    }));

    let relicsList;
    if (preserveRelics && run.shop && Array.isArray(run.shop.relics)) {
      relicsList = run.shop.relics;
    } else {
      const owned = new Set(run.relics || []);
      const unowned = RELICS.filter(r => !owned.has(r.id));
      const tier1 = shuffleWithRng(unowned.filter(r => r.rarity !== 'LEGENDARY'), rng);
      const tier2 = shuffleWithRng(unowned.filter(r => r.rarity !== 'COMMON'), rng);
      const chosen = [];
      if (tier1[0]) chosen.push(tier1[0]);
      const second = tier2.find(r => !chosen.some(x => x.id === r.id)) || tier1[1];
      if (second) chosen.push(second);
      relicsList = chosen.map(r => ({ relicId: r.id, price: r.price, sold: false }));
    }

    return {
      generals: generalsList,
      tactics: tacticsList,
      relics: relicsList,
      removedThisVisit: (preserveRelics && run.shop) ? Boolean(run.shop.removedThisVisit) : false,
      healedThisVisit: (preserveRelics && run.shop) ? Boolean(run.shop.healedThisVisit) : false,
      refreshCount: (preserveRelics && run.shop) ? ((run.shop.refreshCount || 0) + 1) : 0
    };
  }

  // ==========================================
  // 8. 存檔持久化、防 S/L 與版本清理器
  // ==========================================
  function sanitizeRunState(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const validRelicIds = new Set(RELICS.map(r => r.id));
    const cleanRelics = [];
    let refundGold = 0;
    for (const rid of (Array.isArray(raw.relics) ? raw.relics : [])) {
      if (validRelicIds.has(rid)) {
        if (!cleanRelics.includes(rid) && cleanRelics.length < MAX_RELICS) cleanRelics.push(rid);
      } else {
        refundGold += 100;
      }
    }
    const db = (global.Sanguo && global.Sanguo.CARD_DB) || {};
    const expCards = global.Sanguo && global.Sanguo.ExpeditionCards;
    const rawDeck = Array.isArray(raw.deck) ? raw.deck : [];
    const cleanDeck = rawDeck
      .filter(entry => entry && db[typeof entry === 'string' ? entry : entry.cardId])
      .map((entry, i) => (
        expCards && expCards.normalizeDeckCard
          ? expCards.normalizeDeckCard(entry, i, raw.runSeed || 1)
          : {
              instanceId: entry.instanceId || `ci_${i}`,
              cardId: typeof entry === 'string' ? entry : entry.cardId,
              atkBonus: Number(entry.atkBonus) || 0,
              hpBonus: Number(entry.hpBonus) || 0,
              costDelta: Number(entry.costDelta) || 0,
              mods: Array.isArray(entry.mods) ? entry.mods.slice(0, 2) : (entry.mod ? [entry.mod] : []),
              baizhanKills: Number(entry.baizhanKills) || 0,
              locked: Boolean(entry.locked)
            }
      ));

    const maxHpVal = Math.max(10, Math.min(60, Number(raw.maxHp) || INITIAL_HP));
    const slotBuffs = Array.isArray(raw.slotBuffs)
      ? Array.from({ length: 5 }, (_, i) => (raw.slotBuffs[i] ? { type: raw.slotBuffs[i].type, overloaded: Boolean(raw.slotBuffs[i].overloaded) } : null))
      : [null, null, null, null, null];

    return {
      schemaVersion: SCHEMA_VERSION,
      runId: raw.runId || `run_${Date.now()}`,
      runSeed: (raw.runSeed >>> 0) || 20261202,
      rngStep: raw.rngStep || 0,
      mode: raw.mode === 'CRUSADE' ? 'CRUSADE' : 'EXPEDITION',
      faction: raw.faction || 'SHU',
      packId: raw.packId || null,
      starterSealId: raw.starterSealId || null,
      stageIdx: Math.max(0, Number(raw.stageIdx) || 0),
      overtimeRouteId: raw.overtimeRouteId || 'luoyang_234',
      overtimeOmenRevealed: Boolean(raw.overtimeOmenRevealed),
      overtimeThemeActive: Boolean(raw.overtimeThemeActive),
      jiangweiFastClear: Boolean(raw.jiangweiFastClear),
      isOvertime: Boolean(raw.isOvertime),
      clearedMain7: Boolean(raw.clearedMain7),
      overtimeDefeatProtection: Boolean(raw.overtimeDefeatProtection),
      hp: Math.max(1, Math.min(maxHpVal, Number(raw.hp) || maxHpVal)),
      maxHp: maxHpVal,
      gold: Math.min(9999, Math.max(0, Math.floor(Number(raw.gold) || 0) + refundGold)),
      deck: cleanDeck,
      relics: cleanRelics,
      slotBuffs,
      nextBattleBonusFood: Math.max(0, Number(raw.nextBattleBonusFood) || 0),
      routeType: raw.routeType === 'AMBUSH' ? 'AMBUSH' : 'STEADY',
      activeDecree: raw.activeDecree || null,
      freeFortifyCharges: Math.max(0, Number(raw.freeFortifyCharges) || 0),
      freeImprintCharges: Math.max(0, Number(raw.freeImprintCharges) || 0),
      freeRefineCharges: Math.max(0, Number(raw.freeRefineCharges) || 0),
      seenEventIds: Array.isArray(raw.seenEventIds) ? raw.seenEventIds.slice() : [],
      retryCharges: Math.max(0, Number(raw.retryCharges) || 0),
      removalsUsed: Math.max(0, Number(raw.removalsUsed) || 0),
      phase: raw.phase || 'MAP',
      inBattle: Boolean(raw.inBattle),
      eliteBoostNext: Boolean(raw.eliteBoostNext),
      pendingRewards: Array.isArray(raw.pendingRewards) ? raw.pendingRewards : [],
      pendingForks: Array.isArray(raw.pendingForks) ? raw.pendingForks : [],
      pendingSpoils: raw.pendingSpoils || null,
      pendingSwap: raw.pendingSwap || null,
      pendingEvent: raw.pendingEvent || null,
      pendingRoute: raw.pendingRoute || null,
      pendingCouncil: raw.pendingCouncil || null,
      lastDecreeResult: raw.lastDecreeResult || null,
      lastStageNotices: Array.isArray(raw.lastStageNotices) ? raw.lastStageNotices.slice() : [],
      campVisited: raw.campVisited || { refinedCount: 0, imprinted: false, purified: false, fortified: false },
      shop: raw.shop || null,
      clearedStages: Math.max(0, Number(raw.clearedStages) || 0),
      result: raw.result || null,
      lastNotice: raw.lastNotice || null,
      _serverRunId: raw._serverRunId || null
    };
  }

  function signRun(run) {
    const str = JSON.stringify(run);
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619);
      h2 = Math.imul(h2 ^ (c + i), 2246822519);
    }
    return ((h1 >>> 0).toString(16).padStart(8, '0')) + ((h2 >>> 0).toString(16).padStart(8, '0'));
  }

  function save(run) {
    try {
      if (global.localStorage) {
        const envelope = { v: 2, data: run, sig: signRun(run) };
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
      }
    } catch (_) {}
  }

  function clear() {
    try {
      if (global.localStorage) global.localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
  }

  function load() {
    try {
      if (!global.localStorage) return null;
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      let payload = parsed;
      if (parsed && parsed.v === 2 && parsed.data) {
        if (signRun(parsed.data) !== parsed.sig) {
          clear();
          return null;
        }
        payload = parsed.data;
      } else if (parsed && typeof parsed === 'object' && parsed.id) {
        // 舊版未簽章進行中戰役：驗證基本合理性後重新簽章
        if (Number(parsed.gold) > 1000) {
          clear();
          return null;
        }
        payload = parsed;
      }
      const run = sanitizeRunState(payload);
      if (!run) return null;
      // 防重整網頁 S/L 檢查：若先前已鎖定開戰中
      if (run.inBattle && run.phase === 'BATTLE') {
        if (run.retryCharges > 0) {
          run.retryCharges -= 1;
          run.inBattle = false;
          run.phase = 'MAP';
          run.lastNotice = '偵測到戰鬥中斷，已自動消耗 1 次「軍令重整」返回備戰營。';
          save(run);
        } else {
          run.inBattle = false;
          run.phase = 'FINISHED';
          run.result = computeFinalSettlement(run, false, '戰鬥中斷撤退（無剩餘軍令重整次數）');
          save(run);
        }
      }
      return run;
    } catch (_) {
      return null;
    }
  }

  function startNewRun({ mode = 'EXPEDITION', faction = 'SHU', packId = null, seed = null, starterSealId = null, overtimeRouteId = null }) {
    const deterministic = (seed !== null && seed !== undefined);
    const runSeed = deterministic ? (seed >>> 0) : ((Date.now() & 0xFFFFFFFF) >>> 0);
    const deck = buildOpeningDeck(faction, packId, runSeed);
    const initialRelics = [];
    const allowedStarterSeals = new Set(['relic_yushan', 'relic_hubao', 'relic_imperial_seal']);
    const prof = global.Sanguo && global.Sanguo.Profile;
    const unlockedSeal = Boolean(prof && typeof prof.hasLegendaryStarterSeal === 'function' && prof.hasLegendaryStarterSeal());
    if (mode === 'EXPEDITION' && starterSealId && allowedStarterSeals.has(starterSealId) && unlockedSeal) {
      initialRelics.push(starterSealId);
    }

    const canPickRoute = Boolean(prof && typeof prof.canSelectOvertimeRoute === 'function' && prof.canSelectOvertimeRoute());
    const unlockedStamps = (prof && typeof prof.getUnlockedOvertimeStamps === 'function')
      ? prof.getUnlockedOvertimeStamps()
      : [];
    const lastRouteId = (prof && typeof prof.getLastOvertimeRouteId === 'function')
      ? prof.getLastOvertimeRouteId()
      : null;
    const lockedRouteId = (mode === 'EXPEDITION' && global.Sanguo && global.Sanguo.OvertimeRegistry)
      ? global.Sanguo.OvertimeRegistry.pickRouteForRun({
          runSeed,
          deterministic,
          unlockedStamps,
          lastRouteId,
          forcedRouteId: canPickRoute ? overtimeRouteId : null
        })
      : 'luoyang_234';

    const run = sanitizeRunState({
      runId: `run_${runSeed}`,
      runSeed,
      rngStep: 1,
      mode,
      faction,
      packId,
      starterSealId: initialRelics[0] || null,
      overtimeRouteId: lockedRouteId,
      overtimeOmenRevealed: false,
      overtimeThemeActive: false,
      jiangweiFastClear: false,
      stageIdx: 0,
      hp: INITIAL_HP,
      maxHp: INITIAL_HP,
      gold: INITIAL_GOLD,
      deck,
      relics: initialRelics,
      retryCharges: mode === 'CRUSADE' ? 2 : 1,
      removalsUsed: 0,
      phase: 'MAP',
      inBattle: false,
      clearedStages: 0
    });
    save(run);
    return run;
  }

  // ==========================================
  // 9. 戰鬥開局、結算與遞增銅錢計算
  // ==========================================
  function enterBattle(run) {
    const stage = getCurrentStage(run);
    if (!stage) return null;
    run.phase = 'BATTLE';
    run.inBattle = true;
    const bonusFood = run.nextBattleBonusFood || 0;
    run.nextBattleBonusFood = 0;
    save(run);

    const bossHp = stage.hp + (run.eliteBoostNext ? 4 : 0);
    const p0DeckIds = run.deck.map(entry => entry.cardId);
    const battleSeed = nextSeed(run);
    const cache = buildCampaignCache(run, stage);
    let p1DeckIds = buildBossDeck(stage, nextSeed(run));
    let p1DeckInstances = null;
    let enemySlotBuffs = null;
    let mirrorUnitPool = null;

    if (stage.id === 'exp_zhuge_mirror' && global.Sanguo && global.Sanguo.OvertimeRegistry && typeof global.Sanguo.OvertimeRegistry.buildMirrorBattleConfig === 'function') {
      const mirrorCfg = global.Sanguo.OvertimeRegistry.buildMirrorBattleConfig(run, battleSeed);
      p1DeckInstances = Array.isArray(mirrorCfg.p1DeckInstances) ? mirrorCfg.p1DeckInstances : [];
      p1DeckIds = p1DeckInstances.map(e => e.cardId);
      enemySlotBuffs = mirrorCfg.enemySlotBuffs;
      mirrorUnitPool = Array.isArray(mirrorCfg.mirrorUnitPool) ? mirrorCfg.mirrorUnitPool : p1DeckInstances.slice(0, 6);
    }

    return {
      mode: 'AI',
      p0Faction: run.faction,
      p1Faction: stage.faction,
      firstPlayer: 0,
      p0Deck: p0DeckIds,
      p1Deck: p1DeckIds,
      aiDifficulty: stage.aiDifficulty,
      campaignMeta: {
        runId: run.runId,
        battleSeed,
        mode: run.mode,
        overtimeRouteId: run.overtimeRouteId || null,
        stageIdx: run.stageIdx,
        stageNo: stage.stageNo,
        bossId: stage.id,
        bossName: stage.name,
        bossPassiveId: stage.passiveId,
        bossPassiveName: stage.passiveName,
        bossPassiveDesc: stage.passiveDesc,
        stageDef: stage,
        isOvertime: Boolean(run.isOvertime || stage.isOvertime),
        routeType: run.routeType || 'STEADY',
        activeDecree: run.activeDecree || null,
        nextBattleBonusFood: bonusFood,
        playerHp: run.hp,
        playerMaxHp: run.maxHp || INITIAL_HP,
        bossHp,
        relics: run.relics.slice(),
        slotBuffs: (run.slotBuffs || [null, null, null, null, null]).map(sb => (sb ? Object.assign({}, sb) : null)),
        enemySlotBuffs,
        mirrorUnitPool,
        p1DeckInstances,
        deckInstances: run.deck.map(e => Object.assign({}, e, { mods: Array.isArray(e.mods) ? e.mods.slice() : [] })),
        deckMods: run.deck.map(e => (Array.isArray(e.mods) ? e.mods[0] : e.mod) || null),
        campaignCache: cache
      }
    };
  }

  function computeFinalSettlement(run, victory, reason, opts = {}) {
    const cleared = run.clearedStages || 0;
    let stageCoins = 0;
    for (let i = 0; i < cleared && i < STAGE_COIN_CURVE.length; i++) {
      stageCoins += STAGE_COIN_CURVE[i];
    }
    const isOvertimeWin10 = Boolean(victory && run.isOvertime && cleared >= 10 && !opts.overtimeDefeatProtection);
    const clearBonus = victory ? (run.mode === 'CRUSADE' ? 40 : (isOvertimeWin10 ? 160 : 80)) : 0;
    const leftoverBonus = Math.min(30, Math.floor((run.gold || 0) * 0.1));
    const multiplier = isOvertimeWin10 ? 2 : 1;
    const totalCoins = (stageCoins + clearBonus + leftoverBonus) * multiplier;
    const routeDef = (run.overtimeRouteId && global.Sanguo && global.Sanguo.OvertimeRegistry)
      ? global.Sanguo.OvertimeRegistry.getRoute(run.overtimeRouteId)
      : null;
    return {
      victory: Boolean(victory),
      overtimeVictory: isOvertimeWin10,
      overtimeDefeatProtection: Boolean(opts.overtimeDefeatProtection),
      overtimeRouteId: run.overtimeRouteId || null,
      overtimeStampId: (isOvertimeWin10 && routeDef) ? routeDef.stampId : null,
      clearedMain7: Boolean(run.clearedMain7 || cleared >= 7),
      reason: reason || (victory ? '北伐凱旋！' : '出師未捷，結算戰功。'),
      clearedStages: cleared,
      stageCoins,
      clearBonus,
      leftoverBonus,
      multiplier,
      totalCoins
    };
  }

  function resolveBattleResult(run, playerWon, battleState) {
    run.inBattle = false;
    const route = getStageRoute(run.mode, run);
    const stage = route[run.stageIdx];

    if (!playerWon) {
      if (run.retryCharges > 0) {
        run.retryCharges -= 1;
        run.phase = 'MAP';
        run.lastNotice = '已發動「軍令重整」，保留本層進度可再次挑戰！';
        save(run);
        return { status: 'RETRY_AVAILABLE', run };
      }
      // 加時賽敗北保護：仍保留第 7 關通關紀錄，僅失去雙倍積分與第 10 關稱號
      if (run.mode === 'EXPEDITION' && run.isOvertime && run.clearedMain7) {
        run.overtimeDefeatProtection = true;
        run.phase = 'FINISHED';
        run.result = computeFinalSettlement(
          run,
          true,
          `出師未捷身先死（止步於「${stage ? stage.name : '加時終章'}」，保留第 7 關通關紀錄）`,
          { overtimeDefeatProtection: true }
        );
        if (!run.coinsAwarded && global.Sanguo && global.Sanguo.Profile && typeof global.Sanguo.Profile.recordCampaignCompletion === 'function') {
          run.coinsAwarded = true;
          global.Sanguo.Profile.recordCampaignCompletion(run, run.result);
        }
        save(run);
        return { status: 'OVERTIME_PROTECTED', run, settlement: run.result };
      }
      run.phase = 'FINISHED';
      run.result = computeFinalSettlement(run, false, `止步於「${stage ? stage.name : '北伐戰場'}」`);
      if (!run.coinsAwarded && global.Sanguo && global.Sanguo.Profile && typeof global.Sanguo.Profile.recordCampaignCompletion === 'function') {
        run.coinsAwarded = true;
        global.Sanguo.Profile.recordCampaignCompletion(run, run.result);
      }
      save(run);
      return { status: 'DEFEAT', run, settlement: run.result };
    }

    // 勝利結算
    const maxHpVal = run.maxHp || INITIAL_HP;
    const finalHp = (battleState && battleState.players && battleState.players[0])
      ? Math.max(1, battleState.players[0].hp)
      : run.hp;
    const missingHp = Math.max(0, maxHpVal - finalHp);
    const autoHeal = missingHp > 0 ? Math.max(4, Math.ceil(missingHp * POST_BATTLE_HEAL_RATIO)) : 0;
    const cache = buildCampaignCache(run, stage);
    const survivors = (battleState && battleState.players && battleState.players[0])
      ? battleState.players[0].board.filter(Boolean).length
      : 0;
    const relicHeal = cache.postWinHeal + (survivors >= 3 ? cache.postWinBonusHeal : 0);

    // 加時賽進入第 8～10 關之間不做額外回血（僅由第 7 關進加時回 30% 與背水軍議/淨化回血），主線 1～6 關維持戰後回血
    if (run.mode === 'EXPEDITION' && run.isOvertime) {
      run.hp = Math.min(maxHpVal, finalHp + relicHeal);
    } else {
      run.hp = Math.min(maxHpVal, finalHp + autoHeal + relicHeal);
    }
    const noDamageBonus = (finalHp >= run.hp) ? 20 : 0;
    const fastWinBonus = (battleState && battleState.turnNumber <= 12) ? 15 : 0;
    const eliteBonus = run.eliteBoostNext ? 35 : 0;
    const earnedGold = (stage ? stage.rewardGold : 50) + noDamageBonus + fastWinBonus + eliteBonus;

    run.gold = Math.min(9999, run.gold + earnedGold);
    run.clearedStages += 1;
    run.eliteBoostNext = false;

    // 第 3 關張郃通關：開啟「天象卦象」中盤提示（僅顯示模糊卦象，不提前揭曉路線名）
    if (run.mode === 'EXPEDITION' && stage && stage.stageNo === 3 && !run.overtimeOmenRevealed) {
      run.overtimeOmenRevealed = true;
      const omenRoute = (global.Sanguo && global.Sanguo.OvertimeRegistry)
        ? global.Sanguo.OvertimeRegistry.getRoute(run.overtimeRouteId)
        : null;
      if (omenRoute) {
        run.lastNotice = `🔮 天象卦象浮現【${omenRoute.omenTitle}】：${omenRoute.omenWarning}（終章詳情將於克復第 7 關後揭曉）`;
      }
    }

    // 判斷是否為最後一關（CRUSADE 第 5 關 或 EXPEDITION 第 10 關）
    if (run.stageIdx + 1 >= route.length) {
      run.phase = 'FINISHED';
      run.result = computeFinalSettlement(
        run,
        true,
        run.mode === 'CRUSADE' ? '討伐大勝・掃平群雄！' : '星落不滅・逆天改命克復洛陽！'
      );
      if (!run.coinsAwarded && global.Sanguo && global.Sanguo.Profile && typeof global.Sanguo.Profile.recordCampaignCompletion === 'function') {
        run.coinsAwarded = true;
        global.Sanguo.Profile.recordCampaignCompletion(run, run.result);
      }
      save(run);
      return { status: 'VICTORY', run, settlement: run.result, earnedGold };
    }

    // 新版北伐戰後狀態機
    if (run.mode === 'EXPEDITION' && global.Sanguo && global.Sanguo.PostStage) {
      return global.Sanguo.PostStage.beginPostBattle(run, battleState, stage, earnedGold);
    }

    run.stageIdx += 1;
    run.pendingRewards = generatePostBattleRewards(run);
    run.pendingForks = generateForkChoices(run);
    run.phase = 'REWARD';
    save(run);
    return { status: 'NEXT_REWARD', run, earnedGold, autoHeal: autoHeal + relicHeal };
  }

  function pickRewardCard(run, index) {
    if (index === -1) {
      // 跳過並回 4 血
      run.hp = Math.min(INITIAL_HP, run.hp + 8);
    } else if (run.pendingRewards && run.pendingRewards[index]) {
      const pick = run.pendingRewards[index];
      run.deck.push({ cardId: pick.cardId, mod: pick.modId });
    }
    run.pendingRewards = [];
    run.phase = 'FORK';
    save(run);
    return run;
  }

  function pickForkChoice(run, forkId) {
    const choice = (run.pendingForks || []).find(f => f.id === forkId);
    run.pendingForks = [];
    if (!choice) {
      run.phase = 'MAP';
      save(run);
      return run;
    }
    if (choice.type === 'ELITE_BATTLE') {
      run.eliteBoostNext = true;
      run.phase = 'MAP';
    } else if (choice.type === 'CAMP_REST') {
      run.hp = Math.min(INITIAL_HP, run.hp + 10);
      run.gold += 35;
      run.phase = 'MAP';
    } else if (choice.type === 'SHOP') {
      run.shop = generateShopInventory(run, false);
      run.phase = 'SHOP';
    }
    save(run);
    return run;
  }

  // 行腳商操作
  function getRemoveCardCost(run) {
    return Math.min(150, 50 + (run.removalsUsed || 0) * 25);
  }

  function getShopRefreshCost(run) {
    return 25 + ((run.shop && run.shop.refreshCount) || 0) * 15;
  }

  function buyShopCard(run, uid) {
    if (!run.shop) return { ok: false, msg: '商隊未開啟' };
    const item = [...run.shop.generals, ...run.shop.tactics].find(x => x.uid === uid);
    if (!item || item.sold) return { ok: false, msg: '商品已售罄' };
    if (run.gold < item.price) return { ok: false, msg: '軍資不足' };
    run.gold -= item.price;
    item.sold = true;
    run.deck.push({ cardId: item.cardId, mod: null });
    save(run);
    return { ok: true, run };
  }

  function buyShopRelic(run, relicId) {
    if (!run.shop) return { ok: false, msg: '商隊未開啟' };
    if (run.relics.length >= MAX_RELICS) return { ok: false, msg: `軍印已達上限（${MAX_RELICS} 枚）` };
    const item = run.shop.relics.find(x => x.relicId === relicId);
    if (!item || item.sold) return { ok: false, msg: '軍印已售罄' };
    if (run.gold < item.price) return { ok: false, msg: '軍資不足' };
    run.gold -= item.price;
    item.sold = true;
    run.relics.push(relicId);
    save(run);
    return { ok: true, run };
  }

  function useShopRemoveCard(run, deckIndex) {
    if (run.mode === 'EXPEDITION' && global.Sanguo && global.Sanguo.PostStage) {
      return global.Sanguo.PostStage.removeNonCurseCard(run, deckIndex);
    }
    if (!run.shop || run.shop.removedThisVisit) return { ok: false, msg: '本次商隊已裁員 1 次' };
    if (run.deck.length <= MIN_DECK_SIZE_FOR_REMOVAL) {
      return { ok: false, msg: `牌組至少需保留 ${MIN_DECK_SIZE_FOR_REMOVAL} 張（防後期疲勞）` };
    }
    const cost = getRemoveCardCost(run);
    if (run.gold < cost) return { ok: false, msg: '軍資不足' };
    if (deckIndex < 0 || deckIndex >= run.deck.length) return { ok: false, msg: '無效卡牌索引' };
    run.gold -= cost;
    run.deck.splice(deckIndex, 1);
    run.removalsUsed += 1;
    run.shop.removedThisVisit = true;
    save(run);
    return { ok: true, run };
  }

  function useShopHeal(run) {
    const maxHpVal = run.maxHp || INITIAL_HP;
    if (!run.shop || run.shop.healedThisVisit) return { ok: false, msg: '本次商隊已就診過' };
    if (run.hp >= maxHpVal) return { ok: false, msg: '主公國力已滿' };
    if (run.gold < 30) return { ok: false, msg: '軍資不足' };
    run.gold -= 30;
    run.hp = Math.min(maxHpVal, run.hp + Math.ceil(maxHpVal * 0.45));
    run.shop.healedThisVisit = true;
    save(run);
    return { ok: true, run };
  }

  function refreshShop(run) {
    if (!run.shop) return { ok: false, msg: '商隊未開啟' };
    const cost = getShopRefreshCost(run);
    if (run.gold < cost) return { ok: false, msg: '軍資不足' };
    run.gold -= cost;
    run.shop = generateShopInventory(run, true);
    save(run);
    return { ok: true, run };
  }

  function leaveShop(run) {
    run.shop = null;
    run.phase = 'MAP';
    save(run);
    return run;
  }

  // ==========================================
  // 10. 輕量事件鉤子（engine.js 低侵入整合）
  // ==========================================
  function runHook(G, hookName, ctx) {
    if (!G || G.mode !== 'CAMPAIGN' || !G.campaignCache) return;
    const cache = G.campaignCache;
    const p0 = G.players && G.players[0];
    const p1 = G.players && G.players[1];
    if (!p0 || !p1) return;

    if (hookName === 'onBattleStart') {
      if (cache.startReserveFood > 0) {
        const cap = (global.Sanguo && typeof global.Sanguo.getReserveFoodCap === 'function')
          ? global.Sanguo.getReserveFoodCap(G, 0)
          : (3 + (cache.reserveFoodCapBonus || 0));
        p0.reserveFood = Math.min(cap, (p0.reserveFood || 0) + cache.startReserveFood);
      }
      if (cache.bossReserveCapBonus > 0) {
        p1.reserveFoodCapBonus = cache.bossReserveCapBonus;
      }
    } else if (hookName === 'onTurnEnd' && ctx && ctx.pIdx === 0) {
      if (cache.flankEndTurnHp > 0) {
        [0, 4].forEach(slot => {
          const u = p0.board[slot];
          if (u) {
            u.maxHp += cache.flankEndTurnHp;
            u.hp += cache.flankEndTurnHp;
          }
        });
      }
    }
  }

  global.Sanguo = global.Sanguo || {};
  global.Sanguo.Campaign = {
    SCHEMA_VERSION,
    STORAGE_KEY,
    MIN_DECK_SIZE_FOR_REMOVAL,
    MAX_RELICS,
    BOSS_STAGES,
    RELICS,
    FORGE_MODS,
    STARTER_PACK_DEFS,
    createRng,
    nextSeed,
    buildOpeningDeck,
    buildBossDeck,
    buildCampaignCache,
    getStageRoute,
    getCurrentStage,
    getNextBossPreview,
    generateForkChoices,
    generatePostBattleRewards,
    generateShopInventory,
    sanitizeRunState,
    load,
    save,
    clear,
    startNewRun,
    enterBattle,
    resolveBattleResult,
    computeFinalSettlement,
    pickRewardCard,
    pickForkChoice,
    getRemoveCardCost,
    getShopRefreshCost,
    buyShopCard,
    buyShopRelic,
    useShopRemoveCard,
    useShopHeal,
    refreshShop,
    leaveShop,
    runHook
  };
})(typeof window !== 'undefined' ? window : globalThis);