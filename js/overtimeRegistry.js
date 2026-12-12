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
          hp: 46,
          deckSize: 20,
          enemyHandMode: 'fodder_only',
          fodderPool: ['exp_fodder_wei_escort'],
          enemyStartFood: 2,
          enemyFoodCap: 4,
          enemyMaxPlaysPerTurn: 1,
          enemyPreferSlots: [1, 3],
          isOvertime: true,
          routeId: 'luoyang_234',
          passiveId: 'overtime_xinpi_caoyu',
          passiveName: '天子節杖（破陣反噬）',
          passiveDesc: '開局 3 號位部署 0/8/2《天子節杖》（Boss免疫/不可攻/不可位移/側翼護衛）；在場時敵全體免疫負面、每 2 回合頂洗《糧道被截》；擊破節杖時敵全體清甲且本回合 -2 攻，主將受 8 點崩潰真傷（不重生）。',
          rewardGold: 130,
          signatureCards: ['exp_fodder_wei_escort']
        },
        {
          stageNo: 9,
          id: 'exp_manchong',
          name: '潼關重鎮・滿寵',
          theme: '加時終章（洛陽線・二）',
          faction: 'WEI',
          aiDifficulty: 'hard',
          hp: 54,
          deckSize: 20,
          enemyHandMode: 'fodder_only',
          fodderPool: ['exp_fodder_manchong_2', 'exp_fodder_manchong_3'],
          enemyStartFood: 2,
          enemyFoodCap: 4,
          enemyMaxPlaysPerTurn: 1,
          isOvertime: true,
          routeId: 'luoyang_234',
          passiveId: 'overtime_manchong',
          passiveName: '毀營焚寨（獨立擊退）',
          passiveDesc: '滿寵坐鎮 3 號位（3/14 甲 3，Boss免疫・免疫位移・擊退休整 2 回合）；每 3 回合（R2/R5/R8 預告，下回合觸發）鎖定我方 1 個陣地格發動火攻：陣地失效 2 回合並對守軍造成 4 傷；擊退休整可中斷蓄力。',
          rewardGold: 145,
          signatureCards: ['exp_fodder_manchong_2', 'exp_fodder_manchong_3']
        },
        {
          stageNo: 10,
          id: 'exp_caorui',
          name: '洛陽皇城・魏明帝曹叡',
          theme: '加時終章（洛陽線・最終決戰）',
          faction: 'WEI',
          aiDifficulty: 'master',
          hp: 68,
          deckSize: 20,
          enemyHandMode: 'fodder_only',
          fodderPool: ['exp_fodder_imperial_guard'],
          enemyStartFood: 3,
          enemyFoodCap: 5,
          enemyMaxPlaysPerTurn: 1,
          isOvertime: true,
          isDualPhase: true,
          phase2Threshold: 0.45,
          routeId: 'luoyang_234',
          passiveId: 'overtime_caorui',
          passiveName: '天子親征 / 大魏國運',
          passiveDesc: '一階段（>45%血）：fodder 禁軍步卒＋每回合初頒布【魏帝聖旨】（奇數格 -2 攻 / 計策 +1 費 / 敵全體 +2 甲）。二階段（≤45%血）：轉為純意圖主導，清空雜兵於 1～5 號位召滿 4/4/2 先攻【禁軍虎豹騎】；全場卡牌 -1 費（最低 1），玩家回合末未擊殺敵軍受 5 點天命傷害！',
          rewardGold: 200,
          signatureCards: ['exp_token_hubao', 'exp_fodder_imperial_guard']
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
          hp: 45,
          deckSize: 20,
          enemyHandMode: 'fodder_only',
          fodderPool: ['exp_fodder_wu_sailor'],
          enemyStartFood: 2,
          enemyFoodCap: 4,
          enemyMaxPlaysPerTurn: 1,
          isOvertime: true,
          routeId: 'wu_betrayal',
          passiveId: 'overtime_xusheng_dingfeng',
          passiveName: '草人疑城・潮汐平移・江霧蝕甲',
          passiveDesc: '開局隨機部署 2 格偽裝為 3/6 戰船之《草人疑城》（單體普攻命中碎裂並下回合暈眩；AOE／計策安全碎裂）；玩家武將登場時護甲 -2（最低 0）。每回合結束雙方非免疫位移單位統一向右平移 1 格（5→1 繞回）。',
          rewardGold: 130,
          signatureCards: ['exp_fodder_wu_sailor']
        },
        {
          stageNo: 9,
          id: 'exp_luxun_overtime',
          name: '夷陵火海・陸遜',
          theme: '加時終章（東吳線・二）',
          faction: 'WU',
          aiDifficulty: 'hard',
          hp: 52,
          deckSize: 20,
          enemyHandMode: 'fodder_only',
          fodderPool: ['exp_fodder_wu_fire', 'exp_fodder_wu_archer'],
          enemyStartFood: 2,
          enemyFoodCap: 4,
          enemyMaxPlaysPerTurn: 1,
          isOvertime: true,
          routeId: 'wu_betrayal',
          passiveId: 'overtime_luxun',
          passiveName: '火燒連營',
          passiveDesc: '玩家回合結束掃描戰場，凡左右相鄰有友軍之單位均受 2 點無視護甲火傷；只要觸發火燒連營，額外塞 1 張《營中疫病》入玩家手牌（每回合限 1 張）。',
          rewardGold: 145,
          signatureCards: ['exp_fodder_wu_fire', 'exp_fodder_wu_archer']
        },
        {
          stageNo: 10,
          id: 'exp_sunquan_overtime',
          name: '建業大帝・孫權',
          theme: '加時終章（東吳線・最終決戰）',
          faction: 'WU',
          aiDifficulty: 'master',
          hp: 64,
          deckSize: 0,
          enemyHandMode: 'intent_only',
          enemyStartFood: 0,
          enemyFoodCap: 0,
          isOvertime: true,
          isDualPhase: true,
          phase2Threshold: 0.50,
          routeId: 'wu_betrayal',
          passiveId: 'overtime_sunquan',
          passiveName: '坐斷東南 / 吳王霸業',
          passiveDesc: '孫權坐鎮 3 號位（3/16 甲 2，獨立擊退）。一階段（>50%）：回合始【君臣制衡】＋循環：R1 兩翼召《錦帆水師》並向中路推擠 → R2《碧眼制衡》洗回低費牌抽1並打中路 2 水傷 → R3 吸吳軍甲回血並塞《軍心動搖》。二階段（≤50%）：1/5 號位【赤壁餘燼】蔓延、3 號位【長江天險】+1 費且免疫水火、每 2 回合補《丹陽精兵》、吳軍陣亡孫權永久 +1 攻。',
          rewardGold: 200,
          signatureCards: ['exp_token_jinfan', 'exp_token_danyang']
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
          hp: 48,
          deckSize: 0,
          directBodyLink: true,
          enemyHandMode: 'intent_only',
          enemyStartFood: 0,
          enemyFoodCap: 0,
          isOvertime: true,
          routeId: 'seven_stars',
          passiveId: 'overtime_guanyu_phantom',
          passiveName: '拖刀蓄勢（本體直連）',
          passiveDesc: '關羽幻影坐鎮 3 號位（3/48 甲 2，本體直連・Boss免疫）。回合末移向我方最高攻格位，若整回合未對其造成傷害永久 +2 攻。循環：R1【水淹七軍】淹沒 2 格（禁下怪/清甲/禁移）→ R2【青龍斬月】正對 6 穿甲貫穿（空位打主將 5）→ R3【單刀赴會】+4 甲（我方 ≥3 單位全場 2 傷）。',
          rewardGold: 130,
          signatureCards: []
        },
        {
          stageNo: 9,
          id: 'exp_caocao_phantom',
          name: '治世能臣・曹操幻影',
          theme: '加時終章（七星線・二）',
          faction: 'WEI',
          aiDifficulty: 'hard',
          hp: 56,
          deckSize: 0,
          enemyHandMode: 'intent_only',
          enemyStartFood: 0,
          enemyFoodCap: 0,
          isOvertime: true,
          routeId: 'seven_stars',
          passiveId: 'overtime_caocao_phantom',
          passiveName: '奸雄借勢（獨立擊退）',
          passiveDesc: '曹操坐鎮 3 號位（3/15 甲 2，獨立擊退）。我方打出 SR/SSR（含寶物）時曹操獲 +2 甲（每回限 2 次）。循環：R1【短歌行】全場武將 -1 費並兩側召《青州兵》→ R2【龜雖壽】N/R +2 攻、標記最高費友將（未位移則叛變半攻打主將）→ R3【觀滄海】全場武將 2 傷並頂洗《內奸密信》。',
          rewardGold: 145,
          signatureCards: ['exp_token_qingzhou']
        },
        {
          stageNo: 10,
          id: 'exp_zhuge_mirror',
          name: '星落五丈・武侯鏡像',
          theme: '加時終章（七星線・最終決戰）',
          faction: 'SHU',
          aiDifficulty: 'master',
          hp: 66,
          deckSize: 0,
          enemyHandMode: 'intent_only',
          enemyStartFood: 0,
          enemyFoodCap: 0,
          isOvertime: true,
          isDualPhase: true,
          phase2Threshold: 0.50,
          routeId: 'seven_stars',
          passiveId: 'overtime_zhuge_mirror',
          passiveName: '奇門鏡像 / 星落天命反轉',
          passiveDesc: '一階段：每回合始從玩家評分前 6 名鏡像武將池隨機部署 1 名（陣地 1:1 鏡像）；循環 R1【木牛轉運】→ R2【空城疑兵】→ R3【八陣反噬】。二階段（≤50%）：互換陣地 3 回合，頂部 5 盞七星燈每回合熄 1 盞（1～2 盞全場 -1 費；3～4 盞全場 +2 攻；第 5 盞起雙方每回受 6 點天命真傷）。',
          rewardGold: 200,
          signatureCards: []
        }
      ]
    },
    legacy_sima: {
      id: 'legacy_sima',
      title: '星落五丈・司馬遺澤（舊版備份）',
      stampId: null,
      stampName: '',
      omenTitle: '星落舊篇',
      omenWarning: '舊版司馬家終章備份（已由三線終章取代）',
      enabled: false,
      stages: []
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

  function pickRouteForRun({ runSeed = 1, deterministic = false, unlockedStamps = [], lastRouteId = null, forcedRouteId = null } = {}) {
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
      let w = (route.stampId && !unlockedSet.has(route.stampId)) ? 3 : 1;
      if (lastRouteId && id === lastRouteId) {
        w *= 0.25;
      }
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
        const def = db[entry.cardId];
        return Boolean(def && def.type === 'GENERAL' && !def.token);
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

    const mirrorUnitPool = eligible.slice(0, 6).map(({ entry }, idx) => ({
      cardId: entry.cardId,
      atkBonus: Number(entry.atkBonus) || 0,
      hpBonus: Number(entry.hpBonus) || 0,
      costDelta: Number(entry.costDelta) || 0,
      mods: Array.isArray(entry.mods) ? entry.mods.slice(0, 2) : [],
      baizhanKills: Math.max(0, Number(entry.baizhanKills) || 0),
      instanceId: `mirror_${battleSeed}_${idx}`
    }));

    let fbIdx = 0;
    while (mirrorUnitPool.length < 6) {
      const fid = SHU_MIRROR_FALLBACKS[fbIdx % SHU_MIRROR_FALLBACKS.length];
      fbIdx += 1;
      mirrorUnitPool.push({
        cardId: fid,
        atkBonus: 0,
        hpBonus: 0,
        costDelta: 0,
        mods: [],
        baizhanKills: 0,
        instanceId: `mirror_${battleSeed}_fb_${fbIdx}`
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
      p1DeckInstances: [],
      mirrorUnitPool,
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
            ? '3 號位《天子節杖》受 2/4 號位側翼保護；在場時敵全體免疫負面，每 2 回合頂洗《糧道被截》；擊破對主將造 8 點崩潰真傷！'
            : '天子節杖已被擊破，敵軍不再免疫負面狀態與《糧道被截》。',
          targetSlots: hasScepter ? [2] : [],
          dangerLevel: hasScepter ? 'warn' : 'normal'
        };
      }
      case 'overtime_manchong': {
        const manchongAlive = p1.board.some(u => u && u.bossRole === 'manchong' && u.hp > 0);
        if (!manchongAlive) {
          const rem = p1.retreatedBoss ? p1.retreatedBoss.turnsRemaining : 0;
          return {
            id: 'manchong_retreated',
            title: '滿寵重傷休整中',
            icon: '🏯',
            summary: `毀營蓄力中斷・剩 ${rem} 回合半血歸位`,
            detail: '滿寵退下 3 號位休整，火攻蓄力已中斷，可趁機直擊主將！',
            targetSlots: [],
            dangerLevel: 'normal'
          };
        }
        if (p0.pendingBurnTargetSlot !== null && p0.pendingBurnTargetSlot !== undefined) {
          const s = p0.pendingBurnTargetSlot;
          return {
            id: 'manchong_burn_fire',
            title: '毀營焚寨（即將引爆）',
            icon: '🔥',
            summary: `鎖定 ${SLOT_NAMES[s]}：陣地失效 2 回＋4 傷`,
            detail: `下回合敵方結束時將火攻我方 ${SLOT_NAMES[s]}，使該格陣地失效 2 回合並對守軍造成 4 傷（擊退滿寵可中斷）！`,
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
          detail: '滿寵每 3 回合（R2/R5/R8）鎖定 1 格陣地預告火攻，其後一回合引爆。',
          targetSlots: [],
          dangerLevel: willTelegraph ? 'warn' : 'normal'
        };
      }
      case 'overtime_caorui': {
        const willIntim = (nextEnemyTurn % 3 === 0);
        const intimText = willIntim ? '・＋震懾最高攻（下回攻減半）' : '';
        if (G.bossPhase === 1) {
          return {
            id: 'caorui_p1',
            title: G.activeDecreeBanner ? G.activeDecreeBanner.title : '天子親征（一階段）',
            icon: '📜',
            summary: (G.activeDecreeBanner ? G.activeDecreeBanner.desc : '每回合頒布一道【魏帝聖旨】') + intimText,
            detail: `血量 > 45% 時每回合頒布一道聖旨：奇數格 -2 攻 / 計策 +1 費 / 敵全體 +2 護甲。${willIntim ? '本回合將附帶【震懾】使玩家最高攻友軍下回合攻擊力減半！' : ''}`,
            targetSlots: [],
            dangerLevel: 'warn'
          };
        }
        return {
          id: 'caorui_p2',
          title: '決戰洛陽（二階段）',
          icon: '🐉',
          summary: `全場卡牌 -1 費・未擊殺敵軍受 5 傷${intimText}`,
          detail: `已轉為純意圖並召滿 5 格【禁軍虎豹騎】；玩家回合末若未擊殺至少 1 名敵軍，主將承受 5 點天命傷害！${willIntim ? '本回合將附帶【震懾】使玩家最高攻友軍下回合攻擊力減半！' : ''}`,
          targetSlots: [0, 1, 2, 3, 4],
          dangerLevel: 'lethal'
        };
      }
      case 'overtime_xusheng_dingfeng':
        return {
          id: 'xusheng_tidal',
          title: '草人疑城・潮汐平移・江霧蝕甲',
          icon: '🌊',
          summary: '登場 -2 甲・普攻草人會暈・回合末全場右移 1 格',
          detail: '玩家武將登場時護甲 -2（最低 0）；偽裝戰船可能為《草人疑城》（普攻碎裂暈眩，AOE／計策安全清除）；敵方回合末雙方非免疫位移單位向右平移 1 格。',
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
      case 'overtime_sunquan': {
        const sunquanAlive = p1.board.some(u => u && u.bossRole === 'sunquan' && u.hp > 0);
        if (G.bossPhase === 1) {
          if (!sunquanAlive) {
            const rem = p1.retreatedBoss ? p1.retreatedBoss.turnsRemaining : 0;
            return {
              id: 'sunquan_retreated',
              title: '孫權重傷休整中',
              icon: '🏯',
              summary: `循環暫停・剩 ${rem} 回合半血歸位`,
              detail: '孫權退下 3 號位休整，可趁機直擊主將壓低至 50% 以下！',
              targetSlots: [],
              dangerLevel: 'normal'
            };
          }
          const mod = nextEnemyTurn % 3;
          if (mod === 1) {
            return {
              id: 'sunquan_r1',
              title: 'R1 錦帆襲陣',
              icon: '⛵',
              summary: '1/5 號位召《錦帆水師》並向中路推擠',
              detail: '於 1、5 號位空位召喚 3/3《錦帆水師》，並將我方兩翼單位向中路推擠 1 格（阻擋受 2 撞擊傷）。',
              targetSlots: [0, 4],
              dangerLevel: 'warn'
            };
          }
          if (mod === 2) {
            return {
              id: 'sunquan_r2',
              title: 'R2 碧眼制衡',
              icon: '⚖️',
              summary: '洗回低費牌抽 1・中路 2/3/4 格打 2 水傷',
              detail: '將手牌最低費非詛咒牌洗回牌庫底並抽 1 牌，對我方 2、3、4 號位各打 2 點水傷！',
              targetSlots: [1, 2, 3],
              dangerLevel: 'lethal'
            };
          }
          return {
            id: 'sunquan_r3',
            title: 'R3 固守江東',
            icon: '🛡️',
            summary: '吸全吳軍護甲回血（上限8）＋塞《軍心動搖》・＋震懾最高攻',
            detail: '吸收全體吳軍護甲回血（上限 8 點），將 1 張《軍心動搖》塞入玩家手牌，並【震懾】玩家最高攻友軍使其下回合攻擊力減半！',
            targetSlots: [],
            dangerLevel: 'warn'
          };
        }
        const sqP2Intim = (nextEnemyTurn % 3 === 0) ? '・＋震懾最高攻（下回攻減半）' : '';
        return {
          id: 'sunquan_p2',
          title: '吳王霸業・水火焚天（二階段）',
          icon: '🔥',
          summary: `1/5 餘燼 2 傷蔓延・3 號位天險+1費・每 2 回召丹陽${sqP2Intim}`,
          detail: `1、5 號位【赤壁餘燼】回合末 2 穿甲傷並向相鄰格蔓延 1 傷；3 號位【長江天險】費用 +1 但免疫水火；每 2 回合補《丹陽精兵》，吳軍陣亡孫權永久 +1 攻。${(nextEnemyTurn % 3 === 0) ? '本回合附帶【震懾】最高攻友軍！' : ''}`,
          targetSlots: [0, 4],
          dangerLevel: 'lethal'
        };
      }
      case 'overtime_guanyu_phantom': {
        const mod = nextEnemyTurn % 3;
        if (mod === 1) {
          return {
            id: 'guanyu_r1',
            title: 'R1 水淹七軍（本體直連）',
            icon: '🌊',
            summary: '隨機 2 格【洪水】2 回（禁下/清甲/禁移）',
            detail: '隨機淹沒我方 2 格持續 2 回合（不可部署、護甲歸零、不可位移）；回合末關羽移向最高攻格位，整回合未傷關羽永久 +2 攻！',
            targetSlots: [],
            dangerLevel: 'warn'
          };
        }
        if (mod === 2) {
          const gSlot = p1.board.findIndex(u => u && u.bossRole === 'guanyu');
          return {
            id: 'guanyu_r2',
            title: 'R2 青龍斬月',
            icon: '🌙',
            summary: `正對 ${gSlot !== -1 ? SLOT_NAMES[gSlot] : '對位'} 6 穿甲貫穿（空位打主將 5）`,
            detail: '對關羽正對面友軍造成 6 點無視護甲重擊，溢出傷害全額貫穿主將（若正對空位直接打主將 5 傷）！',
            targetSlots: gSlot !== -1 ? [gSlot] : [],
            dangerLevel: 'lethal'
          };
        }
        return {
          id: 'guanyu_r3',
          title: 'R3 單刀赴會',
          icon: '🐉',
          summary: '關羽 +4 護甲・我方單位 ≥3 全場 2 橫掃傷',
          detail: '關羽自身獲護甲 +4；若玩家場上單位 ≥ 3 名，額外造成我方全場 2 點橫掃傷害！',
          targetSlots: [],
          dangerLevel: p0.board.filter(Boolean).length >= 3 ? 'lethal' : 'warn'
        };
      }
      case 'overtime_caocao_phantom': {
        const caocaoAlive = p1.board.some(u => u && u.bossRole === 'caocao' && u.hp > 0);
        if (!caocaoAlive) {
          const rem = p1.retreatedBoss ? p1.retreatedBoss.turnsRemaining : 0;
          return {
            id: 'caocao_retreated',
            title: '曹操幻影重傷休整中',
            icon: '🏯',
            summary: `循環暫停・剩 ${rem} 回合半血歸位`,
            detail: '曹操幻影退下 3 號位休整，可趁機直擊主將！',
            targetSlots: [],
            dangerLevel: 'normal'
          };
        }
        const mod = nextEnemyTurn % 3;
        if (mod === 1) {
          return {
            id: 'caocao_r1',
            title: 'R1 短歌行・招賢',
            icon: '🍶',
            summary: '全場武將 -1 費・兩側召 2 名《青州兵》',
            detail: '下回合全場武將費用 -1（最低 1），並於兩側召喚 2 名 3/3《青州兵》（亡語回 2 血）。',
            targetSlots: [1, 3],
            dangerLevel: 'warn'
          };
        }
        if (mod === 2) {
          return {
            id: 'caocao_r2',
            title: 'R2 龜雖壽・招降',
            icon: '📜',
            summary: 'N/R 卡 +2 攻・標記最高費友將（未移叛變）',
            detail: '下回合全場 N/R 卡攻擊 +2，並標記玩家最高費在場武將，回合末未位移且曹操存活將以半額攻叛變打主將！',
            targetSlots: [],
            dangerLevel: 'lethal'
          };
        }
        return {
          id: 'caocao_r3',
          title: 'R3 觀滄海・橫槊',
          icon: '⚔️',
          summary: '全場武將 2 傷＋頂洗《內奸密信》',
          detail: '下回合對全場武將造成 2 點傷害，並將 1 張《內奸密信》洗進玩家牌庫頂！',
          targetSlots: [0, 1, 2, 3, 4],
          dangerLevel: 'lethal'
        };
      }
      case 'overtime_zhuge_mirror': {
        const willIntim = (nextEnemyTurn % 3 === 0);
        const intimSuffix = willIntim ? '・＋震懾最高攻（下回攻減半）' : '';
        if (G.bossPhase === 1) {
          const mod = nextEnemyTurn % 3;
          const descMap = {
            1: 'R1【木牛轉運】最高攻鏡像 +3甲與先攻',
            2: 'R2【空城疑兵】陣地敵將首傷減半＋塞《軍心動搖》',
            0: `R3【八陣反噬】依上回花費糧草（${Math.min(6, p0.lastTurnFoodSpent || 0)}點）分散打擊＋震懾最高攻`
          };
          return {
            id: 'zhuge_p1',
            title: '七星借壽・奇門鏡像（一階段）',
            icon: '🪞',
            summary: descMap[mod],
            detail: '每回合始從玩家評分前 6 名鏡像武將池隨機部署 1 名；敵我陣地 1:1 鏡像複製。',
            targetSlots: [],
            dangerLevel: 'warn'
          };
        }
        const lamps = typeof G.sevenStarLamps === 'number' ? G.sevenStarLamps : 5;
        const ext = 5 - lamps;
        const stageText = ext <= 2
          ? `已熄 ${ext}/5 盞：全場費用 -1`
          : (ext <= 4 ? `已熄 ${ext}/5 盞：全場武將 +2 攻` : '五燈皆滅：雙方回合末受 6 點天命真傷！');
        return {
          id: 'zhuge_p2',
          title: '星落五丈・天命反轉（二階段）',
          icon: '🌠',
          summary: stageText + intimSuffix,
          detail: `雙方陣地已互換 3 回合；頂部 5 盞七星燈每回合熄滅 1 盞，第 5 盞熄滅起每回合末雙方主將各受 6 點天命真傷！${willIntim ? '本回合附帶【震懾】使玩家最高攻友軍下回合攻擊力減半！' : ''}`,
          targetSlots: [],
          dangerLevel: 'lethal'
        };
      }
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
      p1.enemyHandMode = 'intent_only';
      p1.hand = [];
      p1.deck = [];
      p1.foodCap = 0;
      p1.maxFood = 0;
      p1.food = 0;
      G.activeDecreeBanner = {
        id: 'caorui_p2',
        title: '大魏國運・決戰洛陽',
        desc: '全場卡牌費用 -1（最低 1）；玩家回合末未擊殺敵軍主將受 5 點天命傷！',
        icon: '🐉'
      };
      if (hooks.pushVfx) hooks.pushVfx(G, 'hero-1', '🐉二階段：大魏國運', 'text-rose-400');
      if (hooks.addLog) hooks.addLog(G, `🐉【洛陽皇城・曹叡】血量低於 45%，進入二階段【大魏國運】！轉為純意圖並召滿 5 格禁軍虎豹騎！`);
      if (hooks.enqueueEffect && hooks.flushEffectQueue) {
        hooks.enqueueEffect(G, { kind: 'SUMMON_HUBAO' });
        hooks.flushEffectQueue(G);
      }
    }

    if (passId === 'overtime_sunquan' && G.bossPhase === 1 && p1.hp > 0 && p1.hp <= Math.floor(p1.maxHp * 0.50)) {
      G.bossPhase = 2;
      p0.flameSlots = [true, false, false, false, true];
      p0.chokeSlots = [false, false, true, false, false];
      G.activeDecreeBanner = {
        id: 'sunquan_p2',
        title: '吳王霸業・水火焚天',
        desc: '1/5 號位【赤壁餘燼】2 傷蔓延；3 號位【長江天險】費用+1且免疫水火；吳軍陣亡孫權 +1 攻',
        icon: '🔥'
      };
      if (hooks.pushVfx) hooks.pushVfx(G, 'hero-1', '🔥二階段：吳王霸業', 'text-rose-400');
      if (hooks.addLog) hooks.addLog(G, `🔥【建業大帝・孫權】進入二階段【吳王霸業・水火焚天】！施加 1/5 號位餘燼與 3 號位長江天險！`);
    }

    if (passId === 'overtime_zhuge_mirror' && G.bossPhase === 1 && p1.hp > 0 && p1.hp <= Math.floor(p1.maxHp * 0.50)) {
      G.bossPhase = 2;
      G.sevenStarLamps = 5;
      G.slotSwapRemainingTurns = 3;
      G._zhugePhase2JustTriggeredTurn = G.turnNumber || 0;
      G.activeDecreeBanner = {
        id: 'zhuge_p2',
        title: '星落五丈・天命反轉',
        desc: '雙方陣地已互換 3 回合！頂部 5 盞七星燈點亮（🕯️🕯️🕯️🕯️🕯️），每回合熄滅 1 盞！',
        icon: '🌠'
      };
      if (hooks.pushVfx) hooks.pushVfx(G, 'hero-1', '🌠二階段：天命反轉', 'text-rose-400');
      if (hooks.addLog) hooks.addLog(G, `🌠【星落五丈・武侯鏡像】進入二階段【星落五丈・天命反轉】！陣地對調 3 回合並點亮 5 盞七星燈！`);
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
        if (hooks.addLog) hooks.addLog(G, `👑【長安督軍】敵方 3 號位部署《天子節杖》（0/8 甲 2），敵全體免疫負面狀態！`);
      } else if (passId === 'overtime_manchong' && stagesApi.spawnEnemyToken) {
        stagesApi.spawnEnemyToken(G, 2, 'exp_boss_manchong', { immuneMove: true, bossRole: 'manchong' });
        if (hooks.addLog) hooks.addLog(G, `🔥【潼關重鎮】滿寵（3/14 甲 3，獨立擊退）坐鎮敵方 3 號位！`);
      } else if (passId === 'overtime_xusheng_dingfeng' && stagesApi.spawnEnemyToken) {
        const picked = pickTwoDistinctSlots(G);
        for (const s of picked) {
          stagesApi.spawnEnemyToken(G, s, 'exp_enemy_decoy');
        }
        if (hooks.addLog) hooks.addLog(G, `⛵【西陵水寨】敵方水面出現偽裝戰船，其中 2 處為《草人疑城》！`);
      } else if (passId === 'overtime_sunquan_overtime' || passId === 'overtime_sunquan') {
        if (stagesApi.spawnEnemyToken) {
          stagesApi.spawnEnemyToken(G, 2, 'exp_boss_sunquan', { immuneMove: true, bossRole: 'sunquan' });
          if (hooks.addLog) hooks.addLog(G, `👑【建業大帝】孫權（3/16 甲 2，獨立擊退・免疫位移）坐鎮敵方 3 號位！`);
        }
      } else if (passId === 'overtime_guanyu_phantom' && stagesApi.spawnEnemyToken) {
        stagesApi.spawnEnemyToken(G, 2, 'exp_boss_guanyu', { bossRole: 'guanyu' });
        if (hooks.addLog) hooks.addLog(G, `🐉【威震華夏】關羽幻影（3/48 甲 2，本體直連）坐鎮敵方 3 號位！`);
      } else if (passId === 'overtime_caocao_phantom' && stagesApi.spawnEnemyToken) {
        stagesApi.spawnEnemyToken(G, 2, 'exp_boss_caocao', { immuneMove: true, bossRole: 'caocao' });
        if (hooks.addLog) hooks.addLog(G, `👑【治世能臣】曹操幻影（3/15 甲 2，獨立擊退・免疫位移）坐鎮敵方 3 號位！`);
      }
      return;
    }

    if (hookName === 'onBossRetreat') {
      const { unit } = ctx;
      if (passId === 'overtime_manchong' && unit && unit.bossRole === 'manchong') {
        if (p0.pendingBurnTargetSlot !== null && p0.pendingBurnTargetSlot !== undefined) {
          p0.pendingBurnTargetSlot = null;
          if (hooks.addLog) hooks.addLog(G, `💥【毀營中斷】滿寵重傷退陣，原定火攻破陣蓄力已中斷！`);
        }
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
        if (hooks.dealDamageToHero) {
          hooks.dealDamageToHero(G, 1, 8, '【天子節杖擊破·崩潰真傷】', { piercingHeroArmor: true, sourceOwner: 0 });
        }
        if (hooks.addLog) hooks.addLog(G, `💥【天子節杖擊破】敵方全體護甲歸零且本回合 -2 攻，敵方主將承受 8 點崩潰真傷！`);
      }
      if (owner === 1 && unit && passId === 'overtime_sunquan' && G.bossPhase === 2 && unit.bossRole !== 'sunquan') {
        const sqSlot = p1.board.findIndex(u => u && u.bossRole === 'sunquan' && u.hp > 0);
        if (sqSlot !== -1) {
          p1.board[sqSlot].atk += 1;
          if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${sqSlot}`, '🔥吳軍陣亡 +1攻', 'text-rose-400');
          if (hooks.addLog) hooks.addLog(G, `🔥【吳王霸業】吳軍【${unit.name}】陣亡，孫權永久獲得 +1 攻擊力！`);
        }
      }
      return;
    }

    if (hookName === 'onUnitDeploy') {
      const { pIdx, slotIdx, unit } = ctx;
      if (passId === 'overtime_xusheng_dingfeng' && pIdx === 0 && unit) {
        const armorBefore = unit.armor || 0;
        const baseBefore = unit.baseArmor || 0;
        if (armorBefore > 0 || baseBefore > 0) {
          unit.baseArmor = Math.max(0, baseBefore - 2);
          unit.armor = Math.max(0, armorBefore - 2);
          if (hooks.pushVfx) hooks.pushVfx(G, `unit-0-${slotIdx}`, '🌫️江霧 -2甲', 'text-rose-300');
          if (hooks.addLog) hooks.addLog(G, `🌫️【江霧蝕甲】西陵水寨濕霧侵蝕，【${unit.name}】登場時護甲 -2（目前 ${unit.armor}）！`);
        }
      }
      return;
    }

    if (hookName === 'onTurnStart') {
      const { pIdx } = ctx;
      const counterattackOverridden = (pIdx === 1 && G._counterattackOverrideEnemyTurn === p1.turnsTaken);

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

      // 孫權一階段【君臣制衡】：敵回合始比較雙方存活單位數
      if (pIdx === 1 && passId === 'overtime_sunquan' && G.bossPhase === 1 && !counterattackOverridden) {
        const p0Cnt = p0.board.filter(u => u && u.hp > 0).length;
        const p1Cnt = p1.board.filter(u => u && u.hp > 0).length;
        if (p1Cnt > p0Cnt && hooks.applyEffect) {
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p1.board[s]) {
              hooks.applyEffect(G, 1, s, { type: 'atk_buff', val: 1, halfTurns: 1, label: '制衡+1攻' });
            }
          }
          if (hooks.addLog) hooks.addLog(G, `⚖️【君臣制衡】敵軍數量較多（${p1Cnt} vs ${p0Cnt}），敵全體本回合攻擊 +1！`);
        } else if (p0Cnt > p1Cnt) {
          const sqSlot = p1.board.findIndex(u => u && u.bossRole === 'sunquan' && u.hp > 0);
          if (sqSlot !== -1) {
            const gain = Math.min(6, (p0Cnt - p1Cnt) * 2);
            p1.board[sqSlot].armor += gain;
            if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${sqSlot}`, `🛡️制衡+${gain}甲`, 'text-sky-300');
            if (hooks.addLog) hooks.addLog(G, `⚖️【君臣制衡】我軍數量較多（${p0Cnt} vs ${p1Cnt}），孫權獲得護甲 +${gain}！`);
          }
        }
      }

      // 武侯鏡像一階段【奇門遁甲】：每敵回合始從評分前 6 名鏡像武將池隨機部署 1 名至空位
      if (pIdx === 1 && passId === 'overtime_zhuge_mirror' && !counterattackOverridden) {
        const pool = (G.campaign && Array.isArray(G.campaign.mirrorUnitPool) && G.campaign.mirrorUnitPool.length > 0)
          ? G.campaign.mirrorUnitPool
          : null;
        const emptySlots = [0, 1, 2, 3, 4].filter(s => !p1.board[s]);
        if (pool && emptySlots.length > 0 && typeof Sanguo.createCardInstance === 'function' && typeof Sanguo.createUnitFromCard === 'function') {
          const randCard = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
          const randSlot = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
          const chosenEntry = pool[Math.floor(randCard * pool.length)];
          const destSlot = emptySlots[Math.floor(randSlot * emptySlots.length)];
          const card = Sanguo.createCardInstance(chosenEntry);
          if (card) {
            const unit = Sanguo.createUnitFromCard(card, 1, destSlot, G.turnNumber || 1);
            p1.board[destSlot] = unit;
            if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${destSlot}`, '🪞奇門遁甲', 'text-amber-300');
            if (hooks.addLog) hooks.addLog(G, `🪞【武侯鏡像・奇門遁甲】於 ${SLOT_NAMES[destSlot]} 隨機部署鏡像武將【${unit.name}】！`);
          }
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

        // 陸遜【火燒連營】：相鄰友軍各受 2 穿甲傷；若觸發則塞 1 張《營中疫病》入手牌（每回合限 1 張）
        if (passId === 'overtime_luxun') {
          const burnTargets = [];
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (!p0.board[s]) continue;
            const hasAdj = (s > 0 && p0.board[s - 1]) || (s < BOARD_SIZE - 1 && p0.board[s + 1]);
            if (hasAdj) burnTargets.push(s);
          }
          if (burnTargets.length > 0) {
            if (G.combatMetrics) {
              G.combatMetrics.burnTriggeredCount = (G.combatMetrics.burnTriggeredCount || 0) + 1;
            }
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

        // 孫權二階段：1/5 號位【赤壁餘燼】2 點穿甲火傷且向相鄰格蔓延 1 傷
        if (passId === 'overtime_sunquan' && G.bossPhase === 2) {
          for (const s of [0, 4]) {
            if (p0.flameSlots && p0.flameSlots[s]) {
              if (p0.board[s] && hooks.dealDamageToUnit) {
                hooks.dealDamageToUnit(G, 0, s, 2, '【赤壁餘燼】', { ignoreArmor: true, isDot: true, isWaterFire: true });
              }
              const adj = s === 0 ? 1 : 3;
              if (p0.board[adj] && hooks.dealDamageToUnit) {
                hooks.dealDamageToUnit(G, 0, adj, 1, '【赤壁餘燼·蔓延】', { ignoreArmor: true, isDot: true, isWaterFire: true });
              }
            }
          }
          if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
        }

        // 曹操幻影 R2【龜雖壽・招降】：回合末未位移且曹操存活則叛變攻擊玩家主將一次（半額攻擊力）
        if (passId === 'overtime_caocao_phantom' && p0.caocaoBetrayTarget) {
          const bt = p0.caocaoBetrayTarget;
          p0.caocaoBetrayTarget = null;
          const caocaoAlive = p1.board.some(u => u && u.bossRole === 'caocao' && u.hp > 0);
          const curUnit = p0.board[bt.origSlot];
          if (caocaoAlive && curUnit && curUnit.uid === bt.uid && curUnit.hp > 0 && hooks.dealDamageToHero) {
            const curAtk = typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(curUnit, G) : curUnit.atk;
            const halfAtk = Math.max(1, Math.floor(curAtk / 2));
            hooks.dealDamageToHero(G, 0, halfAtk, `【曹操·龜雖壽叛變(${curUnit.name})】`, { selfDamage: true });
            if (hooks.pushVfx) hooks.pushVfx(G, `unit-0-${bt.origSlot}`, `⚔️叛變 -${halfAtk}`, 'text-rose-400');
            if (hooks.addLog) hooks.addLog(G, `👑【龜雖壽・招降】【${curUnit.name}】未位移被招降，叛變攻擊我方主將 ${halfAtk} 點傷害！`);
          }
        }
      } else if (pIdx === 1) {
        const counterattackOverridden = (G._counterattackOverrideEnemyTurn === p1.turnsTaken);

        // 辛毗＆曹宇：節杖在場時每 2 回合頂洗《糧道被截》
        if (passId === 'overtime_xinpi_caoyu' && !counterattackOverridden && p1.turnsTaken % 2 === 0) {
          const hasScepter = p1.board.some(u => u && u.id === 'exp_enemy_scepter' && u.hp > 0);
          if (hasScepter && stagesApi.insertCurseCard) {
            stagesApi.insertCurseCard(G, 0, 'exp_curse_supply', true);
            if (hooks.addLog) hooks.addLog(G, `👑【天子節杖】每 2 回合洗入 1 張《糧道被截》至玩家牌庫頂！`);
          }
        }

        // 滿寵【毀營焚寨】（僅滿寵在場時執行）：R2/R5/R8 預告，下回合引爆
        if (passId === 'overtime_manchong' && !counterattackOverridden) {
          const manchongAlive = p1.board.some(u => u && u.bossRole === 'manchong' && u.hp > 0);
          if (manchongAlive) {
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
        }

        // 徐盛＆丁奉【潮汐平移】：每回合末雙方非免疫位移單位右移 1 格
        if (passId === 'overtime_xusheng_dingfeng' && hooks.enqueueEffect && hooks.flushEffectQueue) {
          hooks.enqueueEffect(G, { kind: 'TIDAL_SHIFT' });
          hooks.flushEffectQueue(G);
        }

        // 曹叡第 10 關 A：每 3 回合附帶【震懾】
        if (passId === 'overtime_caorui' && !counterattackOverridden && p1.turnsTaken % 3 === 0) {
          if (stagesApi && typeof stagesApi.applyIntimidateToHighestAlly === 'function') {
            stagesApi.applyIntimidateToHighestAlly(G, '曹叡·震懾');
          }
        }

        // 孫權（建業大帝）：一階段 3 回合循環；二階段每 2 回合補《丹陽精兵》；每 3 回合附帶【震懾】
        if (passId === 'overtime_sunquan' && !counterattackOverridden) {
          const sunquanAlive = p1.board.some(u => u && u.bossRole === 'sunquan' && u.hp > 0);
          if (G.bossPhase === 1) {
            if (sunquanAlive) {
              const mod = p1.turnsTaken % 3;
              if (mod === 1) {
                for (const s of [0, 4]) {
                  if (p0.board[s] && hooks.pushUnitTowardCenter) {
                    hooks.pushUnitTowardCenter(G, 0, s);
                  }
                  if (!p1.board[s] && stagesApi.spawnEnemyToken) {
                    stagesApi.spawnEnemyToken(G, s, 'exp_token_jinfan');
                  }
                }
                if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
                if (hooks.addLog) hooks.addLog(G, `⛵【孫權・錦帆襲陣】1、5 號位召出《錦帆水師》並向中路推擠我軍！`);
              } else if (mod === 2) {
                let returnedName = null;
                if (hooks.returnLowestNonCurseToDeckBottom) {
                  const ret = hooks.returnLowestNonCurseToDeckBottom(G, 0);
                  if (ret) returnedName = ret.name;
                }
                if (hooks.drawCard) hooks.drawCard(G, 0, '孫權·碧眼制衡');
                for (const s of [1, 2, 3]) {
                  if (p0.board[s] && hooks.dealDamageToUnit) {
                    hooks.dealDamageToUnit(G, 0, s, 2, '【孫權·碧眼制衡】', { isNormalAttack: false, isWaterFire: true });
                  }
                }
                if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
                if (hooks.addLog) hooks.addLog(G, `⚖️【孫權・碧眼制衡】${returnedName ? `將【${returnedName}】洗回牌庫底並抽 1 牌，` : ''}對我方 2、3、4 號位打 2 點水傷！`);
              } else {
                let totalAbsorbed = 0;
                for (let s = 0; s < BOARD_SIZE && totalAbsorbed < 8; s++) {
                  const eu = p1.board[s];
                  if (eu && eu.hp > 0 && eu.armor > 0) {
                    const take = Math.min(eu.armor, 8 - totalAbsorbed);
                    eu.armor -= take;
                    totalAbsorbed += take;
                  }
                }
                if (totalAbsorbed > 0) {
                  const sqSlot = p1.board.findIndex(u => u && u.bossRole === 'sunquan' && u.hp > 0);
                  let rem = totalAbsorbed;
                  if (sqSlot !== -1 && p1.board[sqSlot].hp < p1.board[sqSlot].maxHp && hooks.healUnit) {
                    const forUnit = Math.min(p1.board[sqSlot].maxHp - p1.board[sqSlot].hp, rem);
                    hooks.healUnit(G, 1, sqSlot, forUnit, '【固守江東】');
                    rem -= forUnit;
                  }
                  if (rem > 0 && hooks.healHero) {
                    hooks.healHero(G, 1, rem, '【固守江東】');
                  }
                }
                if (typeof Sanguo.createCardInstance === 'function' && hooks.addCardToHand) {
                  const morale = Sanguo.createCardInstance('exp_curse_morale');
                  if (morale) hooks.addCardToHand(G, 0, morale);
                }
                if (hooks.addLog) hooks.addLog(G, `🛡️【孫權・固守江東】吸收全體吳軍護甲回血 ${totalAbsorbed} 點，並塞入《軍心動搖》至手牌！`);
              }
            }
          } else {
            if (p1.turnsTaken % 2 === 0 && stagesApi.spawnEnemyToken) {
              const emptySlots = [0, 1, 2, 3, 4].filter(s => !p1.board[s]);
              if (emptySlots.length > 0) {
                const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
                const dest = emptySlots[Math.floor(rand * emptySlots.length)];
                stagesApi.spawnEnemyToken(G, dest, 'exp_token_danyang');
                if (hooks.addLog) hooks.addLog(G, `🛡️【十萬大軍】於 ${SLOT_NAMES[dest]} 補招 1 名《丹陽精兵》(4/3 甲 2)！`);
              }
            }
          }
          if ((sunquanAlive || G.bossPhase === 2) && p1.turnsTaken % 3 === 0) {
            if (stagesApi && typeof stagesApi.applyIntimidateToHighestAlly === 'function') {
              stagesApi.applyIntimidateToHighestAlly(G, '孫權·震懾');
            }
          }
        }

        // 關羽幻影：意圖循環（R1 水淹七軍 -> R2 青龍斬月 -> R3 單刀赴會）＋被動【拖刀蓄勢】
        if (passId === 'overtime_guanyu_phantom' && !counterattackOverridden) {
          const mod = p1.turnsTaken % 3;
          let gSlot = p1.board.findIndex(u => u && u.bossRole === 'guanyu' && u.hp > 0);
          if (gSlot !== -1) {
            if (mod === 1) {
              const flooded = pickTwoDistinctSlots(G);
              for (const s of flooded) {
                p0.floodedSlots[s] = Math.max(p0.floodedSlots[s] || 0, 2);
                if (p0.board[s]) {
                  p0.board[s].armor = 0;
                  p0.board[s].baseArmor = 0;
                }
              }
              if (hooks.addLog) hooks.addLog(G, `🌊【關羽・水淹七軍】淹沒我方 ${flooded.map(s => SLOT_NAMES[s]).join('、')} 2 回合（禁下怪/護甲歸零/不可位移）！`);
            } else if (mod === 2) {
              const opp = p0.board[gSlot];
              if (opp && hooks.dealDamageToUnit) {
                const hpBefore = opp.hp;
                hooks.dealDamageToUnit(G, 0, gSlot, 6, '【關羽·青龍斬月】', { ignoreArmor: true });
                const overflow = Math.max(0, 6 - hpBefore);
                if (overflow > 0 && hooks.dealDamageToHero) {
                  hooks.dealDamageToHero(G, 0, overflow, '【關羽·青龍斬月貫穿】');
                }
                if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
              } else if (hooks.dealDamageToHero) {
                hooks.dealDamageToHero(G, 0, 5, '【關羽·青龍斬月】');
              }
              if (hooks.addLog) hooks.addLog(G, `🌙【關羽・青龍斬月】對正對 ${SLOT_NAMES[gSlot]} 發動 6 點破甲重擊（溢出貫穿／空位直傷主將 5）！`);
            } else {
              p1.board[gSlot].armor += 4;
              if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${gSlot}`, '🛡️單刀+4甲', 'text-sky-300');
              const p0Count = p0.board.filter(Boolean).length;
              if (p0Count >= 3 && hooks.dealDamageToUnit) {
                for (let s = 0; s < BOARD_SIZE; s++) {
                  if (p0.board[s]) hooks.dealDamageToUnit(G, 0, s, 2, '【關羽·單刀赴會】', { isNormalAttack: false });
                }
                if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
                if (hooks.addLog) hooks.addLog(G, `🐉【關羽・單刀赴會】獲得 +4 護甲，我方場上 ≥3 單位觸發全場 2 點橫掃傷！`);
              } else {
                if (hooks.addLog) hooks.addLog(G, `🐉【關羽・單刀赴會】自身獲得 +4 護甲！`);
              }
            }

            // 被動【拖刀蓄勢】：回合結束移向玩家最高攻格位（有敵軍則互換）；若玩家整回合未對其造成傷害，永久攻 +2
            gSlot = p1.board.findIndex(u => u && u.bossRole === 'guanyu' && u.hp > 0);
            if (gSlot !== -1) {
              if (!G._damagedGuanyuThisTurn) {
                p1.board[gSlot].atk += 2;
                if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${gSlot}`, '⚔️拖刀+2攻', 'text-rose-400');
                if (hooks.addLog) hooks.addLog(G, `⚔️【拖刀蓄勢】本回合未對關羽造成傷害，關羽永久攻擊力 +2！`);
              }
              let bestP0Slot = -1, bestP0Atk = -1;
              for (let s = 0; s < BOARD_SIZE; s++) {
                const au = p0.board[s];
                if (au) {
                  const a = typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(au, G) : au.atk;
                  if (a > bestP0Atk) { bestP0Atk = a; bestP0Slot = s; }
                }
              }
              if (bestP0Slot !== -1 && bestP0Slot !== gSlot) {
                const gu = p1.board[gSlot];
                const other = p1.board[bestP0Slot];
                const otherBlocked = other && hooks.isUnitMoveImmune && hooks.isUnitMoveImmune(other, G, 1, bestP0Slot);
                const guBlocked = hooks.isUnitMoveImmune && hooks.isUnitMoveImmune(gu, G, 1, gSlot);
                if (!guBlocked && !otherBlocked) {
                  p1.board[bestP0Slot] = gu;
                  p1.board[gSlot] = other;
                  gu.slot = bestP0Slot;
                  if (other) other.slot = gSlot;
                  if (hooks.addLog) hooks.addLog(G, `🐎【拖刀蓄勢】關羽幻影移至 ${SLOT_NAMES[bestP0Slot]} 對峙我方最高攻武將！`);
                }
              }
            }
          }
        }

        // 曹操幻影：R1 短歌行・招賢 -> R2 龜雖壽・招降 -> R3 觀滄海・橫槊
        if (passId === 'overtime_caocao_phantom' && !counterattackOverridden) {
          const caoAlive = p1.board.some(u => u && u.bossRole === 'caocao' && u.hp > 0);
          if (caoAlive) {
            const mod = p1.turnsTaken % 3;
            if (mod === 1) {
              G.caocaoDuanGeTurns = 1;
              const summonOrder = [1, 3, 0, 4];
              let summoned = 0;
              for (const s of summonOrder) {
                if (summoned >= 2) break;
                if (!p1.board[s] && stagesApi.spawnEnemyToken) {
                  stagesApi.spawnEnemyToken(G, s, 'exp_token_qingzhou');
                  summoned += 1;
                }
              }
              if (hooks.addLog) hooks.addLog(G, `🍶【曹操・短歌行】全場武將費用 -1（最低 1），兩側召喚 ${summoned} 名《青州兵》(3/3)！`);
            } else if (mod === 2) {
              G.caocaoGuiSuiTurns = 1;
              let bestSlot = -1, bestCost = -1;
              for (let s = 0; s < BOARD_SIZE; s++) {
                const au = p0.board[s];
                if (au && au.cost > bestCost) {
                  bestCost = au.cost;
                  bestSlot = s;
                }
              }
              if (bestSlot !== -1) {
                const targetU = p0.board[bestSlot];
                p0.caocaoBetrayTarget = { uid: targetU.uid, origSlot: bestSlot, name: targetU.name };
                if (hooks.pushVfx) hooks.pushVfx(G, `unit-0-${bestSlot}`, '👑招降標記', 'text-purple-300');
              }
              if (hooks.addLog) hooks.addLog(G, `📜【曹操・龜雖壽】全場 N/R 卡攻 +2！${bestSlot !== -1 ? `標記【${p0.board[bestSlot].name}】，若下回合未位移將叛變！` : ''}`);
            } else {
              for (let s = 0; s < BOARD_SIZE; s++) {
                if (p0.board[s] && hooks.dealDamageToUnit) hooks.dealDamageToUnit(G, 0, s, 2, '【曹操·觀滄海】', { isNormalAttack: false });
                if (p1.board[s] && hooks.dealDamageToUnit) hooks.dealDamageToUnit(G, 1, s, 2, '【曹操·觀滄海】', { isNormalAttack: false });
              }
              if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
              if (stagesApi.insertCurseCard) stagesApi.insertCurseCard(G, 0, 'exp_curse_spy', true);
              if (hooks.addLog) hooks.addLog(G, `⚔️【曹操・觀滄海】對全場武將造成 2 點傷害，並洗入 1 張《內奸密信》至牌庫頂！`);
            }
          }
        }

        // 武侯鏡像：一階段 R1/R2/R3；二階段七星燈熄滅倒數；每 3 回合附帶【震懾】
        if (passId === 'overtime_zhuge_mirror') {
          if (G.bossPhase === 1 && !counterattackOverridden) {
            const mod = p1.turnsTaken % 3;
            if (mod === 1) {
              let bestS = -1, bestA = -1;
              for (let s = 0; s < BOARD_SIZE; s++) {
                if (p1.board[s]) {
                  const a = typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(p1.board[s], G) : p1.board[s].atk;
                  if (a > bestA) { bestA = a; bestS = s; }
                }
              }
              if (bestS !== -1) {
                const mu = p1.board[bestS];
                mu.armor += 3;
                if (!mu.keywords.includes('RUSH')) mu.keywords.push('RUSH');
                mu.isPrep = false;
                if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${bestS}`, '🐂木牛+3甲先攻', 'text-amber-300');
                if (hooks.addLog) hooks.addLog(G, `🐂【武侯鏡像・木牛轉運】最高攻鏡像【${mu.name}】獲得護甲 +3 與【先攻】！`);
              }
            } else if (mod === 2) {
              for (let s = 0; s < BOARD_SIZE; s++) {
                if (p1.board[s] && p1.slotBuffs && p1.slotBuffs[s]) {
                  p1.board[s].kongchengHalfDmgThisTurn = true;
                }
              }
              if (typeof Sanguo.createCardInstance === 'function' && hooks.addCardToHand) {
                const morale = Sanguo.createCardInstance('exp_curse_morale');
                if (morale) hooks.addCardToHand(G, 0, morale);
              }
              if (hooks.addLog) hooks.addLog(G, `🏯【武侯鏡像・空城疑兵】陣地格鏡像武將本回合首次受傷減半，並塞入《軍心動搖》至手牌！`);
            } else {
              const hits = Math.min(6, p0.lastTurnFoodSpent || 0);
              if (hits > 0 && hooks.dealDamageToUnit) {
                for (let k = 0; k < hits; k++) {
                  const aliveP0 = [0, 1, 2, 3, 4].filter(s => p0.board[s] && p0.board[s].hp > 0);
                  if (aliveP0.length === 0) break;
                  const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
                  const pickS = aliveP0[Math.floor(rand * aliveP0.length)];
                  hooks.dealDamageToUnit(G, 0, pickS, 1, '【武侯鏡像·八陣反噬】', { isNormalAttack: false });
                }
                if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
              }
              if (hooks.addLog) hooks.addLog(G, `🌀【武侯鏡像・八陣反噬】依玩家上回合花費糧草分散打擊我方友軍共 ${hits} 次（每次 1 傷）！`);
            }
          } else if (G.bossPhase === 2) {
            if (G._zhugePhase2JustTriggeredTurn !== G.turnNumber) {
              const lamps = typeof G.sevenStarLamps === 'number' ? G.sevenStarLamps : 5;
              if (lamps > 0) {
                G.sevenStarLamps = lamps - 1;
              }
            }
            const remLamps = typeof G.sevenStarLamps === 'number' ? G.sevenStarLamps : 0;
            const ext = 5 - remLamps;
            const lampVisual = '🕯️'.repeat(remLamps) + '⚫'.repeat(ext);
            if (ext >= 5) {
              G.activeDecreeBanner = {
                id: 'zhuge_p2',
                title: '七星燈滅・天命反噬',
                desc: `${lampVisual} 五燈皆滅！每回合末雙方主將各受 6 點天命真傷！`,
                icon: '🌠'
              };
              if (hooks.dealDamageToHero) {
                hooks.dealDamageToHero(G, 0, 6, '【七星燈滅·天命真傷】', { piercingHeroArmor: true, selfDamage: true });
                hooks.dealDamageToHero(G, 1, 6, '【七星燈滅·天命真傷】', { piercingHeroArmor: true, selfDamage: true });
              }
            } else {
              const effDesc = ext <= 2
                ? '1～2 盞熄滅：全場卡牌費用 -1（最低 1）'
                : '3～4 盞熄滅：全場武將攻擊力 +2';
              G.activeDecreeBanner = {
                id: 'zhuge_p2',
                title: `七星燈減（剩 ${remLamps}/5）`,
                desc: `${lampVisual} ${effDesc}`,
                icon: '🌠'
              };
            }
          }
          if (!counterattackOverridden && p1.turnsTaken % 3 === 0) {
            if (stagesApi && typeof stagesApi.applyIntimidateToHighestAlly === 'function') {
              stagesApi.applyIntimidateToHighestAlly(G, '武侯鏡像·震懾');
            }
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
