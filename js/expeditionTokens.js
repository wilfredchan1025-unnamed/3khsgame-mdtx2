(function (global) {
  'use strict';

  const Sanguo = (global.Sanguo = global.Sanguo || {});
  const CARD_DB = (Sanguo.CARD_DB = Sanguo.CARD_DB || {});

  const EXPEDITION_TOKENS = {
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
      text: '【加時保底・每場限1次】從本場已消耗／墓地牌堆選擇 1 張非寶物、非詛咒武將洗回牌庫，使其費用 +1（上限 6 糧）並立即抽 1 張牌；若無可用武將則直接抽 1 張牌。',
      flavor: '「此身雖老，壯志未酬；薪火不滅，後繼有人。」'
    },
    exp_token_desperate: {
      id: 'exp_token_desperate',
      name: '絕境死士',
      type: 'GENERAL',
      faction: 'NEU',
      cost: 1,
      atk: 2,
      hp: 2,
      armor: 0,
      token: true,
      keywords: ['DEATHRATTLE'],
      deathrattleHeroPiercingDmg: 1,
      exhaustOnPlay: true,
      icon: '⚔️',
      modes: ['expedition'],
      rarity: 'TOKEN',
      skillName: '死士',
      text: '【加時防卡死保底・消耗】當牌庫與手牌皆為 0 時回合初自動生成。陣亡時對敵方主將造成 1 點穿透傷害。',
      flavor: '「糧盡矢絕，猶存死戰之心。」'
    },
    exp_token_vanguard_archer: {
      id: 'exp_token_vanguard_archer',
      name: '先鋒弓手',
      type: 'GENERAL',
      faction: 'WEI',
      cost: 1,
      atk: 1,
      hp: 2,
      armor: 0,
      token: true,
      keywords: [],
      icon: '🏹',
      modes: ['expedition'],
      rarity: 'TOKEN',
      skillName: '先鋒',
      text: '【險道詞綴】開局駐守兩翼之先鋒弓卒。'
    },
    exp_token_cavalry: {
      id: 'exp_token_cavalry',
      name: '街亭輕騎',
      type: 'GENERAL',
      faction: 'WEI',
      cost: 1,
      atk: 3,
      hp: 2,
      armor: 0,
      token: true,
      keywords: ['RUSH'],
      icon: '🐎',
      modes: ['expedition'],
      rarity: 'TOKEN',
      skillName: '突襲',
      text: '【突襲】張郃召於敵方 1、5 號位兩翼之輕騎兵。'
    },
    exp_token_garrison: {
      id: 'exp_token_garrison',
      name: '重裝守軍',
      type: 'GENERAL',
      faction: 'WEI',
      cost: 2,
      atk: 2,
      hp: 3,
      armor: 3,
      token: true,
      keywords: ['ARMOR'],
      icon: '🛡️',
      modes: ['expedition'],
      rarity: 'TOKEN',
      skillName: '堅壁',
      text: '【護甲 3】駐守陳倉中路之重裝守軍。'
    },
    exp_token_hubao: {
      id: 'exp_token_hubao',
      name: '禁軍虎豹騎',
      type: 'GENERAL',
      faction: 'WEI',
      cost: 3,
      atk: 4,
      hp: 4,
      armor: 2,
      token: true,
      keywords: ['RUSH', 'ARMOR'],
      icon: '🐆',
      modes: ['expedition'],
      rarity: 'TOKEN',
      skillName: '虎豹突擊',
      text: '【先攻（突襲）、護甲 2】魏明帝御林親軍，精銳無雙。'
    },
    exp_enemy_scepter: {
      id: 'exp_enemy_scepter',
      name: '天子節杖',
      type: 'GENERAL',
      faction: 'WEI',
      cost: 0,
      atk: 0,
      hp: 8,
      armor: 2,
      token: true,
      keywords: ['ARMOR'],
      cannotAttack: true,
      immuneToDisplacement: true,
      immuneToAtkBuff: true,
      flankProtected: true,
      immuneSingleTargetTactic: true,
      icon: '👑',
      modes: ['expedition'],
      rarity: 'TOKEN',
      skillName: '皇權節度',
      text: '【不可攻擊・側翼護衛・免疫位移與單體計策】在場時敵全體免疫負面狀態，每 2 回合頂洗《糧道被截》；擊破後敵全體失去所有護甲且本回合 -2 攻。'
    },
    exp_enemy_decoy: {
      id: 'exp_enemy_decoy',
      name: '草人疑城',
      type: 'GENERAL',
      faction: 'WU',
      cost: 0,
      atk: 0,
      hp: 1,
      armor: 0,
      token: true,
      keywords: [],
      cannotAttack: true,
      disguised: {
        name: '江東戰船',
        atk: 3,
        hp: 6,
        armor: 0,
        icon: '⛵'
      },
      icon: '🌾',
      modes: ['expedition'],
      rarity: 'TOKEN',
      skillName: '疑城誘敵',
      text: '【偽裝：3/6 江東戰船】受單體普攻立即碎裂並使攻擊者下回合暈眩；受計策／範圍傷害則安全碎裂不暈眩。'
    }
  };

  Object.assign(CARD_DB, EXPEDITION_TOKENS);

  const TOKEN_IDS = Object.keys(EXPEDITION_TOKENS);

  if (Sanguo.ExpeditionCards && Array.isArray(Sanguo.ExpeditionCards.TOKEN_IDS)) {
    Sanguo.ExpeditionCards.TOKEN_IDS.splice(0, Sanguo.ExpeditionCards.TOKEN_IDS.length, ...TOKEN_IDS);
  }

  Sanguo.ExpeditionTokens = {
    TOKEN_IDS,
    EXPEDITION_TOKENS
  };
})(typeof window !== 'undefined' ? window : globalThis);
