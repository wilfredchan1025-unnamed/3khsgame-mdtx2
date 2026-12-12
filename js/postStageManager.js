(function (global) {
  'use strict';

  const Sanguo = (global.Sanguo = global.Sanguo || {});
  const MIN_DECK_SIZE = Sanguo.EXPEDITION_MIN_DECK_SIZE || 18;
  const MAX_FORGE_MODS = Sanguo.MAX_FORGE_MODS || 2;
  const PURIFY_COST = 45;
  const IMPRINT_COST = 85;
  const DECREE_FAIL_GOLD_PENALTY = 30;

  const SLOT_BUFF_DEFS = {
    vanguard_camp: {
      id: 'vanguard_camp',
      name: '先鋒寨',
      icon: '🛡️',
      price: 70,
      desc: '部署於此格的武將進場獲得護甲 +2（加時超載為 +4）。',
      overloadDesc: '進場護甲 +4（超載）'
    },
    command_tent: {
      id: 'command_tent',
      name: '中軍帳',
      icon: '⛺',
      price: 80,
      desc: '此格武將存活時，每回合結束額外回復 1 點糧草（超載為 2 點）。',
      overloadDesc: '回合末回 2 糧（超載）'
    },
    ambush_woods: {
      id: 'ambush_woods',
      name: '伏兵林',
      icon: '🌲',
      price: 75,
      desc: '此格武將陣亡退場時，對敵方正對位造成等量攻擊力反擊傷（超載為 2 倍）。',
      overloadDesc: '陣亡反擊 2 倍攻（超載）'
    },
    supply_depot: {
      id: 'supply_depot',
      name: '輜重營',
      icon: '🚚',
      price: 90,
      desc: '部署於此格的武將卡糧草消耗 -1，最低為 1（超載為 -2）。',
      overloadDesc: '部署減 2 費（超載）'
    },
    chevaux_de_frise: {
      id: 'chevaux_de_frise',
      name: '拒馬防線',
      icon: '🪵',
      price: 75,
      desc: '此格為空且敵方正對面直擊我方主將時，傷害減半（無條件進位，至少 1）並反彈 2 點傷害給該敵軍（超載反彈 4 傷）。',
      overloadDesc: '空路直傷減半並反彈 4 傷（超載）'
    }
  };

  const DECREE_DEFS = [
    {
      id: 'decree_blitz',
      name: '軍令狀・兵貴神速',
      desc: '於 6 大回合內擊敗敵軍。',
      rewardText: '免費陣地升級次數 +1',
      rewardType: 'FREE_FORTIFY',
      check: (battleState) => {
        const rounds = Math.ceil(((battleState && battleState.turnNumber) || 99) / 2);
        return rounds <= 6;
      }
    },
    {
      id: 'decree_no_tactic',
      name: '軍令狀・純武破陣',
      desc: '本場戰鬥不使用任何非詛咒計策牌。',
      rewardText: '免費詞綴拓印次數 +1',
      rewardType: 'FREE_IMPRINT',
      check: (battleState) => {
        const p0 = battleState && battleState.players && battleState.players[0];
        return Boolean(p0 && (p0.nonCurseTacticsPlayed || 0) === 0);
      }
    },
    {
      id: 'decree_high_hp',
      name: '軍令狀・全師而勝',
      desc: '獲勝時主將剩餘血量 ≥ 70% 最大血量。',
      rewardText: '+75 軍資與免費兵法精煉券 +1',
      rewardType: 'GOLD_AND_REFINE',
      check: (battleState) => {
        const p0 = battleState && battleState.players && battleState.players[0];
        if (!p0) return false;
        return p0.hp >= Math.ceil((p0.maxHp || 30) * 0.7);
      }
    },
    {
      id: 'decree_flanks',
      name: '軍令狀・兩翼齊飛',
      desc: '累計至少 3 個己方回合結束時，1 號位或 5 號位有友軍駐守。',
      rewardText: '免費陣地升級次數 +1',
      rewardType: 'FREE_FORTIFY',
      check: (battleState) => {
        const p0 = battleState && battleState.players && battleState.players[0];
        return Boolean(p0 && (p0.flankOccupiedTurns || 0) >= 3);
      }
    },
    {
      id: 'decree_slayer',
      name: '軍令狀・斬將奪旗',
      desc: '單場親手或以技能擊殺至少 4 名敵將。',
      rewardText: '隨機獲得 1 張北伐寶物卡',
      rewardType: 'TREASURE_CARD',
      check: (battleState) => {
        const p0 = battleState && battleState.players && battleState.players[0];
        return Boolean(p0 && (p0.unitsKilledTotal || 0) >= 4);
      }
    },
    {
      id: 'decree_iron_will',
      name: '軍令狀・不屈之師',
      desc: '本戰我方陣亡入墓地的武將 ≤ 2 名。',
      rewardText: '+80 軍資並回復主將 5 血',
      rewardType: 'GOLD_AND_HEAL',
      check: (battleState) => {
        const p0 = battleState && battleState.players && battleState.players[0];
        if (!p0) return false;
        const deadCount = (p0.graveyard || []).filter(c => c && c.discardCategory === 'DEAD').length;
        return deadCount <= 2;
      }
    }
  ];

  const EVENT_DEFS = [
    {
      id: 'evt_stargaze',
      title: '臥龍夜觀天象',
      icon: '🌠',
      desc: '夜觀星象而知軍氣消長。軍師提議選一名將領受「再起」護佑，或專心整頓糧餉。',
      options: [
        { id: 'grant_zaiqi', label: '祈星護佑（指定 1 名未滿詞綴武將獲【再起】）', needsGeneralPick: true },
        { id: 'take_gold', label: '節省香火（獲得 +60 軍資）' }
      ]
    },
    {
      id: 'evt_old_smith',
      title: '祁山老鍛匠',
      icon: '🔨',
      desc: '隱居祁山的百鍊匠師願以秘法錘鍊將領兵刃，但須取主將精血淬火。',
      options: [
        { id: 'grant_baizhan', label: '血淬百戰（主將 -4 血，使 1 名武將獲【百戰】）', needsGeneralPick: true },
        { id: 'free_refine', label: '常規鍛打（免費精煉券 +1）' }
      ]
    },
    {
      id: 'evt_refugee_map',
      title: '流民獻圖',
      icon: '🗺️',
      desc: '隴右流民獻上魏軍設防暗圖，可迅速構築一處前線陣地，但行跡恐招致軍心浮動。',
      options: [
        { id: 'map_fortify', label: '依圖築壘（免費陣地升級 +1，並塞入 1 張《軍心動搖》）' },
        { id: 'escort_heal', label: '安撫流民（回復主將 6 血）' }
      ]
    },
    {
      id: 'evt_wei_spy',
      title: '截獲魏軍密探',
      icon: '🕵️',
      desc: '巡營士卒擒獲攜帶重寶的魏軍細作，是否冒險收編其財貨情報？',
      options: [
        { id: 'take_treasure', label: '私納奇珍（隨機獲得 1 張寶物卡，並塞入 1 張《內奸密信》）' },
        { id: 'execute_purify', label: '立斬肅清（免費淨化牌庫 1 張詛咒卡；若無詛咒則 +45 軍資）' }
      ]
    },
    {
      id: 'evt_ancient_tomb',
      title: '古戰場遺塚',
      icon: '🏺',
      desc: '行軍途經漢魏古壘，土中似埋有前朝名將遺留的兵符殘印。',
      options: [
        { id: 'dig_relic', label: '發掘秘印（花費 50 軍資，隨機獲得 1 枚稀有軍印）' },
        { id: 'leave_gold', label: '斂骨而行（獲得 +30 軍資）' }
      ]
    },
    {
      id: 'evt_huatuo_tent',
      title: '華佗弟子營帳',
      icon: '🩺',
      desc: '行醫於戰地之外的名醫傳人願為大軍診治傷疫、強健體魄。',
      options: [
        { id: 'heal_and_purify', label: '煎藥驅疫（回復 40% 最大血量並移除 1 張詛咒）' },
        { id: 'boost_max_hp', label: '五禽強身（主將最大生命永久 +3 並回復 3 血）' }
      ]
    },
    {
      id: 'evt_empty_fort',
      title: '空城疑兵之計',
      icon: '🏯',
      desc: '前方敵哨疑神疑鬼，軍師建議趁夜整編調防，或布下疑兵震懾敵鋒。',
      options: [
        { id: 'free_swap', label: '趁夜換防（立即獲得 1 次免費整軍換防機會）' },
        { id: 'intimidate', label: '疑兵震懾（+55 軍資，並令下一場開局初始糧草 +1）' }
      ]
    }
  ];

  function getCampaignApi() {
    return Sanguo.Campaign || {};
  }

  function getExpeditionCardsApi() {
    return Sanguo.ExpeditionCards || {};
  }

  function getRng(run) {
    const camp = getCampaignApi();
    return camp.createRng(camp.nextSeed(run));
  }

  function shuffleRng(list, rng) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function getCardDef(cardId) {
    return (Sanguo.CARD_DB && Sanguo.CARD_DB[cardId]) || null;
  }

  function getRarityRefineCost(cardId) {
    const def = getCardDef(cardId);
    const meta = Sanguo.RARITY_META && def && Sanguo.RARITY_META[def.rarity || 'N'];
    return meta && meta.refineCost ? meta.refineCost : 30;
  }

  function getExpeditionPool(faction, opts = {}) {
    const db = Sanguo.CARD_DB || {};
    const expCards = getExpeditionCardsApi();
    return Object.values(db).filter(c => {
      if (!c || c.token) return false;
      if (expCards.isCurseCard && expCards.isCurseCard(c.id)) return false;
      if (opts.noTreasure && c.isTreasure) return false;
      if (Array.isArray(c.modes) && !c.modes.includes('expedition')) return false;
      if (opts.exactFaction) return c.faction === opts.exactFaction;
      if (faction) return c.faction === faction || c.faction === 'NEU';
      return true;
    });
  }

  function pickWeightedByStage(pool, stageNo, rng, minRarity = null) {
    const metaMap = Sanguo.RARITY_META || {};
    const rankOrder = { N: 1, R: 2, SR: 3, SSR: 4 };
    const minRank = minRarity ? (rankOrder[minRarity] || 1) : 1;
    const clampedStage = Math.max(1, Math.min(7, stageNo || 1));

    const weighted = [];
    for (const c of pool) {
      const r = c.rarity || 'N';
      if ((rankOrder[r] || 1) < minRank) continue;
      const wMap = metaMap[r] && metaMap[r].dropWeightsByStage;
      const w = (wMap && typeof wMap[clampedStage] === 'number') ? wMap[clampedStage] : 15;
      if (w > 0) weighted.push({ card: c, w });
    }
    if (!weighted.length) return pool[Math.floor(rng() * pool.length)] || null;
    const totalW = weighted.reduce((acc, x) => acc + x.w, 0);
    let roll = rng() * totalW;
    for (const item of weighted) {
      roll -= item.w;
      if (roll <= 0) return item.card;
    }
    return weighted[weighted.length - 1].card;
  }

  function pickCompatibleMod(card, rng, includeAdvanced = false) {
    const camp = getCampaignApi();
    const mods = (camp.FORGE_MODS || []).filter(m => {
      if (m.generalOnly && card.type !== 'GENERAL') return false;
      if (!includeAdvanced && (m.id === 'baizhan' || m.id === 'zaiqi')) return false;
      return true;
    });
    if (!mods.length) return null;
    return mods[Math.floor(rng() * mods.length)];
  }

  function generateRecruitOptions(run, stageNo, count = 3, minRarity = 'R', includeTreasures = false, opts = {}) {
    const rng = getRng(run);
    const factionFilter = opts.exactFaction ? null : run.faction;
    const pool = shuffleRng(
      getExpeditionPool(factionFilter, { noTreasure: !includeTreasures, exactFaction: opts.exactFaction || null }),
      rng
    );
    const chosen = [];
    const usedIds = new Set();
    let guard = 0;
    while (chosen.length < count && guard < 120 && pool.length > 0) {
      guard += 1;
      const pick = pickWeightedByStage(pool, stageNo, rng, minRarity);
      if (!pick || usedIds.has(pick.id)) continue;
      usedIds.add(pick.id);
      const mod = pickCompatibleMod(pick, rng, stageNo >= 4 || run.routeType === 'AMBUSH');
      chosen.push({
        cardId: pick.id,
        modId: mod ? mod.id : null,
        modLabel: mod ? mod.label : '',
        modDesc: mod ? mod.desc : ''
      });
    }
    return chosen;
  }

  function generateSwapCandidates(run, removedCardId) {
    const rng = getRng(run);
    const expCards = getExpeditionCardsApi();
    const def = getCardDef(removedCardId);
    const baseCost = def ? def.cost : 2;
    const targetCosts = new Set([baseCost, Math.min(6, baseCost + 1)]);
    const allPool = getExpeditionPool(run.faction, { noTreasure: true });
    let matching = shuffleRng(allPool.filter(c => targetCosts.has(c.cost) && c.id !== removedCardId), rng);
    if (matching.length < 3) {
      const fallback = shuffleRng(allPool.filter(c => c.cost >= baseCost && c.id !== removedCardId), rng);
      for (const c of fallback) {
        if (matching.length >= 6) break;
        if (!matching.some(x => x.id === c.id)) matching.push(c);
      }
    }
    if (matching.length < 3) {
      matching = shuffleRng(allPool, rng);
    }
    return matching.slice(0, 3).map(c => {
      const mod = pickCompatibleMod(c, rng, false);
      return expCards.createDeckCardInstance
        ? expCards.createDeckCardInstance(c.id, { mods: mod ? [mod.id] : [] }, `sw_${run.rngStep}`)
        : { instanceId: `ci_sw_${run.rngStep}_${c.id}`, cardId: c.id, atkBonus: 0, hpBonus: 0, costDelta: 0, mods: mod ? [mod.id] : [], baizhanKills: 0 };
    });
  }

  function grantRandomTreasure(run) {
    const rng = getRng(run);
    const expCards = getExpeditionCardsApi();
    const tIds = expCards.TREASURE_IDS || [];
    if (!tIds.length) return null;
    const tid = tIds[Math.floor(rng() * tIds.length)];
    const inst = expCards.createDeckCardInstance(tid, {}, `tr_${run.rngStep}`);
    run.deck.push(inst);
    return tid;
  }

  function grantRandomRelic(run, preferRare = true) {
    const camp = getCampaignApi();
    const rng = getRng(run);
    const owned = new Set(run.relics || []);
    if ((run.relics || []).length >= (camp.MAX_RELICS || 5)) return null;
    let pool = (camp.RELICS || []).filter(r => !owned.has(r.id));
    if (preferRare) {
      const rarePool = pool.filter(r => r.rarity === 'RARE' || r.rarity === 'LEGENDARY');
      if (rarePool.length > 0) pool = rarePool;
    }
    if (!pool.length) return null;
    const pick = pool[Math.floor(rng() * pool.length)];
    run.relics.push(pick.id);
    return pick;
  }

  function applyBaizhanGrowth(run, battleState) {
    const deltaMap = (battleState && battleState.baizhanDelta) || {};
    for (const entry of run.deck) {
      if (entry && entry.instanceId && deltaMap[entry.instanceId]) {
        entry.baizhanKills = (entry.baizhanKills || 0) + deltaMap[entry.instanceId];
      }
    }
  }

  function auditActiveDecree(run, battleState) {
    const decree = run.activeDecree;
    run.activeDecree = null;
    if (!decree) return null;
    const def = DECREE_DEFS.find(d => d.id === decree.id);
    if (!def) return null;
    const success = Boolean(def.check(battleState));
    let penaltyGold = 0;
    let rewardSummary = def.rewardText;
    if (!success) {
      const beforeGold = Math.max(0, Number(run.gold) || 0);
      penaltyGold = Math.min(beforeGold, DECREE_FAIL_GOLD_PENALTY);
      run.gold = Math.max(0, beforeGold - DECREE_FAIL_GOLD_PENALTY);
      rewardSummary = penaltyGold > 0
        ? `未達成軍令狀條件：扣除 ${penaltyGold} 軍資（違令懲罰）`
        : '未達成軍令狀條件：扣除 30 軍資（軍資不足已歸零）';
    }
    const result = {
      id: def.id,
      name: def.name,
      desc: def.desc,
      success,
      penaltyGold,
      rewardSummary
    };
    if (success) {
      if (def.rewardType === 'FREE_FORTIFY') {
        run.freeFortifyCharges = (run.freeFortifyCharges || 0) + 1;
      } else if (def.rewardType === 'FREE_IMPRINT') {
        run.freeImprintCharges = (run.freeImprintCharges || 0) + 1;
      } else if (def.rewardType === 'GOLD_AND_REFINE') {
        run.gold += 75;
        run.freeRefineCharges = (run.freeRefineCharges || 0) + 1;
      } else if (def.rewardType === 'TREASURE_CARD') {
        const tid = grantRandomTreasure(run);
        const tDef = tid ? getCardDef(tid) : null;
        if (tDef) result.rewardSummary = `獲得寶物卡《${tDef.name}》`;
      } else if (def.rewardType === 'GOLD_AND_HEAL') {
        run.gold += 80;
        run.hp = Math.min(run.maxHp, run.hp + 5);
      }
    }
    return result;
  }

  function generateRouteAndDecrees(run) {
    const rng = getRng(run);
    const nextStageNo = (run.stageIdx || 0) + 1;
    const isFixedBoss = (nextStageNo === 3 || nextStageNo === 5 || nextStageNo === 7);
    const stagesApi = (Sanguo && Sanguo.ExpeditionStages) || null;
    const nextStageDef = (stagesApi && typeof stagesApi.getStageDef === 'function') ? stagesApi.getStageDef(nextStageNo) : null;
    const routes = [
      {
        type: 'STEADY',
        title: isFixedBoss ? '標準決戰' : '穩健大道',
        tag: isFixedBoss ? '強敵坐鎮・固定決戰' : '標準行軍',
        desc: isFixedBoss
          ? '守關名將親自坐鎮，此關固定為標準決戰路線，戰後必進整備營地。'
          : '遭遇標準配置敵軍，戰後必進整備中心與行腳商隊穩定補強。'
      }
    ];
    if (!isFixedBoss) {
      routes.push({
        type: 'AMBUSH',
        title: '奇襲險道',
        tag: '高風險・必掉罕物',
        desc: (nextStageDef && nextStageDef.ambushDesc)
          ? `險道詞綴：${nextStageDef.ambushDesc}；戰勝必掉稀有軍印或免費陣地升級！`
          : '敵軍附帶額外詞綴強化，戰勝必掉稀有軍印或免費陣地升級！'
      });
    }
    const decrees = shuffleRng(DECREE_DEFS, rng).slice(0, 3).map(d => ({
      id: d.id,
      name: d.name,
      desc: d.desc,
      rewardText: d.rewardText
    }));
    return { routes, decrees };
  }

  function beginPostBattle(run, battleState, stage, earnedGold) {
    const camp = getCampaignApi();
    const expCards = getExpeditionCardsApi();

    applyBaizhanGrowth(run, battleState);
    run.lastDecreeResult = auditActiveDecree(run, battleState);
    run.lastStageNotices = [];

    // 奇襲險道通關額外必掉獎勵
    if (run.routeType === 'AMBUSH') {
      const rng = getRng(run);
      if ((run.relics || []).length < (camp.MAX_RELICS || 5) && rng() < 0.65) {
        const relic = grantRandomRelic(run, true);
        if (relic) run.lastStageNotices.push(`奇襲險道戰利：獲得稀有軍印【${relic.name}】！`);
      } else {
        run.freeFortifyCharges = (run.freeFortifyCharges || 0) + 1;
        run.lastStageNotices.push('奇襲險道戰利：獲得 免費陣地升級次數 +1！');
      }
    }
    run.routeType = 'STEADY';

    // 第 2 關姜維 5 大回合內擊敗彩蛋：戰後「收編降卒」必出蜀漢 SR/SSR 卡且不塞詛咒牌
    let jiangweiFastClear = false;
    if (stage && stage.id === 'exp_jiangwei') {
      const rounds = Math.ceil(((battleState && battleState.turnNumber) || 99) / 2);
      if (rounds <= 5) {
        jiangweiFastClear = true;
        run.jiangweiFastClear = true;
        run.lastStageNotices.push('🎯 5 回合內速破姜維！戰後「收編降卒」全出蜀漢 SR/SSR 卡且免塞詛咒！');
      }
    }

    const stageNo = stage ? stage.stageNo : (run.stageIdx + 1);

    // 第 7 關通關：進入凱旋 vs 燃燈續命分歧
    if (stageNo === 7) {
      run.clearedMain7 = true;
      run.phase = 'OVERTIME_CHOICE';
      camp.save(run);
      return { status: 'OVERTIME_CHOICE', run, earnedGold };
    }

    // 第 8、9 關加時賽通關：僅進【背水軍議】三選一，不掉落普通卡包
    if (stageNo === 8 || stageNo === 9) {
      run.stageIdx += 1;
      run.pendingCouncil = { stageNo };
      run.phase = 'OVERTIME_COUNCIL';
      camp.save(run);
      return { status: 'OVERTIME_COUNCIL', run, earnedGold };
    }

    // 第 1～6 關：生成戰果三選一
    run.stageIdx += 1;
    const recruitCards = jiangweiFastClear
      ? generateRecruitOptions(run, stageNo, 3, 'SR', false, { exactFaction: 'SHU' })
      : generateRecruitOptions(run, stageNo, 3, 'R', stageNo >= 3);
    run.pendingSpoils = {
      stageNo,
      baseGold: stage ? stage.rewardGold : 60,
      earnedGold,
      recruitCards,
      noCurseOnRecruit: jiangweiFastClear
    };
    run.campVisited = { refinedCount: 0, imprinted: false, purified: false, fortified: false };
    run.phase = run.lastDecreeResult ? 'DECREE_AUDIT' : 'SPOILS';
    camp.save(run);
    return { status: 'NEXT_SPOILS', run, earnedGold };
  }

  function proceedFromDecreeAudit(run) {
    const camp = getCampaignApi();
    run.phase = run.pendingSpoils ? 'SPOILS' : 'CAMP';
    camp.save(run);
    return run;
  }

  function chooseSpoils(run, choice, pickIdx = 0) {
    const camp = getCampaignApi();
    const expCards = getExpeditionCardsApi();
    const spoils = run.pendingSpoils;
    if (!spoils) return { ok: false, msg: '無可處置戰果' };

    if (choice === 'RECRUIT') {
      const pick = spoils.recruitCards && spoils.recruitCards[pickIdx];
      if (!pick) return { ok: false, msg: '請選擇 1 張降卒強卡' };
      run.deck.push(expCards.createDeckCardInstance(pick.cardId, { mods: pick.modId ? [pick.modId] : [] }, `rec_${run.rngStep}`));
      if (!spoils.noCurseOnRecruit) {
        run.deck.push(expCards.createDeckCardInstance('exp_curse_morale', {}, `cur_${run.rngStep}`));
      }
      run.jiangweiFastClear = false;
      run.pendingSpoils = null;
      return advanceAfterSpoils(run);
    }

    if (choice === 'SWAP') {
      const healAmt = Math.ceil((run.maxHp || 30) * 0.25);
      run.hp = Math.min(run.maxHp || 30, run.hp + healAmt);
      run.pendingSpoils = null;
      run.pendingSwap = { removedIndex: -1, removedCard: null, candidates: [] };
      run.phase = 'SWAP_PICK';
      camp.save(run);
      return { ok: true, run, healed: healAmt };
    }

    if (choice === 'PLUNDER') {
      const extraGold = spoils.baseGold || 60;
      run.gold = Math.min(9999, run.gold + extraGold);
      run.nextBattleBonusFood = (run.nextBattleBonusFood || 0) + 1;
      run.pendingSpoils = null;
      return advanceAfterSpoils(run);
    }

    return { ok: false, msg: '無效戰果選項' };
  }

  function selectSwapOutCard(run, deckIndex) {
    const camp = getCampaignApi();
    const expCards = getExpeditionCardsApi();
    if (deckIndex < 0 || deckIndex >= run.deck.length) return { ok: false, msg: '無效卡牌索引' };
    const target = run.deck[deckIndex];
    if (expCards.isCurseCard && expCards.isCurseCard(target)) {
      return { ok: false, msg: '整軍換防僅能汰換非詛咒卡，詛咒請於整備中心淨化' };
    }
    const candidates = generateSwapCandidates(run, target.cardId);
    run.pendingSwap = {
      removedIndex: deckIndex,
      removedCard: target,
      candidates
    };
    run.phase = 'SWAP_PICK';
    camp.save(run);
    return { ok: true, run };
  }

  function confirmSwapInCard(run, candidateIdx) {
    const swap = run.pendingSwap;
    if (!swap || swap.removedIndex < 0 || !swap.candidates[candidateIdx]) {
      return { ok: false, msg: '請先選擇欲替換的卡牌與補入新卡' };
    }
    const chosen = swap.candidates[candidateIdx];
    run.deck.splice(swap.removedIndex, 1, chosen);
    run.pendingSwap = null;
    return advanceAfterSpoils(run);
  }

  function cancelSwapToCamp(run) {
    run.pendingSwap = null;
    return advanceAfterSpoils(run);
  }

  function advanceAfterSpoils(run) {
    const camp = getCampaignApi();
    const completedCount = run.clearedStages || 0;
    const shouldEvent = (completedCount === 2 || completedCount === 4 || completedCount === 6);
    if (shouldEvent) {
      const rng = getRng(run);
      const seen = new Set(run.seenEventIds || []);
      const avail = shuffleRng(EVENT_DEFS.filter(e => !seen.has(e.id)), rng);
      if (avail.length > 0) {
        const evt = avail[0];
        run.seenEventIds = [...seen, evt.id];
        run.pendingEvent = {
          id: evt.id,
          title: evt.title,
          icon: evt.icon,
          desc: evt.desc,
          options: evt.options.map(o => Object.assign({}, o))
        };
        run.phase = 'EVENT';
        camp.save(run);
        return { ok: true, run };
      }
    }
    return enterCamp(run);
  }

  function enterCamp(run) {
    const camp = getCampaignApi();
    run.shop = camp.generateShopInventory ? camp.generateShopInventory(run, false) : null;
    run.phase = 'CAMP';
    camp.save(run);
    return { ok: true, run };
  }

  function resolveEventChoice(run, optionId, selectedDeckIdx = -1) {
    const camp = getCampaignApi();
    const expCards = getExpeditionCardsApi();
    const evt = run.pendingEvent;
    if (!evt) return { ok: false, msg: '無進行中奇遇事件' };

    let outcomeMsg = '';
    if (evt.id === 'evt_stargaze') {
      if (optionId === 'grant_zaiqi') {
        const entry = run.deck[selectedDeckIdx];
        const def = entry && getCardDef(entry.cardId);
        if (!entry || !def || def.type !== 'GENERAL' || entry.mods.includes('zaiqi') || entry.mods.length >= MAX_FORGE_MODS) {
          return { ok: false, msg: '請選擇 1 名詞綴未滿（< 2）且尚未擁有【再起】的武將' };
        }
        entry.mods.push('zaiqi');
        outcomeMsg = `【${def.name}】獲得詞條【再起】！`;
      } else {
        run.gold = Math.min(9999, run.gold + 60);
        outcomeMsg = '獲得 +60 軍資。';
      }
    } else if (evt.id === 'evt_old_smith') {
      if (optionId === 'grant_baizhan') {
        const entry = run.deck[selectedDeckIdx];
        const def = entry && getCardDef(entry.cardId);
        if (!entry || !def || def.type !== 'GENERAL' || entry.mods.includes('baizhan') || entry.mods.length >= MAX_FORGE_MODS) {
          return { ok: false, msg: '請選擇 1 名詞綴未滿（< 2）且尚未擁有【百戰】的武將' };
        }
        run.hp = Math.max(1, run.hp - 4);
        entry.mods.push('baizhan');
        outcomeMsg = `主將耗血 4 點，使【${def.name}】獲得詞條【百戰】！`;
      } else {
        run.freeRefineCharges = (run.freeRefineCharges || 0) + 1;
        outcomeMsg = '獲得 免費兵法精煉券 +1！';
      }
    } else if (evt.id === 'evt_refugee_map') {
      if (optionId === 'map_fortify') {
        run.freeFortifyCharges = (run.freeFortifyCharges || 0) + 1;
        run.deck.push(expCards.createDeckCardInstance('exp_curse_morale', {}, `evt_${run.rngStep}`));
        outcomeMsg = '獲得免費陣地升級次數 +1，但牌庫塞入 1 張《軍心動搖》。';
      } else {
        run.hp = Math.min(run.maxHp, run.hp + 6);
        outcomeMsg = '回復主將 6 點國力。';
      }
    } else if (evt.id === 'evt_wei_spy') {
      if (optionId === 'take_treasure') {
        const tid = grantRandomTreasure(run);
        run.deck.push(expCards.createDeckCardInstance('exp_curse_spy', {}, `evt_${run.rngStep}`));
        const tDef = tid ? getCardDef(tid) : null;
        outcomeMsg = `獲得寶物卡《${tDef ? tDef.name : '奇珍'}》，並塞入 1 張《內奸密信》。`;
      } else {
        const cIdx = run.deck.findIndex(e => expCards.isCurseCard && expCards.isCurseCard(e));
        if (cIdx !== -1) {
          const [removed] = run.deck.splice(cIdx, 1);
          const cDef = getCardDef(removed.cardId);
          outcomeMsg = `肅清細作，永久淨化《${cDef ? cDef.name : '詛咒'}》！`;
        } else {
          run.gold = Math.min(9999, run.gold + 45);
          outcomeMsg = '軍紀嚴明無內奸，額外獲得 +45 軍資！';
        }
      }
    } else if (evt.id === 'evt_ancient_tomb') {
      if (optionId === 'dig_relic') {
        if (run.gold < 50) return { ok: false, msg: '軍資不足（需 50）' };
        run.gold -= 50;
        const relic = grantRandomRelic(run, true);
        outcomeMsg = relic ? `挖掘出土稀有軍印【${relic.name}】！` : '軍印已達上限，僅拾獲些許古銅。';
      } else {
        run.gold = Math.min(9999, run.gold + 30);
        outcomeMsg = '獲得 +30 軍資。';
      }
    } else if (evt.id === 'evt_huatuo_tent') {
      if (optionId === 'heal_and_purify') {
        const healAmt = Math.ceil((run.maxHp || 30) * 0.4);
        run.hp = Math.min(run.maxHp, run.hp + healAmt);
        const cIdx = run.deck.findIndex(e => expCards.isCurseCard && expCards.isCurseCard(e));
        if (cIdx !== -1) run.deck.splice(cIdx, 1);
        outcomeMsg = `回復 ${healAmt} 血${cIdx !== -1 ? '並淨化 1 張詛咒' : ''}。`;
      } else {
        run.maxHp = (run.maxHp || 30) + 3;
        run.hp = Math.min(run.maxHp, run.hp + 3);
        outcomeMsg = `主將最大血量永久 +3（目前 ${run.maxHp}）！`;
      }
    } else if (evt.id === 'evt_empty_fort') {
      if (optionId === 'free_swap') {
        run.pendingEvent = null;
        run.pendingSwap = { removedIndex: -1, removedCard: null, candidates: [] };
        run.phase = 'SWAP_PICK';
        camp.save(run);
        return { ok: true, run, msg: '進入免費整軍換防！' };
      }
      run.gold = Math.min(9999, run.gold + 55);
      run.nextBattleBonusFood = (run.nextBattleBonusFood || 0) + 1;
      outcomeMsg = '獲得 +55 軍資，下戰初始糧草 +1！';
    }

    run.pendingEvent = null;
    run.lastNotice = outcomeMsg;
    return enterCamp(run);
  }

  function fortifySlot(run, slotIdx, buffType, useFreeCharge = false) {
    const camp = getCampaignApi();
    if (slotIdx < 0 || slotIdx >= 5) return { ok: false, msg: '無效戰場格位' };
    const def = SLOT_BUFF_DEFS[buffType];
    if (!def) return { ok: false, msg: '無效陣地建築' };
    const existing = run.slotBuffs && run.slotBuffs[slotIdx];
    if (existing && existing.type === buffType) {
      return { ok: false, msg: `第 ${slotIdx + 1} 號位已建有【${def.name}】` };
    }
    if (useFreeCharge) {
      if ((run.freeFortifyCharges || 0) <= 0) return { ok: false, msg: '無免費陣地升級次數' };
      run.freeFortifyCharges -= 1;
    } else {
      if (run.gold < def.price) return { ok: false, msg: `軍資不足（需 ${def.price}）` };
      run.gold -= def.price;
    }
    if (!Array.isArray(run.slotBuffs)) run.slotBuffs = [null, null, null, null, null];
    run.slotBuffs[slotIdx] = { type: buffType, overloaded: existing ? Boolean(existing.overloaded) : false };
    camp.save(run);
    return { ok: true, run, msg: `已於 ${slotIdx + 1} 號位營造【${def.name}】！` };
  }

  function refineCard(run, instanceId, statType, useFreeCharge = false) {
    const camp = getCampaignApi();
    const entry = run.deck.find(e => e.instanceId === instanceId);
    if (!entry) return { ok: false, msg: '找不到指定卡牌' };
    const def = getCardDef(entry.cardId);
    if (!def || def.type !== 'GENERAL') return { ok: false, msg: '兵法精煉（攻/血）僅適用於武將卡' };
    if (statType !== 'atk' && statType !== 'hp') return { ok: false, msg: '無效精煉項目' };

    const cost = getRarityRefineCost(entry.cardId);
    if (useFreeCharge && (run.freeRefineCharges || 0) > 0) {
      run.freeRefineCharges -= 1;
    } else {
      if (run.gold < cost) return { ok: false, msg: `軍資不足（需 ${cost}）` };
      run.gold -= cost;
    }
    if (statType === 'atk') entry.atkBonus = (entry.atkBonus || 0) + 1;
    else entry.hpBonus = (entry.hpBonus || 0) + 1;

    camp.save(run);
    return { ok: true, run, msg: `【${def.name}】精煉成功（${statType === 'atk' ? '攻擊' : '生命'} +1）！` };
  }

  function imprintMod(run, fromInstanceId, modId, toInstanceId, useFreeCharge = false) {
    const camp = getCampaignApi();
    if (fromInstanceId === toInstanceId) return { ok: false, msg: '來源卡與目標卡不能為同一張' };
    const fromCard = run.deck.find(e => e.instanceId === fromInstanceId);
    const toCard = run.deck.find(e => e.instanceId === toInstanceId);
    if (!fromCard || !toCard) return { ok: false, msg: '找不到指定的來源卡或目標卡' };
    if (!Array.isArray(fromCard.mods) || !fromCard.mods.includes(modId)) {
      return { ok: false, msg: '來源卡未持有該鍛造詞綴' };
    }
    const toDef = getCardDef(toCard.cardId);
    if (!toDef || (getExpeditionCardsApi().isCurseCard && getExpeditionCardsApi().isCurseCard(toCard.cardId))) {
      return { ok: false, msg: '不可對詛咒卡拓印詞綴' };
    }
    const modDef = (camp.FORGE_MODS || []).find(m => m.id === modId);
    if (modDef && modDef.generalOnly && toDef.type !== 'GENERAL') {
      return { ok: false, msg: `詞綴【${modDef.label}】僅能拓印至武將卡` };
    }
    if (!Array.isArray(toCard.mods)) toCard.mods = [];
    if (toCard.mods.length >= MAX_FORGE_MODS) return { ok: false, msg: `目標卡詞綴已達上限（${MAX_FORGE_MODS} 個）` };
    if (toCard.mods.includes(modId)) return { ok: false, msg: '目標卡已擁有相同詞綴，不可重複拓印' };

    if (useFreeCharge && (run.freeImprintCharges || 0) > 0) {
      run.freeImprintCharges -= 1;
    } else {
      if (run.gold < IMPRINT_COST) return { ok: false, msg: `軍資不足（需 ${IMPRINT_COST}）` };
      run.gold -= IMPRINT_COST;
    }
    toCard.mods.push(modId);
    camp.save(run);
    return { ok: true, run, msg: `成功將【${modDef ? modDef.label : modId}】拓印至【${toDef.name}】！` };
  }

  function purifyCurse(run, deckIndex) {
    const camp = getCampaignApi();
    const expCards = getExpeditionCardsApi();
    if (deckIndex < 0 || deckIndex >= run.deck.length) return { ok: false, msg: '無效卡牌索引' };
    const entry = run.deck[deckIndex];
    if (!expCards.isCurseCard || !expCards.isCurseCard(entry)) {
      return { ok: false, msg: '此操作僅用於淨化負面詛咒卡' };
    }
    if (run.gold < PURIFY_COST) return { ok: false, msg: `軍資不足（需 ${PURIFY_COST}）` };
    run.gold -= PURIFY_COST;
    const def = getCardDef(entry.cardId);
    run.deck.splice(deckIndex, 1);
    camp.save(run);
    return { ok: true, run, msg: `已淨化詛咒【${def ? def.name : entry.cardId}】（不受 18 張編制下限限制）！` };
  }

  function removeNonCurseCard(run, deckIndex) {
    const camp = getCampaignApi();
    const expCards = getExpeditionCardsApi();
    if (!run.shop || run.shop.removedThisVisit) return { ok: false, msg: '本次整備已執行過永久裁員' };
    const nonCurse = expCards.getNonCurseCount ? expCards.getNonCurseCount(run.deck) : run.deck.length;
    if (nonCurse <= MIN_DECK_SIZE) {
      return { ok: false, msg: `牌庫非詛咒牌已達最低編制下限（${MIN_DECK_SIZE} 張），禁止永久移除！` };
    }
    if (deckIndex < 0 || deckIndex >= run.deck.length) return { ok: false, msg: '無效卡牌索引' };
    const entry = run.deck[deckIndex];
    if (expCards.isCurseCard && expCards.isCurseCard(entry)) {
      return { ok: false, msg: '負面詛咒卡請使用「淨化詛咒」功能' };
    }
    const cost = camp.getRemoveCardCost ? camp.getRemoveCardCost(run) : 50;
    if (run.gold < cost) return { ok: false, msg: `軍資不足（需 ${cost}）` };
    run.gold -= cost;
    run.deck.splice(deckIndex, 1);
    run.removalsUsed = (run.removalsUsed || 0) + 1;
    run.shop.removedThisVisit = true;
    camp.save(run);
    return { ok: true, run };
  }

  function leaveCamp(run) {
    const camp = getCampaignApi();
    run.shop = null;
    run.pendingRoute = generateRouteAndDecrees(run);
    run.phase = 'ROUTE_SELECT';
    camp.save(run);
    return run;
  }

  function confirmRouteAndDecree(run, routeType = 'STEADY', decreeId = null) {
    const camp = getCampaignApi();
    const nextStageNo = (run.stageIdx || 0) + 1;
    const isFixedBoss = (nextStageNo === 3 || nextStageNo === 5 || nextStageNo === 7);
    run.routeType = (!isFixedBoss && routeType === 'AMBUSH') ? 'AMBUSH' : 'STEADY';
    const def = decreeId ? DECREE_DEFS.find(d => d.id === decreeId) : null;
    run.activeDecree = def ? { id: def.id, name: def.name, desc: def.desc, rewardText: def.rewardText } : null;
    run.pendingRoute = null;
    run.phase = 'MAP';
    camp.save(run);
    return run;
  }

  function chooseOvertimeBranch(run, enterOvertime) {
    const camp = getCampaignApi();
    if (!enterOvertime) {
      run.phase = 'FINISHED';
      run.result = camp.computeFinalSettlement(run, true, '凱旋班師・北伐七戰告捷！');
      if (!run.coinsAwarded && Sanguo.Profile && typeof Sanguo.Profile.recordCampaignCompletion === 'function') {
        run.coinsAwarded = true;
        Sanguo.Profile.recordCampaignCompletion(run, run.result);
      }
      camp.save(run);
      return { status: 'VICTORY_MAIN7', run, settlement: run.result };
    }
    // 燃燈續命・直搗洛陽（第 8～10 關）
    run.isOvertime = true;
    run.overtimeThemeActive = true;
    run.stageIdx = 7;
    const healAmt = Math.ceil((run.maxHp || 30) * 0.30);
    run.hp = Math.min(run.maxHp || 30, run.hp + healAmt);
    run.routeType = 'STEADY';
    run.activeDecree = null;
    run.lastNotice = `已點燃七星燈燃燈續命！孤軍深入回復 30% 最大血量（+${healAmt}），不再掉落普通卡包。`;
    run.phase = 'MAP';
    camp.save(run);
    return { status: 'OVERTIME_ENTERED', run };
  }

  function chooseOvertimeCouncil(run, choiceId, targetParam = null) {
    const camp = getCampaignApi();
    const expCards = getExpeditionCardsApi();

    if (choiceId === 'IMPRINT_COPY') {
      const entry = run.deck.find(e => e.instanceId === targetParam);
      if (!entry || (expCards.isCurseCard && expCards.isCurseCard(entry))) {
        return { ok: false, msg: '請選擇 1 張非詛咒核心卡進行拓印複製' };
      }
      const copy = expCards.createDeckCardInstance(entry.cardId, {
        atkBonus: entry.atkBonus || 0,
        hpBonus: entry.hpBonus || 0,
        costDelta: entry.costDelta || 0,
        mods: (entry.mods || []).slice(),
        baizhanKills: entry.baizhanKills || 0
      }, `ovc_${run.rngStep}`);
      run.deck.push(copy);
      run.lastNotice = `【拓印兵法】已複製強化核心卡《${getCardDef(entry.cardId)?.name || entry.cardId}》加入牌庫！`;
    } else if (choiceId === 'BURN_PURIFY') {
      let removed = 0;
      for (let i = run.deck.length - 1; i >= 0 && removed < 2; i--) {
        if (expCards.isCurseCard && expCards.isCurseCard(run.deck[i])) {
          run.deck.splice(i, 1);
          removed += 1;
        }
      }
      const healAmt = Math.ceil((run.maxHp || 30) * 0.35);
      run.hp = Math.min(run.maxHp || 30, run.hp + healAmt);
      run.lastNotice = `【焚舟淨化】移除 ${removed} 張詛咒並回復 ${healAmt} 血！`;
    } else if (choiceId === 'SLOT_OVERLOAD') {
      const slotIdx = Number(targetParam);
      if (!Array.isArray(run.slotBuffs) || slotIdx < 0 || slotIdx >= 5 || !run.slotBuffs[slotIdx]) {
        return { ok: false, msg: '請選擇 1 個已升級的戰場格位進行超載' };
      }
      if (run.slotBuffs[slotIdx].overloaded) {
        return { ok: false, msg: '該格位已處於超載狀態' };
      }
      run.slotBuffs[slotIdx].overloaded = true;
      run.maxHp = Math.max(10, Math.floor((run.maxHp || 30) * 0.85));
      run.hp = Math.min(run.maxHp, Math.max(1, Math.floor(run.hp * 0.85)));
      const bDef = SLOT_BUFF_DEFS[run.slotBuffs[slotIdx].type];
      run.lastNotice = `【陣地超載】第 ${slotIdx + 1} 號位【${bDef ? bDef.name : '陣地'}】效果永久翻倍！`;
    } else {
      return { ok: false, msg: '無效的背水軍議選項' };
    }

    run.pendingCouncil = null;
    run.phase = 'MAP';
    camp.save(run);
    return { ok: true, run };
  }

  Sanguo.PostStage = {
    MIN_DECK_SIZE,
    MAX_FORGE_MODS,
    PURIFY_COST,
    IMPRINT_COST,
    DECREE_FAIL_GOLD_PENALTY,
    SLOT_BUFF_DEFS,
    DECREE_DEFS,
    EVENT_DEFS,
    getRarityRefineCost,
    generateRecruitOptions,
    generateSwapCandidates,
    generateRouteAndDecrees,
    beginPostBattle,
    proceedFromDecreeAudit,
    chooseSpoils,
    selectSwapOutCard,
    confirmSwapInCard,
    cancelSwapToCamp,
    advanceAfterSpoils,
    enterCamp,
    resolveEventChoice,
    fortifySlot,
    refineCard,
    imprintMod,
    purifyCurse,
    removeNonCurseCard,
    leaveCamp,
    confirmRouteAndDecree,
    chooseOvertimeBranch,
    chooseOvertimeCouncil
  };
})(typeof window !== 'undefined' ? window : globalThis);
