(function (global) {
  'use strict';

  const Sanguo = (global.Sanguo = global.Sanguo || {});
  const BOARD_SIZE = Sanguo.BOARD_SIZE || 5;
  const SLOT_NAMES = Sanguo.SLOT_NAMES || ['1號位', '2號位', '3號位', '4號位', '5號位'];

  const STAGE_DEFS = [
    {
      stageNo: 1,
      id: 'exp_xiahoudun_mao',
      name: '南安初戰・夏侯楙',
      theme: '熱身關',
      faction: 'WEI',
      aiDifficulty: 'easy',
      hp: 24,
      deckSize: 10,
      enemyHandMode: 'curated_deck',
      enemyStartFood: 1,
      enemyFoodCap: 3,
      enemyMaxPlaysPerTurn: 1,
      enemyMaxPlaysLateTurn: 3,
      enemyMaxPlaysLate: 2,
      curatedDeck: [
        'exp_fodder_footman', 'exp_fodder_footman', 'exp_fodder_footman', 'exp_fodder_footman',
        'exp_fodder_light_armor', 'exp_fodder_light_armor', 'exp_fodder_light_armor',
        'exp_fodder_nanan_archer', 'exp_fodder_nanan_archer',
        'exp_tactic_duzhan'
      ],
      isOvertime: false,
      passiveId: 'expedition_xiahou_mao',
      passiveName: '貴戚輕敵',
      passiveDesc: '敵軍正對面為空格時普攻 +1；遭正對面友軍攻擊時受傷 +1。',
      ambushDesc: '敵方開局於 2、4 號位額外部署《先鋒弓手》(1/2 甲 0) 各 1 名',
      rewardGold: 60,
      signatureCards: ['exp_fodder_footman', 'exp_fodder_light_armor', 'exp_fodder_nanan_archer', 'exp_tactic_duzhan']
    },
    {
      stageNo: 2,
      id: 'exp_jiangwei',
      name: '天水奇才・姜維',
      theme: '戰術教學關',
      faction: 'WEI',
      aiDifficulty: 'easy',
      hp: 26,
      deckSize: 10,
      directBodyLink: true,
      enemyHandMode: 'curated_deck',
      enemyStartFood: 2,
      enemyFoodCap: 4,
      enemyMaxPlaysPerTurn: 1,
      enemyPreferSlots: [0, 4],
      curatedDeck: [
        'exp_fodder_tianshui_scout', 'exp_fodder_tianshui_scout', 'exp_fodder_tianshui_scout',
        'exp_fodder_longxi_cav', 'exp_fodder_longxi_cav', 'exp_fodder_longxi_cav',
        'exp_tactic_guzhen', 'exp_tactic_guzhen',
        'exp_tactic_qixi_budao', 'exp_tactic_qixi_budao'
      ],
      isOvertime: false,
      passiveId: 'expedition_jiang_wei',
      passiveName: '天水麒麟（本體直連）',
      passiveDesc: '姜維坐鎮 3 號位（2/26 甲 1，Boss免疫），單位血量即 Boss 總血量；敵方回合結束跳向正對玩家最高攻武將的空格並護甲 +1。（5 回合內擊殺必出蜀漢 SR/SSR 且無詛咒）',
      ambushDesc: '第 3 回合始每 2 大回合塞 1 張《軍心動搖》入玩家牌庫頂',
      rewardGold: 70,
      signatureCards: ['exp_fodder_tianshui_scout', 'exp_fodder_longxi_cav', 'exp_tactic_guzhen', 'exp_tactic_qixi_budao']
    },
    {
      stageNo: 3,
      id: 'exp_zhanghe',
      name: '街亭急襲・張郃',
      theme: '精英 Boss',
      faction: 'WEI',
      aiDifficulty: 'normal',
      hp: 34,
      deckSize: 0,
      directBodyLink: true,
      enemyHandMode: 'intent_only',
      enemyStartFood: 0,
      enemyFoodCap: 0,
      isOvertime: false,
      isElite: true,
      passiveId: 'expedition_zhang_he',
      passiveName: '斷水絕糧（本體直連）',
      passiveDesc: '張郃坐鎮 3 號位（2/34 甲 1，Boss免疫），純意圖循環主導；第 2 回合起玩家回合結束 1 與 5 號位皆空將洗入《糧道被截》。循環：R1 兩翼召《街亭輕騎》→ R2 兩翼合圍（空位打主將 3 傷）→ R3 急行變陣（隨機位移＋攻+1/甲+2）。',
      rewardGold: 85,
      signatureCards: ['exp_token_cavalry']
    },
    {
      stageNo: 4,
      id: 'exp_caozhen',
      name: '祁山大營・曹真',
      theme: '中期硬仗',
      faction: 'WEI',
      aiDifficulty: 'normal',
      hp: 38,
      deckSize: 12,
      enemyHandMode: 'curated_deck',
      enemyStartFood: 2,
      enemyFoodCap: 5,
      enemyMaxPlaysPerTurn: 2,
      curatedDeck: [
        'exp_fodder_wei_shield', 'exp_fodder_wei_shield', 'exp_fodder_wei_shield', 'exp_fodder_wei_shield',
        'exp_fodder_qishan_spear', 'exp_fodder_qishan_spear', 'exp_fodder_qishan_spear',
        'exp_fodder_hubao_vanguard', 'exp_fodder_hubao_vanguard',
        'exp_tactic_lianying', 'exp_tactic_lianying',
        'exp_tactic_junliang'
      ],
      isOvertime: false,
      passiveId: 'expedition_cao_zhen',
      passiveName: '虎豹連營',
      passiveDesc: '敵軍登場時，若左右相鄰格位存在其他敵軍，每有 1 名相鄰同伴即永久獲得 +1/+1（雙鄰共 +2/+2）；考驗及時清場阻斷連營。',
      ambushDesc: '敵方 3 號位自帶【帥帳】，駐守敵軍每回合回復 2 點血量',
      rewardGold: 90,
      signatureCards: ['exp_fodder_wei_shield', 'exp_fodder_qishan_spear', 'exp_fodder_hubao_vanguard', 'exp_tactic_lianying']
    },
    {
      stageNo: 5,
      id: 'exp_haozhao',
      name: '鐵壁陳倉・郝昭',
      theme: '守關 Boss',
      faction: 'WEI',
      aiDifficulty: 'hard',
      hp: 44,
      deckSize: 0,
      enemyHandMode: 'intent_only',
      enemyStartFood: 0,
      enemyFoodCap: 0,
      isOvertime: false,
      isElite: true,
      passiveId: 'expedition_hao_zhao',
      passiveName: '堅城難下（獨立擊退）',
      passiveDesc: '郝昭坐鎮 3 號位（2/10 甲 2，Boss免疫・擊退休整 2 回合）；在場時 2/3/4 號位常駐護甲 +2，三格皆存時敵全體受傷 -1。意圖循環：R1 築壘補滿中路 1/4 甲 2《重裝守軍》並全體護甲 +2（1 大回合）→ R2 塞《營中疫病》入手牌 → R3 休息（無特殊行動）。',
      rewardGold: 105,
      signatureCards: ['exp_token_garrison']
    },
    {
      stageNo: 6,
      id: 'exp_guohuai',
      name: '渭水截擊・郭淮',
      theme: '門神考驗',
      faction: 'WEI',
      aiDifficulty: 'hard',
      hp: 46,
      deckSize: 14,
      enemyHandMode: 'curated_deck',
      enemyStartFood: 3,
      enemyFoodCap: 6,
      enemyMaxPlaysPerTurn: 2,
      curatedDeck: [
        'exp_fodder_weishui_guard', 'exp_fodder_weishui_guard', 'exp_fodder_weishui_guard', 'exp_fodder_weishui_guard',
        'exp_fodder_wei_crossbow', 'exp_fodder_wei_crossbow', 'exp_fodder_wei_crossbow', 'exp_fodder_wei_crossbow',
        'exp_fodder_heavy_captain', 'exp_fodder_heavy_captain',
        'exp_tactic_qishe', 'exp_tactic_qishe',
        'exp_tactic_jianbi', 'exp_tactic_jianbi'
      ],
      isOvertime: false,
      passiveId: 'expedition_guo_huai',
      passiveName: '料敵先機',
      passiveDesc: '每回合開始隨機掛 2 個【箭雨預警】（持續 1 回合），玩家回合結束仍停留預警格的友軍受 2 點穿甲傷害。',
      ambushDesc: '預警格部署武將糧草消耗 +1',
      rewardGold: 115,
      signatureCards: ['exp_fodder_weishui_guard', 'exp_fodder_wei_crossbow', 'exp_fodder_heavy_captain', 'exp_tactic_jianbi']
    },
    {
      stageNo: 7,
      id: 'exp_simayi',
      name: '五丈原・司馬懿',
      theme: '最終 Boss',
      faction: 'WEI',
      aiDifficulty: 'master',
      hp: 56,
      deckSize: 20,
      enemyHandMode: 'fodder_only',
      fodderPool: ['exp_fodder_simayi_1', 'exp_fodder_simayi_2'],
      enemyStartFood: 2,
      enemyFoodCap: 4,
      enemyMaxPlaysPerTurn: 1,
      isOvertime: false,
      isDualPhase: true,
      phase2Threshold: 0.50,
      passiveId: 'expedition_sima_yi',
      passiveName: '堅壁清野 / 鷹視狼顧',
      passiveDesc: '司馬懿坐鎮 3 號位（3/14 甲 2，獨立擊退・免疫位移）。一階段（>50%）：在場每大回合末將《內奸密信》塞入玩家手牌，玩家每回合第 4 張牌起費用 +1。二階段（≤50%）：清負面並若休整則滿甲歸位、手牌塞《軍心動搖》《糧道被截》、封鎖 1 空格 2 大回合，持續將《內奸密信》塞入玩家手牌。',
      rewardGold: 150,
      signatureCards: ['exp_fodder_simayi_1', 'exp_fodder_simayi_2']
    }
  ];

  function getStageDef(stageIdOrNo) {
    if (typeof stageIdOrNo === 'number') {
      return STAGE_DEFS.find(s => s.stageNo === stageIdOrNo) || null;
    }
    return STAGE_DEFS.find(s => s.id === stageIdOrNo) || null;
  }

  function insertCurseCard(G, targetIdx, curseId, putOnTop = false) {
    if (!G || !G.players || !G.players[targetIdx]) return null;
    if (typeof Sanguo.createCardInstance !== 'function') return null;
    const card = Sanguo.createCardInstance(curseId);
    if (!card) return null;
    const p = G.players[targetIdx];
    if (putOnTop) {
      p.deck.push(card);
    } else if (typeof Sanguo.shuffleIntoDeck === 'function') {
      Sanguo.shuffleIntoDeck(p, card, G);
    } else {
      p.deck.unshift(card);
    }
    return card;
  }

  function spawnEnemyToken(G, slotIdx, cardId, opts = {}) {
    const p1 = G.players[1];
    if (!p1 || slotIdx < 0 || slotIdx >= BOARD_SIZE || p1.board[slotIdx]) return null;
    if (typeof Sanguo.createCardInstance !== 'function' || typeof Sanguo.createUnitFromCard !== 'function') return null;
    const card = Sanguo.createCardInstance(cardId);
    if (!card) return null;
    const unit = Sanguo.createUnitFromCard(card, 1, slotIdx, G.turnNumber || 1);
    if (typeof opts.atk === 'number') unit.atk = opts.atk;
    if (typeof opts.hp === 'number') { unit.hp = opts.hp; unit.maxHp = opts.hp; }
    if (typeof opts.armor === 'number') { unit.baseArmor = opts.armor; unit.armor = opts.armor; }
    if (opts.immuneMove) {
      unit.immuneMove = true;
      unit.noMove = true;
      unit.immuneToDisplacement = true;
    }
    if (opts.bossRole) unit.bossRole = opts.bossRole;
    if (opts.rush && !unit.keywords.includes('RUSH')) {
      unit.keywords.push('RUSH');
      unit.isPrep = false;
    }
    p1.board[slotIdx] = unit;
    return unit;
  }

  function syncHaozhaoFortress(G) {
    if (!G || !G.campaignCache || G.campaignCache.bossPassiveId !== 'expedition_hao_zhao') return;
    const p1 = G.players[1];
    const haozhaoAlive = p1.board.some(u => u && u.bossRole === 'haozhao' && u.hp > 0);
    for (const s of [1, 2, 3]) {
      const u = p1.board[s];
      if (!u) continue;
      if (haozhaoAlive && !u._haozhaoArmored) {
        u._haozhaoArmored = true;
        u.baseArmor += 2;
        u.armor += 2;
        if (!u.keywords.includes('ARMOR')) u.keywords.push('ARMOR');
      } else if (!haozhaoAlive && u._haozhaoArmored) {
        u._haozhaoArmored = false;
        u.baseArmor = Math.max(0, u.baseArmor - 2);
        u.armor = Math.max(0, u.armor - 2);
      }
    }
  }

  const EMERGENCY_GUARD_PASSIVES = new Set([
    'expedition_xiahou_mao',
    'expedition_jiang_wei',
    'expedition_cao_zhen',
    'expedition_guo_huai'
  ]);

  function getPhaseGateThreshold(G) {
    if (!G || G.mode !== 'CAMPAIGN' || !G.campaignCache || G.bossPhase !== 1 || !G.players || !G.players[1]) return null;
    const passId = G.campaignCache.bossPassiveId;
    const maxHp = G.players[1].maxHp || 0;
    if (passId === 'expedition_sima_yi') return Math.floor(maxHp * 0.50);
    if (passId === 'overtime_caorui') return Math.floor(maxHp * 0.45);
    if (passId === 'overtime_sunquan') return Math.floor(maxHp * 0.50);
    if (passId === 'overtime_zhuge_mirror') return Math.floor(maxHp * 0.50);
    return null;
  }

  function getStageCounterattackGuardId(G) {
    const passId = G && G.campaignCache ? G.campaignCache.bossPassiveId : '';
    switch (passId) {
      case 'expedition_zhang_he': return 'exp_token_cavalry';
      case 'expedition_hao_zhao': return 'exp_token_garrison';
      case 'expedition_sima_yi': return 'exp_fodder_simayi_2';
      case 'overtime_xinpi_caoyu': return 'exp_fodder_wei_escort';
      case 'overtime_manchong': return 'exp_fodder_manchong_2';
      case 'overtime_caorui': return G.bossPhase === 2 ? 'exp_token_hubao' : 'exp_fodder_imperial_guard';
      case 'overtime_xusheng_dingfeng': return 'exp_fodder_wu_sailor';
      case 'overtime_luxun': return 'exp_fodder_wu_fire';
      case 'overtime_sunquan': return G.bossPhase === 2 ? 'exp_token_danyang' : 'exp_token_jinfan';
      case 'overtime_caocao_phantom': return 'exp_token_qingzhou';
      default: return 'exp_token_royal_guard';
    }
  }

  function canTriggerCounterattack(G, checkTurnNo) {
    if (!G || G.mode !== 'CAMPAIGN' || !G.campaign || !G.players || !G.players[0] || !G.players[1]) return false;
    const p0 = G.players[0];
    const p1 = G.players[1];
    const stageDef = G.campaign.stageDef;
    const eMode = p1.enemyHandMode || (stageDef && stageDef.enemyHandMode);
    if (eMode !== 'intent_only' && eMode !== 'fodder_only') return false;
    const nonBossEnemies = p1.board.filter(u => u && u.hp > 0 && !u.isBossUnit && !u.bossRole).length;
    if (nonBossEnemies !== 0) return false;
    const p0Units = p0.board.filter(u => u && u.hp > 0).length;
    if (p0Units < 3) return false;
    const lastTurn = typeof G._lastCounterattackEnemyTurn === 'number' ? G._lastCounterattackEnemyTurn : -99;
    return (checkTurnNo - lastTurn) >= 2;
  }

  function applyIntimidateToHighestAlly(G, sourceLabel = '震懾') {
    if (!G || !G.players || !G.players[0]) return -1;
    const p0 = G.players[0];
    const hooks = Sanguo.EngineHooks || {};
    let bestSlot = -1;
    let bestAtk = -1;
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p0.board[s];
      if (!u || u.hp <= 0) continue;
      const a = typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(u, G) : u.atk;
      if (a > bestAtk) {
        bestAtk = a;
        bestSlot = s;
      }
    }
    if (bestSlot !== -1 && hooks.applyEffect) {
      hooks.applyEffect(G, 0, bestSlot, { type: 'half_atk', val: 1, halfTurns: 2, label: '震懾(攻減半)' });
      if (hooks.pushVfx) hooks.pushVfx(G, `unit-0-${bestSlot}`, '💢震懾 攻減半', 'text-rose-400');
      if (hooks.addLog) hooks.addLog(G, `💢【${sourceLabel}】鎖定我方最高攻武將【${p0.board[bestSlot].name}】，使其下回合攻擊力暫時減半！`);
    }
    return bestSlot;
  }

  function checkEmergencyGuardValve(G) {
    if (!G || G.mode !== 'CAMPAIGN' || !G.campaignCache || !G.players || !G.players[1]) return false;
    if (G._emergencyGuardTriggered) return false;
    const passId = G.campaignCache.bossPassiveId;
    if (!EMERGENCY_GUARD_PASSIVES.has(passId)) return false;
    const p1 = G.players[1];
    if (!(p1.hp > 0 && p1.hp < (p1.maxHp || 0) * 0.5)) return false;
    const aliveEnemyCount = p1.board.filter(u => u && u.hp > 0).length;
    if (aliveEnemyCount > 1) return false;

    const emptySlots = [0, 1, 2, 3, 4].filter(s => !p1.board[s]);
    if (emptySlots.length === 0) return false;

    G._emergencyGuardTriggered = true;
    const hooks = Sanguo.EngineHooks || {};
    const summoned = [];
    for (let k = 0; k < 2 && emptySlots.length > 0; k++) {
      const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
      const pickSlot = emptySlots.splice(Math.floor(rand * emptySlots.length), 1)[0];
      const guard = spawnEnemyToken(G, pickSlot, 'exp_token_royal_guard');
      if (guard) {
        if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${pickSlot}`, '🛡️急調親衛', 'text-amber-300');
        summoned.push(SLOT_NAMES[pickSlot]);
      }
    }
    if (summoned.length > 0 && hooks.addLog) {
      hooks.addLog(G, `🛡️【逆風閥門・急調親衛】敵主將國力跌破 50%，緊急於 ${summoned.join('、')} 各召喚 1 名【親衛盾兵】(2/4 甲 2)！`);
    }
    return summoned.length > 0;
  }

  function checkBossPhaseTransition(G) {
    if (!G || !G.campaignCache || !G.players || !G.players[1]) return;
    const p0 = G.players[0];
    const p1 = G.players[1];
    const hooks = Sanguo.EngineHooks || {};
    const passId = G.campaignCache.bossPassiveId;

    checkEmergencyGuardValve(G);

    if (passId === 'expedition_sima_yi' && G.bossPhase === 1 && p1.hp > 0 && p1.hp <= Math.floor(p1.maxHp * 0.5)) {
      G.bossPhase = 2;
      if (hooks.addLog) hooks.addLog(G, `🐺【五丈原・司馬懿】血量低於 50%，進入二階段【鷹視狼顧】！`);
      if (hooks.pushVfx) hooks.pushVfx(G, 'hero-1', '🐺二階段：鷹視狼顧', 'text-rose-400');

      // 1. 若處於休整則立即滿甲歸位；若已在場則清除負面並補滿甲
      if (p1.retreatedBoss && p1.retreatedBoss.bossRole === 'simayi' && hooks.restoreRetreatedBoss) {
        hooks.restoreRetreatedBoss(G, { healToMax: false });
      }
      const simayi = p1.board.find(u => u && u.bossRole === 'simayi');
      if (simayi) {
        simayi.silenced = false;
        simayi.frozenNextTurn = false;
        simayi.armor = simayi.baseArmor;
        simayi.effects = (simayi.effects || []).filter(e => !(
          e.type === 'burn' ||
          e.type === 'poison' ||
          e.type === 'temp_silence' ||
          e.type === 'chained' ||
          e.type === 'no_active' ||
          e.type === 'no_guard' ||
          (e.type === 'atk_buff' && e.val < 0)
        ));
      }

      // 2. 手牌塞入《軍心動搖》與《糧道被截》各 1 張
      if (typeof Sanguo.createCardInstance === 'function' && hooks.addCardToHand) {
        const morale = Sanguo.createCardInstance('exp_curse_morale');
        const supply = Sanguo.createCardInstance('exp_curse_supply');
        if (morale) hooks.addCardToHand(G, 0, morale);
        if (supply) hooks.addCardToHand(G, 0, supply);
      }

      // 3. 隨機封鎖玩家 1 格空白 2 大回合（滿場延後）
      const emptySlots = [];
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (!p0.board[s] && !(p0.barricades[s] > 0)) emptySlots.push(s);
      }
      const blockDur = G.activePlayer === 0 ? 3 : 2;
      if (emptySlots.length > 0) {
        const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
        const pick = emptySlots[Math.floor(rand * emptySlots.length)];
        p0.barricades[pick] = Math.max(p0.barricades[pick] || 0, blockDur);
        if (hooks.addLog) hooks.addLog(G, `🚧 司馬懿【鷹視狼顧】塞入雙詛咒至手牌，並封鎖己方 ${SLOT_NAMES[pick]} 2 大回合！`);
      } else {
        p0.pendingDelayedBlock = (p0.pendingDelayedBlock || 0) + 1;
        if (hooks.addLog) hooks.addLog(G, `🚧 司馬懿【鷹視狼顧】塞入雙詛咒至手牌；己方滿場，下一個空出之格位將被封鎖 2 大回合！`);
      }
    }

    if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.checkOvertimePhaseTransition === 'function') {
      Sanguo.OvertimeRegistry.checkOvertimePhaseTransition(G);
    }
  }

  function computeEnemyIntent(G) {
    if (!G || G.mode !== 'CAMPAIGN' || !G.campaignCache || !G.players || !G.players[1]) return null;
    const p0 = G.players[0];
    const p1 = G.players[1];
    const passId = G.campaignCache.bossPassiveId;
    const nextEnemyTurn = p1.turnsTaken + 1;
    let bossAction = null;

    switch (passId) {
      case 'expedition_xiahou_mao':
        bossAction = {
          id: 'xiahou_mao_passive',
          title: '貴戚輕敵',
          icon: '⚔️',
          summary: '對面空格普攻 +1・遭對面攻擊受傷 +1',
          detail: '敵軍正對面為空格時普攻傷害 +1；遭正對面友軍攻擊時承受傷害 +1。',
          targetSlots: [0, 1, 2, 3, 4].filter(s => Boolean(p1.board[s]) && !p0.board[s]),
          dangerLevel: 'normal'
        };
        break;
      case 'expedition_jiang_wei':
        bossAction = {
          id: 'jiangwei_move',
          title: '天水麒麟（本體直連）',
          icon: '🌟',
          summary: '本體直連 26 血・回合末跳向最高攻空格 +1甲',
          detail: '姜維本體血量即總血量；敵方回合末跳向正對玩家最高攻武將的空格並獲護甲 +1。',
          targetSlots: [],
          dangerLevel: 'normal'
        };
        break;
      case 'expedition_zhang_he': {
        const mod = nextEnemyTurn % 3;
        if (mod === 1) {
          bossAction = {
            id: 'zhanghe_flank_summon',
            title: 'R1 奇兵襲翼',
            icon: '🐎',
            summary: '隨機於 1 或 5 號位召《街亭輕騎》(2/2)',
            detail: '下回合敵方將於 1 或 5 號位隨機召喚 2/2【街亭輕騎】；第 2 回合起我方回合末 1 與 5 號位皆空會洗入《糧道被截》。',
            targetSlots: [0, 4],
            dangerLevel: 'warn'
          };
        } else if (mod === 2) {
          bossAction = {
            id: 'zhanghe_pincer',
            title: 'R2 兩翼合圍',
            icon: '⚔️',
            summary: '對我方 1、5 號位打 2 傷（空位打主將 3 傷）',
            detail: '下回合張郃將對我方 1、5 號位各打 2 傷；若該格位為空，改對主將造成 3 點傷害！',
            targetSlots: [0, 4],
            dangerLevel: 'lethal'
          };
        } else {
          bossAction = {
            id: 'zhanghe_shift',
            title: 'R3 急行變陣',
            icon: '🛡️',
            summary: '隨機位移・自身攻+1(上限+4)或甲+2',
            detail: '下回合張郃將隨機位移至空位，並獲得攻擊 +1（上限 +4）或護甲 +2。',
            targetSlots: [],
            dangerLevel: 'normal'
          };
        }
        break;
      }
      case 'expedition_cao_zhen':
        bossAction = {
          id: 'caozhen_aura',
          title: '虎豹連營',
          icon: '🛡️',
          summary: p1.enemyCommandTentSlot === 2 ? '登場鄰伴永久 +1/+1・3號位帥帳回2' : '登場有相鄰同伴永久 +1/+1（雙鄰+2/+2）',
          detail: '敵軍登場時，若左右相鄰格位存在其他敵軍，每有 1 名相鄰同伴即永久獲得 +1/+1（雙鄰共 +2/+2），請及時清場阻斷連營。',
          targetSlots: p1.enemyCommandTentSlot === 2 ? [2] : [],
          dangerLevel: 'normal'
        };
        break;
      case 'expedition_hao_zhao': {
        const haozhaoAlive = p1.board.some(u => u && u.bossRole === 'haozhao' && u.hp > 0);
        if (!haozhaoAlive) {
          const rem = p1.retreatedBoss ? p1.retreatedBoss.turnsRemaining : 0;
          bossAction = {
            id: 'haozhao_retreated',
            title: '郝昭重傷休整中',
            icon: '🏯',
            summary: `光環與循環暫停・剩 ${rem} 回合半血歸位`,
            detail: '郝昭已退下 3 號位休整，中路護甲與受傷 -1 光環暫停生效，可趁機突破中路直擊主將！',
            targetSlots: [],
            dangerLevel: 'normal'
          };
          break;
        }
        const mod = nextEnemyTurn % 3;
        const midFull = Boolean(p1.board[1] && p1.board[2] && p1.board[3]);
        if (mod === 1) {
          bossAction = {
            id: 'haozhao_reinforce',
            title: 'R1 築壘修城',
            icon: '🏰',
            summary: `補滿中路《重裝守軍》＋全軍 +2甲（1大回合）${midFull ? '（受傷-1）' : ''}`,
            detail: '下回合將補滿 2、3、4 號位空位為 1/4 甲 2【重裝守軍】，並使敵全體獲 +2 臨時護甲（1 大回合）；中路三格皆存時全軍受傷 -1。',
            targetSlots: [1, 2, 3],
            dangerLevel: 'warn'
          };
        } else if (mod === 2) {
          bossAction = {
            id: 'haozhao_fire_oil',
            title: 'R2 火油擾營',
            icon: '☣️',
            summary: '塞入 1 張《營中疫病》至手牌',
            detail: '下回合將塞入 1 張《營中疫病》入我方手牌！',
            targetSlots: [1, 2, 3],
            dangerLevel: 'warn'
          };
        } else {
          bossAction = {
            id: 'haozhao_rest',
            title: 'R3 固守休息',
            icon: '🛡️',
            summary: '本回合休整，無額外技能',
            detail: '下回合郝昭守軍進行休整，不發動額外技能。',
            targetSlots: [],
            dangerLevel: 'normal'
          };
        }
        break;
      }
      case 'expedition_guo_huai':
        bossAction = {
          id: 'guohuai_arrow_rain',
          title: '料敵先機',
          icon: '🎯',
          summary: p0.arrowRainSlots && p0.arrowRainSlots.length
            ? `鎖定 ${p0.arrowRainSlots.map(s => `${s + 1}號`).join('、')}（回合末 2 穿甲傷）`
            : '每回合初掛 2 格【箭雨預警】',
          detail: '每回合開始隨機鎖定 2 格掛上【箭雨預警】，玩家回合結束仍停留該格友軍受 2 點穿甲傷害。',
          targetSlots: (p0.arrowRainSlots || []).slice(),
          dangerLevel: (p0.arrowRainSlots && p0.arrowRainSlots.length) ? 'warn' : 'normal'
        };
        break;
      case 'expedition_sima_yi': {
        const simayiAlive = p1.board.some(u => u && u.bossRole === 'simayi' && u.hp > 0);
        const willIntimidate = simayiAlive && (nextEnemyTurn % 3 === 0);
        const intimSuffix = willIntimidate ? '・＋震懾最高攻（下回攻減半）' : '';
        if (G.bossPhase === 1) {
          bossAction = {
            id: 'simayi_p1',
            title: !simayiAlive ? '司馬懿重傷休整中' : '堅壁清野（一階段）',
            icon: !simayiAlive ? '🏯' : '✉️',
            summary: !simayiAlive
              ? `休整中暫停密信・第4張+1費仍生效`
              : `在場每大回合末塞《內奸密信》入手牌・第4張+1費${intimSuffix}`,
            detail: !simayiAlive
              ? '司馬懿休整中（2 回合後 50% 血歸位），暫停塞入《內奸密信》；敵主將 ≤50% 血將立刻觸發二階段！'
              : `司馬懿坐鎮 3 號位（獨立擊退・免疫位移・卸力）；在場每大回合末將《內奸密信》直接塞入玩家手牌（不影響抽牌），第 4 張牌起費用 +1。${willIntimidate ? '本回合將附帶【震懾】使玩家最高攻友軍下回合攻擊力減半！' : ''}`,
            targetSlots: [2],
            dangerLevel: 'warn'
          };
        } else {
          bossAction = {
            id: 'simayi_p2',
            title: '鷹視狼顧（二階段）',
            icon: '🐺',
            summary: (simayiAlive ? '在場每大回合末塞《內奸密信》入手牌' : '司馬懿重傷休整中（暫停密信）') + intimSuffix,
            detail: `二階段清除負面與封鎖我方空格，司馬懿在場期間每大回合末將《內奸密信》直接塞入玩家手牌。${willIntimidate ? '本回合將附帶【震懾】使玩家最高攻友軍下回合攻擊力減半！' : ''}`,
            targetSlots: [2],
            dangerLevel: 'lethal'
          };
        }
        break;
      }
      default:
        if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.computeOvertimeIntent === 'function') {
          bossAction = Sanguo.OvertimeRegistry.computeOvertimeIntent(G, nextEnemyTurn);
        }
        break;
    }

    if (canTriggerCounterattack(G, nextEnemyTurn)) {
      bossAction = {
        id: 'dynamic_counterattack',
        title: '🚨 應急變招・全軍反撲',
        icon: '🚨',
        summary: '空場且我軍 ≥3：補召 2 名 +2甲守軍・全場 2 傷・震懾最高攻',
        detail: '敵方空場（不含坐陣本體）且我方存活友軍 ≥ 3 名，敵將下回合初將暫停原定意圖並強制發動【全軍反撲】：補召 2 名額外 +2 護甲守軍、對我方全體造成 2 點阻擊傷（護甲可擋），並【震懾】我方最高攻友軍（冷卻 2 回合）。',
        targetSlots: [0, 1, 2, 3, 4].filter(s => Boolean(p0.board[s])),
        dangerLevel: 'lethal'
      };
    }

    const unitIntents = Array.from({ length: BOARD_SIZE }, (_, s) => {
      const eu = p1.board[s];
      if (!eu || eu.hp <= 0) return null;
      if (eu.fortified || eu.cannotAttack) {
        return {
          slot: s,
          unitName: eu.disguised ? eu.disguised.name : eu.name,
          targetType: 'HOLD',
          targetSlot: null,
          expectedDmg: 0,
          notes: eu.fortified ? '固守免戰' : '不可攻擊'
        };
      }
      if (eu.frozenNextTurn) {
        return {
          slot: s,
          unitName: eu.disguised ? eu.disguised.name : eu.name,
          targetType: 'HOLD',
          targetSlot: null,
          expectedDmg: 0,
          notes: '下回合無法攻擊'
        };
      }
      const atk = eu.disguised
        ? eu.disguised.atk
        : (typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(eu, G) : eu.atk);
      let targetType = 'HERO';
      let targetSlot = null;
      let expectedDmg = atk;

      if (p0.board[s]) {
        targetType = 'UNIT';
        targetSlot = s;
        if (passId === 'expedition_xiahou_mao' && !p0.board[s]) expectedDmg += 1;
      } else {
        const guardIdx = p0.board.findIndex(au => au && typeof Sanguo.unitHasGuard === 'function' && Sanguo.unitHasGuard(au));
        if (guardIdx !== -1) {
          targetType = 'UNIT';
          targetSlot = guardIdx;
          if (passId === 'expedition_xiahou_mao' && !p0.board[s]) expectedDmg += 1;
        } else {
          const anyAlly = p0.board.findIndex(Boolean);
          if (anyAlly !== -1) {
            targetType = 'UNIT';
            targetSlot = anyAlly;
            if (passId === 'expedition_xiahou_mao' && !p0.board[s]) expectedDmg += 1;
          } else {
            targetType = 'HERO';
            if (passId === 'expedition_xiahou_mao' && !p0.board[s]) expectedDmg += 1;
          }
        }
      }
      return {
        slot: s,
        unitName: eu.disguised ? eu.disguised.name : eu.name,
        targetType,
        targetSlot,
        expectedDmg,
        notes: targetType === 'HERO' ? `直擊主將 ${expectedDmg}` : `攻擊${SLOT_NAMES[targetSlot]} (${expectedDmg}傷)`
      };
    });

    G.enemyIntent = {
      turn: (G.turnNumber || 0) + 1,
      bossAction,
      unitIntents
    };
    return G.enemyIntent;
  }

  function modifyCombatDamage(G, ctx) {
    if (!G || G.mode !== 'CAMPAIGN' || !G.campaignCache) return ctx.dmg;
    let dmg = ctx.dmg;
    const passId = G.campaignCache.bossPassiveId;

    if (passId === 'expedition_xiahou_mao') {
      // 正對面為空格時普攻 +1
      if (ctx.attackerOwner === 1 && typeof ctx.attackerSlot === 'number' && !G.players[0].board[ctx.attackerSlot]) {
        dmg += 1;
      }
      // 遭正對面友軍攻擊受傷 +1
      if (ctx.targetOwner === 1 && ctx.attackerOwner === 0 && typeof ctx.attackerSlot === 'number' && ctx.attackerSlot === ctx.targetSlot) {
        dmg += 1;
      }
    }

    if (passId === 'expedition_hao_zhao' && ctx.targetOwner === 1 && ctx.targetType === 'UNIT') {
      const b = G.players[1].board;
      const haozhaoAlive = b.some(u => u && u.bossRole === 'haozhao' && u.hp > 0);
      if (haozhaoAlive && b[1] && b[2] && b[3] && dmg > 0) {
        dmg = Math.max(1, dmg - 1);
      }
    }
    if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.modifyOvertimeDamage === 'function') {
      dmg = Sanguo.OvertimeRegistry.modifyOvertimeDamage(G, Object.assign({}, ctx, { dmg }));
    }
    return dmg;
  }

  function isSlotBuffUsable(p, slotIdx) {
    if (!p || !p.slotBuffs || !p.slotBuffs[slotIdx]) return false;
    if (p.zhonghuiSealedSlot === slotIdx) return false;
    if (p.slotDisabledTurns && p.slotDisabledTurns[slotIdx] > 0) return false;
    return true;
  }

  function runStageHook(G, hookName, ctx = {}) {
    if (!G || G.mode !== 'CAMPAIGN' || !G.campaign) return;
    const hooks = Sanguo.EngineHooks || {};
    const p0 = G.players[0];
    const p1 = G.players[1];
    const cc = G.campaignCache || {};
    const passId = cc.bossPassiveId;

    if (hookName === 'onBattleStart') {
      const p0Cap = (typeof Sanguo.getReserveFoodCap === 'function')
        ? Sanguo.getReserveFoodCap(G, 0)
        : (3 + (cc.reserveFoodCapBonus || 0));
      if (G.campaign.nextBattleBonusFood > 0) {
        p0.reserveFood = Math.min(p0Cap, (p0.reserveFood || 0) + G.campaign.nextBattleBonusFood);
        if (hooks.addLog) hooks.addLog(G, `🎒【掠奪輜重】開局額外獲得 +${G.campaign.nextBattleBonusFood} 點儲備糧草！`);
      }
      if (cc.startReserveFood > 0) {
        p0.reserveFood = Math.min(p0Cap, (p0.reserveFood || 0) + cc.startReserveFood);
      }
      if (cc.bossReserveCapBonus > 0) {
        p1.reserveFoodCapBonus = cc.bossReserveCapBonus;
      }

      // 奇襲險道專屬詞綴（第 1、2、4、6 關）
      if (G.campaign.routeType === 'AMBUSH') {
        if (passId === 'expedition_xiahou_mao') {
          spawnEnemyToken(G, 1, 'exp_token_vanguard_archer');
          spawnEnemyToken(G, 3, 'exp_token_vanguard_archer');
          if (hooks.addLog) hooks.addLog(G, `⚠️【奇襲險道】敵方 2、4 號位額外召喚 1/2【先鋒弓手】！`);
        } else if (passId === 'expedition_cao_zhen') {
          p1.enemyCommandTentSlot = 2;
          if (hooks.addLog) hooks.addLog(G, `⚠️【奇襲險道】敵方 3 號位自帶【帥帳】，每回合為該格敵軍回 2 血！`);
        } else if (passId === 'expedition_jiang_wei') {
          if (hooks.addLog) hooks.addLog(G, `⚠️【奇襲險道】第 3 大回合起，姜維每 2 大回合額外於我方牌庫頂塞入《軍心動搖》！`);
        } else if (passId === 'expedition_guo_huai') {
          if (hooks.addLog) hooks.addLog(G, `⚠️【奇襲險道】箭雨預警格部署費用 +1！`);
        }
      }

      // 加時賽開局固定發給 1 張 0 費《薪火相傳》
      if (G.campaign.isOvertime && typeof Sanguo.createCardInstance === 'function') {
        const torch = Sanguo.createCardInstance('exp_token_torch');
        if (torch) {
          p0.hand.push(torch);
          if (hooks.addLog) hooks.addLog(G, `🏮【星落不滅・加時規則】開局獲贈 0 費保底技能卡《薪火相傳》！`);
        }
      }

      // 坐陣 Boss 開局站位
      if (passId === 'expedition_jiang_wei') {
        spawnEnemyToken(G, 2, 'exp_boss_jiangwei', { bossRole: 'jiangwei' });
        if (hooks.addLog) hooks.addLog(G, `🌟【天水麒麟】姜維（2/26 甲 1，本體直連）坐鎮敵方 3 號位！`);
      } else if (passId === 'expedition_zhang_he') {
        spawnEnemyToken(G, 2, 'exp_boss_zhanghe', { bossRole: 'zhanghe' });
        if (hooks.addLog) hooks.addLog(G, `🐎【街亭急襲】張郃（2/34 甲 1，本體直連）坐鎮敵方 3 號位！`);
      } else if (passId === 'expedition_hao_zhao') {
        spawnEnemyToken(G, 2, 'exp_boss_haozhao', { bossRole: 'haozhao' });
        syncHaozhaoFortress(G);
        if (hooks.addLog) hooks.addLog(G, `🏰【鐵壁陳倉】郝昭（2/10 甲 2，獨立擊退）坐鎮敵方 3 號位！`);
      } else if (passId === 'expedition_sima_yi') {
        spawnEnemyToken(G, 2, 'exp_boss_simayi', { immuneMove: true, bossRole: 'simayi' });
        if (hooks.addLog) hooks.addLog(G, `🐺【堅壁清野】司馬懿（3/14 甲 2，獨立擊退・免疫位移）坐鎮敵方 3 號位！`);
      }

      if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.runOvertimeHook === 'function') {
        Sanguo.OvertimeRegistry.runOvertimeHook(G, 'onBattleStart', ctx);
      }
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onUnitDeploy') {
      const { pIdx, slotIdx, unit } = ctx;
      const actorP = G.players[pIdx];
      if (actorP && unit && isSlotBuffUsable(actorP, slotIdx)) {
        const sb = actorP.slotBuffs[slotIdx];
        if (sb.type === 'vanguard_camp') {
          const val = sb.overloaded ? 4 : 2;
          unit.baseArmor += val;
          unit.armor += val;
          if (!unit.keywords.includes('ARMOR')) unit.keywords.push('ARMOR');
          if (hooks.pushVfx) hooks.pushVfx(G, `unit-${pIdx}-${slotIdx}`, `🛡️先鋒寨+${val}甲`, 'text-sky-300');
        }
      }
      if (passId === 'expedition_cao_zhen' && pIdx === 1 && unit) {
        const leftAlive = slotIdx > 0 && p1.board[slotIdx - 1] && p1.board[slotIdx - 1].hp > 0 ? 1 : 0;
        const rightAlive = slotIdx < BOARD_SIZE - 1 && p1.board[slotIdx + 1] && p1.board[slotIdx + 1].hp > 0 ? 1 : 0;
        const adjCount = leftAlive + rightAlive;
        if (adjCount > 0) {
          unit.atk += adjCount;
          unit.maxHp += adjCount;
          unit.hp += adjCount;
          if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${slotIdx}`, `⛺連營+${adjCount}/+${adjCount}`, 'text-amber-300');
          if (hooks.addLog) hooks.addLog(G, `⛺【曹真・虎豹連營】【${unit.name}】登場時鄰接 ${adjCount} 名同伴，永久獲得 +${adjCount}/+${adjCount}！`);
        }
      }
      syncHaozhaoFortress(G);
      if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.runOvertimeHook === 'function') {
        Sanguo.OvertimeRegistry.runOvertimeHook(G, 'onUnitDeploy', ctx);
      }
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onBossRetreat') {
      syncHaozhaoFortress(G);
      if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.runOvertimeHook === 'function') {
        Sanguo.OvertimeRegistry.runOvertimeHook(G, 'onBossRetreat', ctx);
      }
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onUnitDeath') {
      const { owner, slot, unit } = ctx;
      const deadOwner = G.players[owner];
      const oppIdx = 1 - owner;
      const oppP = G.players[oppIdx];
      if (deadOwner && unit && isSlotBuffUsable(deadOwner, slot)) {
        const sb = deadOwner.slotBuffs[slot];
        if (sb.type === 'ambush_woods') {
          const mult = sb.overloaded ? 2 : 1;
          const baseAtk = typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(unit, G) : unit.atk;
          const dmg = Math.max(1, baseAtk * mult);
          if (oppP && oppP.board[slot] && hooks.dealDamageToUnit) {
            hooks.dealDamageToUnit(G, oppIdx, slot, dmg, '【伏兵林反擊】', { isNormalAttack: false, sourceOwner: owner });
            if (hooks.addLog) hooks.addLog(G, `🌲 陣地【伏兵林】觸發！【${unit.name}】陣亡反擊正對位敵軍 ${dmg} 點傷害！`);
          }
        }
      }
      if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.runOvertimeHook === 'function') {
        Sanguo.OvertimeRegistry.runOvertimeHook(G, 'onUnitDeath', ctx);
      }
      syncHaozhaoFortress(G);
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onTurnStart') {
      const { pIdx } = ctx;
      checkBossPhaseTransition(G);
      const roundNum = Math.ceil((G.turnNumber || 1) / 2);

      // 第 2 關姜維奇襲險道：第 3 大回合起每 2 大回合塞 1 張《軍心動搖》入玩家牌庫頂
      if (pIdx === 0 && passId === 'expedition_jiang_wei' && G.campaign.routeType === 'AMBUSH') {
        if (roundNum >= 3 && (roundNum - 3) % 2 === 0 && G._jiangweiAmbushRound !== roundNum) {
          G._jiangweiAmbushRound = roundNum;
          insertCurseCard(G, 0, 'exp_curse_morale', true);
          if (hooks.addLog) hooks.addLog(G, `⚠️【奇襲險道・姜維】第 ${roundNum} 大回合，將 1 張《軍心動搖》塞入玩家牌庫頂！`);
        }
      }

      // 第 6 關郭淮：每回合開始隨機掛 2 個【箭雨預警】（持續 1 回合）
      if (pIdx === 0 && passId === 'expedition_guo_huai') {
        const allSlots = [0, 1, 2, 3, 4];
        const picked = [];
        for (let k = 0; k < 2; k++) {
          const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
          const idx = Math.floor(rand * allSlots.length);
          picked.push(allSlots.splice(idx, 1)[0]);
        }
        p0.arrowRainSlots = picked;
        if (hooks.addLog) hooks.addLog(G, `🎯【渭水截擊・郭淮】第 ${roundNum} 大回合鎖定我方 ${picked.map(s => SLOT_NAMES[s]).join('、')} 掛上【箭雨預警】！`);
      }

      if (pIdx === 1) {
        if (passId === 'expedition_cao_zhen' || passId === 'expedition_guo_huai') {
          const enemyCnt = p1.board.filter(u => u && u.hp > 0).length;
          const playerCnt = p0.board.filter(u => u && u.hp > 0).length;
          if (playerCnt - enemyCnt >= 2) {
            p1.tempFood = (p1.tempFood || 0) + 2;
            p1._extraPlaysThisTurn = (p1._extraPlaysThisTurn || 0) + 1;
            if (hooks.pushVfx) hooks.pushVfx(G, 'hero-1', '📯兵少補償 +2糧+1出牌', 'text-amber-300');
            if (hooks.addLog) hooks.addLog(G, `📯【兵少補償】敵軍人數少於我軍 2 名以上（${enemyCnt} vs ${playerCnt}），本回合額外獲 +2 糧草與 +1 出牌上限！`);
          }
        }
        if (canTriggerCounterattack(G, p1.turnsTaken)) {
          G._lastCounterattackEnemyTurn = p1.turnsTaken;
          G._counterattackOverrideEnemyTurn = p1.turnsTaken;
          const guardId = getStageCounterattackGuardId(G);
          const emptySlots = [0, 1, 2, 3, 4].filter(s => !p1.board[s]);
          const summonedNames = [];
          for (let k = 0; k < 2 && emptySlots.length > 0; k++) {
            const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
            const sIdx = emptySlots.splice(Math.floor(rand * emptySlots.length), 1)[0];
            const guard = spawnEnemyToken(G, sIdx, guardId);
            if (guard) {
              guard.baseArmor = (guard.baseArmor || 0) + 2;
              guard.armor = (guard.armor || 0) + 2;
              if (!guard.keywords.includes('ARMOR')) guard.keywords.push('ARMOR');
              if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${sIdx}`, '🛡️反撲+2甲', 'text-amber-300');
              summonedNames.push(`${SLOT_NAMES[sIdx]}【${guard.name}】`);
            }
          }
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p0.board[s] && hooks.dealDamageToUnit) {
              hooks.dealDamageToUnit(G, 0, s, 2, '【全軍反撲·阻擊】', { allowArmorBlock: true, isNormalAttack: false, sourceOwner: 1 });
            }
          }
          if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
          applyIntimidateToHighestAlly(G, '全軍反撲');
          if (hooks.pushVfx) hooks.pushVfx(G, 'hero-1', '🚨全軍反撲！', 'text-rose-400');
          if (hooks.addLog) hooks.addLog(G, `🚨【應急變招・全軍反撲】暫停原定意圖，補召 ${summonedNames.join('、') || '守軍'}（+2 甲），對我方全體造成 2 點阻擊傷害並震懾最高攻友軍！`);
        }
      }

      if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.runOvertimeHook === 'function') {
        Sanguo.OvertimeRegistry.runOvertimeHook(G, 'onTurnStart', ctx);
      }
      syncHaozhaoFortress(G);
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onTurnEnd') {
      const { pIdx } = ctx;
      const actorP = G.players[pIdx];
      // 中軍帳存活回糧（支援雙方，且受毀營禁用檢查）
      if (actorP) {
        const resCap = (typeof Sanguo.getReserveFoodCap === 'function')
          ? Sanguo.getReserveFoodCap(G, pIdx)
          : (3 + (actorP.reserveFoodCapBonus || 0));
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (isSlotBuffUsable(actorP, s) && actorP.slotBuffs[s].type === 'command_tent' && actorP.board[s]) {
            const gain = actorP.slotBuffs[s].overloaded ? 2 : 1;
            actorP.reserveFood = Math.min(resCap, (actorP.reserveFood || 0) + gain);
            if (hooks.pushVfx) hooks.pushVfx(G, `unit-${pIdx}-${s}`, `⛺中軍帳+${gain}糧`, 'text-amber-300');
          }
        }
      }
      if (pIdx === 0) {
        // 第 6 關郭淮箭雨結算（2 點穿甲傷後清除）
        if (passId === 'expedition_guo_huai' && Array.isArray(p0.arrowRainSlots) && p0.arrowRainSlots.length > 0) {
          for (const s of p0.arrowRainSlots) {
            if (p0.board[s] && hooks.dealDamageToUnit) {
              hooks.dealDamageToUnit(G, 0, s, 2, '【郭淮·箭雨】', { ignoreArmor: true, isDot: true });
            }
          }
          if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
          p0.arrowRainSlots = [];
        }
        // 第 3 關張郃：第 2 回合起，玩家回合結束 1 與 5 號位皆為空時，將《糧道被截》洗入玩家牌庫
        const roundNum = Math.ceil((G.turnNumber || 1) / 2);
        if (passId === 'expedition_zhang_he' && roundNum >= 2 && !p0.board[0] && !p0.board[4]) {
          insertCurseCard(G, 0, 'exp_curse_supply', false);
          if (hooks.addLog) hooks.addLog(G, `🚧【街亭急襲・張郃】第 ${roundNum} 回合末 1 與 5 號位皆空，洗入 1 張《糧道被截》至牌庫！`);
        }
      } else if (pIdx === 1) {
        const counterattackOverridden = (G._counterattackOverrideEnemyTurn === p1.turnsTaken);
        // 第 2 關姜維：敵方回合結束跳向正對玩家最高攻武將的空格並護甲 +1
        if (passId === 'expedition_jiang_wei') {
          let bestP0Slot = -1, bestP0Atk = -1;
          for (let s = 0; s < BOARD_SIZE; s++) {
            const au = p0.board[s];
            if (au) {
              const a = typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(au, G) : au.atk;
              if (a > bestP0Atk) { bestP0Atk = a; bestP0Slot = s; }
            }
          }
          const jwSlot = p1.board.findIndex(eu => eu && eu.bossRole === 'jiangwei');
          if (bestP0Slot !== -1 && jwSlot !== -1 && jwSlot !== bestP0Slot && !p1.board[bestP0Slot] && !(hooks.isUnitMoveImmune && hooks.isUnitMoveImmune(p1.board[jwSlot], G, 1, jwSlot))) {
            const mover = p1.board[jwSlot];
            p1.board[jwSlot] = null;
            p1.board[bestP0Slot] = mover;
            mover.slot = bestP0Slot;
            mover.armor += 1;
            if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${bestP0Slot}`, '🌟麒麟+1甲', 'text-sky-300');
            if (hooks.addLog) hooks.addLog(G, `🌟【天水麒麟・姜維】跳至 ${SLOT_NAMES[bestP0Slot]} 對峙玩家最高攻武將並獲得 +1 護甲！`);
          } else if (jwSlot !== -1) {
            p1.board[jwSlot].armor += 1;
            if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${jwSlot}`, '🌟麒麟+1甲', 'text-sky-300');
          }
        }
        // 第 3 關張郃意圖循環：R1 隨機於 1 或 5 號位召喚《街亭輕騎》 -> R2 兩翼合圍 -> R3 急行變陣
        if (passId === 'expedition_zhang_he' && !counterattackOverridden) {
          const mod = p1.turnsTaken % 3;
          if (mod === 1) {
            const emptyFlanks = [0, 4].filter(s => !p1.board[s]);
            if (emptyFlanks.length > 0) {
              const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
              const pickSlot = emptyFlanks[Math.floor(rand * emptyFlanks.length)];
              spawnEnemyToken(G, pickSlot, 'exp_token_cavalry');
              if (hooks.addLog) hooks.addLog(G, `🐎【張郃・奇兵襲翼】於 ${SLOT_NAMES[pickSlot]} 召喚 2/2【街亭輕騎】！`);
            }
          } else if (mod === 2) {
            for (const s of [0, 4]) {
              if (p0.board[s] && hooks.dealDamageToUnit) {
                hooks.dealDamageToUnit(G, 0, s, 2, '【張郃·兩翼合圍】', { isNormalAttack: false });
              } else if (!p0.board[s] && hooks.dealDamageToHero) {
                hooks.dealDamageToHero(G, 0, 3, '【張郃·兩翼合圍】');
              }
            }
            if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
            if (hooks.addLog) hooks.addLog(G, `⚔️【張郃・兩翼合圍】打擊我方 1、5 號位各 2 傷（空位對主將打 3 傷）！`);
          } else {
            const zhSlot = p1.board.findIndex(u => u && u.bossRole === 'zhanghe');
            if (zhSlot !== -1) {
              const zh = p1.board[zhSlot];
              const emptySlots = [0, 1, 2, 3, 4].filter(s => s !== zhSlot && !p1.board[s]);
              if (emptySlots.length > 0 && !(hooks.isUnitMoveImmune && hooks.isUnitMoveImmune(zh, G, 1, zhSlot))) {
                const randPos = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
                const dest = emptySlots[Math.floor(randPos * emptySlots.length)];
                p1.board[zhSlot] = null;
                p1.board[dest] = zh;
                zh.slot = dest;
              }
              const randBuff = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : 0;
              const gainedAtk = zh._zhangheAtkGained || 0;
              if (randBuff < 0.5 && gainedAtk < 4) {
                zh.atk += 1;
                zh._zhangheAtkGained = gainedAtk + 1;
                if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${zh.slot}`, '🐎急行+1攻', 'text-amber-300');
                if (hooks.addLog) hooks.addLog(G, `🐎【張郃・急行變陣】移至 ${SLOT_NAMES[zh.slot]}，自身攻擊力 +1（累計 +${zh._zhangheAtkGained}/4）！`);
              } else {
                zh.armor += 2;
                if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${zh.slot}`, '🛡️急行+2甲', 'text-sky-300');
                if (hooks.addLog) hooks.addLog(G, `🐎【張郃・急行變陣】移至 ${SLOT_NAMES[zh.slot]}，獲得護甲 +2！`);
              }
            }
          }
        }
        // 第 4 關曹真險道：敵方 3 號位帥帳每回合回 2 血
        if (passId === 'expedition_cao_zhen' && p1.enemyCommandTentSlot === 2 && p1.board[2] && hooks.healUnit) {
          hooks.healUnit(G, 1, 2, 2, '【帥帳】');
        }
        // 第 5 關郝昭 3 大回合循環（郝昭在場時執行）：R1 補滿中路+2甲（1大回合） -> R2 塞《營中疫病》入手牌 -> R3 休息
        if (passId === 'expedition_hao_zhao' && !counterattackOverridden) {
          const haozhaoAlive = p1.board.some(u => u && u.bossRole === 'haozhao' && u.hp > 0);
          if (haozhaoAlive) {
            const mod = p1.turnsTaken % 3;
            if (mod === 1) {
              for (const s of [1, 2, 3]) {
                if (!p1.board[s]) {
                  spawnEnemyToken(G, s, 'exp_token_garrison');
                }
              }
              syncHaozhaoFortress(G);
              for (let s = 0; s < BOARD_SIZE; s++) {
                if (p1.board[s] && hooks.applyEffect) {
                  hooks.applyEffect(G, 1, s, { type: 'armor_buff', val: 2, halfTurns: 2, label: '築壘+2甲' });
                }
              }
              if (hooks.addLog) hooks.addLog(G, `🏰【郝昭・築壘修城】補滿中路《重裝守軍》並使敵全體獲 +2 臨時護甲（1 大回合）！`);
            } else if (mod === 2) {
              if (typeof Sanguo.createCardInstance === 'function' && hooks.addCardToHand) {
                const plague = Sanguo.createCardInstance('exp_curse_plague');
                if (plague) {
                  hooks.addCardToHand(G, 0, plague);
                }
              }
              if (hooks.addLog) hooks.addLog(G, `☣️【郝昭・火油擾營】塞入 1 張《營中疫病》至玩家手牌！`);
            } else {
              if (hooks.addLog) hooks.addLog(G, `🛡️【郝昭・固守休息】本回合休整，未發動額外技能。`);
            }
          }
        }
        // 第 7 關司馬懿：一階段與二階段皆在司馬懿在場時每大回合末直接塞入《內奸密信》至玩家手牌（不影響抽牌），並每 3 回合附帶【震懾】
        if (passId === 'expedition_sima_yi' && !counterattackOverridden) {
          const simayi = p1.board.find(u => u && u.bossRole === 'simayi' && u.hp > 0);
          if (simayi && typeof Sanguo.createCardInstance === 'function' && hooks.addCardToHand) {
            const spy = Sanguo.createCardInstance('exp_curse_spy');
            if (spy) {
              hooks.addCardToHand(G, 0, spy);
              if (hooks.addLog) hooks.addLog(G, `✉️【司馬懿】將 1 張《內奸密信》塞入玩家手牌！`);
            }
          }
          if (simayi && p1.turnsTaken % 3 === 0) {
            applyIntimidateToHighestAlly(G, '司馬懿·震懾');
          }
        }
      }
      if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.runOvertimeHook === 'function') {
        Sanguo.OvertimeRegistry.runOvertimeHook(G, 'onTurnEnd', ctx);
      }
      checkBossPhaseTransition(G);
      syncHaozhaoFortress(G);
      computeEnemyIntent(G);
    }
  }

  Sanguo.ExpeditionStages = {
    STAGE_DEFS,
    getStageDef,
    computeEnemyIntent,
    modifyCombatDamage,
    runStageHook,
    checkBossPhaseTransition,
    checkEmergencyGuardValve,
    getPhaseGateThreshold,
    applyIntimidateToHighestAlly,
    canTriggerCounterattack,
    insertCurseCard,
    spawnEnemyToken
  };
})(typeof window !== 'undefined' ? window : globalThis);
