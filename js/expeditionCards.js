(function (global) {
  'use strict';

  const Sanguo = (global.Sanguo = global.Sanguo || {});
  const CARD_DB = (Sanguo.CARD_DB = Sanguo.CARD_DB || {});

  const TREASURE_IDS = [
    'exp_chengxiang_seal',
    'exp_muniu_mk2',
    'exp_bazhen_scroll',
    'exp_seven_star_lamp',
    'exp_east_wind_fire',
    'exp_qinglong_halberd'
  ];

  const CURSE_IDS = [
    'exp_curse_morale',
    'exp_curse_supply',
    'exp_curse_spy',
    'exp_curse_plague'
  ];

  const TOKEN_IDS = [
    'exp_token_torch',
    'exp_token_cavalry',
    'exp_token_garrison',
    'exp_token_hubao'
  ];

  const EXPEDITION_CARDS = {
    // ==========================================
    // 【6 張超模寶物卡（Treasure）】
    // ==========================================
    exp_chengxiang_seal: {
      id: 'exp_chengxiang_seal',
      name: '丞相帥印',
      type: 'TACTIC',
      subType: 'TREASURE',
      faction: 'NEU',
      cost: 2,
      target: 'none',
      requireCenterAlly: true,
      icon: '🔱',
      modes: ['expedition'],
      rarity: 'SSR',
      isTreasure: true,
      text: '【寶物】需己方 3 號位有友軍。使 3 號位友軍獲 +2/+2，並將其所有鍛造詞綴複製給 2 號與 4 號位友軍（本場有效）。',
      flavor: '「受命以來，夙夜憂嘆，恐託付不效，以傷先帝之明。」'
    },
    exp_muniu_mk2: {
      id: 'exp_muniu_mk2',
      name: '木牛流馬·改',
      type: 'TACTIC',
      subType: 'TREASURE',
      faction: 'NEU',
      cost: 1,
      target: 'none',
      icon: '🐂',
      modes: ['expedition'],
      rarity: 'SR',
      isTreasure: true,
      text: '【寶物】立即抽 2 張牌。若己方 1 號位與 5 號位（兩翼）皆有友軍，額外獲得 +3 糧草，且本回合手牌費用 -1。',
      flavor: '「方腹曲頭，一腳四足，頭入領中，舌著於腹，轉運不窮。」'
    },
    exp_bazhen_scroll: {
      id: 'exp_bazhen_scroll',
      name: '八陣圖殘卷',
      type: 'TACTIC',
      subType: 'TREASURE',
      faction: 'NEU',
      cost: 2,
      target: 'none',
      icon: '🌀',
      modes: ['expedition'],
      rarity: 'SR',
      isTreasure: true,
      text: '【寶物】隨機打亂敵方 5 格戰場上的所有武將位置；每名位置發生變動的敵軍受到 3 點傷害，且下回合無法攻擊。',
      flavor: '「功蓋三分國，名成八陣圖；江流石不轉，遺恨失吞吳。」'
    },
    exp_seven_star_lamp: {
      id: 'exp_seven_star_lamp',
      name: '七星續命燈',
      type: 'TACTIC',
      subType: 'TREASURE',
      faction: 'NEU',
      cost: 2,
      target: 'ally_slot',
      icon: '🕯️',
      modes: ['expedition'],
      rarity: 'SSR',
      isTreasure: true,
      text: '【寶物】標記己方任意 1 個戰場格位（持續整場）。下一次有友軍於此格陣亡時，立即於原位滿血復活、獲得 +2/+2，並將 1 張 0 費基礎複製體加入手牌。',
      flavor: '「七星不滅，漢祚猶存；主燈護佑，死而復生。」'
    },
    exp_east_wind_fire: {
      id: 'exp_east_wind_fire',
      name: '借東風·天火',
      type: 'TACTIC',
      subType: 'TREASURE',
      faction: 'NEU',
      cost: 4,
      target: 'none',
      icon: '🔥',
      modes: ['expedition'],
      rarity: 'SSR',
      isTreasure: true,
      text: '【寶物】對敵方全體武將造成 3 點火傷；己方 5 格戰場每有 1 個空格，傷害額外 +1（全空時全場 8 傷）。',
      flavor: '「萬事俱備，只欠東風；天火焚營，十萬灰飛。」'
    },
    exp_qinglong_halberd: {
      id: 'exp_qinglong_halberd',
      name: '青龍破軍偃月',
      type: 'TACTIC',
      subType: 'EQUIPMENT',
      faction: 'NEU',
      cost: 3,
      target: 'ally_general',
      icon: '🌙',
      modes: ['expedition'],
      rarity: 'SR',
      isTreasure: true,
      text: '【寶物・裝備】指定 1 名友軍獲得 +4/+2。攻擊時對目標左右相鄰格位造成等量濺射傷害；若擊殺正對面敵軍，溢出傷害直接打擊敵方主將。',
      flavor: '「青龍偃月，寒光如雪；一刀橫掃，三軍辟易。」'
    },

    // ==========================================
    // 【4 張負面詛咒卡（Curse）】
    // ==========================================
    exp_curse_morale: {
      id: 'exp_curse_morale',
      name: '軍心動搖',
      type: 'TACTIC',
      subType: 'CURSE',
      faction: 'NEU',
      cost: 1,
      target: 'none',
      icon: '💔',
      modes: ['expedition'],
      rarity: 'CURSE',
      exhaustOnPlay: true,
      curseHooks: { onDraw: 'morale_shaken' },
      text: '【詛咒・1糧解除】抽到時立即觸發——本回合可用糧草 -1，且己方 1 號與 5 號位（兩翼）武將本回合攻擊力 -1。打出則本場消耗。',
      flavor: '「將卒思歸，夜驚營嘯，士氣一日三衰。」'
    },
    exp_curse_supply: {
      id: 'exp_curse_supply',
      name: '糧道被截',
      type: 'TACTIC',
      subType: 'CURSE',
      faction: 'NEU',
      cost: 2,
      target: 'none',
      icon: '🚧',
      modes: ['expedition'],
      rarity: 'CURSE',
      exhaustOnPlay: true,
      curseHooks: { onTurnEndInHand: 'supply_cut' },
      text: '【詛咒・2糧解除】回合結束仍在手牌時觸發——隨機封鎖己方 1 個空白戰場格位（路障標記），下回合無法在該格部署（5 格全滿無效）。打出則本場消耗。',
      flavor: '「街亭失守，運糧絕道，進退失據。」'
    },
    exp_curse_spy: {
      id: 'exp_curse_spy',
      name: '內奸密信',
      type: 'TACTIC',
      subType: 'CURSE',
      faction: 'NEU',
      cost: 1,
      target: 'none',
      icon: '✉️',
      modes: ['expedition'],
      rarity: 'CURSE',
      exhaustOnPlay: true,
      curseHooks: { onDraw: 'spy_letter', onTurnEndInHand: 'spy_letter' },
      text: '【詛咒・1糧解除】抽到時與回合結束仍在手牌時觸發——使正對己方 3 號位的敵軍獲得 +2/+2；若該對位為空，改為敵方主將回復 3 血。打出則本場消耗。',
      flavor: '「軍中機密盡洩於敵，敵師先期設伏以待。」'
    },
    exp_curse_plague: {
      id: 'exp_curse_plague',
      name: '營中疫病',
      type: 'TACTIC',
      subType: 'CURSE',
      faction: 'NEU',
      cost: 2,
      target: 'none',
      icon: '☣️',
      modes: ['expedition'],
      rarity: 'CURSE',
      exhaustOnPlay: true,
      curseHooks: { onTurnEndInHand: 'camp_plague' },
      text: '【詛咒・2糧解除】回合結束仍在手牌時觸發——對己方 2、3、4 號位（中路三格）的所有友軍造成 1 點穿甲傷害；若中路三格皆空，此卡自動消散並消耗。',
      flavor: '「秋雨連旬，營壘濕寒，病卒相枕藉。」'
    },

    // ==========================================
    // 【加時保底技能卡 & Boss 衍生兵種】
    // ==========================================
    exp_token_torch: {
      id: 'exp_token_torch',
      name: '薪火相傳',
      type: 'TACTIC',
      subType: 'SKILL',
      faction: 'NEU',
      cost: 0,
      target: 'none',
      token: true,
      icon: '🏮',
      modes: ['expedition'],
      rarity: 'TOKEN',
      exhaustOnPlay: true,
      text: '【加時保底・每場限1次】從已消耗／墓地牌堆選擇 1 張非寶物武將洗回牌庫，費用 +1 並抽 1 張牌；若無可用武將則直接抽 1 張牌。',
      flavor: '「此身雖老，壯志未酬；薪火不滅，後繼有人。」'
    },
    exp_token_cavalry: {
      id: 'exp_token_cavalry',
      name: '西涼鐵騎兵',
      type: 'GENERAL',
      faction: 'WEI',
      cost: 1,
      atk: 2,
      hp: 2,
      armor: 0,
      token: true,
      keywords: ['RUSH'],
      icon: '🐎',
      modes: ['expedition'],
      rarity: 'TOKEN',
      skillName: '先攻',
      text: '【先攻（突襲）】由 Boss 召喚的精銳側翼騎兵。'
    },
    exp_token_garrison: {
      id: 'exp_token_garrison',
      name: '陳倉守卒',
      type: 'GENERAL',
      faction: 'WEI',
      cost: 2,
      atk: 1,
      hp: 3,
      armor: 2,
      token: true,
      keywords: ['ARMOR'],
      icon: '🛡️',
      modes: ['expedition'],
      rarity: 'TOKEN',
      skillName: '鐵壁',
      text: '【護甲 2】駐守陳倉的堅壁守軍。'
    },
    exp_token_hubao: {
      id: 'exp_token_hubao',
      name: '精銳虎豹騎',
      type: 'GENERAL',
      faction: 'WEI',
      cost: 3,
      atk: 3,
      hp: 3,
      armor: 1,
      token: true,
      keywords: ['RUSH', 'ARMOR'],
      icon: '🐆',
      modes: ['expedition'],
      rarity: 'TOKEN',
      skillName: '虎豹突擊',
      text: '【先攻（突襲）、護甲 1】曹魏宗室親軍，擅長正面衝鋒。'
    }
  };

  Object.assign(CARD_DB, EXPEDITION_CARDS);

  let _instanceSeq = 1;
  function nextInstanceId(seedHint) {
    _instanceSeq += 1;
    return `ci_${seedHint || 'x'}_${_instanceSeq}`;
  }

  function isCurseCard(cardOrId) {
    const id = typeof cardOrId === 'string' ? cardOrId : (cardOrId && (cardOrId.cardId || cardOrId.id));
    if (!id) return false;
    const def = CARD_DB[id];
    return Boolean(def && (def.rarity === 'CURSE' || def.subType === 'CURSE'));
  }

  function createDeckCardInstance(cardId, overrides = {}, seedHint = 'r') {
    const mods = [];
    if (Array.isArray(overrides.mods)) {
      for (const m of overrides.mods) {
        if (m && !mods.includes(m) && mods.length < 2) mods.push(m);
      }
    } else if (overrides.mod) {
      mods.push(overrides.mod);
    }
    return {
      instanceId: overrides.instanceId || nextInstanceId(seedHint),
      cardId,
      atkBonus: Number(overrides.atkBonus) || 0,
      hpBonus: Number(overrides.hpBonus) || 0,
      costDelta: Number(overrides.costDelta) || 0,
      mods,
      baizhanKills: Math.max(0, Number(overrides.baizhanKills) || 0),
      locked: Boolean(overrides.locked)
    };
  }

  function normalizeDeckCard(entry, idx = 0, seedHint = 'n') {
    if (typeof entry === 'string') {
      return createDeckCardInstance(entry, {}, `${seedHint}_${idx}`);
    }
    if (!entry || !entry.cardId) return null;
    const mods = [];
    if (Array.isArray(entry.mods)) {
      for (const m of entry.mods) {
        if (m && !mods.includes(m) && mods.length < 2) mods.push(m);
      }
    } else if (entry.mod) {
      mods.push(entry.mod);
    }
    return {
      instanceId: entry.instanceId || `ci_${seedHint}_${idx}`,
      cardId: entry.cardId,
      atkBonus: Number(entry.atkBonus) || 0,
      hpBonus: Number(entry.hpBonus) || 0,
      costDelta: Number(entry.costDelta) || 0,
      mods,
      baizhanKills: Math.max(0, Number(entry.baizhanKills) || 0),
      locked: Boolean(entry.locked)
    };
  }

  function getNonCurseCount(deck) {
    if (!Array.isArray(deck)) return 0;
    let count = 0;
    for (const entry of deck) {
      if (entry && !isCurseCard(entry)) count += 1;
    }
    return count;
  }

  Sanguo.ExpeditionCards = {
    TREASURE_IDS,
    CURSE_IDS,
    TOKEN_IDS,
    EXPEDITION_CARDS,
    createDeckCardInstance,
    normalizeDeckCard,
    isCurseCard,
    getNonCurseCount
  };
})(typeof window !== 'undefined' ? window : globalThis);
