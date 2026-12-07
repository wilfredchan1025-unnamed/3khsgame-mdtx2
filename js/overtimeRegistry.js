(function (global) {
  'use strict';

  const Sanguo = (global.Sanguo = global.Sanguo || {});
  const BOARD_SIZE = Sanguo.BOARD_SIZE || 5;
  const SLOT_NAMES = Sanguo.SLOT_NAMES || ['1號位', '2號位', '3號位', '4號位', '5號位'];

  const STAMP_DEFS = [
    { id: 'luoyang', name: '克復中原', routeId: 'luoyang_234', icon: '🏯', desc: '通關洛陽線《克復中原・問鼎洛陽》解鎖' },
    { id: 'wu', name: '一統江山', routeId: 'wu_betrayal', icon: '🌊', desc: '通關東吳線《吳蜀裂變・再定江南》解鎖' },
    { id: 'seven_stars', name: '逆天改命', routeId: 'seven_stars', icon: '🌠', desc: '通關七星線《七星問天・宿命幻境》解鎖' }
  ];

  const SHU_MIRROR_FALLBACKS = [
    'shu_zhaoyun',
    'shu_zhangfei',
    'shu_huangzhong',
    'shu_weiyan',
    'shu_wangping',
    'shu_fazheng',
    'shu_guanping',
    'shu_liaohua'
  ];

  const ROUTES = {
    luoyang_234: {
      id: 'luoyang_234',
      title: '克復中原・問鼎洛陽',
      stampId: 'luoyang',
      stampName: '克復中原',
      omenTitle: '紫微臨洛',
      omenWarning: '禁軍鐵壁與皇權律令（考驗破甲、範圍清場與單回合爆發）',
      enabled: true,
      stages: [
        {
          stageNo: 8,
          id: 'exp_xinpi_caoyu',
          name: '長安督軍・辛毗＆曹宇',
          theme: '加時終章（洛陽線・一）',
          faction: 'WEI',
          aiDifficulty: 'hard',
          hp: 44,
          deckSize: 19,
          isOvertime: true,
          routeId: 'luoyang_234',
          passiveId: 'overtime_xinpi_caoyu',
          passiveName: '天子節杖',
          passiveDesc: '開局 3 號位部署 0/8/2《天子節杖》（不可攻/位移/單體計策/側翼護衛）；在場時敵全體免疫負面、每 2 回合頂洗《糧道被截》；擊破後敵全體清甲且本回合 -2 攻。',
          rewardGold: 130,
          signatureCards: ['wei_caoren', 'wei_dianwei', 'wei_jianbi', 'wei_zhangliao']
        },
        {
          stageNo: 9,
          id: 'exp_manchong',
          name: '潼關重鎮・滿寵',
          theme: '加時終章（洛陽線・二）',
          faction: 'WEI',
          aiDifficulty: 'hard',
          hp: 48,
          deckSize: 20,
          isOvertime: true,
          routeId: 'luoyang_234',
          passiveId: 'overtime_manchong',
          passiveName: '毀營焚寨',
          passiveDesc: '每 3 回合（第 2、5、8 回合預告，下回合觸發）鎖定我方 1 個陣地格（無則鎖定友軍格）發動火攻破陣：陣地失效 2 回合並對該格友軍造 4 傷。',
          rewardGold: 145,
          signatureCards: ['wei_xiahoudun', 'wei_guojia', 'wei_duanliang', 'wei_quhu']
        },
        {
          stageNo: 10,
          id: 'exp_caorui',
          name: '洛陽皇城・魏明帝曹叡',
          theme: '加時終章（洛陽線・最終決戰）',
          faction: 'WEI',
          aiDifficulty: 'master',
          hp: 56,
          deckSize: 22,
          isOvertime: true,
          isDualPhase: true,
          phase2Threshold: 0.45,
          routeId: 'luoyang_234',
          passiveId: 'overtime_caorui',
          passiveName: '天子親征 / 大魏國運',
          passiveDesc: '一階段（>45%血）：每回合頒布【魏帝聖旨】（奇數格-2攻 / 計策+1費 / 敵全體+2甲）。二階段（≤45%血）：召滿 5 格 4/4/2 突襲【禁軍虎豹騎】並開啟決戰洛陽：雙方全卡 -1 費（最低 1），回合末未擊殺敵軍主將受 5 傷。',
          rewardGold: 200,
          signatureCards: ['wei_caocao', 'wei_simayi', 'wei_xunyu', 'wei_xuchu']
        }
      ]
    },
    wu_betrayal: {
      id: 'wu_betrayal',
      title: '吳蜀裂變・再定江南',
      stampId: 'wu',
      stampName: '一統江山',
      omenTitle: '江東赤潮',
      omenWarning: '江東水勢位移與連營烈焰（考驗間隔站位、掃雷與手牌調度）',
      enabled: true,
      stages: [
        {
          stageNo: 8,
          id: 'exp_xusheng_dingfeng',
          name: '西陵水寨・徐盛＆丁奉',
          theme: '加時終章（東吳線・一）',
          faction: 'WU',
          aiDifficulty: 'hard',
          hp: 40,
          deckSize: 19,
          isOvertime: true,
          routeId: 'wu_betrayal',
          passiveId: 'overtime_xusheng_dingfeng',
          passiveName: '草人疑城・潮汐平移',
          passiveDesc: '開局隨機偽裝 2 格 3/6《草人疑城》戰船（普攻碎裂並使攻擊者下回暈眩；計策／範圍安全碎裂）。每回合末雙方非免疫位移單位統一向右平移 1 格（5→1 繞回）。',
          rewardGold: 130,
          signatureCards: ['wu_dingfeng', 'wu_zhoutai', 'wu_ganning', 'wu_lingtong']
        },
        {
          stageNo: 9,
          id: 'exp_luxun_overtime',
          name: '夷陵火海・陸遜',
          theme: '加時終章（東吳線・二）',
          faction: 'WU',
          aiDifficulty: 'hard',
          hp: 45,
          deckSize: 20,
          isOvertime: true,
          routeId: 'wu_betrayal',
          passiveId: 'overtime_luxun',
          passiveName: '火燒連營',
          passiveDesc: '玩家回合結束時，凡左右相鄰有其他友軍的單位各受 2 點穿甲火傷；當回合觸發連營火傷則塞 1 張《營中疫病》入手牌（下回合起結算）。',
          rewardGold: 145,
          signatureCards: ['wu_luxun', 'wu_zhouyu', 'wu_huanggai', 'wu_taishici']
        },
        {
          stageNo: 10,
          id: 'exp_sunquan_overtime',
          name: '建業大帝・孫權',
          theme: '加時終章（東吳線・最終決戰）',
          faction: 'WU',
          aiDifficulty: 'master',
          hp: 54,
          deckSize: 22,
          isOvertime: true,
          isDualPhase: true,
          phase2Threshold: 0.50,
          routeId: 'wu_betrayal',
          passiveId: 'overtime_sunquan',
          passiveName: '制衡朝堂 / 江東霸業',
          passiveDesc: '一階段（>50%血）：每回合末棄殘兵補新兵並強制玩家隨機棄 1 非詛咒牌再抽 1。二階段（≤50%血）：1/5 號位施加【赤壁烈焰】（回合末 2 穿甲傷），2/3/4 號位【長江天險】（部署 +1 費），孫權依玩家手牌數獲等量主將護甲。',
          rewardGold: 200,
          signatureCards: ['wu_sunquan', 'wu_lusu', 'wu_zhouyu', 'wu_sunshangxiang']
        }
      ]
    },
    seven_stars: {
      id: 'seven_stars',
      title: '七星問天・宿命幻境',
      stampId: 'seven_stars',
      stampName: '逆天改命',
      omenTitle: '七星照命',
      omenWarning: '傳奇殘響與八陣鏡像（考驗多變規則適應與破解自身構築）',
      enabled: true,
      stages: [
        {
          stageNo: 8,
          id: 'exp_guanyu_phantom',
          name: '威震華夏・關羽幻影',
          theme: '加時終章（七星線・一）',
          faction: 'SHU',
          aiDifficulty: 'hard',
          hp: 42,
          deckSize: 19,
          isOvertime: true,
          routeId: 'seven_stars',
          passiveId: 'overtime_guanyu_phantom',
          passiveName: '水淹七軍・單騎破甲',
          passiveDesc: '開局及每 3 回合淹沒我方 2 格持續 2 回合（不可部署）；敵方每回合末對我方當前血量最高武將造 4 點穿甲傷並將溢出傷害貫穿主將。',
          rewardGold: 130,
          signatureCards: ['shu_guanyu', 'shu_guanping', 'shu_zhangfei', 'shu_zhaoyun']
        },
        {
          stageNo: 9,
          id: 'exp_caocao_phantom',
          name: '治世能臣・曹操幻影',
          theme: '加時終章（七星線・二）',
          faction: 'WEI',
          aiDifficulty: 'hard',
          hp: 50,
          deckSize: 21,
          isOvertime: true,
          routeId: 'seven_stars',
          passiveId: 'overtime_caocao_phantom',
          passiveName: '魏武遺風',
          passiveDesc: '每回合固定循環切換光環：①《短歌行》雙方抽+1、全卡-1費(最低1) → ②《唯才是舉》SR/SSR+3攻、N卡-1攻 → ③《挾天子》禁止打出非詛咒/非薪火計策與寶物。',
          rewardGold: 145,
          signatureCards: ['wei_caocao', 'wei_guojia', 'wei_zhangliao', 'wei_xunyou']
        },
        {
          stageNo: 10,
          id: 'exp_zhuge_mirror',
          name: '星落五丈・武侯鏡像',
          theme: '加時終章（七星線・最終決戰）',
          faction: 'SHU',
          aiDifficulty: 'master',
          hp: 56,
          deckSize: 16,
          isOvertime: true,
          isDualPhase: true,
          phase2Threshold: 0.50,
          routeId: 'seven_stars',
          passiveId: 'overtime_zhuge_mirror',
          passiveName: '八陣鏡像 / 天命難違',
          passiveDesc: '一階段：複製玩家最強 8 張牌（×2 成 16 張）與 5 格陣地為鏡像敵陣。二階段（≤50%血）：敵我陣地完全對調並啟動【星落倒數】，5 回合後雙方主將每回合流失 6 點生命！',
          rewardGold: 200,
          signatureCards: ['shu_zhugeliang', 'shu_jiangwei', 'shu_zhaoyun', 'shu_guanyu']
        }
      ]
    },
    // 舊版加時賽路線保留於註冊表（停用不進入隨機池）
    legacy_sima: {
      id: 'legacy_sima',
      title: '星落五丈・司馬遺澤（舊版備份）',
      stampId: null,
      stampName: '',
      omenTitle: '星落舊篇',
      omenWarning: '舊版司馬家終章備份（已由三線終章取代）',
      enabled: false,
      stages: [
        {
          stageNo: 8,
          id: 'exp_simashi',
          name: '長安破關・司馬師',
          theme: '加時終章（一）',
          faction: 'WEI',
          aiDifficulty: 'hard',
          hp: 44,
          deckSize: 18,
          isOvertime: true,
          passiveId: 'expedition_sima_shi',
          passiveName: '承勢奪權',
          passiveDesc: '敵軍陣亡時將一半攻擊力轉移給相鄰敵軍並賦予護甲 +2；每 2 回合塞入《內奸密信》。',
          rewardGold: 130,
          signatureCards: ['wei_zhangliao', 'wei_xunyou', 'wei_xiahoudun', 'wei_guandu']
        },
        {
          stageNo: 9,
          id: 'exp_dengai_zhonghui',
          name: '潼關天險・鄧艾＆鍾會',
          theme: '加時終章（二・雙帥同場）',
          faction: 'WEI',
          aiDifficulty: 'master',
          hp: 48,
          deckSize: 19,
          isOvertime: true,
          passiveId: 'expedition_deng_zhong',
          passiveName: '雙帥爭功',
          passiveDesc: '1 號位鄧艾與 5 號位鍾會雙帥同場；同時存活每回合回 3 血，一人陣亡另一人永久 +3 攻與先攻。',
          rewardGold: 145,
          signatureCards: ['wei_dengai', 'wei_zhonghui', 'wei_hubao', 'wei_xietianzi']
        },
        {
          stageNo: 10,
          id: 'exp_simazhao',
          name: '洛陽決戰・司馬昭＆曹魏國運',
          theme: '加時終章（最終決戰）',
          faction: 'WEI',
          aiDifficulty: 'master',
          hp: 54,
          deckSize: 20,
          isOvertime: true,
          isDualPhase: true,
          phase2Threshold: 0.40,
          passiveId: 'expedition_sima_zhao',
          passiveName: '窺伺鏡像 / 國運決死',
          passiveDesc: '一階段窺視玩家最高費手牌打出鏡像；二階段召滿 5 格虎豹騎。',
          rewardGold: 200,
          signatureCards: ['wei_caocao', 'wei_simayi', 'wei_xunyu', 'wei_xuchu']
        }
      ]
    }
  };

  const ACTIVE_ROUTE_IDS = Object.keys(ROUTES).filter(id => ROUTES[id].enabled);

  function getRoute(routeId) {
    return (routeId && ROUTES[routeId]) ? ROUTES[routeId] : ROUTES.luoyang_234;
  }

  function getOvertimeStages(routeId) {
    const r = getRoute(routeId);
    return r ? r.stages.slice() : ROUTES.luoyang_234.stages.slice();
  }

  function pickRouteForRun({ runSeed = 1, deterministic = false, unlockedStamps = [], forcedRouteId = null } = {}) {
    if (forcedRouteId && ROUTES[forcedRouteId] && ROUTES[forcedRouteId].enabled) {
      return forcedRouteId;
    }
    const camp = Sanguo.Campaign || {};
    const rng = typeof camp.createRng === 'function'
      ? camp.createRng(((runSeed >>> 0) ^ 0x5A3C9E1B) >>> 0)
      : (() => 0);

    if (deterministic) {
      const idx = Math.floor(rng() * ACTIVE_ROUTE_IDS.length);
      return ACTIVE_ROUTE_IDS[idx] || 'luoyang_234';
    }

    const unlockedSet = new Set(Array.isArray(unlockedStamps) ? unlockedStamps : []);
    const weighted = ACTIVE_ROUTE_IDS.map(id => {
      const route = ROUTES[id];
      const w = (route.stampId && !unlockedSet.has(route.stampId)) ? 3 : 1;
      return { id, w };
    });
    const totalW = weighted.reduce((acc, x) => acc + x.w, 0);
    let roll = rng() * totalW;
    for (const item of weighted) {
      roll -= item.w;
      if (roll <= 0) return item.id;
    }
    return weighted[weighted.length - 1].id;
  }

  function getStagesApi() {
    return Sanguo.ExpeditionStages || {};
  }

  function getCardDb() {
    return Sanguo.CARD_DB || {};
  }

  function buildMirrorBattleConfig(run, battleSeed = 2026) {
    const expCards = Sanguo.ExpeditionCards || {};
    const db = getCardDb();
    const rarityWeight = { SSR: 8, SR: 5, R: 2, N: 0 };

    const eligible = (run && Array.isArray(run.deck) ? run.deck : [])
      .map((entry, idx) => ({ entry, idx }))
      .filter(({ entry }) => {
        if (!entry || !entry.cardId) return false;
        if (entry.cardId === 'exp_token_torch' || entry.cardId === 'exp_token_desperate') return false;
        if (expCards.isCurseCard && expCards.isCurseCard(entry)) return false;
        return Boolean(db[entry.cardId]);
      });

    eligible.sort((a, b) => {
      const defA = db[a.entry.cardId] || {};
      const defB = db[b.entry.cardId] || {};
      const scoreA = ((Array.isArray(a.entry.mods) ? a.entry.mods.length : 0) * 10)
        + (Number(a.entry.atkBonus) || 0)
        + (Number(a.entry.hpBonus) || 0)
        + (rarityWeight[defA.rarity || 'N'] || 0);
      const scoreB = ((Array.isArray(b.entry.mods) ? b.entry.mods.length : 0) * 10)
        + (Number(b.entry.atkBonus) || 0)
        + (Number(b.entry.hpBonus) || 0)
        + (rarityWeight[defB.rarity || 'N'] || 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.idx - b.idx;
    });

    const core8 = eligible.slice(0, 8).map(({ entry }) => ({
      cardId: entry.cardId,
      atkBonus: Number(entry.atkBonus) || 0,
      hpBonus: Number(entry.hpBonus) || 0,
      costDelta: Number(entry.costDelta) || 0,
      mods: Array.isArray(entry.mods) ? entry.mods.slice(0, 2) : [],
      baizhanKills: Math.max(0, Number(entry.baizhanKills) || 0)
    }));

    let fbIdx = 0;
    while (core8.length < 8) {
      const fid = SHU_MIRROR_FALLBACKS[fbIdx % SHU_MIRROR_FALLBACKS.length];
      fbIdx += 1;
      core8.push({
        cardId: fid,
        atkBonus: 0,
        hpBonus: 0,
        costDelta: 0,
        mods: [],
        baizhanKills: 0
      });
    }

    // 8 張核心卡各複製 2 份成 16 張鏡像牌庫
    const p1DeckInstances = [];
    for (let rep = 0; rep < 2; rep++) {
      core8.forEach((entry, idx) => {
        p1DeckInstances.push(Object.assign({}, entry, {
          mods: entry.mods.slice(),
          instanceId: `mirror_${battleSeed}_${rep}_${idx}`
        }));
      });
    }

    const srcBuffs = (run && Array.isArray(run.slotBuffs)) ? run.slotBuffs : [null, null, null, null, null];
    const enemySlotBuffs = Array.from({ length: BOARD_SIZE }, (_, i) => (
      srcBuffs[i] ? { type: srcBuffs[i].type, overloaded: Boolean(srcBuffs[i].overloaded) } : null
    ));
    if (!enemySlotBuffs.some(Boolean)) {
      enemySlotBuffs[2] = { type: 'command_tent', overloaded: false };
    }

    return {
      p1DeckInstances,
      enemySlotBuffs
    };
  }

  function computeOvertimeIntent(G, nextEnemyTurn) {
    const p0 = G.players[0];
    const p1 = G.players[1];
    const passId = G.campaignCache && G.campaignCache.bossPassiveId;

    switch (passId) {
      case 'overtime_xinpi_caoyu': {
        const hasScepter = p1.board.some(u => u && u.id === 'exp_enemy_scepter' && u.hp > 0);
        return {
          id: 'xinpi_scepter',
          title: hasScepter ? '天子節杖在場' : '節杖已破',
          icon: '👑',
          summary: hasScepter
            ? (nextEnemyTurn % 2 === 0 ? '敵免疫負面・下回頂洗《糧道被截》' : '敵免疫負面・側翼護衛節杖')
            : '節杖已碎・敵失去負面免疫與護甲',
          detail: hasScepter
            ? '3 號位《天子節杖》受 2/4 號位側翼保護且免疫單體計策；在場時敵全體免疫負面狀態，每 2 回合頂洗《糧道被截》。'
            : '天子節杖已被擊破，敵軍不再免疫負面狀態與《糧道被截》。',
          targetSlots: hasScepter ? [2] : [],
          dangerLevel: hasScepter ? 'warn' : 'normal'
        };
      }
      case 'overtime_manchong': {
        if (p0.pendingBurnTargetSlot !== null && p0.pendingBurnTargetSlot !== undefined) {
          const s = p0.pendingBurnTargetSlot;
          return {
            id: 'manchong_burn_fire',
            title: '毀營焚寨（即將引爆）',
            icon: '🔥',
            summary: `鎖定 ${SLOT_NAMES[s]}：陣地失效 2 回＋4 傷`,
            detail: `下回合敵方結束時將火攻我方 ${SLOT_NAMES[s]}，使該格陣地失效 2 回合並對該格友軍造成 4 點傷害！`,
            targetSlots: [s],
            dangerLevel: 'lethal'
          };
        }
        const willTelegraph = (nextEnemyTurn % 3 === 2);
        return {
          id: 'manchong_cycle',
          title: willTelegraph ? '毀營焚寨（預告回合）' : '潼關守禦',
          icon: '🏯',
          summary: willTelegraph ? '下回將鎖定 1 個陣地格預告火攻' : '本回合暫無火攻預警',
          detail: '滿寵每 3 回合鎖定 1 格陣地（或友軍格）預告火攻，於其後一回合引爆。',
          targetSlots: [],
          dangerLevel: willTelegraph ? 'warn' : 'normal'
        };
      }
      case 'overtime_caorui':
        if (G.bossPhase === 1) {
          return {
            id: 'caorui_p1',
            title: G.activeDecreeBanner ? G.activeDecreeBanner.title : '天子親征（一階段）',
            icon: '📜',
            summary: G.activeDecreeBanner ? G.activeDecreeBanner.desc : '每回合頒布一道【魏帝聖旨】',
            detail: '血量 > 45% 時每回合頒布一道聖旨：奇數格 -2 攻 / 計策 +1 費 / 敵全體 +2 護甲。',
            targetSlots: [],
            dangerLevel: 'warn'
          };
        }
        return {
          id: 'caorui_p2',
          title: '決戰洛陽（二階段）',
          icon: '🐉',
          summary: '雙方全卡 -1 費・未擊殺敵軍主將受 5 傷',
          detail: '已召滿 5 格【禁軍虎豹騎】；玩家回合末若未擊殺至少 1 名敵軍，主將承受 5 點天命傷害！',
          targetSlots: [0, 1, 2, 3, 4],
          dangerLevel: 'lethal'
        };
      case 'overtime_xusheng_dingfeng':
        return {
          id: 'xusheng_tidal',
          title: '草人疑城・潮汐平移',
          icon: '🌊',
          summary: '普攻草人會暈・回合末全場右移 1 格',
          detail: '偽裝戰船可能為《草人疑城》（普攻碎裂暈眩，AOE／計策安全清除）；敵方回合末雙方全體向右平移 1 格。',
          targetSlots: [],
          dangerLevel: 'warn'
        };
      case 'overtime_luxun':
        return {
          id: 'luxun_burn',
          title: '火燒連營',
          icon: '🔥',
          summary: '相鄰友軍回合末受 2 穿甲傷＋塞《營中疫病》',
          detail: '我方回合結束時，左右相鄰格位存在其他友軍的單位各受 2 點無視護甲火傷，觸發即塞 1 張《營中疫病》入手牌。',
          targetSlots: [0, 1, 2, 3, 4].filter(s => p0.board[s] && ((s > 0 && p0.board[s - 1]) || (s < BOARD_SIZE - 1 && p0.board[s + 1]))),
          dangerLevel: 'lethal'
        };
      case 'overtime_sunquan':
        if (G.bossPhase === 1) {
          return {
            id: 'sunquan_p1',
            title: '制衡朝堂（一階段）',
            icon: '⚖️',
            summary: '棄血≤2殘兵補新兵・迫玩家棄1抽1',
            detail: '每回合結束孫權重整殘兵並強制玩家隨機棄置 1 張非詛咒牌再抽 1 張，高速消耗牌庫。',
            targetSlots: [],
            dangerLevel: 'warn'
          };
        }
        return {
          id: 'sunquan_p2',
          title: '江東霸業（二階段）',
          icon: '🏯',
          summary: `1/5烈焰 2傷・2/3/4天險+1費・主將甲 ${p1.heroArmor || 0}`,
          detail: '1、5 號位施加【赤壁烈焰】；2、3、4 號位【長江天險】部署 +1 費；孫權依玩家手牌數獲得等量主將護甲。',
          targetSlots: [0, 4],
          dangerLevel: 'lethal'
        };
      case 'overtime_guanyu_phantom': {
        let bestS = -1, bestHp = -1;
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (p0.board[s] && p0.board[s].hp > bestHp) { bestHp = p0.board[s].hp; bestS = s; }
        }
        return {
          id: 'guanyu_pierce',
          title: '水淹七軍・單騎破甲',
          icon: '🌊',
          summary: bestS !== -1 ? `鎖定 ${SLOT_NAMES[bestS]}（${p0.board[bestS].name}）4 穿甲貫穿` : '場上無友軍・直擊主將 4 傷',
          detail: '關羽幻影回合末對我方當前血量最高武將造成 4 點無視護甲傷害，溢出全額貫穿主將；每 3 回合淹沒 2 格。',
          targetSlots: bestS !== -1 ? [bestS] : [],
          dangerLevel: 'lethal'
        };
      }
      case 'overtime_caocao_phantom': {
        const nextRound = Math.ceil(((G.turnNumber || 0) + 2) / 2);
        const nextAuraIdx = (nextRound - 1) % 3;
        const nextNames = ['《短歌行》(抽+1/費-1)', '《唯才是舉》(SR/SSR+3攻,N-1攻)', '《挾天子》(禁計策寶物)'];
        return {
          id: 'caocao_aura',
          title: G.activeDecreeBanner ? G.activeDecreeBanner.title : '魏武遺風',
          icon: '👑',
          summary: `下輪切換：${nextNames[nextAuraIdx]}`,
          detail: `目前光環：${G.activeDecreeBanner ? G.activeDecreeBanner.desc : '短歌行'}；下回合將依序切換為 ${nextNames[nextAuraIdx]}。`,
          targetSlots: [],
          dangerLevel: nextAuraIdx === 2 ? 'lethal' : 'warn'
        };
      }
      case 'overtime_zhuge_mirror':
        if (G.bossPhase === 1) {
          return {
            id: 'zhuge_p1',
            title: '八陣鏡像（一階段）',
            icon: '🪞',
            summary: '鏡像複製我方最強 8 卡 ×2 與 5 格陣地',
            detail: '敵軍使用我方核心構築之鏡像牌庫與陣地，血量降至 50% 將對調雙方陣地並開啟星落倒數！',
            targetSlots: [],
            dangerLevel: 'warn'
          };
        }
        return {
          id: 'zhuge_p2',
          title: '天命難違・星落倒數',
          icon: '🌠',
          summary: (G.starfallCountdown || 0) > 0
            ? `剩 ${G.starfallCountdown} 回合後雙方每回流失 6 血`
            : '星落生效中！雙方每回合末流失 6 血',
          detail: '敵我陣地已對調，星落倒數結束起雙方主將每回合流失 6 點生命（無視護甲）。',
          targetSlots: [],
          dangerLevel: 'lethal'
        };
      default:
        return null;
    }
  }

  function modifyOvertimeDamage(G, ctx) {
    return ctx.dmg;
  }

  function checkOvertimePhaseTransition(G) {
    if (!G || !G.campaignCache || !G.players || !G.players[1]) return;
    const hooks = Sanguo.EngineHooks || {};
    const p0 = G.players[0];
    const p1 = G.players[1];
    const passId = G.campaignCache.bossPassiveId;

    if (passId === 'overtime_caorui' && G.bossPhase === 1 && p1.hp > 0 && p1.hp <= Math.floor(p1.maxHp * 0.45)) {
      G.bossPhase = 2;
      G.activeDecreeBanner = {
        id: 'caorui_p2',
        title: '決戰洛陽',
        desc: '雙方全卡費用 -1（最低為 1）；玩家回合末未擊殺敵軍主將受 5 點天命傷！',
        icon: '🐉'
      };
      if (hooks.pushVfx) hooks.pushVfx(G, 'hero-1', '🐉二階段：大魏國運', 'text-rose-400');
      if (hooks.addLog) hooks.addLog(G, `🐉【洛陽皇城・曹叡】血量低於 45%，進入二階段【大魏國運】！`);
      if (hooks.enqueueEffect && hooks.flushEffectQueue) {
        hooks.enqueueEffect(G, { kind: 'SUMMON_HUBAO' });
        hooks.flushEffectQueue(G);
      }
    }

    if (passId === 'overtime_sunquan' && G.bossPhase === 1 && p1.hp > 0 && p1.hp <= Math.floor(p1.maxHp * 0.50)) {
      G.bossPhase = 2;
      p0.flameSlots = [true, false, false, false, true];
      p0.chokeSlots = [false, true, true, true, false];
      p1.heroArmor = p0.hand.length;
      G.activeDecreeBanner = {
        id: 'sunquan_p2',
        title: '江東霸業',
        desc: '1/5 號位【赤壁烈焰】2 穿甲傷；2/3/4 號位【長江天險】+1 費；孫權獲手牌數等量護甲',
        icon: '🏯'
      };
      if (hooks.pushVfx) hooks.pushVfx(G, 'hero-1', '🏯二階段：江東霸業', 'text-rose-400');
      if (hooks.addLog) hooks.addLog(G, `🏯【建業大帝・孫權】進入二階段【江東霸業】！施加水火結界並獲得 ${p1.heroArmor} 點主將護甲！`);
    }

    if (passId === 'overtime_zhuge_mirror' && G.bossPhase === 1 && p1.hp > 0 && p1.hp <= Math.floor(p1.maxHp * 0.50)) {
      G.bossPhase = 2;
      G.starfallCountdown = 5;
      G.activeDecreeBanner = {
        id: 'zhuge_p2',
        title: '天命難違・星落倒數',
        desc: '雙方陣地已對調！剩餘 5 回合後雙方主將每回合流失 6 血',
        icon: '🌠'
      };
      if (hooks.pushVfx) hooks.pushVfx(G, 'hero-1', '🌠二階段：天命難違', 'text-rose-400');
      if (hooks.addLog) hooks.addLog(G, `🌠【星落五丈・武侯鏡像】進入二階段【天命難違】！對調雙方陣地並啟動 5 回合星落倒數！`);
      if (hooks.enqueueEffect && hooks.flushEffectQueue) {
        hooks.enqueueEffect(G, { kind: 'SWAP_SLOT_BUFFS' });
        hooks.flushEffectQueue(G);
      }
    }
  }

  function pickTwoDistinctSlots(G) {
    const all = [0, 1, 2, 3, 4];
    const picked = [];
    for (let k = 0; k < 2; k++) {
      const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
      const idx = Math.floor(rand * all.length);
      picked.push(all.splice(idx, 1)[0]);
    }
    return picked;
  }

  function runOvertimeHook(G, hookName, ctx = {}) {
    if (!G || !G.campaignCache) return;
    const hooks = Sanguo.EngineHooks || {};
    const stagesApi = getStagesApi();
    const p0 = G.players[0];
    const p1 = G.players[1];
    const passId = G.campaignCache.bossPassiveId;
    if (!passId || !passId.startsWith('overtime_')) return;

    if (hookName === 'onBattleStart') {
      if (passId === 'overtime_xinpi_caoyu' && stagesApi.spawnEnemyToken) {
        stagesApi.spawnEnemyToken(G, 2, 'exp_enemy_scepter', { immuneMove: true, bossRole: 'scepter' });
        if (hooks.addLog) hooks.addLog(G, `👑【長安督軍】敵方 3 號位部署《天子節杖》（0/8/2），敵全體免疫負面狀態！`);
      } else if (passId === 'overtime_xusheng_dingfeng' && stagesApi.spawnEnemyToken) {
        const picked = pickTwoDistinctSlots(G);
        for (const s of picked) {
          stagesApi.spawnEnemyToken(G, s, 'exp_enemy_decoy');
        }
        if (hooks.addLog) hooks.addLog(G, `⛵【西陵水寨】敵方水面出現 5 格迷霧，其中 2 處偽裝著《草人疑城》！`);
      } else if (passId === 'overtime_guanyu_phantom') {
        const flooded = pickTwoDistinctSlots(G);
        for (const s of flooded) p0.floodedSlots[s] = 2;
        G._guanyuFloodRound = 1;
        if (hooks.addLog) hooks.addLog(G, `🌊【水淹七軍】關羽幻影開局淹沒我方 ${flooded.map(s => SLOT_NAMES[s]).join('、')}（持續 2 回合無法部署）！`);
      }
      return;
    }

    if (hookName === 'onUnitDeath') {
      const { owner, unit } = ctx;
      if (owner === 1 && unit && unit.id === 'exp_enemy_scepter' && passId === 'overtime_xinpi_caoyu') {
        for (let s = 0; s < BOARD_SIZE; s++) {
          const eu = p1.board[s];
          if (!eu) continue;
          eu.baseArmor = 0;
          eu.armor = 0;
          if (hooks.applyEffect) {
            hooks.applyEffect(G, 1, s, { type: 'atk_buff', val: -2, halfTurns: 2, label: '節杖碎裂-2攻' });
          }
        }
        if (hooks.addLog) hooks.addLog(G, `💥【天子節杖擊破】敵方全體失去所有護甲，本回合攻擊力 -2！`);
      }
      return;
    }

    if (hookName === 'onTurnStart') {
      const { pIdx } = ctx;
      const roundNum = Math.ceil((G.turnNumber || 1) / 2);

      // 曹叡一階段：每回合初頒布一道【魏帝聖旨】
      if (pIdx === 0 && passId === 'overtime_caorui' && G.bossPhase === 1) {
        const edicts = [
          { id: 'edict_odd_weak', title: '魏帝聖旨・壓制奇位', desc: '本回合我方奇數格（1/3/5號位）武將攻擊 -2', icon: '📜' },
          { id: 'edict_tactic_tax', title: '魏帝聖旨・計策加稅', desc: '本回合打出非詛咒計策卡糧草消耗 +1', icon: '💰' },
          { id: 'edict_enemy_armor', title: '魏帝聖旨・禁軍固守', desc: '本回合敵方全體獲得護甲 +2', icon: '🛡️' }
        ];
        const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
        const picked = edicts[Math.floor(rand * edicts.length)];
        G.activeDecreeBanner = Object.assign({}, picked);
        if (picked.id === 'edict_enemy_armor' && hooks.applyEffect) {
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p1.board[s]) {
              hooks.applyEffect(G, 1, s, { type: 'armor_buff', val: 2, halfTurns: 2, label: '聖旨+2甲' });
            }
          }
        }
        if (hooks.addLog) hooks.addLog(G, `📜【${picked.title}】${picked.desc}`);
      }

      // 孫權二階段：敵回合初依玩家當前手牌數重置護甲
      if (pIdx === 1 && passId === 'overtime_sunquan' && G.bossPhase === 2) {
        p1.heroArmor = p0.hand.length;
        if (hooks.addLog) hooks.addLog(G, `🛡️【江東霸業】孫權依我方手牌數（${p0.hand.length} 張）獲得 ${p1.heroArmor} 點主將護甲！`);
      }

      // 關羽幻影：每 3 回合水淹七軍
      if (pIdx === 0 && passId === 'overtime_guanyu_phantom') {
        if (roundNum > 1 && (roundNum - 1) % 3 === 0 && G._guanyuFloodRound !== roundNum) {
          G._guanyuFloodRound = roundNum;
          const flooded = pickTwoDistinctSlots(G);
          for (const s of flooded) p0.floodedSlots[s] = Math.max(p0.floodedSlots[s] || 0, 2);
          if (hooks.addLog) hooks.addLog(G, `🌊【水淹七軍】第 ${roundNum} 大回合，淹沒我方 ${flooded.map(s => SLOT_NAMES[s]).join('、')}（持續 2 回合）！`);
        }
      }

      // 曹操幻影：三態光環循環
      if (passId === 'overtime_caocao_phantom') {
        if (pIdx === 0) {
          G.caocaoAuraIndex = (roundNum - 1) % 3;
          const banners = [
            { id: 'caocao_0', title: '魏武遺風・《短歌行》', desc: '雙方抽牌 +1、所有卡牌費用 -1（最低 1）', icon: '🍶' },
            { id: 'caocao_1', title: '魏武遺風・《唯才是舉》', desc: 'SR／SSR 武將攻擊力 +3，N 卡攻擊力 -1（最低 0）', icon: '📜' },
            { id: 'caocao_2', title: '魏武遺風・《挾天子》', desc: '本回合雙方禁止打出計策卡與寶物卡（詛咒與薪火除外）', icon: '👑' }
          ];
          G.activeDecreeBanner = banners[G.caocaoAuraIndex];
          if (hooks.addLog) hooks.addLog(G, `${G.activeDecreeBanner.icon}【${G.activeDecreeBanner.title}】${G.activeDecreeBanner.desc}`);
          if (G.caocaoAuraIndex === 0 && hooks.drawCard) {
            hooks.drawCard(G, 0, '曹操·短歌行');
          }
        } else if (pIdx === 1 && G.caocaoAuraIndex === 0 && hooks.drawCard) {
          hooks.drawCard(G, 1, '曹操·短歌行');
        }
      }
      return;
    }

    if (hookName === 'onTurnEnd') {
      const { pIdx } = ctx;
      if (pIdx === 0) {
        // 曹叡二階段：玩家未擊殺至少 1 名敵軍受 5 點天命傷
        if (passId === 'overtime_caorui' && G.bossPhase === 2 && (p0.killsThisTurn || 0) === 0 && hooks.dealDamageToHero) {
          hooks.dealDamageToHero(G, 0, 5, '【決戰洛陽·天命傷】', { selfDamage: true });
        }

        // 陸遜【火燒連營】：相鄰友軍各受 2 穿甲傷；若觸發則塞 1 張《營中疫病》入手牌（下回合起結算）
        if (passId === 'overtime_luxun') {
          const burnTargets = [];
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (!p0.board[s]) continue;
            const hasAdj = (s > 0 && p0.board[s - 1]) || (s < BOARD_SIZE - 1 && p0.board[s + 1]);
            if (hasAdj) burnTargets.push(s);
          }
          if (burnTargets.length > 0) {
            for (const s of burnTargets) {
              if (hooks.dealDamageToUnit) {
                hooks.dealDamageToUnit(G, 0, s, 2, '【陸遜·火燒連營】', { ignoreArmor: true, isDot: true });
              }
            }
            if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
            if (typeof Sanguo.createCardInstance === 'function' && hooks.addCardToHand) {
              const plague = Sanguo.createCardInstance('exp_curse_plague');
              if (plague) {
                plague._skipEndTurnThisTurn = true;
                hooks.addCardToHand(G, 0, plague);
              }
            }
            if (hooks.addLog) hooks.addLog(G, `🔥【火燒連營】我方相鄰列陣 ${burnTargets.length} 名友軍各受 2 點穿甲火傷，並塞入 1 張《營中疫病》至手牌！`);
          }
        }

        // 孫權二階段：1/5 號位【赤壁烈焰】造成 2 點穿甲傷
        if (passId === 'overtime_sunquan' && G.bossPhase === 2) {
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p0.flameSlots && p0.flameSlots[s] && p0.board[s] && hooks.dealDamageToUnit) {
              hooks.dealDamageToUnit(G, 0, s, 2, '【赤壁烈焰】', { ignoreArmor: true, isDot: true });
            }
          }
          if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
        }
      } else if (pIdx === 1) {
        // 辛毗＆曹宇：節杖在場時每 2 回合頂洗《糧道被截》
        if (passId === 'overtime_xinpi_caoyu' && p1.turnsTaken % 2 === 0) {
          const hasScepter = p1.board.some(u => u && u.id === 'exp_enemy_scepter' && u.hp > 0);
          if (hasScepter && stagesApi.insertCurseCard) {
            stagesApi.insertCurseCard(G, 0, 'exp_curse_supply', true);
            if (hooks.addLog) hooks.addLog(G, `👑【天子節杖】每 2 回合洗入 1 張《糧道被截》至玩家牌庫頂！`);
          }
        }

        // 滿寵【毀營焚寨】：第 2, 5, 8 回合預告，下回合（3, 6, 9）觸發失效 2 回＋4 傷
        if (passId === 'overtime_manchong') {
          const mod = p1.turnsTaken % 3;
          if (mod === 0 && p0.pendingBurnTargetSlot !== null && p0.pendingBurnTargetSlot !== undefined) {
            const targetS = p0.pendingBurnTargetSlot;
            p0.pendingBurnTargetSlot = null;
            p0.slotDisabledTurns[targetS] = Math.max(p0.slotDisabledTurns[targetS] || 0, 2);
            if (p0.board[targetS] && hooks.dealDamageToUnit) {
              hooks.dealDamageToUnit(G, 0, targetS, 4, '【滿寵·毀營焚寨】', { isNormalAttack: false });
              if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
            }
            if (hooks.pushVfx) hooks.pushVfx(G, `unit-0-${targetS}`, '🔥毀營失效2回 -4', 'text-rose-400');
            if (hooks.addLog) hooks.addLog(G, `🔥【毀營焚寨】火攻 ${SLOT_NAMES[targetS]}！該格陣地失效 2 回合並對守軍造成 4 傷！`);
          } else if (mod === 2) {
            const buffSlots = [0, 1, 2, 3, 4].filter(s => p0.slotBuffs && p0.slotBuffs[s]);
            const allySlots = [0, 1, 2, 3, 4].filter(s => Boolean(p0.board[s]));
            const pool = buffSlots.length > 0 ? buffSlots : (allySlots.length > 0 ? allySlots : [0, 1, 2, 3, 4]);
            const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
            p0.pendingBurnTargetSlot = pool[Math.floor(rand * pool.length)];
            if (hooks.addLog) hooks.addLog(G, `🚨【毀營焚寨預警】滿寵已鎖定我方 ${SLOT_NAMES[p0.pendingBurnTargetSlot]}，下回合將發動火攻破陣！`);
          }
        }

        // 徐盛＆丁奉【潮汐平移】：每回合末雙方非免疫位移單位右移 1 格
        if (passId === 'overtime_xusheng_dingfeng' && hooks.enqueueEffect && hooks.flushEffectQueue) {
          hooks.enqueueEffect(G, { kind: 'TIDAL_SHIFT' });
          hooks.flushEffectQueue(G);
        }

        // 孫權一階段【制衡朝堂】：棄殘兵(hp<=2)補招新兵＋迫玩家隨機棄 1 非詛咒牌再抽 1
        if (passId === 'overtime_sunquan' && G.bossPhase === 1) {
          for (let s = 0; s < BOARD_SIZE; s++) {
            const eu = p1.board[s];
            if (eu && eu.hp <= 2) {
              p1.board[s] = null;
              const genIdx = p1.deck.findIndex(c => c && c.type === 'GENERAL');
              if (genIdx !== -1 && typeof Sanguo.createUnitFromCard === 'function') {
                const [genCard] = p1.deck.splice(genIdx, 1);
                p1.board[s] = Sanguo.createUnitFromCard(genCard, 1, s, G.turnNumber || 1);
              } else if (stagesApi.spawnEnemyToken) {
                stagesApi.spawnEnemyToken(G, s, 'exp_token_garrison', { armor: 0 });
              }
            }
          }
          const expCards = Sanguo.ExpeditionCards || {};
          const nonCurseIndices = [];
          p0.hand.forEach((c, idx) => {
            if (c && !(expCards.isCurseCard && expCards.isCurseCard(c))) nonCurseIndices.push(idx);
          });
          if (nonCurseIndices.length > 0) {
            const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
            const dropIdx = nonCurseIndices[Math.floor(rand * nonCurseIndices.length)];
            const [dropped] = p0.hand.splice(dropIdx, 1);
            p0.graveyard.push(dropped);
            if (hooks.drawCard) hooks.drawCard(G, 0, '孫權·制衡朝堂');
            if (hooks.addLog) hooks.addLog(G, `⚖️【制衡朝堂】孫權重整殘兵，並迫使我方棄置【${dropped.name}】再抽 1 張牌！`);
          }
        }

        // 關羽幻影【單騎破甲】：鎖定玩家血量最高武將造 4 點穿甲傷，溢出貫穿主將
        if (passId === 'overtime_guanyu_phantom') {
          let bestS = -1, bestHp = -1;
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p0.board[s] && p0.board[s].hp > bestHp) {
              bestHp = p0.board[s].hp;
              bestS = s;
            }
          }
          if (bestS !== -1 && hooks.dealDamageToUnit) {
            const targetU = p0.board[bestS];
            const hpBefore = targetU.hp;
            hooks.dealDamageToUnit(G, 0, bestS, 4, '【關羽·單騎破甲】', { ignoreArmor: true });
            const overflow = Math.max(0, 4 - hpBefore);
            if (overflow > 0 && hooks.dealDamageToHero) {
              hooks.dealDamageToHero(G, 0, overflow, '【關羽·單騎破甲貫穿】');
            }
            if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
          } else if (hooks.dealDamageToHero) {
            hooks.dealDamageToHero(G, 0, 4, '【關羽·單騎破甲】');
          }
        }

        // 武侯鏡像二階段【星落倒數】：5 回合起雙方主將每回合流失 6 生命
        if (passId === 'overtime_zhuge_mirror' && G.bossPhase === 2) {
          G.starfallCountdown = (typeof G.starfallCountdown === 'number' ? G.starfallCountdown : 5) - 1;
          if (G.starfallCountdown <= 0) {
            G.activeDecreeBanner = {
              id: 'zhuge_p2',
              title: '天命難違・星落反噬',
              desc: '星落倒數歸零！雙方主將每回合流失 6 點生命！',
              icon: '🌠'
            };
            if (hooks.dealDamageToHero) {
              hooks.dealDamageToHero(G, 0, 6, '【星落倒數】', { piercingHeroArmor: true, selfDamage: true });
              hooks.dealDamageToHero(G, 1, 6, '【星落倒數】', { piercingHeroArmor: true, selfDamage: true });
            }
          } else {
            G.activeDecreeBanner = {
              id: 'zhuge_p2',
              title: '天命難違・星落倒數',
              desc: `雙方陣地已對調！剩餘 ${G.starfallCountdown} 回合後雙方主將每回合流失 6 血`,
              icon: '🌠'
            };
          }
        }
      }
    }
  }

  Sanguo.OvertimeRegistry = {
    STAMP_DEFS,
    ROUTES,
    ACTIVE_ROUTE_IDS,
    getRoute,
    getOvertimeStages,
    pickRouteForRun,
    buildMirrorBattleConfig,
    computeOvertimeIntent,
    modifyOvertimeDamage,
    checkOvertimePhaseTransition,
    runOvertimeHook
  };
})(typeof window !== 'undefined' ? window : globalThis);
