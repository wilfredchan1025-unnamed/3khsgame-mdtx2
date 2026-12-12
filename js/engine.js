(function (global) {
  'use strict';

  const {
    FACTIONS, BOARD_SIZE, SLOT_NAMES, MAX_HAND_SIZE, MAX_FOOD_CAP, MAX_EXPANDED_FOOD_CAP, MAX_RESERVE_FOOD, INITIAL_HP,
    INITIAL_HP_1V1, DEFENSE_LINE_1V1, DEFENSE_LINE_CAMPAIGN,
    getHandLimit, CARD_DB, getDeckForFaction, Sound
  } = global.Sanguo;

  let nextUid = 1;

  function playSound(G, fnName) {
    if (!G || !G.silent) {
      if (Sound && typeof Sound[fnName] === 'function') Sound[fnName]();
    }
  }

  function nextRand(G) {
    if (G && typeof G.rngState === 'number') {
      let a = (G.rngState | 0) + 0x6D2B79F5;
      G.rngState = a >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return Math.random();
  }

  function createCardInstance(cardOrEntry, legacyModId = null) {
    const isEntryObj = cardOrEntry && typeof cardOrEntry === 'object';
    const cardId = isEntryObj ? (cardOrEntry.cardId || cardOrEntry.id) : cardOrEntry;
    const def = CARD_DB[cardId];
    if (!def) return null;

    const mods = [];
    if (isEntryObj && Array.isArray(cardOrEntry.mods)) {
      for (const m of cardOrEntry.mods) {
        if (m && !mods.includes(m) && mods.length < 2) mods.push(m);
      }
    } else if (isEntryObj && cardOrEntry.mod) {
      mods.push(cardOrEntry.mod);
    }
    if (legacyModId && !mods.includes(legacyModId) && mods.length < 2) {
      mods.push(legacyModId);
    }

    const atkBonus = isEntryObj ? (Number(cardOrEntry.atkBonus) || 0) : 0;
    const hpBonus = isEntryObj ? (Number(cardOrEntry.hpBonus) || 0) : 0;
    const costDelta = isEntryObj ? (Number(cardOrEntry.costDelta) || 0) : 0;
    const baizhanKills = isEntryObj ? Math.max(0, Number(cardOrEntry.baizhanKills) || 0) : 0;
    const baseMinCost = def.cost === 0 ? 0 : 1;

    const inst = {
      uid: nextUid++,
      instanceId: (isEntryObj && cardOrEntry.instanceId) ? cardOrEntry.instanceId : null,
      id: def.id,
      name: def.name,
      type: def.type,
      subType: def.subType || null,
      faction: def.faction,
      rarity: def.rarity || 'N',
      modes: Array.isArray(def.modes) ? def.modes.slice() : ['1v1', 'expedition'],
      isTreasure: Boolean(def.isTreasure),
      exhaustOnPlay: Boolean(def.exhaustOnPlay),
      requireCenterAlly: Boolean(def.requireCenterAlly),
      curseHooks: def.curseHooks ? Object.assign({}, def.curseHooks) : null,
      cost: Math.max(baseMinCost, def.cost + costDelta),
      baseCost: def.cost,
      baseAtk: Math.max(0, (def.atk || 0) + atkBonus + baizhanKills),
      baseHp: Math.max(1, (def.hp || 0) + hpBonus),
      baseArmor: def.armor || 0,
      atkBonus,
      hpBonus,
      costDelta,
      baizhanKills,
      mods: [],
      campaignMod: null,
      campaignModLabel: '',
      keywords: (def.keywords || []).slice(),
      target: def.target || 'none',
      icon: def.icon,
      skillName: def.skillName || '',
      activeSkill: def.activeSkill ? Object.assign({}, def.activeSkill) : null,
      text: def.text,
      flavor: def.flavor || '',
      token: Boolean(def.token),
      cannotAttack: Boolean(def.cannotAttack),
      bossImmunity: Boolean(def.bossImmunity),
      noMove: Boolean(def.noMove || def.immuneToDisplacement),
      fortifyRetreat: Boolean(def.fortifyRetreat),
      directBodyLink: Boolean(def.directBodyLink),
      bossRole: def.bossRole || null,
      immuneToDisplacement: Boolean(def.immuneToDisplacement || def.noMove),
      immuneToAtkBuff: Boolean(def.immuneToAtkBuff),
      flankProtected: Boolean(def.flankProtected),
      immuneSingleTargetTactic: Boolean(def.immuneSingleTargetTactic),
      disguised: def.disguised ? Object.assign({}, def.disguised) : null,
      deathrattleHeroPiercingDmg: Number(def.deathrattleHeroPiercingDmg) || 0
    };

    for (const m of mods) {
      applyCampaignForgeMod(inst, m);
    }
    return inst;
  }

  const FORGE_MOD_TEXT_MAP = {
    lightweight: { label: '輕裝', text: '費用 -1（最低 1 費）' },
    sharp: { label: '銳鋒', text: '攻擊 +2' },
    ironclad: { label: '玄甲', text: '生命 +2、護甲 +1' },
    chain_fire: { label: '連營', text: '登場附加全體敵將灼燒（1回合）' },
    stratagem: { label: '奇謀', text: '打出時額外抽 1 張牌（每回合上限 2 次）' },
    baizhan: { label: '百戰', text: '每親手擊殺 1 名敵將，永久攻擊 +1 並帶到下一關' },
    zaiqi: { label: '再起', text: '首次退場時不消耗，以滿血但費用 +1 的狀態洗回牌庫（每場限 1 次）' }
  };

  function applyCampaignForgeMod(card, modId) {
    if (!card || !modId) return card;
    if (!Array.isArray(card.mods)) card.mods = [];
    if (card.mods.includes(modId) || card.mods.length >= 2) return card;

    const meta = FORGE_MOD_TEXT_MAP[modId];
    if (!meta) return card;

    if (modId === 'lightweight') {
      card.cost = card.cost === 0 ? 0 : Math.max(1, card.cost - 1);
    } else if (modId === 'sharp') {
      if (card.type !== 'GENERAL') return card;
      card.baseAtk += 2;
    } else if (modId === 'ironclad') {
      if (card.type !== 'GENERAL') return card;
      card.baseHp += 2;
      card.baseArmor += 1;
      if (!card.keywords.includes('ARMOR')) card.keywords.push('ARMOR');
    } else if (modId === 'chain_fire' || modId === 'baizhan' || modId === 'zaiqi') {
      if (card.type !== 'GENERAL') return card;
    }

    card.mods.push(modId);
    card.campaignMod = card.mods[0];
    card.campaignModLabel = card.mods.map(m => (FORGE_MOD_TEXT_MAP[m] ? FORGE_MOD_TEXT_MAP[m].label : m)).join('・');
    if (!card.text.includes(`【鍛造・${meta.label}】`)) {
      card.text = `【鍛造・${meta.label}】${meta.text}。${card.text}`;
    }
    return card;
  }

  function triggerCampaignForgeOnPlay(G, pIdx, card, deployedSlot = null) {
    if (!G || !card) return;
    const mods = Array.isArray(card.mods) && card.mods.length > 0
      ? card.mods
      : (card.campaignMod ? [card.campaignMod] : []);
    if (mods.length === 0) return;

    const p = G.players[pIdx];
    const enemy = G.players[1 - pIdx];
    const sealedFirst = (deployedSlot !== null && p.zhonghuiSealedSlot === deployedSlot);

    mods.forEach((modId, idx) => {
      if (idx === 0 && sealedFirst) {
        addLog(G, `🔒【鍾會·封印】${p.name} 3 號位首個鍛造詞綴【${FORGE_MOD_TEXT_MAP[modId]?.label || modId}】已被封鎖！`);
        return;
      }
      if (modId === 'chain_fire' && card.type === 'GENERAL') {
        let burned = 0;
        enemy.board.forEach(eu => {
          if (eu) {
            eu.effects.push({ type: 'burn', val: 1, turns: 1, label: '灼燒' });
            burned++;
          }
        });
        if (burned > 0) {
          addLog(G, `🔥 鍛造詞條【連營】觸發：敵方全體 ${burned} 名武將陷入灼燒（1回合）！`);
        }
      } else if (modId === 'stratagem') {
        p._stratagemDrawsThisTurn = p._stratagemDrawsThisTurn || 0;
        if (p._stratagemDrawsThisTurn < 2) {
          p._stratagemDrawsThisTurn += 1;
          drawCard(G, pIdx, '奇謀詞綴');
          addLog(G, `📜 鍛造詞條【奇謀】觸發：${p.name} 額外抽 1 張牌！`);
        }
      }
    });
  }

  function shuffle(arr, G = null) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand(G) * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }


  function shuffleIntoDeck(p, card, G = null) {
    if (!p || !card) return;
    const pos = Math.floor(nextRand(G) * (p.deck.length + 1));
    p.deck.splice(pos, 0, card);
  }

  function checkBaierLiubeiBond(G, ownerIdx) {
    const p = G.players[ownerIdx];
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (!u || u.id !== 'shu_baier' || isUnitSilenced(u) || u.baierLiubeiBonded) continue;
      const adjLiubei = (s > 0 && p.board[s - 1] && p.board[s - 1].id === 'shu_liubei')
        || (s < BOARD_SIZE - 1 && p.board[s + 1] && p.board[s + 1].id === 'shu_liubei');
      if (adjLiubei) {
        u.baierLiubeiBonded = true;
        pushSkillAnim(G, ownerIdx, u, '護駕', '護衛劉備，白毦兵永久獲得 +0/+2！', 'buff');
        buffUnitStats(G, ownerIdx, s, 0, 2, '【白毦兵·護駕】');
      }
    }
  }

  function checkTaoyuanTrio(G, ownerIdx) {
    if (G.silent || !G.stats || !G.stats.players || !G.stats.players[ownerIdx]) return;
    const board = G.players[ownerIdx].board;
    const hasLB = board.some(u => u && u.id === 'shu_liubei');
    const hasGY = board.some(u => u && u.id === 'shu_guanyu');
    const hasZF = board.some(u => u && u.id === 'shu_zhangfei');
    if (hasLB && hasGY && hasZF) {
      G.stats.players[ownerIdx].taoyuanTrio = true;
    }
  }

  function createUnitFromCard(card, ownerIdx, slotIdx, playedOnTurn = 0) {
    return {
      uid: card.uid,
      instanceId: card.instanceId || null,
      id: card.id,
      name: card.name,
      faction: card.faction,
      rarity: card.rarity || 'N',
      cost: card.cost,
      baseCost: typeof card.baseCost === 'number' ? card.baseCost : card.cost,
      atkBonus: card.atkBonus || 0,
      hpBonus: card.hpBonus || 0,
      costDelta: card.costDelta || 0,
      baizhanKills: card.baizhanKills || 0,
      mods: Array.isArray(card.mods) ? card.mods.slice() : [],
      campaignMod: card.campaignMod || null,
      campaignModLabel: card.campaignModLabel || '',
      icon: card.icon,
      skillName: card.skillName || '',
      activeSkill: card.activeSkill ? Object.assign({}, card.activeSkill) : null,
      text: card.text,
      keywords: card.keywords.slice(),
      owner: ownerIdx,
      slot: slotIdx,
      atk: card.baseAtk,
      hp: card.baseHp,
      maxHp: card.baseHp,
      baseArmor: card.baseArmor,
      armor: card.baseArmor,
      isPrep: !card.keywords.includes('RUSH'),
      playedOnTurn,
      frozenNextTurn: false,
      attacksUsed: 0,
      activeUsedThisTurn: false,
      activeUsesTotal: 0,
      ganglieUsedThisTurn: false,
      silenced: false,
      qinglongEquipped: false,
      immuneMove: Boolean(card.immuneToDisplacement || card.noMove),
      immuneToDisplacement: Boolean(card.immuneToDisplacement || card.noMove),
      noMove: Boolean(card.noMove || card.immuneToDisplacement),
      bossImmunity: Boolean(card.bossImmunity),
      fortifyRetreat: Boolean(card.fortifyRetreat),
      directBodyLink: Boolean(card.directBodyLink),
      immuneToAtkBuff: Boolean(card.immuneToAtkBuff),
      cannotAttack: Boolean(card.cannotAttack),
      flankProtected: Boolean(card.flankProtected),
      immuneSingleTargetTactic: Boolean(card.immuneSingleTargetTactic),
      fortified: false,
      disguised: card.disguised ? Object.assign({}, card.disguised) : null,
      deathrattleHeroPiercingDmg: Number(card.deathrattleHeroPiercingDmg) || 0,
      bossRole: card.bossRole || null,
      effects: []
    };
  }

  function isUnitMoveImmune(u, G = null, ownerIdx = null, slotIdx = null) {
    if (!u) return false;
    if (u.noMove || u.immuneMove || u.immuneToDisplacement) return true;
    if (G && typeof ownerIdx === 'number' && typeof slotIdx === 'number') {
      const p = G.players && G.players[ownerIdx];
      if (p && p.floodedSlots && p.floodedSlots[slotIdx] > 0) return true;
    }
    return false;
  }

  function getBossImmunityDamage(G) {
    if (G && G.campaign && Number(G.campaign.stageNo) >= 8) return 10;
    return 8;
  }

  function tryBossImmunityBlock(G, ownerIdx, slotIdx, effectLabel = '特殊效果') {
    const p = G && G.players && G.players[ownerIdx];
    const u = p && p.board ? p.board[slotIdx] : null;
    if (!u || !u.bossImmunity) return false;
    const dmg = getBossImmunityDamage(G);
    pushVfx(G, `unit-${ownerIdx}-${slotIdx}`, `👑Boss免疫→${dmg}傷`, 'text-amber-300');
    addLog(G, `👑【Boss免疫】【${u.name}】免疫「${effectLabel}」，改為承受 ${dmg} 點固定傷害！`);
    dealDamageToUnit(G, ownerIdx, slotIdx, dmg, `【Boss免疫·${effectLabel}】`, { ignoreArmor: true, sourceOwner: 1 - ownerIdx });
    return true;
  }

  function findDirectBodyBoss(G) {
    const p1 = G && G.players && G.players[1];
    if (!p1 || !Array.isArray(p1.board)) return null;
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p1.board[s];
      if (u && u.directBodyLink) return { slot: s, unit: u };
    }
    return null;
  }

  function getEnemyMaxPlays(G) {
    if (!G || G.mode !== 'CAMPAIGN' || !G.campaign || !G.campaign.stageDef) return Infinity;
    const p1 = G.players && G.players[1];
    const eMode = (p1 && p1.enemyHandMode) || G.campaign.stageDef.enemyHandMode;
    if (eMode === 'intent_only') return 0;
    if (eMode === 'fodder_only') return 1;
    const sd = G.campaign.stageDef;
    const extra = (p1 && p1._extraPlaysThisTurn) ? p1._extraPlaysThisTurn : 0;
    if (typeof sd.enemyMaxPlaysLateTurn === 'number' && p1 && p1.turnsTaken >= sd.enemyMaxPlaysLateTurn && typeof sd.enemyMaxPlaysLate === 'number') {
      return sd.enemyMaxPlaysLate + extra;
    }
    if (typeof sd.enemyMaxPlaysPerTurn === 'number') return sd.enemyMaxPlaysPerTurn + extra;
    return Infinity;
  }

  function isUnitSilenced(unit) {
    if (!unit) return true;
    return Boolean(unit.silenced || unit.effects.some(e => e.type === 'temp_silence'));
  }

  // v3.4: 賈詡【完殺】改為登場指定驅散正向增益，移除舊版在場光環封鎖（保留函式介面以相容外部呼叫）
  function isWanshaBlocking() {
    return false;
  }

  function isWanshaActive(G) {
    return isWanshaBlocking(G, 0) || isWanshaBlocking(G, 1);
  }

  function isSlotBuffActive(p, slotIdx) {
    if (!p || slotIdx === null || slotIdx === undefined || slotIdx < 0 || slotIdx >= BOARD_SIZE) return false;
    if (!p.slotBuffs || !p.slotBuffs[slotIdx]) return false;
    if (p.zhonghuiSealedSlot === slotIdx) return false;
    if (p.slotDisabledTurns && p.slotDisabledTurns[slotIdx] > 0) return false;
    return true;
  }

  function hasEnemyScepterAura(G, ownerIdx) {
    if (!G || G.mode !== 'CAMPAIGN' || !G.campaignCache || G.campaignCache.bossPassiveId !== 'overtime_xinpi_caoyu') return false;
    if (ownerIdx !== 1) return false;
    return Boolean(G.players[1] && G.players[1].board.some(u => u && u.id === 'exp_enemy_scepter' && u.hp > 0));
  }

  function getUnitAtk(unit, G = null) {
    if (!unit) return 0;
    const blockBuffs = G ? isWanshaBlocking(G, unit.owner) : false;
    let total = unit.atk;
    let hasPoison = false;
    for (const eff of unit.effects) {
      if (eff.type === 'atk_buff') {
        if (eff.val > 0 && (blockBuffs || unit.immuneToAtkBuff)) continue;
        total += eff.val;
      } else if (eff.type === 'poison') {
        hasPoison = true;
      }
    }
    if (hasPoison) total -= 1;
    if (G && G.players && G.players[unit.owner]) {
      const ownerP = G.players[unit.owner];
      if (ownerP.zhonghuiSealedSlot === unit.slot && Array.isArray(unit.mods) && unit.mods[0] === 'sharp') {
        total -= 2;
      }
      if (G.mode === 'CAMPAIGN' && G.campaignCache) {
        const passId = G.campaignCache.bossPassiveId;
        if (passId === 'overtime_caorui' && G.bossPhase === 1 && G.activeDecreeBanner && G.activeDecreeBanner.id === 'edict_odd_weak' && unit.owner === 0) {
          if (unit.slot === 0 || unit.slot === 2 || unit.slot === 4) {
            total -= 2;
          }
        }
        if (passId === 'overtime_caocao_phantom' && (G.caocaoGuiSuiTurns || 0) > 0 && (unit.rarity === 'N' || unit.rarity === 'R')) {
          total += 2;
        }
        if (passId === 'overtime_zhuge_mirror' && G.bossPhase === 2 && typeof G.sevenStarLamps === 'number') {
          const extinguished = 5 - G.sevenStarLamps;
          if (extinguished >= 3 && extinguished <= 4) {
            total += 2;
          }
        }
      }
    }
    const clamped = Math.max(0, total);
    if (unit.effects && unit.effects.some(e => e.type === 'half_atk') && clamped > 0) {
      return Math.max(1, Math.floor(clamped / 2));
    }
    return clamped;
  }

  function getUnitMaxAttacks(unit) {
    if (!unit || isUnitSilenced(unit)) return 1;
    return (unit.keywords.includes('COMBO') || unit.effects.some(e => e.type === 'combo_buff')) ? 2 : 1;
  }

  function unitHasShroud(unit, G, ownerIdx, slotIdx) {
    if (!unit || isUnitSilenced(unit)) return false;
    const effSlot = typeof slotIdx === 'number' ? slotIdx : unit.slot;
    if (unit.id === 'qun_chendeng' && typeof effSlot === 'number' && (effSlot === 0 || effSlot === BOARD_SIZE - 1)) return true;
    return unit.keywords.includes('SHROUD') || Boolean(unit.liruBondedShroud) || unit.effects.some(e => e.type === 'shroud_buff');
  }

  function checkLiruDongzhuoBond(G, ownerIdx) {
    const p = G.players[ownerIdx];
    const hasDongzhuo = p.board.some(u => u && u.id === 'qun_dongzhuo' && !isUnitSilenced(u));
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (u && u.id === 'qun_liru' && !isUnitSilenced(u)) {
        u.liruBondedShroud = hasDongzhuo;
      }
    }
  }

  function getReserveFoodCap(G, pIdx) {
    const p = G.players[pIdx];
    const hasLiyan = p.board.some(u => u && u.id === 'shu_liyan' && !isUnitSilenced(u));
    const campBonus = (G.mode === 'CAMPAIGN' && G.campaignCache && pIdx === 0)
      ? (G.campaignCache.reserveFoodCapBonus || 0)
      : 0;
    return MAX_RESERVE_FOOD + (hasLiyan ? 1 : 0) + (p.reserveFoodCapBonus || 0) + campBonus;
  }

  function getEffectiveCardCost(G, pIdx, card, targetSlot = null) {
    let cost = card.cost;
    const p = G.players[pIdx];
    if (card.type === 'TACTIC' && !p.tacticPlayedThisTurn) {
      const hasMasu = p.board.some(u => u && u.id === 'shu_masu' && !isUnitSilenced(u));
      if (hasMasu && cost > 1) cost = Math.max(1, cost - 1);
      if (p.yueyingTacticDiscount) cost = Math.max(0, cost - 1);
      if (G.mode === 'CAMPAIGN' && G.campaignCache && pIdx === 0 && G.campaignCache.firstTacticDiscount > 0) {
        cost = Math.max(0, cost - G.campaignCache.firstTacticDiscount);
      }
    }
    // 輜重營（部署於此格武將糧草消耗 -1 / 超載 -2，最低 1；支援雙方與毀營禁用檢查）
    if (card.type === 'GENERAL' && targetSlot !== null && isSlotBuffActive(p, targetSlot)) {
      const sb = p.slotBuffs[targetSlot];
      if (sb.type === 'supply_depot' && cost > 1) {
        const reduction = sb.overloaded ? 2 : 1;
        cost = Math.max(1, cost - reduction);
      }
    }
    // 《木牛流馬·改》本回合手牌費用 -1（最低 1）
    if (p.handCostDiscountThisTurn > 0 && cost > 1) {
      cost = Math.max(1, cost - p.handCostDiscountThisTurn);
    }
    if (G.mode === 'CAMPAIGN' && G.campaignCache) {
      const passId = G.campaignCache.bossPassiveId;
      // 第 6 關郭淮奇襲險道：預警格部署費用 +1
      if (passId === 'expedition_guo_huai' && G.campaign && G.campaign.routeType === 'AMBUSH' && pIdx === 0 && card.type === 'GENERAL' && targetSlot !== null && Array.isArray(p.arrowRainSlots) && p.arrowRainSlots.includes(targetSlot)) {
        cost += 1;
      }
      // 第 7 關司馬懿一階段：玩家每回合第 4 張牌起費用 +1
      if (passId === 'expedition_sima_yi' && G.bossPhase === 1 && pIdx === 0 && (p.cardsPlayedThisTurn || 0) >= 3) {
        cost += 1;
      }
      // 舊版第 10 關司馬昭二階段：雙方全卡費用 -1
      if (passId === 'expedition_sima_zhao' && G.bossPhase === 2) {
        cost = Math.max(0, cost - 1);
      }
      // 方案 A 第 10 關曹叡：一階段聖旨計策 +1 費；二階段全場卡牌費用 -1（最低 1）
      if (passId === 'overtime_caorui') {
        if (G.bossPhase === 1 && G.activeDecreeBanner && G.activeDecreeBanner.id === 'edict_tactic_tax' && pIdx === 0 && card.type === 'TACTIC' && card.subType !== 'CURSE') {
          cost += 1;
        } else if (G.bossPhase === 2 && cost > 1) {
          cost = Math.max(1, cost - 1);
        }
      }
      // 方案 B 第 10 關孫權二階段：長江天險（3 號位）部署費用 +1
      if (card.type === 'GENERAL' && targetSlot !== null && p.chokeSlots && p.chokeSlots[targetSlot]) {
        cost += 1;
      }
      // 方案 C 第 9 關曹操《短歌行・招賢》：全場武將費用 -1（最低 1）
      if (passId === 'overtime_caocao_phantom' && (G.caocaoDuanGeTurns || 0) > 0 && card.type === 'GENERAL' && cost > 1) {
        cost = Math.max(1, cost - 1);
      }
      // 方案 C 第 10 關武侯鏡像二階段七星燈（1～2 盞熄滅：全場費用 -1，最低 1）
      if (passId === 'overtime_zhuge_mirror' && G.bossPhase === 2 && typeof G.sevenStarLamps === 'number') {
        const extinguished = 5 - G.sevenStarLamps;
        if (extinguished >= 1 && extinguished <= 2 && cost > 1) {
          cost = Math.max(1, cost - 1);
        }
      }
    }
    return cost;
  }

  function triggerGuzhengOnDiscard(G, pIdx) {
    const p = G.players[pIdx];
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (u && u.id === 'wu_zhangzhao' && !isUnitSilenced(u) && !u.guzhengUsedThisTurn) {
        u.guzhengUsedThisTurn = true;
        healHero(G, pIdx, 1, '【張昭·固政】');
        addReserveFood(G, pIdx, 1, '【張昭·固政】');
        break;
      }
    }
  }

  function triggerCaocaoWeiwu(G, pIdx) {
    const p = G.players[pIdx];
    const enemyIdx = 1 - pIdx;
    const enemy = G.players[enemyIdx];
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (u && u.id === 'wei_caocao' && !isUnitSilenced(u) && (u.weiwuCountThisTurn || 0) < 2) {
        u.weiwuCountThisTurn = (u.weiwuCountThisTurn || 0) + 1;
        let bestS = -1, bestA = -1;
        for (let k = 0; k < BOARD_SIZE; k++) {
          if (enemy.board[k] && getUnitAtk(enemy.board[k], G) > bestA) { bestA = getUnitAtk(enemy.board[k], G); bestS = k; }
        }
        if (bestS !== -1) {
          dealDamageToUnit(G, enemyIdx, bestS, 1, '【曹操·魏武】');
        } else {
          dealDamageToHero(G, enemyIdx, 1, '【曹操·魏武】');
        }
      }
    }
  }

  function triggerZhenjiQingcheng(G, pIdx) {
    const p = G.players[pIdx];
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (u && u.id === 'wei_zhenji' && !isUnitSilenced(u) && (u.qingchengCountThisTurn || 0) < 2) {
        const allySlots = [];
        for (let k = 0; k < BOARD_SIZE; k++) { if (p.board[k]) allySlots.push(k); }
        if (allySlots.length > 0) {
          u.qingchengCountThisTurn = (u.qingchengCountThisTurn || 0) + 1;
          const pick = allySlots[Math.floor(Math.random() * allySlots.length)];
          applyEffect(G, pIdx, pick, { type: 'armor_buff', val: 1, halfTurns: 2, label: '傾城+1甲', _fromQingcheng: true });
          pushVfx(G, `unit-${pIdx}-${pick}`, '🛡️+1甲(傾城)', 'text-sky-300');
          addLog(G, `🌙【甄姬·傾城】感應敵方減攻，使【${p.board[pick].name}】獲得 +1 臨時護甲！`);
        }
      }
    }
  }

  function triggerSunshangxiangXiaoji(G, pIdx, specificSlot = null) {
    const p = G.players[pIdx];
    for (let s = 0; s < BOARD_SIZE; s++) {
      if (specificSlot !== null && s !== specificSlot) continue;
      const u = p.board[s];
      if (u && u.id === 'wu_sunshangxiang' && !isUnitSilenced(u) && !u.xiaojiUsedThisTurn) {
        u.xiaojiUsedThisTurn = true;
        if (!isWanshaBlocking(G, pIdx)) {
          u.atk += 1;
          pushVfx(G, `unit-${pIdx}-${s}`, '+1攻(梟姬)', 'text-emerald-300');
          addLog(G, `🏹【孫尚香·梟姬】永久獲得 +1 攻擊力（目前 ${u.atk}）！`);
        }
      }
    }
  }

  function triggerWeiyanKuanggu(G, ownerIdx, slotIdx) {
    const u = G.players[ownerIdx].board[slotIdx];
    if (!u || u.id !== 'shu_weiyan' || isUnitSilenced(u) || u.hp <= 0) return;
    if (u.hp < u.maxHp) {
      healUnit(G, ownerIdx, slotIdx, 1, '【魏延·狂骨】');
    } else if (!u.kuangguAtkUsedThisTurn) {
      u.kuangguAtkUsedThisTurn = true;
      pushSkillAnim(G, ownerIdx, u, '狂骨', '滿血嗜戰！永久獲得 +1 攻擊力！', 'buff');
      buffUnitStats(G, ownerIdx, slotIdx, 1, 0, '【魏延·狂骨】');
    }
  }

  function triggerSimayiFanshi(G, actorIdx) {
    const oppIdx = 1 - actorIdx;
    const opp = G.players[oppIdx];
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = opp.board[s];
      if (u && u.id === 'wei_simayi' && !isUnitSilenced(u) && (u.activeUsesTotal || 0) === 0) {
        u.quanmou = Math.min(3, (u.quanmou || 0) + 1);
        dealDamageToHero(G, actorIdx, 1, '【司馬懿·反噬】');
      }
    }
  }

  function triggerJianyingOnCardPlay(G, pIdx) {
    const p = G.players[pIdx];
    p.cardsPlayedThisTurn = (p.cardsPlayedThisTurn || 0) + 1;
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (u && u.id === 'qun_jushou' && !isUnitSilenced(u)) {
        if (p.cardsPlayedThisTurn === 2) {
          drawCard(G, pIdx, '沮授·漸營');
          p.tempFood += 1;
        } else if (p.cardsPlayedThisTurn === 3) {
          for (let k = 0; k < BOARD_SIZE; k++) {
            if (p.board[k]) buffUnitStats(G, pIdx, k, 0, 1, '【沮授·漸營】');
          }
        }
      }
    }
  }

  function unitHasGuard(unit) {
    if (!unit || isUnitSilenced(unit)) return false;
    if (unit.effects.some(e => e.type === 'no_guard')) return false;
    return unit.keywords.includes('GUARD') || unit.effects.some(e => e.type === 'guard_buff');
  }

  function unitHasSnipe(unit) {
    if (!unit || isUnitSilenced(unit)) return false;
    return unit.keywords.includes('SNIPE') || unit.effects.some(e => e.type === 'snipe_buff');
  }

  function isProtectedByAdjacentGuard(board, slotIdx) {
    const unit = board[slotIdx];
    if (!unit || unitHasGuard(unit)) return false;
    const left = slotIdx > 0 ? board[slotIdx - 1] : null;
    const right = slotIdx < BOARD_SIZE - 1 ? board[slotIdx + 1] : null;
    return Boolean((left && unitHasGuard(left)) || (right && unitHasGuard(right)));
  }

  function canUnitAttack(unit, G = null) {
    return Boolean(unit && !unit.fortified && !unit.cannotAttack && !unit.isPrep && unit.attacksUsed < getUnitMaxAttacks(unit) && getUnitAtk(unit, G) > 0);
  }

  function canUseActiveSkill(G, pIdx, slotIdx) {
    if (!G || G.phase !== 'MAIN' || G.activePlayer !== pIdx || G.pendingPrompt) return false;
    const p = G.players[pIdx];
    const enemy = G.players[1 - pIdx];
    const u = p.board[slotIdx];
    if (!u || isUnitSilenced(u) || !u.activeSkill || u.activeUsedThisTurn) return false;
    if (u.effects.some(e => e.type === 'no_active')) return false;
    if (u.activeSkill.maxUses && (u.activeUsesTotal || 0) >= u.activeSkill.maxUses) return false;
    if (u.id === 'wu_sunquan') {
      return p.hand.length > 0 && p.deck.length > 0;
    }
    if (u.id === 'wei_simayi') {
      if ((u.quanmou || 0) < 2) return false;
    }
    if (u.id === 'wu_zhouyu') {
      if (!enemy.board.some(eu => eu !== null)) return false;
    }
    if (u.id === 'qun_zhangjiao') {
      if (!enemy.board.some(eu => eu !== null)) return false;
      const hasTurban = p.board.some(au => au && au.id === 'qun_yellow_turban');
      if (hasTurban) return getTotalFood(p, 'TACTIC') >= 1;
      return p.reserveFood >= 1 && (p.food + p.tempFood + (p.reserveFood - 1)) >= 1;
    }
    if (u.id === 'wei_dianwei') {
      if (!enemy.board.some(eu => eu !== null)) return false;
    }
    if (u.id === 'qun_dongzhuo') {
      const hasLiru = p.board.some(au => au && au.id === 'qun_liru' && !isUnitSilenced(au));
      const hpCost = hasLiru ? 1 : 2;
      if (p.hp <= hpCost) return false;
    }
    if (u.id === 'shu_pangtong' || u.id === 'wei_xunyu') {
      if (!enemy.board.some(eu => eu && !unitHasShroud(eu))) return false;
    }
    if (u.id === 'wei_zhenji') {
      if (!enemy.board.some(eu => eu !== null)) return false;
    }
    if (u.id === 'wu_sunshangxiang') {
      if (p.hand.length === 0) return false;
      const hasInjuredAlly = p.board.some((au, idx) => au && idx !== slotIdx && au.hp < au.maxHp);
      if (!hasInjuredAlly) return false;
    }
    if (u.id === 'wu_lusu') {
      if (p.hand.length === 0) return false;
    }
    if (u.id === 'qun_hetaihou') {
      const canDetonate = p.hp > 3 && enemy.board.some(eu => eu && eu.effects.some(e => e.type === 'poison'));
      const canPoison = p.hp > 1 && enemy.board.some(eu => eu && !unitHasShroud(eu) && !eu.effects.some(e => e.type === 'poison'));
      if (!canDetonate && !canPoison) return false;
    }
    if (u.id === 'shu_liushan') {
      if (u.attacksUsed > 0) return false;
      return p.board.some(au => au !== null);
    }
    if (u.id === 'wu_guyong') {
      if (p.hand.length === 0 || p.deck.length === 0) return false;
    }
    if (u.id === 'shu_zhaoyun') {
      if (isUnitMoveImmune(u, G, pIdx, slotIdx)) return false;
    }
    if (u.id === 'wei_caozhang') {
      if (u.attacksUsed > 0) return false;
    }
    if (u.id === 'wei_chengyu') {
      if (!enemy.board.some((eu, s) => eu && getUnitAtk(eu, G) <= 2 && !unitHasShroud(eu, G, 1 - pIdx, s))) return false;
    }
    if (u.id === 'shu_mizhu') {
      if (!p.board.some(au => au !== null)) return false;
    }
    if (u.id === 'wu_zhugeke') {
      if (p.hand.length === 0) return false;
    }
    if (u.id === 'qun_kuailiang') {
      if (p.hp > enemy.hp && !p.board.some(au => au !== null)) return false;
    }
    return getTotalFood(p, 'TACTIC') >= u.activeSkill.cost;
  }

  function createGameState({ mode = 'AI', p0Faction = 'SHU', p1Faction = 'WEI', firstPlayer = 0, p0Deck = null, p1Deck = null, aiDifficulty = null, campaignMeta = null, isTutorial = false }) {
    const initialRngSeed = (campaignMeta && campaignMeta.battleSeed) ? ((campaignMeta.battleSeed >>> 0) || 1) : null;
    const tmpSeedHolder = initialRngSeed !== null ? { rngState: initialRngSeed } : null;

    const p0Instances = (campaignMeta && Array.isArray(campaignMeta.deckInstances)) ? campaignMeta.deckInstances : null;
    const rawP0 = p0Deck || getDeckForFaction(p0Faction);
    const p0Mods = (campaignMeta && Array.isArray(campaignMeta.deckMods)) ? campaignMeta.deckMods : [];
    const d0 = shuffle(
      p0Instances
        ? p0Instances.map(entry => createCardInstance(entry))
        : rawP0.map((cid, idx) => applyCampaignForgeMod(createCardInstance(cid), p0Mods[idx] || null)),
      tmpSeedHolder
    );
    const p1Instances = (campaignMeta && Array.isArray(campaignMeta.p1DeckInstances)) ? campaignMeta.p1DeckInstances : null;
    const d1 = shuffle(
      p1Instances
        ? p1Instances.map(entry => createCardInstance(entry))
        : (p1Deck || getDeckForFaction(p1Faction)).map(cid => createCardInstance(cid)),
      tmpSeedHolder
    );

    const p0SlotBuffs = (campaignMeta && Array.isArray(campaignMeta.slotBuffs))
      ? campaignMeta.slotBuffs.map(sb => (sb ? Object.assign({}, sb) : null))
      : Array(BOARD_SIZE).fill(null);
    const p1SlotBuffs = (campaignMeta && Array.isArray(campaignMeta.enemySlotBuffs))
      ? campaignMeta.enemySlotBuffs.map(sb => (sb ? Object.assign({}, sb) : null))
      : Array(BOARD_SIZE).fill(null);

    const players = [
      {
        idx: 0,
        name: mode === 'AI' ? '我方主公' : mode === 'ONLINE' ? '房主（玩家一）' : '玩家一',
        isAI: false,
        faction: p0Faction,
        hp: INITIAL_HP,
        maxHp: INITIAL_HP,
        heroArmor: 0,
        foodCap: MAX_FOOD_CAP,
        maxFood: 0,
        food: 0,
        tempFood: 0,
        reserveFood: 0,
        nextTurnFoodPenalty: 0,
        pofuEndTurnDamage: 0,
        handCostDiscountThisTurn: 0,
        cardsPlayedThisTurn: 0,
        foodSpentThisTurn: 0,
        lastTurnFoodSpent: 0,
        caocaoBetrayTarget: null,
        killsThisTurn: 0,
        unitsKilledTotal: 0,
        nonCurseTacticsPlayed: 0,
        flankOccupiedTurns: 0,
        _zaiqiUsedInstances: {},
        _torchUsedThisMatch: false,
        slotBuffs: p0SlotBuffs,
        slotDisabledTurns: Array(BOARD_SIZE).fill(0),
        floodedSlots: Array(BOARD_SIZE).fill(0),
        flameSlots: Array(BOARD_SIZE).fill(false),
        chokeSlots: Array(BOARD_SIZE).fill(false),
        barricades: Array(BOARD_SIZE).fill(0),
        pendingDelayedBlock: 0,
        pendingBurnTargetSlot: null,
        enemyCommandTentSlot: null,
        arrowRainSlots: [],
        sevenStarSlots: Array(BOARD_SIZE).fill(false),
        zhonghuiSealedSlot: null,
        deck: d0,
        hand: [],
        graveyard: [],
        board: Array(BOARD_SIZE).fill(null),
        mulliganDone: false,
        turnsTaken: 0,
        defenseLineTriggered: false,
        defenseLinePending: false,
        playedHistory: []
      },
      {
        idx: 1,
        name: mode === 'AI' ? '敵軍 AI' : mode === 'ONLINE' ? '客軍（玩家二）' : '玩家二',
        isAI: mode === 'AI',
        faction: p1Faction,
        hp: INITIAL_HP,
        maxHp: INITIAL_HP,
        heroArmor: 0,
        foodCap: MAX_FOOD_CAP,
        maxFood: 0,
        food: 0,
        tempFood: 0,
        reserveFood: 0,
        nextTurnFoodPenalty: 0,
        pofuEndTurnDamage: 0,
        handCostDiscountThisTurn: 0,
        cardsPlayedThisTurn: 0,
        foodSpentThisTurn: 0,
        lastTurnFoodSpent: 0,
        enemyHandMode: null,
        retreatedBoss: null,
        killsThisTurn: 0,
        unitsKilledTotal: 0,
        nonCurseTacticsPlayed: 0,
        flankOccupiedTurns: 0,
        _zaiqiUsedInstances: {},
        _torchUsedThisMatch: false,
        slotBuffs: p1SlotBuffs,
        slotDisabledTurns: Array(BOARD_SIZE).fill(0),
        floodedSlots: Array(BOARD_SIZE).fill(0),
        flameSlots: Array(BOARD_SIZE).fill(false),
        chokeSlots: Array(BOARD_SIZE).fill(false),
        barricades: Array(BOARD_SIZE).fill(0),
        pendingDelayedBlock: 0,
        pendingBurnTargetSlot: null,
        enemyCommandTentSlot: null,
        arrowRainSlots: [],
        sevenStarSlots: Array(BOARD_SIZE).fill(false),
        zhonghuiSealedSlot: null,
        deck: d1,
        hand: [],
        graveyard: [],
        board: Array(BOARD_SIZE).fill(null),
        mulliganDone: false,
        turnsTaken: 0,
        defenseLineTriggered: false,
        defenseLinePending: false,
        playedHistory: []
      }
    ];

    const secondPlayer = 1 - firstPlayer;
    const effectiveMode = campaignMeta ? 'CAMPAIGN' : mode;
    const tutorialFlag = Boolean(isTutorial);
    const stageDef = (campaignMeta && campaignMeta.stageDef) ? campaignMeta.stageDef : null;
    const eMode = (stageDef && stageDef.enemyHandMode) ? stageDef.enemyHandMode : null;
    if (campaignMeta) {
      players[0].hp = campaignMeta.playerHp || INITIAL_HP;
      players[0].maxHp = campaignMeta.playerMaxHp || INITIAL_HP;
      players[1].name = campaignMeta.bossName || '北伐守將';
      players[1].isAI = true;
      players[1].hp = campaignMeta.bossHp || INITIAL_HP;
      players[1].maxHp = campaignMeta.bossHp || INITIAL_HP;
      players[1].enemyHandMode = eMode;
      if (eMode === 'intent_only') {
        players[1].deck = [];
        players[1].hand = [];
        players[1].foodCap = 0;
        players[1].maxFood = 0;
        players[1].food = 0;
      } else if (stageDef && typeof stageDef.enemyFoodCap === 'number') {
        players[1].foodCap = stageDef.enemyFoodCap;
      }
    } else {
      const hp1v1 = typeof INITIAL_HP_1V1 === 'number' ? INITIAL_HP_1V1 : 25;
      players[0].hp = hp1v1;
      players[0].maxHp = hp1v1;
      players[1].hp = hp1v1;
      players[1].maxHp = hp1v1;
    }

    for (let i = 0; i < 3; i++) {
      if (players[firstPlayer].deck.length > 0) {
        const c = players[firstPlayer].deck.pop();
        if (c) players[firstPlayer].hand.push(c);
      }
    }
    const secondInitialDraws = (secondPlayer === 1 && eMode === 'intent_only') ? 0 : ((secondPlayer === 1 && eMode === 'fodder_only') ? 3 : 4);
    for (let i = 0; i < secondInitialDraws; i++) {
      if (players[secondPlayer].deck.length > 0) {
        const c = players[secondPlayer].deck.pop();
        if (c) players[secondPlayer].hand.push(c);
      }
    }

    const state = {
      mode: effectiveMode,
      aiDifficulty,
      rngState: tmpSeedHolder ? tmpSeedHolder.rngState : null,
      campaign: campaignMeta || null,
      campaignCache: (campaignMeta && campaignMeta.campaignCache) ? campaignMeta.campaignCache : null,
      overtimeRouteId: (campaignMeta && campaignMeta.overtimeRouteId) ? campaignMeta.overtimeRouteId : null,
      directBodyLink: Boolean(stageDef && stageDef.directBodyLink),
      bossPhase: 1,
      activeDecreeBanner: null,
      caocaoAuraIndex: 0,
      caocaoDuanGeTurns: 0,
      caocaoGuiSuiTurns: 0,
      starfallCountdown: null,
      sevenStarLamps: null,
      slotSwapRemainingTurns: null,
      _damagedGuanyuThisTurn: false,
      _caocaoBorrowCountThisTurn: 0,
      effectQueue: [],
      enemyIntent: null,
      baizhanDelta: {},
      combatMetrics: {
        lastCardType: null,
        maxSimultaneousAllies: 0,
        plagueAutoExhaustedCount: 0,
        burnTriggeredCount: 0,
        slotSwappedOccurred: false
      },
      _achEventEmitted: false,
      silent: false,
      firstPlayer,
      secondPlayer,
      activePlayer: firstPlayer,
      turnNumber: 0,
      phase: 'MULLIGAN',
      mulliganActor: firstPlayer,
      players,
      winner: null,
      winReason: '',
      log: [
        `【開局】${players[firstPlayer].name}（${FACTIONS[players[firstPlayer].faction].title}）取得先手（初始 3 張）；${players[secondPlayer].name}（${FACTIONS[players[secondPlayer].faction].title}）為後手（初始 4 張）。`
      ],
      consecutiveNoActionEmptyDeckTurns: 0,
      actedThisTurn: false,
      firstGeneralPlayed: false,
      zhoutaiBquUsed: [0, 0],
      lingtongSizhanUsed: [false, false],
      zhonghuiZiliUsed: [false, false],
      pendingPrompt: null,
      turnTimer: {
        enabled: (effectiveMode === 'HOTSEAT' || effectiveMode === 'LOCAL' || effectiveMode === 'ONLINE') && !tutorialFlag,
        baseTurnMs: 20000,
        extraBankMs: [60000, 60000],
        turnStartedAt: null,
        pausedAt: null
      },
      vfxEvents: [],
      animEvents: []
    };
    if (global.Sanguo && global.Sanguo.Stats) {global.Sanguo.Stats.initMatchStats(state);}
    if (state.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
      global.Sanguo.ExpeditionStages.runStageHook(state, 'onBattleStart', {});
    } else if (state.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.Campaign) {
      global.Sanguo.Campaign.runHook(state, 'onBattleStart', {});
    }
    return state;
  }

  function addLog(G, msg) {
    if (G.silent) return;
    G.log.push(msg);
    if (G.log.length > 250) G.log.shift();
  }

  function pushVfx(G, targetKey, text, colorClass) {
    if (G.silent) return;
    G.vfxEvents.push({ targetKey, text, colorClass, id: nextUid++ });
  }

  function pushAnim(G, evt) {
    if (G.silent) return;
    G.animEvents.push(Object.assign({ id: nextUid++ }, evt));
  }

  function pushSkillAnim(G, ownerIdx, unit, skillName, desc, fxType = 'skill') {
    if (G.silent) return;
    pushAnim(G, {
      kind: 'skill',
      owner: ownerIdx,
      ownerName: G.players[ownerIdx].name,
      unitName: unit.name,
      icon: unit.icon,
      faction: unit.faction,
      slot: unit.slot,
      skillName,
      desc,
      fxType
    });
  }

  function getTotalFood(p, cardType = 'GENERAL') {
    if (cardType === 'TACTIC') {
      return p.food + p.tempFood + (p.reserveFood || 0);
    }
    return p.food + p.tempFood;
  }

  function spendFood(p, cost, cardType = 'GENERAL') {
    if (cost > 0) p.foodSpentThisTurn = (p.foodSpentThisTurn || 0) + cost;
    let rem = cost;
    const usedTemp = Math.min(p.tempFood, rem);
    p.tempFood -= usedTemp;
    rem -= usedTemp;
    if (rem > 0 && cardType === 'TACTIC' && p.reserveFood > 0) {
      const usedRes = Math.min(p.reserveFood, rem);
      p.reserveFood -= usedRes;
      rem -= usedRes;
    }
    if (rem > 0) {
      p.food -= rem;
    }
  }

  function addReserveFood(G, pIdx, amt, sourceLabel = '') {
    if (amt <= 0) return 0;
    const p = G.players[pIdx];
    const cap = getReserveFoodCap(G, pIdx);
    const before = p.reserveFood;
    p.reserveFood = Math.min(cap, p.reserveFood + amt);
    const gained = p.reserveFood - before;
    if (gained > 0) {
      pushVfx(G, `hero-${pIdx}`, `+${gained} 糧倉`, 'text-amber-300');
      addLog(G, `${sourceLabel}${p.name} 糧倉存入 ${gained} 點糧草（目前 ${p.reserveFood}/${cap}）。`);
    }
    return gained;
  }

  function buffUnitStats(G, ownerIdx, slotIdx, atkDelta, hpDelta, sourceLabel = '') {
    const u = G.players[ownerIdx].board[slotIdx];
    if (!u || u.fortified) return false;
    if (u.immuneToAtkBuff && atkDelta > 0) atkDelta = 0;
    if (hasEnemyScepterAura(G, ownerIdx) && (atkDelta < 0 || hpDelta < 0)) {
      addLog(G, `👑【天子節杖】護佑，【${u.name}】免疫負面減益！`);
      return false;
    }
    if (isWanshaBlocking(G, ownerIdx) && (atkDelta > 0 || hpDelta > 0)) {
      addLog(G, `☠️【賈詡·完殺】生效，阻止了對【${u.name}】的增益效果！`);
      pushVfx(G, `unit-${ownerIdx}-${slotIdx}`, '完殺無效', 'text-purple-300');
      return false;
    }
    u.atk = Math.max(0, u.atk + atkDelta);
    u.maxHp = Math.max(1, u.maxHp + hpDelta);
    u.hp = Math.max(1, u.hp + hpDelta);
    if ((atkDelta > 0 || hpDelta > 0) && u.id === 'wu_sunshangxiang' && !isUnitSilenced(u)) {
      triggerSunshangxiangXiaoji(G, ownerIdx, slotIdx);
    }
    pushVfx(G, `unit-${ownerIdx}-${slotIdx}`, `${atkDelta >= 0 ? '+' : ''}${atkDelta}/${hpDelta >= 0 ? '+' : ''}${hpDelta}`, 'text-emerald-300');
    pushAnim(G, { kind: 'fx', fxType: 'buff', owner: ownerIdx, slot: slotIdx });
    if (sourceLabel) addLog(G, `${sourceLabel}使【${u.name}】獲得 ${atkDelta >= 0 ? '+' : ''}${atkDelta}/${hpDelta >= 0 ? '+' : ''}${hpDelta}。`);
    return true;
  }

  function applyEffect(G, ownerIdx, slotIdx, eff) {
    const u = G.players[ownerIdx].board[slotIdx];
    if (!u || u.fortified) return false;
    if (u.immuneToAtkBuff && eff.type === 'atk_buff' && eff.val > 0) return false;
    const isNegativeEffect =
      eff.type === 'burn' ||
      eff.type === 'poison' ||
      eff.type === 'temp_silence' ||
      eff.type === 'chained' ||
      eff.type === 'no_active' ||
      eff.type === 'no_guard' ||
      eff.type === 'half_atk' ||
      (eff.type === 'atk_buff' && eff.val < 0);
    if (hasEnemyScepterAura(G, ownerIdx) && isNegativeEffect) {
      addLog(G, `👑【天子節杖】在場，【${u.name}】免疫負面狀態【${eff.label || eff.type}】！`);
      pushVfx(G, `unit-${ownerIdx}-${slotIdx}`, '👑免疫負面', 'text-amber-300');
      return false;
    }
    const isPositiveBuff =
      (eff.type === 'atk_buff' && eff.val > 0) ||
      eff.type === 'armor_buff' ||
      eff.type === 'guard_buff' ||
      eff.type === 'snipe_buff' ||
      eff.type === 'combo_buff' ||
      eff.type === 'shroud_buff' ||
      eff.type === 'pierce_buff';
    if (isWanshaBlocking(G, ownerIdx) && isPositiveBuff) {
      addLog(G, `☠️【賈詡·完殺】生效，阻止了對【${u.name}】的增益狀態！`);
      pushVfx(G, `unit-${ownerIdx}-${slotIdx}`, '完殺無效', 'text-purple-300');
      return false;
    }
    // 統一處理大回合制：非 DoT 狀態支援 halfTurns（1大回合 = 2半回合）
    const normalized = Object.assign({}, eff);
    if (normalized.type !== 'burn' && normalized.type !== 'poison') {
      if (typeof normalized.halfTurns !== 'number') {
        normalized.halfTurns = (normalized.turns || 1) * 2;
      }
      normalized.turns = Math.max(1, Math.ceil(normalized.halfTurns / 2));
    }
    if (normalized.type === 'poison') {
      if (u.effects.some(e => e.type === 'poison')) {
        return false; // 中毒不能疊加
      }
    }
    if (normalized.type === 'half_atk') {
      const existingHalf = u.effects.find(e => e.type === 'half_atk');
      if (existingHalf) {
        existingHalf.halfTurns = Math.max(existingHalf.halfTurns || 0, normalized.halfTurns);
        existingHalf.turns = Math.max(1, Math.ceil(existingHalf.halfTurns / 2));
        return true;
      }
    }
    u.effects.push(normalized);
    if (normalized.type === 'armor_buff') u.armor += normalized.val;
    if (normalized.type === 'burn') pushAnim(G, { kind: 'fx', fxType: 'burn', owner: ownerIdx, slot: slotIdx });
    if (normalized.type === 'poison') {
      pushAnim(G, { kind: 'fx', fxType: 'poison', owner: ownerIdx, slot: slotIdx });
      triggerZhenjiQingcheng(G, 1 - ownerIdx);
    }
    if (normalized.type === 'atk_buff' && normalized.val < 0 && !normalized._noWeiwu) {
      triggerCaocaoWeiwu(G, 1 - ownerIdx);
      triggerZhenjiQingcheng(G, 1 - ownerIdx);
    }
    const isPosBuff = (normalized.type === 'atk_buff' && normalized.val > 0)
      || (normalized.type === 'armor_buff' && normalized.val > 0)
      || ['guard_buff', 'snipe_buff', 'combo_buff', 'pierce_buff', 'rush_buff', 'shroud_buff'].includes(normalized.type);
    if (isPosBuff && u.id === 'wu_sunshangxiang' && !isUnitSilenced(u) && !normalized._noXiaoji) {
      triggerSunshangxiangXiaoji(G, ownerIdx, slotIdx);
    }
    return true;
  }

  function silenceUnit(G, targetOwner, targetSlot, sourceLabel = '') {
    const u = G.players[targetOwner].board[targetSlot];
    if (!u || u.fortified) return;
    if (hasEnemyScepterAura(G, targetOwner)) {
      addLog(G, `👑【天子節杖】在場，【${u.name}】免疫沉默效果！`);
      pushVfx(G, `unit-${targetOwner}-${targetSlot}`, '👑免疫沉默', 'text-amber-300');
      return;
    }
    u.silenced = true;
    u.keywords = [];
    u.activeSkill = null;
    u.baseArmor = 0;
    u.armor = 0;
    u.effects = u.effects.filter(e => e.type === 'burn' || e.type === 'poison' || (e.type === 'atk_buff' && e.val < 0));
    pushVfx(G, `unit-${targetOwner}-${targetSlot}`, '🔇失去技能', 'text-slate-300');
    pushAnim(G, { kind: 'fx', fxType: 'silence', owner: targetOwner, slot: targetSlot });
    addLog(G, `${sourceLabel}使【${u.name}】失去所有技能與關鍵字！`);
  }

  function pushToDiscardPile(G, pIdx, card, category = 'DISCARD', reasonLabel = '棄置') {
    if (!G || !G.players || !G.players[pIdx] || !card) return;
    card.discardCategory = category;
    card.discardReason = reasonLabel;
    card.discardTurn = G.turnNumber || 1;
    card.discardRound = Math.max(1, Math.ceil((G.turnNumber || 1) / 2));
    G.players[pIdx].graveyard.push(card);
  }

  function triggerCurseOnDraw(G, pIdx, card) {
    if (!card || !card.curseHooks || !card.curseHooks.onDraw) return;
    const p = G.players[pIdx];
    const enemyIdx = 1 - pIdx;
    const enemy = G.players[enemyIdx];
    const hook = card.curseHooks.onDraw;

    if (hook === 'morale_shaken') {
      if (p.food > 0) p.food = Math.max(0, p.food - 1);
      else p.nextTurnFoodPenalty = (p.nextTurnFoodPenalty || 0) + 1;
      [0, 4].forEach(s => {
        if (p.board[s]) {
          applyEffect(G, pIdx, s, { type: 'atk_buff', val: -1, halfTurns: 1, label: '動搖-1攻' });
          pushVfx(G, `unit-${pIdx}-${s}`, '💔-1攻', 'text-purple-300');
        }
      });
      pushVfx(G, `hero-${pIdx}`, '💔軍心動搖 -1糧', 'text-purple-300');
      addLog(G, `💔 詛咒【軍心動搖】抽到立即觸發：${p.name} 本回合可用糧草 -1，兩翼武將本回合 -1 攻！`);
    }
  }

  function triggerCurseInHandAtEndTurn(G, pIdx) {
    const p = G.players[pIdx];
    const enemyIdx = 1 - pIdx;
    const enemy = G.players[enemyIdx];
    const remainingHand = [];

    for (const card of p.hand) {
      if (card._skipEndTurnThisTurn) {
        card._skipEndTurnThisTurn = false;
        remainingHand.push(card);
        continue;
      }
      const hook = card.curseHooks && card.curseHooks.onTurnEndInHand;
      if (!hook) {
        remainingHand.push(card);
        continue;
      }

      if (hook === 'supply_cut') {
        const emptySlots = [];
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (!p.board[s] && !(p.barricades && p.barricades[s] > 0)) emptySlots.push(s);
        }
        if (emptySlots.length > 0) {
          const pick = emptySlots[Math.floor(nextRand(G) * emptySlots.length)];
          p.barricades[pick] = Math.max(p.barricades[pick] || 0, 1);
          pushVfx(G, `unit-${pIdx}-${pick}`, '🚧路障封鎖', 'text-amber-400');
          addLog(G, `🚧 詛咒【糧道被截】滯留手牌觸發：封鎖己方 ${SLOT_NAMES[pick]} 1 回合！`);
        } else {
          addLog(G, `🚧 詛咒【糧道被截】滯留手牌，但己方 5 格皆滿，封鎖無效！`);
        }
        remainingHand.push(card);
      } else if (hook === 'spy_letter') {
        const targetEnemy = enemy.board[2];
        if (targetEnemy && targetEnemy.fortified) {
          addLog(G, `✉️ 詛咒【內奸密信】滯留手牌，但敵方 3 號位正處【固守】狀態，暫停增益！`);
        } else if (targetEnemy) {
          const atkGain = (targetEnemy.immuneToAtkBuff || targetEnemy.cannotAttack) ? 0 : 2;
          buffUnitStats(G, enemyIdx, 2, atkGain, 2, '【內奸密信】');
          pushVfx(G, `unit-${enemyIdx}-${2}`, `✉️+${atkGain}/+2`, 'text-purple-300');
          addLog(G, `✉️ 詛咒【內奸密信】滯留手牌觸發：敵方 3 號位【${targetEnemy.name}】獲得 +${atkGain}/+2！`);
        } else {
          healHero(G, enemyIdx, 3, '【內奸密信】');
          addLog(G, `✉️ 詛咒【內奸密信】滯留手牌觸發：敵方 3 號位空置，敵方主將回復 3 血！`);
        }
        remainingHand.push(card);
      } else if (hook === 'camp_plague') {
        const midSlots = [1, 2, 3].filter(s => Boolean(p.board[s]));
        if (midSlots.length === 0) {
          if (pIdx === 0 && G.combatMetrics) {
            G.combatMetrics.plagueAutoExhaustedCount = (G.combatMetrics.plagueAutoExhaustedCount || 0) + 1;
          }
          pushVfx(G, `hero-${pIdx}`, '☣️疫病消散', 'text-emerald-300');
          addLog(G, `☣️ 詛咒【營中疫病】檢查己方中路三格皆空，自動安全消散並消耗！`);
        } else {
          for (const s of midSlots) {
            dealDamageToUnit(G, pIdx, s, 1, '【營中疫病】', { ignoreArmor: true, isDot: true, selfDamage: true });
          }
          addLog(G, `☣️ 詛咒【營中疫病】滯留手牌觸發：對中路 ${midSlots.length} 名友軍造成 1 點穿甲傷害！`);
          remainingHand.push(card);
        }
      } else {
        remainingHand.push(card);
      }
    }
    p.hand = remainingHand;
  }

  function drawCard(G, pIdx, reason = '') {
    const p = G.players[pIdx];
    if (p.deck.length === 0) {
      addLog(G, `${p.name} 試圖抽牌${reason ? '（' + reason + '）' : ''}，但牌庫已耗盡！`);
      return null;
    }
    const card = p.deck.pop();
    if (p.hand.length >= 12) {
      pushToDiscardPile(G, pIdx, card, 'DISCARD', '爆牌棄置');
      addLog(G, `【爆牌】${p.name} 手牌過滿，抽到的【${card.name}】直接進入墓地！`);
      return null;
    }
    p.hand.push(card);
    addLog(G, `${p.name} 抽了 1 張牌${reason ? '（' + reason + '）' : ''}。`);
    triggerCurseOnDraw(G, pIdx, card);
    return card;
  }

  function addCardToHand(G, pIdx, cardInstance) {
    const p = G.players[pIdx];
    if (p.hand.length >= 12) {
      pushToDiscardPile(G, pIdx, cardInstance, 'DISCARD', '爆牌棄置');
      return false;
    }
    p.hand.push(cardInstance);
    return true;
  }

  function discardRandomCard(G, pIdx, sourceLabel = '') {
    const p = G.players[pIdx];
    if (p.hand.length === 0) return null;
    const idx = Math.floor(nextRand(G) * p.hand.length);
    const [card] = p.hand.splice(idx, 1);
    const cleanSrc = sourceLabel ? sourceLabel.replace(/[【】]/g, '') : '';
    pushToDiscardPile(G, pIdx, card, 'DISCARD', cleanSrc ? `${cleanSrc}棄牌` : '隨機棄置');
    pushVfx(G, `hero-${pIdx}`, `棄【${card.name}】`, 'text-rose-300');
    addLog(G, `${sourceLabel}${p.name} 隨機棄置了【${card.name}】！`);
    triggerGuzhengOnDiscard(G, pIdx);
    return card;
  }

  function performMulligan(G, pIdx, selectedUids) {
    const p = G.players[pIdx];
    if (p.mulliganDone) return;
    const swapSet = new Set(selectedUids);
    const toKeep = [];
    const toSwap = [];
    for (const c of p.hand) {
      if (swapSet.has(c.uid)) toSwap.push(c);
      else toKeep.push(c);
    }
    if (toSwap.length > 0) {
      p.deck.push(...toSwap);
      p.deck = shuffle(p.deck, G);
      for (let i = 0; i < toSwap.length; i++) {
        toKeep.push(p.deck.pop());
      }
      p.hand = toKeep;
      addLog(G, `${p.name} 完成了起手調度，更換了 ${toSwap.length} 張手牌。`);
    } else {
      addLog(G, `${p.name} 保留了全部初始手牌。`);
    }
    p.mulliganDone = true;

    if (!G.players[1 - pIdx].mulliganDone) {
      G.mulliganActor = 1 - pIdx;
    } else {
      G.phase = 'MAIN';
      startTurn(G, G.firstPlayer);
    }
  }

  function startTurn(G, pIdx) {
    if (G.phase === 'GAMEOVER') return;
    G.activePlayer = pIdx;
    G.turnNumber += 1;
    G.actedThisTurn = false;
    G.pendingPrompt = null;
    G._bossPhaseGateImmuneThisTurn = false;
    G._phaseGateTriggeredNow = false;
    const p = G.players[pIdx];
    p.turnsTaken += 1;
    p.cardsPlayedThisTurn = 0;
    p._extraPlaysThisTurn = 0;
    p.foodSpentThisTurn = 0;
    p.killsThisTurn = 0;
    p.handCostDiscountThisTurn = 0;
    p._stratagemDrawsThisTurn = 0;
    p._enterTempArmorCount = 0;
    p._sishiArmorUsedThisTurn = false;
    p.tacticPlayedThisTurn = false;
    p.yueyingTacticDiscount = false;
    if (pIdx === 0) {
      G._damagedGuanyuThisTurn = false;
      G._caocaoBorrowCountThisTurn = 0;
    }

    // 雙軌手牌制糧草曲線
    const pFoodCap = typeof p.foodCap === 'number' ? p.foodCap : MAX_FOOD_CAP;
    if (global.Sanguo && global.Sanguo.Stats) { global.Sanguo.Stats.onTurnStart(G, pIdx); }
    const isCampaignEnemy = (G.mode === 'CAMPAIGN' && pIdx === 1);
    const enemyStageDef = (G.campaign && G.campaign.stageDef) ? G.campaign.stageDef : null;
    if (isCampaignEnemy && p.enemyHandMode === 'intent_only') {
      p.maxFood = 0;
      p.food = 0;
    } else if (isCampaignEnemy && enemyStageDef && typeof enemyStageDef.enemyStartFood === 'number') {
      if (p.turnsTaken === 1) {
        p.maxFood = Math.min(pFoodCap, enemyStageDef.enemyStartFood);
      } else if (p.maxFood < pFoodCap) {
        p.maxFood = Math.min(pFoodCap, p.maxFood + 1);
      }
    } else {
      // v3.8 food curve: 1->2->3->4->5->5->6->6->7->7->8 (T1-T5 +1 each turn; T6+ +1 on odd turns T7, T9, T11...)
      const shouldGrow = p.turnsTaken <= 5 || (p.turnsTaken % 2 === 1);
      if (shouldGrow && p.maxFood < pFoodCap) {
        p.maxFood = Math.min(pFoodCap, p.maxFood + 1);
      }
    }
    const penalty = p.nextTurnFoodPenalty || 0;
    p.nextTurnFoodPenalty = 0;
    p.food = Math.max(0, p.maxFood - penalty);
    p.tempFood = 0;
    if (G.mode === 'CAMPAIGN' && G.campaignCache && pIdx === 0 && p._carryFoodNextTurn > 0) {
      p.tempFood += p._carryFoodNextTurn;
      addLog(G, `🐂 軍印【木牛流馬印】保留上回合 ${p._carryFoodNextTurn} 點糧草！`);
      p._carryFoodNextTurn = 0;
    }
    if (penalty > 0) {
      pushVfx(G, `hero-${pIdx}`, `-${penalty} 本回糧草`, 'text-rose-300');
      addLog(G, `🧱【堅壁清野】生效！${p.name} 本回合糧草收入 -${penalty}（實得 ${p.food}/${p.maxFood}）。`);
    }

    // 重置雙方場上「每回合限一次」狀態（如夏侯惇剛烈）
    for (let owner = 0; owner < 2; owner++) {
      for (let s = 0; s < BOARD_SIZE; s++) {
        const u = G.players[owner].board[s];
        if (u) {
          u.ganglieUsedThisTurn = false; u.jizhiUsedThisTurn = false; u.qingchengCountThisTurn = 0; u.xiaojiUsedThisTurn = false; u.kuangguAtkUsedThisTurn = false; u.ziwuHeroBonusThisTurn = false;
          u.longyinUsedThisTurn = false;
          u.lubuExtraUsedThisTurn = false;
          u.guzhengUsedThisTurn = false;
          u.weiwuCountThisTurn = 0;
          u.baierSkillReducedThisTurn = false;
          u.jinfanDrawUsedThisTurn = false;
          u._wushuangUsedThisTurn = false;
        }
      }
    }

    const wanshaBlocked = isWanshaBlocking(G, pIdx);
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (!u) continue;
      if (u.frozenNextTurn) {
        u.isPrep = true;
        u.frozenNextTurn = false;
        addLog(G, `🕊️【緩兵】${p.name} 的【${u.name}】本回合無法攻擊！`);
      } else {
        u.isPrep = false;
      }
      u.attacksUsed = 0;
      u.activeUsedThisTurn = false;
      let bonusArmor = 0;
      if (!wanshaBlocked) {
        for (const eff of u.effects) {
          if (eff.type === 'armor_buff') bonusArmor += eff.val;
        }
      }
      if (p.floodedSlots && p.floodedSlots[s] > 0) {
        u.armor = 0;
      } else {
        u.armor = u.baseArmor + bonusArmor;
      }
    }

    const roundNum = Math.ceil(G.turnNumber / 2);
    const handCap = getHandLimit(p.hp, G.mode);
    addLog(G, `——— 第 ${roundNum} 大回合｜${p.name} 回合開始（糧草 ${p.food}/${p.maxFood}｜糧倉 ${p.reserveFood}/${getReserveFoodCap(G, pIdx)}｜手牌上限 ${handCap}） ———`);
    if (G.turnTimer && G.turnTimer.enabled) {
      G.turnTimer.turnStartedAt = Date.now();
      G.turnTimer.pausedAt = null;
    }

    if (pIdx === 0) recordAllyBoardPeak(G);
    if (G.mode === 'CAMPAIGN' && pIdx === 1 && p.enemyHandMode === 'intent_only') {
      // intent_only 關閉敵方手牌與抽牌經濟
    } else if (pIdx === G.firstPlayer && p.turnsTaken === 1) {
      addLog(G, `【先手規則】${p.name} 第一回合不抽牌。`);
    } else {
      drawCard(G, pIdx, '抽牌階段');
    }

    // 北伐保底：《絕境死士》— 第 1～10 關全程生效，當玩家牌庫與手牌皆為 0 時，每回合開始生成 1 張
    if (G.mode === 'CAMPAIGN' && G.campaign && (G.campaign.isOvertime || G.campaign.mode === 'EXPEDITION') && pIdx === 0 && p.deck.length === 0 && p.hand.length === 0) {
      const desperate = createCardInstance('exp_token_desperate');
      if (desperate) {
        p.hand.push(desperate);
        pushVfx(G, `hero-0`, '⚔️絕境死士', 'text-amber-300');
        addLog(G, `⚔️【北伐保底】牌庫與手牌耗盡，回合初自動生成 1 張《絕境死士》（1糧 2/2 消耗）！`);
      }
    }

    // v3.4: 國力防線補償（國力首次跌至 ≤20 後，於下個己方回合開始時額外抽 1 張牌並獲得 +1 臨時糧草）
    if (p.defenseLinePending) {
      p.defenseLinePending = false;
      p.tempFood += 1;
      drawCard(G, pIdx, '國力防線補償');
      pushVfx(G, `hero-${pIdx}`, '🛡️防線+1牌+1糧', 'text-amber-300');
      addLog(G, `🛡️【國力防線補償】${p.name} 觸發防線支援，額外抽 1 張牌並獲得 +1 臨時糧草！`);
      if (G.mode === 'CAMPAIGN' && G.campaignCache && pIdx === 0 && G.campaignCache.defenseLineAtk > 0) {
        for (let s = 0; s < BOARD_SIZE; s++) {
          const u = p.board[s];
          if (u) {
            applyEffect(G, 0, s, { type: 'atk_buff', val: G.campaignCache.defenseLineAtk, halfTurns: 2, label: '背水+2攻' });
            if (G.campaignCache.defenseLineArmor > 0) {
              applyEffect(G, 0, s, { type: 'armor_buff', val: G.campaignCache.defenseLineArmor, halfTurns: 2, label: '背水+1甲' });
              u.armor += G.campaignCache.defenseLineArmor;
            }
          }
        }
        addLog(G, `⚔️ 軍印【背水死士印】觸發：我方全體武將 +${G.campaignCache.defenseLineAtk} 攻、+${G.campaignCache.defenseLineArmor} 臨時護甲！`);
      }
    }

    // v4.0 Phase 2 & 新版北伐：軍印、陣地與 Boss 天命回合開始觸發
    if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
      global.Sanguo.ExpeditionStages.runStageHook(G, 'onTurnStart', { pIdx });
    }
    if (G.mode === 'CAMPAIGN' && G.campaignCache) {
      const cc = G.campaignCache;
      if (pIdx === 0 && p.turnsTaken === 1) {
        if (cc.dualFactionStartDraw > 0) {
          const facs = new Set([...p.hand, ...p.deck].map(c => c.faction).filter(f => f && f !== 'NEU'));
          if (facs.size >= 2) {
            drawCard(G, 0, '傳國玉璽');
            addLog(G, `👑 軍印【傳國玉璽（殘印）】多勢力聯軍生效，開局額外抽 1 張牌！`);
          }
        }
        if (cc.startPoisonLeft) {
          const enemyLeft = G.players[1].board.find(u => u !== null);
          if (enemyLeft) {
            enemyLeft.effects.push({ type: 'poison', val: 1, turns: 2, label: '中毒' });
            addLog(G, `☠️ 軍印【鴆羽毒囊印】使敵方【${enemyLeft.name}】陷入中毒！`);
          } else {
            G._pendingStartPoisonLeft = true;
          }
        }
      }
      if (pIdx === 1) {
        if (cc.bossPassiveId === 'luanwu_yuwei' && p.turnsTaken === 2) {
          const p0Left = G.players[0].board.find(u => u !== null);
          if (p0Left) {
            p0Left.effects.push({ type: 'poison', val: 1, turns: 2, label: '中毒' });
            addLog(G, `☠️ Boss 天命【亂武餘威】使我方【${p0Left.name}】陷入中毒！`);
          }
        } else if (cc.bossPassiveId === 'chibi_dongfeng' && p.turnsTaken === 3) {
          const lianhuanId = CARD_DB['wu_lianhuan'] ? 'wu_lianhuan' : (CARD_DB['wu_huogong'] ? 'wu_huogong' : null);
          if (lianhuanId) {
            p.hand.push(createCardInstance(lianhuanId));
            addLog(G, `🔥 Boss 天命【赤壁東風】將【${CARD_DB[lianhuanId].name}】置入敵軍手牌！`);
          }
        } else if (cc.bossPassiveId === 'fangtian_huaji') {
          if (p.turnsTaken === 4) {
            const lubuIdx = p.deck.findIndex(c => c.id === 'qun_lubu');
            if (lubuIdx !== -1) {
              const [lubuCard] = p.deck.splice(lubuIdx, 1);
              p.hand.push(lubuCard);
              addLog(G, `🔱 Boss 天命【方天畫戟】呂布已親臨敵軍手牌！`);
            }
          }
          if (p.turnsTaken % 3 === 0) {
            for (let s = 0; s < BOARD_SIZE; s++) {
              if (p.board[s]) {
                applyEffect(G, 1, s, { type: 'atk_buff', val: 1, halfTurns: 1, label: '畫戟+1攻' });
                applyEffect(G, 1, s, { type: 'next_attack_pierce', halfTurns: 1, label: '畫戟貫穿' });
              }
            }
            addLog(G, `🔱 Boss 天命【方天畫戟】敵軍全體本回合 +1 攻且首攻貫穿！`);
          }
        }
      }
    }

    // v3.2: 取消後手急行軍，保留後手多 1 張初始手牌 + 第 1 回合正常抽牌

    checkVictory(G);
  }

  function getValidAttackTargets(G, attackerOwner, attackerSlot) {
    const attacker = G.players[attackerOwner].board[attackerSlot];
    if (!canUnitAttack(attacker, G)) return { slots: [], canHitHero: false };

    const enemyIdx = 1 - attackerOwner;
    const enemy = G.players[enemyIdx];
    const hasSnipe = unitHasSnipe(attacker);
    const isDengaiDeployTurn = attacker.id === 'wei_dengai' && attacker.playedOnTurn === G.turnNumber;
    const canBypassToHero = !isUnitSilenced(attacker) && attacker.id === 'wei_dengai' && !isDengaiDeployTurn;

    const aliveSlots = [];
    const targetableSlots = [];
    for (let s = 0; s < BOARD_SIZE; s++) {
      const eu = enemy.board[s];
      if (!eu || eu.fortified) continue;
      if (eu.flankProtected && (enemy.board[1] || enemy.board[3])) continue;
      aliveSlots.push(s);
      if (hasSnipe || !isProtectedByAdjacentGuard(enemy.board, s)) {
        targetableSlots.push(s);
      }
    }
    if (aliveSlots.length > 0) {
      return {
        slots: targetableSlots.length > 0 ? targetableSlots : aliveSlots,
        canHitHero: canBypassToHero
      };
    }
    // 若場上僅剩固守中司馬懿等不可攻擊單位，也不可直接打空場國力嗎？
    // 注意：若敵方仍有固守單位在場（例如固守司馬懿在3號位但場上無其他活體敵軍），玩家應可直擊主將！
    return { slots: [], canHitHero: !isDengaiDeployTurn };
  }

  function getValidTacticTargets(G, ownerIdx, card) {
    const enemyIdx = 1 - ownerIdx;
    // 方案 C 第 10 關武侯鏡像：AI 執行簡化版寶物無須選目標
    if (ownerIdx === 1 && G.mode === 'CAMPAIGN' && G.campaignCache && G.campaignCache.bossPassiveId === 'overtime_zhuge_mirror' && card.isTreasure) {
      return { type: 'none', slots: [] };
    }
    if (card.target === 'enemy_general') {
      const slots = [];
      for (let s = 0; s < BOARD_SIZE; s++) {
        const eu = G.players[enemyIdx].board[s];
        if (!eu || eu.fortified || eu.immuneSingleTargetTactic) continue;
        if (unitHasShroud(eu)) continue;
        slots.push(s);
      }
      return { type: 'enemy_general', slots };
    }
    if (card.target === 'enemy_adjacent_pair') {
      const slots = [];
      for (let s = 0; s < BOARD_SIZE - 1; s++) {
        const left = G.players[enemyIdx].board[s];
        const right = G.players[enemyIdx].board[s + 1];
        if (!left || !right || left.fortified || right.fortified || left.immuneSingleTargetTactic || right.immuneSingleTargetTactic) continue;
        if ((!isUnitSilenced(left) && left.keywords.includes('SHROUD')) ||
            (!isUnitSilenced(right) && right.keywords.includes('SHROUD'))) continue;
        slots.push(s); // 代表 (s, s+1) 這一對相鄰敵將
      }
      return { type: 'enemy_adjacent_pair', slots };
    }
    if (card.target === 'ally_general') {
      const slots = [];
      for (let s = 0; s < BOARD_SIZE; s++) {
        const au = G.players[ownerIdx].board[s];
        if (!au || au.fortified) continue;
        if (unitHasShroud(au)) continue;
        slots.push(s);
      }
      return { type: 'ally_general', slots };
    }
    if (card.target === 'ally_slot') {
      return { type: 'ally_slot', slots: [0, 1, 2, 3, 4] };
    }
    return { type: 'none', slots: [] };
  }

  function isBlockedByCaocaoXieTianzi() {
    return false;
  }

  function canPlayCard(G, pIdx, card) {
    if (G.phase !== 'MAIN' || G.activePlayer !== pIdx || G.pendingPrompt) return false;
    const p = G.players[pIdx];
    if (G.mode === 'CAMPAIGN' && pIdx === 1) {
      if (p.enemyHandMode === 'intent_only') return false;
      const maxPlays = getEnemyMaxPlays(G);
      if ((p.cardsPlayedThisTurn || 0) >= maxPlays) return false;
    }
    if (card.type === 'GENERAL') {
      const budget = getTotalFood(p, 'GENERAL');
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (p.board[s] !== null) continue;
        if (p.barricades && p.barricades[s] > 0) continue;
        if (p.floodedSlots && p.floodedSlots[s] > 0) continue;
        if (budget >= getEffectiveCardCost(G, pIdx, card, s)) return true;
      }
      return false;
    }
    if (card.type === 'TACTIC') {
      if (isBlockedByCaocaoXieTianzi(G, card)) return false;
      if (getTotalFood(p, 'TACTIC') < getEffectiveCardCost(G, pIdx, card)) return false;
      const isMirrorAI = (pIdx === 1 && G.mode === 'CAMPAIGN' && G.campaignCache && G.campaignCache.bossPassiveId === 'overtime_zhuge_mirror' && card.isTreasure);
      if (card.requireCenterAlly && !isMirrorAI && !p.board[2]) return false;
      if (card.id === 'exp_token_torch' && p._torchUsedThisMatch) return false;
      const t = getValidTacticTargets(G, pIdx, card);
      if (t.type !== 'none' && t.slots.length === 0) return false;
      return true;
    }
    return false;
  }

  function resolveDamageSourceFromLabel(sourceLabel) {    if (!sourceLabel) return {};
    const m = sourceLabel.match(/【([^·】]+)/);
    if (!m) return {};
    const rawName = m[1].trim();
    const card = Object.values(CARD_DB).find(c => c && c.name === rawName);
    if (!card) return {};
    return card.type === 'GENERAL' ? { unit: card } : { card };
  }

  function dispelPositiveBuffs(eu) {
    const baseDef = CARD_DB[eu.id];
    eu.effects = eu.effects.filter(eff => !(
      (eff.type === 'atk_buff' && eff.val > 0) ||
      (eff.type === 'armor_buff' && eff.val > 0) ||
      eff.type === 'guard_buff'
    ));
    if (baseDef && typeof baseDef.atk === 'number' && eu.atk > baseDef.atk) {
      eu.atk = baseDef.atk;
    }
    if (baseDef && !(baseDef.keywords || []).includes('GUARD')) {
      eu.keywords = eu.keywords.filter(kw => kw !== 'GUARD');
    }
    eu.armor = Math.min(eu.armor, eu.baseArmor);
  }

  function dealDamageToUnit(G, targetOwner, targetSlot, baseDmg, sourceLabel = '', opts = {}) {
    const unit = G.players[targetOwner].board[targetSlot];
    if (!unit || unit.fortified || baseDmg <= 0) return { actualHpLoss: 0, killed: false, totalDmg: 0, shieldBroken: false };
    // 孫權二階段【長江天險】：3 號位免疫水火傷
    if (opts.isWaterFire && targetOwner === 0 && G.players[0].chokeSlots && G.players[0].chokeSlots[targetSlot]) {
      pushVfx(G, `unit-${targetOwner}-${targetSlot}`, '🛡️長江天險免疫', 'text-sky-300');
      addLog(G, `🌊【長江天險】護佑，${SLOT_NAMES[targetSlot]} 的【${unit.name}】免疫水火傷害！`);
      return { actualHpLoss: 0, killed: false, totalDmg: 0, shieldBroken: false };
    }

    // v3.2: 只有普通攻擊傷害才能以護甲抵銷（謀略／技能／灼燒皆無視護甲，unless allowArmorBlock）
    const isNormalAttack = Boolean(opts.isNormalAttack);
    const ignoreArmor = Boolean(opts.ignoreArmor) || (!isNormalAttack && !opts.allowArmorBlock);
    const isChainedBefore = unit.effects.some(e => e.type === 'chained');
    let totalDmg = baseDmg;
    // 武侯鏡像 R2【空城疑兵】：陣地格武將本回合首次受傷減半
    if (unit.kongchengHalfDmgThisTurn && totalDmg > 0) {
      unit.kongchengHalfDmgThisTurn = false;
      totalDmg = Math.floor(totalDmg / 2);
      pushVfx(G, `unit-${targetOwner}-${targetSlot}`, '🏯空城減半', 'text-sky-300');
      if (totalDmg <= 0) {
        addLog(G, `🏯【空城疑兵】使【${unit.name}】本次受傷減半為 0！`);
        return { actualHpLoss: 0, killed: false, totalDmg: 0, shieldBroken: false };
      }
    }

    // v3.8 呂布【無謀】：受到謀略牌造成的傷害 +1
    if (G._resolvingTactic && !isNormalAttack && !opts.isDot && unit.id === 'qun_lubu' && !isUnitSilenced(unit)) {
      totalDmg += 1;
      pushVfx(G, `unit-${targetOwner}-${targetSlot}`, '💥無謀+1傷', 'text-rose-400');
      addLog(G, `💥【呂布·無謀】受到謀略牌傷害額外 +1（總計 ${totalDmg} 點）！`);
    }

    // v3.3 諸葛瑾【緩釋】：在場時，我方其他武將受到的謀略牌與技能傷害 -1（最低 1）
    if (!isNormalAttack && !opts.isDot && totalDmg > 1) {
      const hasHuanshi = G.players[targetOwner].board.some((u, idx) => u && idx !== targetSlot && u.id === 'wu_zhugejin' && !isUnitSilenced(u));
      if (hasHuanshi) totalDmg = Math.max(1, totalDmg - 1);
    }

    // v3.6 白毦兵【護駕】：相鄰蜀將每回合首次受到的技能／謀略傷害 -1
    if (!isNormalAttack && !opts.isDot && totalDmg > 0 && unit.faction === 'SHU' && !unit.baierSkillReducedThisTurn) {
      const board = G.players[targetOwner].board;
      const hasAdjBaier = (targetSlot > 0 && board[targetSlot - 1] && board[targetSlot - 1].id === 'shu_baier' && !isUnitSilenced(board[targetSlot - 1]))
        || (targetSlot < BOARD_SIZE - 1 && board[targetSlot + 1] && board[targetSlot + 1].id === 'shu_baier' && !isUnitSilenced(board[targetSlot + 1]));
      if (hasAdjBaier) {
        unit.baierSkillReducedThisTurn = true;
        totalDmg = Math.max(0, totalDmg - 1);
        pushVfx(G, `unit-${targetOwner}-${targetSlot}`, '🛡️護駕-1', 'text-amber-300');
        addLog(G, `🛡️【白毦兵·護駕】替【${unit.name}】抵消 1 點技能／謀略傷害！`);
      }
    }

    // v3.3 小喬【天香】：受到普通攻擊傷害時，傷害 -1（最低 0），對敵最高攻施加灼燒（2回合），場上有周瑜抽 1 牌
    let xiaoqiaoTriggered = false;
    if (isNormalAttack && unit.id === 'wu_xiaoqiao' && !isUnitSilenced(unit) && totalDmg > 0) {
      totalDmg = Math.max(0, totalDmg - 1);
      xiaoqiaoTriggered = true;
    }
    if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
      totalDmg = global.Sanguo.ExpeditionStages.modifyCombatDamage(G, {
        dmg: totalDmg,
        targetType: 'UNIT',
        targetOwner,
        targetSlot,
        attackerOwner: typeof opts.attackerOwner === 'number' ? opts.attackerOwner : opts.sourceOwner,
        attackerSlot: opts.attackerSlot
      });
    }
    if (!isUnitSilenced(unit) && Array.isArray(unit.keywords) && unit.keywords.includes('DEFLECT') && totalDmg > 5 && !opts.isDot && !opts.selfDamage) {
      const beforeDeflect = totalDmg;
      totalDmg = 5 + Math.floor((totalDmg - 5) / 2);
      pushVfx(G, `unit-${targetOwner}-${targetSlot}`, `🌀卸力 ${beforeDeflect}→${totalDmg}`, 'text-sky-300');
      addLog(G, `🌀【卸力】【${unit.name}】卸去重擊，傷害由 ${beforeDeflect} 降為 ${totalDmg}！`);
    }
    const isFlooded = Boolean(G.players[targetOwner].floodedSlots && G.players[targetOwner].floodedSlots[targetSlot] > 0);
    if (isFlooded) unit.armor = 0;
    const armorBefore = unit.armor;
    const blocked = ignoreArmor ? 0 : Math.min(unit.armor, totalDmg);
    unit.armor -= blocked;
    const shieldBroken = armorBefore > 0 && unit.armor === 0 && !ignoreArmor;
    const hpLoss = totalDmg - blocked;
    unit.hp -= hpLoss;
    if (targetOwner === 1 && unit.bossRole === 'guanyu' && hpLoss > 0) {
      G._damagedGuanyuThisTurn = true;
    }
    if (targetOwner === 1 && unit.directBodyLink) {
      G.players[1].hp = Math.max(0, unit.hp);
      if (G.mode === 'CAMPAIGN' && unit.hp > 0 && global.Sanguo && global.Sanguo.ExpeditionStages) {
        global.Sanguo.ExpeditionStages.checkBossPhaseTransition(G);
      }
    }
    if (unit.id === 'exp_enemy_decoy' && unit.hp <= 0) {
      unit.disguised = null;
    }

    // v3.2 周泰【不屈】：生命值不會低於 1（每場遊戲最多觸發 2 次）
    const bquCount = Number(G.zhoutaiBquUsed[targetOwner]) || 0;
    if (unit.id === 'wu_zhoutai' && !isUnitSilenced(unit) && unit.hp <= 0 && bquCount < 2) {
      G.zhoutaiBquUsed[targetOwner] = bquCount + 1;
      unit.hp = 1;
      pushSkillAnim(G, targetOwner, unit, '不屈', `以死相護，生命值鎖定於 1！（${bquCount + 1}/2）`, 'unyielding');
      pushVfx(G, `unit-${targetOwner}-${targetSlot}`, `🔥不屈 ${bquCount + 1}/2`, 'text-amber-300');
      addLog(G, `🔥 觸發【周泰·不屈】（第 ${bquCount + 1}/2 次）！周泰免於陣亡，生命值鎖定為 1！`);
    }

    // v3.1 凌統【死戰】：首次受到致命傷害時，保留 1 點生命並獲得 +1 攻擊力（每場遊戲一次）
    if (unit.id === 'wu_lingtong' && !isUnitSilenced(unit) && unit.hp <= 0 && !G.lingtongSizhanUsed[targetOwner]) {
      G.lingtongSizhanUsed[targetOwner] = true;
      unit.hp = 1;
      if (!isWanshaBlocking(G, targetOwner)) {
        unit.atk += 1;
      }
      pushSkillAnim(G, targetOwner, unit, '死戰', '絕境死戰！保留 1 點生命並獲得 +1 攻擊力！', 'unyielding');
      pushVfx(G, `unit-${targetOwner}-${targetSlot}`, '🌊死戰 1HP +1攻', 'text-amber-300');
      addLog(G, `🌊 觸發【凌統·死戰】！凌統保留 1 點生命並獲得 +1 攻擊力（目前 ${unit.atk}）！`);
    }

    if (global.Sanguo && global.Sanguo.Stats && !G.silent) {
      if (blocked > 0) global.Sanguo.Stats.recordBlock(G, targetOwner, unit, blocked);
      const isSelfDmg = Boolean(opts.selfDamage) || (!isNormalAttack && (sourceLabel.includes('苦肉') || sourceLabel.includes('自損')));
      if (!isSelfDmg && hpLoss > 0) {
        const srcOwner = typeof opts.sourceOwner === 'number' ? opts.sourceOwner : (1 - targetOwner);
        const parsed = opts.sourceUnit ? { unit: opts.sourceUnit } : resolveDamageSourceFromLabel(sourceLabel);
        global.Sanguo.Stats.recordDamage(G, srcOwner, targetOwner, hpLoss, {
          unit: parsed.unit,
          card: parsed.card,
          targetType: 'UNIT',
          isSkill: !isNormalAttack,
          killed: unit.hp <= 0,
          isBurn: Boolean(opts.isDot) || sourceLabel.includes('灼燒') || sourceLabel.includes('火')
        });
      }
    }

    const key = `unit-${targetOwner}-${targetSlot}`;
    if (ignoreArmor && armorBefore > 0) {
      pushVfx(G, key, `-${hpLoss} (破甲!)`, 'text-amber-300');
      pushAnim(G, { kind: 'fx', fxType: 'pierce', owner: targetOwner, slot: targetSlot });
    } else if (blocked > 0 && hpLoss === 0) {
      pushVfx(G, key, `🛡️格擋 ${blocked}`, 'text-sky-300');
      pushAnim(G, { kind: 'fx', fxType: 'shield', owner: targetOwner, slot: targetSlot });
    } else if (blocked > 0) {
      pushVfx(G, key, `-${hpLoss} (🛡️-${blocked})`, 'text-rose-400');
      if (shieldBroken) pushAnim(G, { kind: 'fx', fxType: 'shield_break', owner: targetOwner, slot: targetSlot });
    } else {
      pushVfx(G, key, `-${hpLoss}`, 'text-rose-400');
    }

    const armorNote = ignoreArmor && armorBefore > 0 ? '（破甲無視護甲）' : (blocked > 0 ? `，護甲抵擋 ${blocked}` : '');
    addLog(G, `${sourceLabel}對 ${G.players[targetOwner].name} 的【${unit.name}】造成 ${totalDmg} 點傷害${armorNote}（剩餘生命 ${Math.max(0, unit.hp)}）。`);

    // v3.1 夏侯惇【剛烈】：每當受到傷害後，本回合攻擊力 +2（每回合限 1 次）
    if (unit.id === 'wei_xiahoudun' && !isUnitSilenced(unit) && hpLoss > 0 && unit.hp > 0 && !unit.ganglieUsedThisTurn) {
      unit.ganglieUsedThisTurn = true;
      if (applyEffect(G, targetOwner, targetSlot, { type: 'atk_buff', val: 2, halfTurns: 1, label: '剛烈+2攻' })) {
        pushSkillAnim(G, targetOwner, unit, '剛烈', '受創不屈，本回合攻擊力 +2！', 'buff');
        pushVfx(G, key, '+2攻(剛烈)', 'text-amber-300');
        addLog(G, `👁️【夏侯惇·剛烈】受到傷害，本回合攻擊力 +2！`);
      }
    }

    if (xiaoqiaoTriggered) {
      const oppIdx = 1 - targetOwner;
      const opp = G.players[oppIdx];
      let bestS = -1, bestA = -1;
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (opp.board[s] && getUnitAtk(opp.board[s], G) > bestA) { bestA = getUnitAtk(opp.board[s], G); bestS = s; }
      }
      if (bestS !== -1) applyEffect(G, oppIdx, bestS, { type: 'burn', val: 1, turns: 2, label: '灼燒' });
      if (G.players[targetOwner].board.some(u => u && u.id === 'wu_zhouyu' && !isUnitSilenced(u))) {
        drawCard(G, targetOwner, '小喬·天香');
      }
    }

    // v3.3 于禁【節潰】：生命值 ≤ 2 時，永久失去護甲且攻擊力 -1（最低為 0）
    if (unit.id === 'wei_yujin' && !isUnitSilenced(unit) && !unit.jiekuiTriggered && unit.hp > 0 && unit.hp <= 1) {
      unit.jiekuiTriggered = true;
      unit.baseArmor = 0;
      unit.armor = 0;
      unit.atk = Math.max(0, unit.atk - 1);
    }

    // v3.8 龐統【連環】鐵索濺射：受傷時左右相鄰敵將同步承受 1 點傷害
    if (isChainedBefore && hpLoss > 0 && !opts.isChainSplash) {
      const board = G.players[targetOwner].board;
      for (const adj of [targetSlot - 1, targetSlot + 1]) {
        if (adj >= 0 && adj < BOARD_SIZE && board[adj] && board[adj].hp > 0) {
          pushVfx(G, `unit-${targetOwner}-${adj}`, '⛓️連環-1', 'text-orange-300');
          dealDamageToUnit(G, targetOwner, adj, 1, '【龐統·連環濺射】', { isChainSplash: true, sourceOwner: 1 - targetOwner });
        }
      }
    }

    return { actualHpLoss: hpLoss, killed: unit.hp <= 0, totalDmg, shieldBroken };
  }

  function dealDamageToHero(G, targetOwner, dmg, sourceLabel = '', opts = {}) {
    if (dmg <= 0) return;
    const p = G.players[targetOwner];
    if (targetOwner === 1 && G.mode === 'CAMPAIGN' && G._bossPhaseGateImmuneThisTurn) {
      pushVfx(G, 'hero-1', '🛡️轉階段鎖血', 'text-amber-300');
      addLog(G, `🔒【鎖血護體】${p.name} 本回合已強制轉階段，免疫後續國力傷害！`);
      return;
    }
    if (targetOwner === 1 && G.directBodyLink) {
      const direct = findDirectBodyBoss(G);
      if (direct) {
        dealDamageToUnit(G, 1, direct.slot, dmg, sourceLabel, {
          isNormalAttack: Boolean(opts.isNormalAttack),
          ignoreArmor: Boolean(opts.ignoreArmor || opts.piercingHeroArmor || !opts.isNormalAttack),
          sourceOwner: opts.sourceOwner,
          sourceUnit: opts.sourceUnit,
          attackerOwner: opts.attackerOwner,
          attackerSlot: opts.attackerSlot
        });
        p.hp = Math.max(0, direct.unit.hp);
        cleanupDeadUnits(G);
        if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
          global.Sanguo.ExpeditionStages.checkBossPhaseTransition(G);
          global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
        }
        return;
      }
    }
    let remaining = dmg;
    let absorbed = 0;
    if (!opts.selfDamage && !opts.piercingHeroArmor && p.heroArmor > 0) {
      absorbed = Math.min(p.heroArmor, remaining);
      p.heroArmor -= absorbed;
      remaining -= absorbed;
      if (absorbed > 0) {
        pushVfx(G, `hero-${targetOwner}`, `🛡️-${absorbed} 護甲`, 'text-sky-300');
      }
    }
    if (remaining <= 0) {
      addLog(G, `${sourceLabel}被 ${p.name} 的主將護甲完全格擋（剩餘護甲 ${p.heroArmor}）。`);
      return;
    }
    if (targetOwner === 1 && G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages && typeof global.Sanguo.ExpeditionStages.getPhaseGateThreshold === 'function') {
      const gateHp = global.Sanguo.ExpeditionStages.getPhaseGateThreshold(G);
      if (typeof gateHp === 'number' && gateHp > 0 && p.hp > gateHp && (p.hp - remaining) <= gateHp) {
        remaining = p.hp - gateHp;
        G._bossPhaseGateImmuneThisTurn = true;
        G._phaseGateTriggeredNow = true;
        pushVfx(G, 'hero-1', '🔒鎖血轉階段！', 'text-amber-300');
        addLog(G, `🔒【強制鎖血】${p.name} 國力鎖定於 ${gateHp}，溢出傷害歸零並立刻觸發二階段轉身！`);
      }
    }
    p.hp -= remaining;
    pushVfx(G, `hero-${targetOwner}`, `-${remaining} 國力`, 'text-red-400');
    addLog(G, `${sourceLabel}對 ${p.name} 國力造成 ${remaining} 點傷害${absorbed > 0 ? `（護甲抵擋 ${absorbed}）` : ''}（剩餘國力 ${p.hp}）。`);
    if (global.Sanguo && global.Sanguo.Stats && !G.silent) {
      const isSelfHeroDmg = Boolean(opts.selfDamage) || (targetOwner === G.activePlayer && (sourceLabel.includes('董卓') || sourceLabel.includes('袁術') || sourceLabel.includes('黃蓋') || sourceLabel.includes('破釜') || sourceLabel.includes('李嚴') || sourceLabel.includes('疲勞')));
      if (!isSelfHeroDmg) {
        const srcOwner = typeof opts.sourceOwner === 'number' ? opts.sourceOwner : (1 - targetOwner);
        const parsed = opts.sourceUnit ? { unit: opts.sourceUnit } : resolveDamageSourceFromLabel(sourceLabel);
        global.Sanguo.Stats.recordDamage(G, srcOwner, targetOwner, remaining, {
          unit: parsed.unit,
          card: parsed.card,
          targetType: 'HERO',
          isSkill: !sourceLabel.includes('直擊')
        });
      }
      global.Sanguo.Stats.recordHpChange(G);
    }
    const defaultDefLine = G.mode === 'CAMPAIGN'
      ? (typeof DEFENSE_LINE_CAMPAIGN === 'number' ? DEFENSE_LINE_CAMPAIGN : 20)
      : (typeof DEFENSE_LINE_1V1 === 'number' ? DEFENSE_LINE_1V1 : 15);
    const defThreshold = (G.mode === 'CAMPAIGN' && G.campaignCache && targetOwner === 0)
      ? (G.campaignCache.defenseLineThreshold || defaultDefLine)
      : defaultDefLine;
    if (p.hp > 0 && p.hp <= defThreshold && !p.defenseLineTriggered) {
      p.defenseLineTriggered = true;
      p.defenseLinePending = true;
      if (global.Sanguo && global.Sanguo.Stats && !G.silent) global.Sanguo.Stats.recordDefenseLine(G, targetOwner);
      pushVfx(G, `hero-${targetOwner}`, '🛡️觸發國力防線', 'text-amber-300');
      addLog(G, `🛡️【國力防線】${p.name} 國力首次跌至 ≤${defThreshold}，下個己方回合開始時將額外抽 1 張牌並獲得 +1 臨時糧草！`);
    }
    if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
      global.Sanguo.ExpeditionStages.checkBossPhaseTransition(G);
      global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
    }
  }

  function healHero(G, targetOwner, amt, sourceLabel = '') {
    if (amt <= 0) return;
    if (targetOwner === 1 && G.directBodyLink) {
      const direct = findDirectBodyBoss(G);
      if (direct) {
        healUnit(G, 1, direct.slot, amt, sourceLabel);
        G.players[1].hp = Math.min(G.players[1].maxHp, direct.unit.hp);
        return;
      }
    }
    const p = G.players[targetOwner];
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amt);
    const healed = p.hp - before;
    if (healed > 0) {
      if (global.Sanguo && global.Sanguo.Stats && !G.silent) {
        const parsed = resolveDamageSourceFromLabel(sourceLabel);
        if (parsed.unit) global.Sanguo.Stats.recordHeal(G, targetOwner, parsed.unit, healed);
        global.Sanguo.Stats.recordHpChange(G);
      }
      pushVfx(G, `hero-${targetOwner}`, `+${healed} 國力`, 'text-emerald-400');
      addLog(G, `${sourceLabel}使 ${p.name} 回復 ${healed} 點國力（目前 ${p.hp}）。`);
    }
  }

  function healUnit(G, targetOwner, targetSlot, amt, sourceLabel = '') {
    const u = G.players[targetOwner].board[targetSlot];
    if (!u || amt <= 0) return;
    const before = u.hp;
    u.hp = Math.min(u.maxHp, u.hp + amt);
    if (targetOwner === 1 && u.directBodyLink) {
      G.players[1].hp = Math.min(G.players[1].maxHp, u.hp);
    }
    const healed = u.hp - before;
    if (healed > 0 && global.Sanguo && global.Sanguo.Stats && !G.silent) {
      const parsed = resolveDamageSourceFromLabel(sourceLabel);
      global.Sanguo.Stats.recordHeal(G, targetOwner, parsed.unit || u, healed);
    }
    if (healed > 0) {
      pushVfx(G, `unit-${targetOwner}-${targetSlot}`, `+${healed}❤️`, 'text-emerald-400');
      pushAnim(G, { kind: 'fx', fxType: 'heal', owner: targetOwner, slot: targetSlot });
      addLog(G, `${sourceLabel}使【${u.name}】回復 ${healed} 點生命。`);
    }
  }

  function triggerDeathrattle(G, unit, ownerIdx) {
    if (!unit || isUnitSilenced(unit) || !unit.keywords.includes('DEATHRATTLE')) return;
    const enemyIdx = 1 - ownerIdx;
    const p = G.players[ownerIdx];
    const enemy = G.players[enemyIdx];
    addLog(G, `🕯️ 觸發【${unit.name}】遺計效果！`);
    switch (unit.id) {
      case 'wei_guojia': {
        // v3.1: 陣亡抽 1 張牌；若我方手牌少於敵方改為抽 2 張牌（移除存糧倉）
        const drawN = p.hand.length < enemy.hand.length ? 2 : 1;
        pushSkillAnim(G, ownerIdx, unit, '遺計', `陣亡抽 ${drawN} 張牌！`, 'skill');
        for (let i = 0; i < drawN; i++) drawCard(G, ownerIdx, '郭嘉·遺計');
        break;
      }
      case 'qun_zhangjiao':
        pushSkillAnim(G, ownerIdx, unit, '黃天遺計', '對敵方全體武將造成 1 點傷害！', 'burn');
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s]) {
            dealDamageToUnit(G, enemyIdx, s, 1, '【張角·遺計】');
          }
        }
        break;
      case 'wei_lidian':
        addReserveFood(G, ownerIdx, 1, '【李典·恂恂】');
        for (const adj of [unit.slot - 1, unit.slot + 1]) {
          if (adj >= 0 && adj < BOARD_SIZE && p.board[adj]) {
            applyEffect(G, ownerIdx, adj, { type: 'atk_buff', val: 1, halfTurns: 2, label: '+1攻' });
            applyEffect(G, ownerIdx, adj, { type: 'armor_buff', val: 1, halfTurns: 2, label: '+1甲' });
          }
        }
        break;
      case 'wei_dianwei':
        pushSkillAnim(G, ownerIdx, unit, '死戰', '相鄰友軍 +2 臨時護甲（1大回合），己方國力 +2！', 'shield');
        for (const adj of [unit.slot - 1, unit.slot + 1]) {
          if (adj >= 0 && adj < BOARD_SIZE && p.board[adj]) {
            applyEffect(G, ownerIdx, adj, { type: 'armor_buff', val: 2, halfTurns: 2, label: '+2甲' });
            pushVfx(G, `unit-${ownerIdx}-${adj}`, '+2🛡️(死戰)', 'text-sky-300');
          }
        }
        healHero(G, ownerIdx, 2, '【典韋·死戰】');
        break;
      case 'shu_menghuo':
        if (p.hp >= 17 && p.board[unit.slot] === null) {
          const rebornCard = createCardInstance('shu_menghuo');
          const reborn = createUnitFromCard(rebornCard, ownerIdx, unit.slot, G.turnNumber);
          reborn.atk = 2;
          reborn.hp = 3;
          reborn.maxHp = 3;
          reborn.armor = 0;
          reborn.baseArmor = 0;
          reborn.keywords = [];
          p.board[unit.slot] = reborn;
        }
        break;
      case 'wei_qingzhou': {
        addReserveFood(G, ownerIdx, 1, '【青州兵·屯戍】');
        const allies = [];
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (p.board[s] && p.board[s].hp > 0) allies.push(s);
        }
        if (allies.length > 0) {
          const pickSlot = allies[Math.floor(Math.random() * allies.length)];
          applyEffect(G, ownerIdx, pickSlot, { type: 'armor_buff', val: 1, halfTurns: 2, label: '+1甲' });
          pushVfx(G, `unit-${ownerIdx}-${pickSlot}`, '+1🛡️(屯戍)', 'text-sky-300');
          addLog(G, `🌾【青州兵·屯戍】存入 1 糧倉，並使【${p.board[pickSlot].name}】獲得 +1 臨時護甲！`);
        }
        break;
      }
      case 'qun_tianfeng':
        if (p.hand.length === 0) {
          drawCard(G, ownerIdx, '田豐·死諫');
          drawCard(G, ownerIdx, '田豐·死諫');
          let bestS = -1, bestA = -1;
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (enemy.board[s] && getUnitAtk(enemy.board[s], G) > bestA) { bestA = getUnitAtk(enemy.board[s], G); bestS = s; }
          }
          if (bestS !== -1) dealDamageToUnit(G, enemyIdx, bestS, 2, '【田豐·死諫】');
        } else {
          drawCard(G, ownerIdx, '田豐·死諫');
        }
        break;
      case 'exp_token_desperate': {
        const dmg = unit.deathrattleHeroPiercingDmg || 1;
        pushSkillAnim(G, ownerIdx, unit, '死士', `陣亡直擊敵方主將 ${dmg} 點穿透傷害！`, 'slash');
        dealDamageToHero(G, enemyIdx, dmg, '【絕境死士·死戰】', { piercingHeroArmor: true, sourceOwner: ownerIdx });
        break;
      }
      case 'exp_token_qingzhou': {
        healHero(G, ownerIdx, 2, '【青州兵·亡語】');
        break;
      }
      case 'wei_caozhang': {
        if (CARD_DB['wei_hubao']) {
          const card = createCardInstance('wei_hubao');
          addCardToHand(G, ownerIdx, card);
          pushSkillAnim(G, ownerIdx, unit, '將馳遺計', '將 1 張【虎豹騎】放入手牌！', 'buff');
          addLog(G, `🐆【曹彰·遺計】將 1 張【虎豹騎】放入 ${p.name} 的手牌！`);
        }
        break;
      }
      case 'wu_sunjian': {
        drawCard(G, ownerIdx, '孫堅·英魂');
        const hasFamily = p.board.some(au => au && (au.id === 'wu_sunce' || au.id === 'wu_sunquan' || au.id === 'wu_sunshangxiang'));
        if (hasFamily) {
          let buffed = 0;
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p.board[s]) {
              applyEffect(G, ownerIdx, s, { type: 'atk_buff', val: 1, halfTurns: 1, label: '英魂+1攻' });
              pushVfx(G, `unit-${ownerIdx}-${s}`, '+1攻', 'text-amber-300');
              buffed += 1;
            }
          }
          addReserveFood(G, ownerIdx, 1, '【孫堅·英魂】');
          pushSkillAnim(G, ownerIdx, unit, '英魂', `江東血脈響應！抽 1 牌，全友軍 +1 攻（${buffed}名）並存 1 糧倉！`, 'buff');
          addLog(G, `🔥【孫堅·英魂】江東孫氏在場！抽 1 牌，全體友軍本回合 +1 攻並存入 1 糧倉！`);
        } else {
          const allySlots = [];
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p.board[s]) allySlots.push(s);
          }
          if (allySlots.length > 0) {
            const pick = allySlots[Math.floor(nextRand(G) * allySlots.length)];
            buffUnitStats(G, ownerIdx, pick, 1, 1, '【孫堅·英魂】');
            pushSkillAnim(G, ownerIdx, unit, '英魂', `抽 1 牌並使【${p.board[pick].name}】永久 +1/+1！`, 'buff');
          } else {
            pushSkillAnim(G, ownerIdx, unit, '英魂', '抽 1 張牌！', 'buff');
          }
        }
        break;
      }
    }
  }

  function restoreRetreatedBoss(G, opts = {}) {
    const p1 = G && G.players && G.players[1];
    if (!p1 || !p1.retreatedBoss) return null;
    const rb = p1.retreatedBoss;
    p1.retreatedBoss = null;
    const origSlot = typeof rb.origSlot === 'number' ? rb.origSlot : 2;
    if (p1.board[origSlot]) {
      const displaced = p1.board[origSlot];
      let dest = -1;
      let bestDist = 99;
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (!p1.board[s] && s !== origSlot && Math.abs(s - origSlot) < bestDist) {
          bestDist = Math.abs(s - origSlot);
          dest = s;
        }
      }
      if (dest !== -1) {
        p1.board[dest] = displaced;
        displaced.slot = dest;
      }
      p1.board[origSlot] = null;
    }
    const card = createCardInstance(rb.cardId);
    if (!card) return null;
    const unit = createUnitFromCard(card, 1, origSlot, G.turnNumber || 1);
    unit.atk = rb.atk;
    unit.maxHp = rb.maxHp;
    unit.hp = opts.healToMax ? rb.maxHp : Math.max(1, Math.ceil(rb.maxHp * 0.5));
    unit.baseArmor = rb.baseArmor;
    unit.armor = rb.baseArmor;
    unit.keywords = (rb.keywords || []).slice();
    unit.bossImmunity = Boolean(rb.bossImmunity);
    unit.noMove = Boolean(rb.noMove);
    unit.immuneMove = Boolean(rb.noMove);
    unit.immuneToDisplacement = Boolean(rb.noMove);
    unit.fortifyRetreat = Boolean(rb.fortifyRetreat);
    unit.bossRole = rb.bossRole || unit.bossRole;
    unit.isPrep = true;
    p1.board[origSlot] = unit;
    pushVfx(G, `unit-1-${origSlot}`, `🏯重返 ${unit.hp}血`, 'text-amber-300');
    addLog(G, `🏯【重返戰陣】${unit.name} 休整結束，以 ${unit.hp}/${unit.maxHp} 血量（滿甲 ${unit.armor}）重返 ${SLOT_NAMES[origSlot]}！`);
    return unit;
  }

  function pushUnitTowardCenter(G, ownerIdx, fromSlot) {
    const p = G && G.players && G.players[ownerIdx];
    if (!p || fromSlot === 2 || !p.board[fromSlot]) return false;
    const u = p.board[fromSlot];
    if (isUnitMoveImmune(u, G, ownerIdx, fromSlot)) {
      addLog(G, `🛡️【${u.name}】免疫位移，未受推擠影響。`);
      return false;
    }
    const destSlot = fromSlot < 2 ? fromSlot + 1 : fromSlot - 1;
    if (!p.board[destSlot]) {
      p.board[fromSlot] = null;
      p.board[destSlot] = u;
      u.slot = destSlot;
      pushVfx(G, `unit-${ownerIdx}-${destSlot}`, '🌊被推擠', 'text-sky-300');
      addLog(G, `🌊【錦帆襲陣】將【${u.name}】推擠至 ${SLOT_NAMES[destSlot]}！`);
      return true;
    } else {
      dealDamageToUnit(G, ownerIdx, fromSlot, 2, '【錦帆襲陣·阻擋撞擊】', { isNormalAttack: false, sourceOwner: 1 - ownerIdx });
      pushVfx(G, `unit-${ownerIdx}-${fromSlot}`, '💥撞擊-2', 'text-rose-400');
      addLog(G, `💥【錦帆襲陣】${SLOT_NAMES[destSlot]} 已被佔據，【${u.name}】受阻擋承受 2 點撞擊傷害！`);
      return false;
    }
  }

  function returnLowestNonCurseToDeckBottom(G, ownerIdx) {
    const p = G && G.players && G.players[ownerIdx];
    if (!p || !Array.isArray(p.hand) || p.hand.length === 0) return null;
    const expCards = global.Sanguo && global.Sanguo.ExpeditionCards;
    let bestIdx = -1;
    let bestCost = Infinity;
    for (let i = 0; i < p.hand.length; i++) {
      const c = p.hand[i];
      if (!c) continue;
      if (c.subType === 'CURSE' || (expCards && expCards.isCurseCard && expCards.isCurseCard(c))) continue;
      if (c.cost < bestCost) {
        bestCost = c.cost;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) return null;
    const [picked] = p.hand.splice(bestIdx, 1);
    p.deck.unshift(picked); // drawCard uses deck.pop(), so unshift is bottom of deck
    return picked;
  }

  function cleanupDeadUnits(G, depth = 0) {
    const deadList = [];
    for (let pIdx = 0; pIdx < 2; pIdx++) {
      const p = G.players[pIdx];
      for (let s = 0; s < BOARD_SIZE; s++) {
        const u = p.board[s];
        if (u && u.hp <= 0) {
          // 0. 獨立擊退制（fortifyRetreat）：血量歸零觸發「重傷休整 2 回合」，空出格位、暫停光環、不觸發玩家擊殺獎勵詞綴
          if (G.mode === 'CAMPAIGN' && pIdx === 1 && u.fortifyRetreat) {
            p.board[s] = null;
            p.retreatedBoss = {
              cardId: u.id,
              bossRole: u.bossRole,
              origSlot: s,
              turnsRemaining: 2,
              retreatedOnTurn: G.turnNumber || 0,
              maxHp: u.maxHp,
              atk: u.atk,
              baseArmor: u.baseArmor,
              keywords: (u.keywords || []).slice(),
              bossImmunity: Boolean(u.bossImmunity),
              noMove: Boolean(u.noMove),
              fortifyRetreat: true
            };
            pushAnim(G, { kind: 'death', owner: pIdx, slot: s, name: u.name, icon: u.icon, faction: u.faction });
            pushVfx(G, `unit-1-${s}`, '🏯重傷休整 2回', 'text-amber-300');
            addLog(G, `🏯【重傷休整】${u.name} 退下戰場休整 2 回合，暫停在場光環並空出 ${SLOT_NAMES[s]}！`);
            if (global.Sanguo && global.Sanguo.ExpeditionStages) {
              global.Sanguo.ExpeditionStages.runStageHook(G, 'onBossRetreat', { unit: u, slot: s });
            }
            continue;
          }

          // 1. 優先檢查《七星續命燈》格位標記復活
          if (p.sevenStarSlots && p.sevenStarSlots[s]) {
            p.sevenStarSlots[s] = false;
            u.maxHp = Math.max(1, u.maxHp) + 2;
            u.hp = u.maxHp;
            u.atk += 2;
            u.effects = u.effects.filter(e => e.type !== 'burn' && e.type !== 'poison');
            const copyCard = createCardInstance(u.id);
            if (copyCard) {
              copyCard.cost = 0;
              copyCard.baseCost = 0;
              addCardToHand(G, pIdx, copyCard);
            }
            pushSkillAnim(G, pIdx, u, '七星續命', `於 ${SLOT_NAMES[s]} 滿血復活（+2/+2），並獲 0 費基礎複製體！`, 'heal');
            pushVfx(G, `unit-${pIdx}-${s}`, '🕯️七星復活 +2/+2', 'text-sky-300');
            addLog(G, `🕯️【七星續命燈】觸發！${p.name} 的【${u.name}】於 ${SLOT_NAMES[s]} 滿血復活並獲 +2/+2，將 0 費【${u.name}】加入手牌！`);
            continue;
          }

          p.board[s] = null;
          deadList.push({ owner: pIdx, slot: s, unit: u });
          pushAnim(G, { kind: 'death', owner: pIdx, slot: s, name: u.name, icon: u.icon, faction: u.faction });

          if (pIdx === 0 && p.pendingDelayedBlock > 0 && !(p.barricades && p.barricades[s] > 0)) {
            p.pendingDelayedBlock -= 1;
            const dur = G.activePlayer === 0 ? 3 : 2;
            p.barricades[s] = Math.max(p.barricades[s] || 0, dur);
            pushVfx(G, `unit-0-${s}`, '🚧延遲封鎖 2回', 'text-amber-400');
            addLog(G, `🚧【司馬懿·鷹視狼顧】延遲封鎖生效！剛空出之 ${SLOT_NAMES[s]} 被封鎖 2 大回合！`);
          }

          if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
            global.Sanguo.ExpeditionStages.runStageHook(G, 'onUnitDeath', { owner: pIdx, slot: s, unit: u });
          }

          // 2. 否則檢查【再起】詞綴（首退不消耗，滿血費用 +1 洗回牌庫）
          const hasZaiqi = Array.isArray(u.mods) && u.mods.includes('zaiqi');
          const zaiqiSealed = (p.zhonghuiSealedSlot === s && u.mods[0] === 'zaiqi');
          const zaiqiKey = u.instanceId || `${u.id}_${u.uid}`;
          if (hasZaiqi && !zaiqiSealed && p._zaiqiUsedInstances && !p._zaiqiUsedInstances[zaiqiKey]) {
            p._zaiqiUsedInstances[zaiqiKey] = true;
            const revCard = createCardInstance({
              instanceId: u.instanceId,
              cardId: u.id,
              atkBonus: u.atkBonus || 0,
              hpBonus: u.hpBonus || 0,
              costDelta: (u.costDelta || 0) + 1,
              mods: u.mods,
              baizhanKills: u.baizhanKills || 0
            });
            if (revCard) {
              shuffleIntoDeck(p, revCard, G);
              pushVfx(G, `hero-${pIdx}`, `🔄再起【${u.name}】`, 'text-amber-300');
              addLog(G, `🔄 詞條【再起】觸發：${p.name} 的【${u.name}】未進入墓地，以滿血且費用 +1（${revCard.cost} 糧）洗回牌庫！`);
              continue;
            }
          }

          const unitDef = CARD_DB[u.id];
          if (!(unitDef && (unitDef.exhaustOnPlay || unitDef.token))) {
            const deadCard = createCardInstance({
              instanceId: u.instanceId,
              cardId: u.id,
              atkBonus: u.atkBonus || 0,
              hpBonus: u.hpBonus || 0,
              costDelta: u.costDelta || 0,
              mods: u.mods || [],
              baizhanKills: u.baizhanKills || 0
            });
            if (u.campaignModLabel) deadCard.campaignModLabel = u.campaignModLabel;
            pushToDiscardPile(G, pIdx, deadCard, 'DEAD', '戰死沙場');
            addLog(G, `💀 ${p.name} 的【${u.name}】（${SLOT_NAMES[s]}）陣亡，進入墓地！`);
          } else {
            addLog(G, `💨 ${p.name} 的【${u.name}】（${SLOT_NAMES[s]}）陣亡消散！`);
          }
        }
      }
    }
    if (deadList.length > 0 && depth < 5) {
      for (const d of deadList) {
        triggerDeathrattle(G, d.unit, d.owner);
      }
      const chained = cleanupDeadUnits(G, depth + 1);
      deadList.push(...chained);
    }
    checkLiruDongzhuoBond(G, 0);
    checkLiruDongzhuoBond(G, 1);
    return deadList;
  }

  function triggerKillBonus(G, killer, killerOwner) {
    if (!killer || isUnitSilenced(killer) || !killer.keywords.includes('KILL')) return;
    const enemyIdx = 1 - killerOwner;
    pushAnim(G, { kind: 'kill_bonus', owner: killerOwner, slot: killer.slot, name: killer.name });
    addLog(G, `⚡ 觸發【${killer.name}】斬殺效果！`);
    playSound(G, 'playKill');
    switch (killer.id) {
      case 'shu_guanyu':
        // v4.4: 斬殺抽 1 張牌，對敵方國力造成 1 點傷害，並回復關羽 1 點生命
        pushSkillAnim(G, killerOwner, killer, '武聖', '斬殺抽 1 張牌，打敵國力 1 傷並回復自身 1 生命！', 'slash');
        drawCard(G, killerOwner, '關羽·武聖');
        dealDamageToHero(G, enemyIdx, 1, '【關羽·武聖】');
        if (killer.hp > 0) healUnit(G, killerOwner, killer.slot, 1, '【關羽·武聖】');
        break;
      case 'wu_sunce':
        if (killer.hp > 0) {
          pushSkillAnim(G, killerOwner, killer, '激昂', '斬殺自身獲得 +1/+1！', 'buff');
          buffUnitStats(G, killerOwner, killer.slot, 1, 1, '【孫策·激昂】');
        }
        break;
      case 'qun_huaxiong':
        if (killer.hp > 0) {
          pushSkillAnim(G, killerOwner, killer, '耀武', '斬殺自身獲得 +2/+1！', 'buff');
          buffUnitStats(G, killerOwner, killer.slot, 2, 1, '【華雄·耀武】');
        }
        break;
      case 'shu_huangzhong':
        drawCard(G, killerOwner, '黃忠·烈弓');
        break;
      case 'qun_lubu':
        dealDamageToHero(G, enemyIdx, 2, '【呂布·無雙】');
        if (killer.hp > 0 && !killer.lubuExtraUsedThisTurn) {
          killer.lubuExtraUsedThisTurn = true;
          killer.attacksUsed = Math.max(0, killer.attacksUsed - 1);
        }
        break;
    }
  }

  function triggerOnPlay(G, ownerIdx, slotIdx, unit) {
    const enemyIdx = 1 - ownerIdx;
    const p = G.players[ownerIdx];
    const enemy = G.players[enemyIdx];
    const hasEnemyUnits = enemy.board.some(u => u !== null);

    switch (unit.id) {
      case 'shu_liaohua': {
        const hasAdj = (slotIdx > 0 && p.board[slotIdx - 1]) || (slotIdx < BOARD_SIZE - 1 && p.board[slotIdx + 1]);
        if (hasAdj) {
          pushSkillAnim(G, ownerIdx, unit, '先鋒', '相鄰已有友軍，自身 +1 攻擊力！', 'buff');
          buffUnitStats(G, ownerIdx, slotIdx, 1, 0, '【廖化·先鋒】');
        }
        break;
      }
      case 'shu_fazheng': {
        if (p.hand.length < enemy.hand.length) {
          drawCard(G, ownerIdx, '法正·奇謀');
          drawCard(G, ownerIdx, '法正·奇謀');
          let bestS = -1, bestA = -1;
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (enemy.board[s] && getUnitAtk(enemy.board[s], G) > bestA) { bestA = getUnitAtk(enemy.board[s], G); bestS = s; }
          }
          if (bestS !== -1) applyEffect(G, enemyIdx, bestS, { type: 'atk_buff', val: -2, halfTurns: 2, label: '-2攻' });
        } else {
          drawCard(G, ownerIdx, '法正·奇謀');
          G.pendingPrompt = {
            kind: 'TARGET_ALLY',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '奇謀',
            desc: '選擇一名友方武將本回合獲得狙擊：',
            context: { type: 'FAZHENG_SNIPE', sourceSlot: slotIdx }
          };
        }
        break;
      }
      case 'shu_zhangfei': {
        const checkSlots = [slotIdx - 1, slotIdx, slotIdx + 1].filter(s => s >= 0 && s < BOARD_SIZE);
        const hits = checkSlots.filter(s => enemy.board[s] !== null);
        if (hits.length > 0) {
          let maxS = hits[0], maxA = getUnitAtk(enemy.board[hits[0]], G);
          for (const s of hits) {
            const a = getUnitAtk(enemy.board[s], G);
            if (a > maxA) { maxA = a; maxS = s; }
          }
          const maxTargetName = enemy.board[maxS].name;
          pushSkillAnim(G, ownerIdx, unit, '咆哮', `震懾正面三格敵軍各 1 傷，並凍結【${maxTargetName}】！`, 'slash');
          for (const s of hits) {
            if (enemy.board[s]) dealDamageToUnit(G, enemyIdx, s, 1, '【張飛·咆哮】', { sourceOwner: ownerIdx, sourceUnit: unit });
          }
          if (enemy.board[maxS] && enemy.board[maxS].hp > 0) {
            enemy.board[maxS].frozenNextTurn = true;
            pushVfx(G, `unit-${enemyIdx}-${maxS}`, '❄️下回無法攻擊', 'text-sky-300');
          }
        } else {
          let bestS = -1, bestA = -1;
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (enemy.board[s] && getUnitAtk(enemy.board[s], G) > bestA) { bestA = getUnitAtk(enemy.board[s], G); bestS = s; }
          }
          if (bestS !== -1) {
            pushSkillAnim(G, ownerIdx, unit, '咆哮', `正面皆空！震懾敵方最高攻【${enemy.board[bestS].name}】-2 攻（1大回合）！`, 'slash');
            applyEffect(G, enemyIdx, bestS, { type: 'atk_buff', val: -2, halfTurns: 2, label: '咆哮-2攻' });
          }
        }
        break;
      }
      case 'shu_guanyu': {
        let bestS = -1, bestA = -1;
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s] && getUnitAtk(enemy.board[s], G) > bestA) { bestA = getUnitAtk(enemy.board[s], G); bestS = s; }
        }
        if (bestS !== -1) {
          pushSkillAnim(G, ownerIdx, unit, '武聖', `登場青龍斬！對敵方最高攻【${enemy.board[bestS].name}】造成 2 點傷害！`, 'slash');
          dealDamageToUnit(G, enemyIdx, bestS, 2, '【關羽·武聖登場】', { sourceOwner: ownerIdx, sourceUnit: unit });
        }
        break;
      }
      case 'shu_weiyan': {
        if (slotIdx === 0 || slotIdx === 4) {
          unit.isPrep = false;
          unit.ziwuHeroBonusThisTurn = true;
          applyEffect(G, ownerIdx, slotIdx, { type: 'rush_buff', val: 1, halfTurns: 1, label: '子午突襲' });
          pushSkillAnim(G, ownerIdx, unit, '子午奇謀', '邊翼奇襲！本回合獲得「突襲」，直擊國力 +1 傷（自損 1 血）！', 'buff');
          addLog(G, `⚔️【魏延·子午奇謀】部署於邊翼！本回合獲得「突襲」，攻擊敵方國力額外 +1 傷（承受 1 點反噬）！`);
        }
        break;
      }
      case 'shu_jiangwei': {
        const hasZgl = p.board.some(u => u && u.id === 'shu_zhugeliang');
        if (hasZgl) {
          pushSkillAnim(G, ownerIdx, unit, '繼志', '諸葛亮在場，獲得 +2/+2 與護衛！', 'buff');
          buffUnitStats(G, ownerIdx, slotIdx, 2, 2, '【姜維·繼志】');
          if (!unit.keywords.includes('GUARD')) unit.keywords.push('GUARD');
        }
        break;
      }
      case 'shu_zhugeliang': {
        for (let i = 0; i < 2; i++) {
          const drawn = drawCard(G, ownerIdx, '諸葛亮·觀星');
          if (drawn && drawn.type === 'TACTIC' && drawn.cost > 1) {
            drawn.cost -= 1;
            drawn.tempCostMod = (drawn.tempCostMod || 0) - 1;
            drawn.debuffExpiresAfterTurn = p.turnsTaken + 2;
          }
        }
        break;
      }
      case 'wei_xuhuang': {
        let bestSlot = -1, bestAtk = -1;
        for (let s = 0; s < BOARD_SIZE; s++) {
          const eu = enemy.board[s];
          if (eu && getUnitAtk(eu, G) > bestAtk) { bestAtk = getUnitAtk(eu, G); bestSlot = s; }
        }
        pushSkillAnim(G, ownerIdx, unit, '斷糧', '削弱敵最高攻 -1 攻（2大回合），並扣除敵方 1 點糧倉！', 'skill');
        if (bestSlot !== -1) {
          applyEffect(G, enemyIdx, bestSlot, { type: 'atk_buff', val: -1, halfTurns: 4, label: '-1攻' });
          addLog(G, `【徐晃·斷糧】使敵方【${enemy.board[bestSlot].name}】攻擊力 -1（2大回合）。`);
        }
        if (enemy.reserveFood > 0) {
          enemy.reserveFood -= 1;
          pushVfx(G, `hero-${enemyIdx}`, '-1 糧倉', 'text-rose-300');
          addLog(G, `【徐晃·斷糧】摧毀了 ${enemy.name} 1 點糧倉！`);
        }
        break;
      }
      case 'wei_zhangliao':
        if (hasEnemyUnits) {
          G.pendingPrompt = {
            kind: 'TARGET_ENEMY',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '止啼',
            desc: '請選擇一名敵方武將，使其失去所有技能：',
            context: { type: 'SILENCE', sourceSlot: slotIdx }
          };
        }
        break;
      case 'wei_zhanghe': {
        // v3.2: 查看敵方最高費手牌，謀略+1費(2大回合)／武將-1/-1(2大回合)
        if (enemy.hand.length > 0) {
          let maxIdx = 0;
          for (let i = 1; i < enemy.hand.length; i++) {
            if (enemy.hand[i].cost > enemy.hand[maxIdx].cost) maxIdx = i;
          }
          const targetCard = enemy.hand[maxIdx];
          const expiresAfter = enemy.turnsTaken + 2;
          if (targetCard.type === 'TACTIC') {
            targetCard.cost += 1;
            targetCard.tempCostMod = (targetCard.tempCostMod || 0) + 1;
            targetCard.debuffExpiresAfterTurn = expiresAfter;
            pushSkillAnim(G, ownerIdx, unit, '料敵', `洞悉敵最高費手牌【${targetCard.name}】，費用 +1（2大回合）！`, 'skill');
            addLog(G, `🎯【張郃·料敵】查看敵方最高費手牌【${targetCard.name}】，使其費用 +1（2大回合）！`);
          } else {
            const atkDrop = Math.min(1, targetCard.baseAtk);
            const hpDrop = targetCard.baseHp > 1 ? 1 : 0;
            targetCard.baseAtk -= atkDrop;
            targetCard.baseHp -= hpDrop;
            targetCard.tempAtkDrop = (targetCard.tempAtkDrop || 0) + atkDrop;
            targetCard.tempHpDrop = (targetCard.tempHpDrop || 0) + hpDrop;
            targetCard.debuffExpiresAfterTurn = expiresAfter;
            pushSkillAnim(G, ownerIdx, unit, '料敵', `洞悉敵最高費手牌【${targetCard.name}】，-1/-1（2大回合）！`, 'skill');
            addLog(G, `🎯【張郃·料敵】查看敵方最高費手牌【${targetCard.name}】，使其 -1/-1（2大回合）！`);
          }
        }
        break;
      }
      case 'wei_xunyou':
        G.pendingPrompt = {
          kind: 'CHOICE',
          owner: ownerIdx,
          sourceName: unit.name,
          sourceIcon: unit.icon,
          skillName: '奇策',
          options: [
            { id: 'xunyou_draw', label: '📜 抽 2 張牌', desc: '立即從牌庫抽 2 張牌' },
            { id: 'xunyou_dmg', label: '🔥 造成 3 點傷害', desc: hasEnemyUnits ? '指定一名敵方武將造成 3 點傷害' : '敵方無武將，改對敵方國力造成 2 傷' },
            { id: 'xunyou_buff', label: '⚔️ 全友軍 +1/+1', desc: '使我方所有在場武將獲得 +1/+1' }
          ],
          context: { sourceSlot: slotIdx }
        };
        break;
      case 'wei_xuchu':
        G.pendingPrompt = {
          kind: 'CHOICE',
          owner: ownerIdx,
          sourceName: unit.name,
          sourceIcon: unit.icon,
          skillName: '裸衣',
          options: [
            { id: 'xuchu_luoyi', label: '🐯 裸衣猛攻', desc: '自損 2 生命、永久 +2 攻，並在本回合獲得突襲' },
            { id: 'xuchu_guard', label: '🛡️ 虎痴護主', desc: '獲得護衛與 +2 臨時護甲（1大回合）' }
          ],
          context: { sourceSlot: slotIdx }
        };
        break;
      case 'wei_simayi': {
        addReserveFood(G, ownerIdx, 1, '【司馬懿·隱忍】');
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s]) {
            applyEffect(G, enemyIdx, s, { type: 'atk_buff', val: -1, halfTurns: 2, label: '隱忍-1攻' });
          }
        }
        break;
      }
      case 'wei_caocao':
        G.pendingPrompt = {
          kind: 'CHOICE',
          owner: ownerIdx,
          sourceName: unit.name,
          sourceIcon: unit.icon,
          skillName: '奸雄',
          options: [
            { id: 'caocao_atk', label: '⚔️ 橫掃千軍', desc: '所有友方武將本回合獲得 +2 攻擊力' },
            { id: 'caocao_draw', label: '📜 運籌帷幄', desc: '抽 2 張牌並往糧倉存入 1 點糧草' }
          ],
          context: { sourceSlot: slotIdx }
        };
        break;
      case 'wu_ganning':
        pushSkillAnim(G, ownerIdx, unit, '劫營', '突襲敵營，敵方隨機棄 1 張手牌！', 'skill');
        discardRandomCard(G, enemyIdx, '【甘寧·劫營】');
        break;
      case 'wu_taishici':
        if (hasEnemyUnits) {
          G.pendingPrompt = {
            kind: 'TARGET_ENEMY',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '神射',
            desc: '請選擇一名敵方武將造成 2 點傷害（無反擊；擊殺自身 +1/+1）：',
            context: { type: 'SHENSHE', sourceSlot: slotIdx }
          };
        }
        break;
      case 'wu_zhugejin':
        if (hasEnemyUnits) {
          G.pendingPrompt = {
            kind: 'TARGET_ENEMY',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '緩兵',
            desc: '請選擇一名敵方武將，使其下回合無法攻擊：',
            context: { type: 'FREEZE', sourceSlot: slotIdx }
          };
        }
        break;
      case 'wu_lumeng':
        if (hasEnemyUnits) {
          G.pendingPrompt = {
            kind: 'TARGET_ENEMY',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '攻心',
            desc: '請選擇一名敵方武將，使其技能在之後 2 大回合無效且攻擊力 -1（2大回合）：',
            context: { type: 'LUMENG_GONGXIN', sourceSlot: slotIdx }
          };
        }
        break;
      case 'wu_zhouyu': {
        const hasXiaoqiao = p.board.some(au => au && au.id === 'wu_xiaoqiao' && !isUnitSilenced(au));
        pushSkillAnim(G, ownerIdx, unit, '英姿', hasXiaoqiao ? '敵全體 1 傷並灼燒（2回合），小喬在場額外抽 1 張牌！' : '敵全體 1 傷並灼燒（2回合）！', 'burn');
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s]) {
            dealDamageToUnit(G, enemyIdx, s, 1, '【周瑜·英姿】');
            if (enemy.board[s] && enemy.board[s].hp > 0) {
              applyEffect(G, enemyIdx, s, { type: 'burn', val: 1, turns: 2, label: '灼燒' });
            }
          }
        }
        if (hasXiaoqiao) {
          drawCard(G, ownerIdx, '周瑜·英姿');
        }
        break;
      }
      case 'wu_luxun':
        if (enemy.board.some(eu => eu !== null)) {
          G.pendingPrompt = {
            kind: 'TARGET_ENEMY',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '連營',
            desc: '指定一名敵方武將造成 2 傷並灼燒（2回合），火勢向左右相鄰敵將蔓延（各受 1 傷並灼燒 2 回合）：',
            context: { type: 'LUXUN_LIANYING', sourceSlot: slotIdx }
          };
        }
        break;
      case 'qun_yanliang': {
        const partnerSlot = p.board.findIndex(u => u && u.id === 'qun_wenchou');
        if (partnerSlot !== -1) {
          pushSkillAnim(G, ownerIdx, unit, '雙雄', '文醜在場！顏良與文醜各獲得 +1/+1！', 'buff');
          buffUnitStats(G, ownerIdx, slotIdx, 1, 1, '【顏良·雙雄】');
          buffUnitStats(G, ownerIdx, partnerSlot, 1, 1, '【顏良·雙雄】');
        }
        break;
      }
      case 'qun_wenchou': {
        const partnerSlot = p.board.findIndex(u => u && u.id === 'qun_yanliang');
        if (partnerSlot !== -1) {
          pushSkillAnim(G, ownerIdx, unit, '雙雄', '顏良在場！顏良與文醜各獲得 +1/+1！', 'buff');
          buffUnitStats(G, ownerIdx, slotIdx, 1, 1, '【文醜·雙雄】');
          buffUnitStats(G, ownerIdx, partnerSlot, 1, 1, '【文醜·雙雄】');
        }
        break;
      }
      case 'qun_xiliang':
        if (p.reserveFood >= 1) {
          p.reserveFood -= 1;
          const hasMateng = p.board.some(u => u && u.id === 'qun_mateng');
          const atkGain = hasMateng ? 2 : 1;
          if (!unit.keywords.includes('PIERCE')) unit.keywords.push('PIERCE');
          pushSkillAnim(G, ownerIdx, unit, '奔襲', hasMateng ? '馬騰策應！消耗 1 糧倉獲 +2/+1 與破甲！' : '消耗 1 糧倉獲 +1/+1 與破甲！', 'buff');
          buffUnitStats(G, ownerIdx, slotIdx, atkGain, 1, '【西涼鐵騎·奔襲】');
        }
        break;
      case 'qun_jiaxu':
        if (enemy.board.some(eu => eu !== null)) {
          G.pendingPrompt = {
            kind: 'TARGET_ENEMY',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '完殺',
            desc: '指定一名敵方武將，清除其所有正向增益（攻／甲／護衛增益）：',
            context: { type: 'JIAXU_WANSHA', sourceSlot: slotIdx }
          };
        }
        break;
      case 'qun_zhangjiao': {
        const emptySlot = p.board.findIndex(u => u === null);
        if (emptySlot !== -1) {
          const tokenCard = createCardInstance('qun_yellow_turban');
          const tokenUnit = createUnitFromCard(tokenCard, ownerIdx, emptySlot, G.turnNumber);
          p.board[emptySlot] = tokenUnit;
          pushSkillAnim(G, ownerIdx, unit, '黃天', `於 ${SLOT_NAMES[emptySlot]} 召喚 1 名【黃巾力士】！`, 'skill');
          addLog(G, `【張角·黃天】於 ${SLOT_NAMES[emptySlot]} 召喚了 1 名【黃巾力士】！`);
        }
        break;
      }
      case 'qun_yuanshu':
        // v3.2: 登場隨機棄 1 張手牌，自身 +2/+2 與護衛
        pushSkillAnim(G, ownerIdx, unit, '稱帝', '登基稱帝！棄 1 張手牌，自身獲得 +2/+2 與護衛！', 'buff');
        discardRandomCard(G, ownerIdx, '【袁術·稱帝】');
        buffUnitStats(G, ownerIdx, slotIdx, 2, 2, '【袁術·稱帝】');
        if (!unit.keywords.includes('GUARD')) unit.keywords.push('GUARD');
        break;
      case 'qun_yuanshao':
        pushSkillAnim(G, ownerIdx, unit, '亂擊', '敵全體 1 傷，全友軍 +1 攻（1大回合）！', 'slash');
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s]) dealDamageToUnit(G, enemyIdx, s, 1, '【袁紹·亂擊】');
          if (p.board[s]) applyEffect(G, ownerIdx, s, { type: 'atk_buff', val: 1, halfTurns: 2, label: '+1攻' });
        }
        break;
      case 'qun_dongzhuo': {
        const hasLiru = p.board.some(au => au && au.id === 'qun_liru' && !isUnitSilenced(au));
        const dzHpCost = hasLiru ? 2 : 3;
        pushSkillAnim(G, ownerIdx, unit, '暴政', `己方國力 -${dzHpCost}${hasLiru ? '（李儒輔虐-1）' : ''}，重創敵方最高攻武將 1 傷且 -1 攻！`, 'burn');
        dealDamageToHero(G, ownerIdx, dzHpCost, '【董卓·暴政】', { selfDamage: true });
        let bestSlot = -1, bestAtk = -1;
        for (let s = 0; s < BOARD_SIZE; s++) {
          const eu = enemy.board[s];
          if (eu && getUnitAtk(eu, G) > bestAtk) { bestAtk = getUnitAtk(eu, G); bestSlot = s; }
        }
        if (bestSlot !== -1) {
          dealDamageToUnit(G, enemyIdx, bestSlot, 1, '【董卓·暴政】', { sourceOwner: ownerIdx, sourceUnit: unit });
          if (enemy.board[bestSlot] && enemy.board[bestSlot].hp > 0) {
            applyEffect(G, enemyIdx, bestSlot, { type: 'atk_buff', val: -1, halfTurns: 2, label: '暴政-1攻' });
          }
        }
        break;
      }

      case 'shu_huangyueying': {
        const hasZhuge = p.board.some(au => au && au.id === 'shu_zhugeliang' && !isUnitSilenced(au));
        if (hasZhuge) {
          p.yueyingTacticDiscount = true;
          applyEffect(G, ownerIdx, slotIdx, { type: 'shroud_buff', val: 1, halfTurns: 999, label: '巧械帷幕' });
          pushSkillAnim(G, ownerIdx, unit, '巧械', '諸葛亮在場！本回合首張謀略費用 -1（最低0）並獲得帷幕！', 'buff');
          addLog(G, `⚙️【黃月英·巧械】與諸葛亮同行！本回合首張謀略費用 -1（最低 0），黃月英獲得「帷幕」！`);
        }
        break;
      }
      case 'shu_pangtong': {
        const hasZhuge = p.board.some(au => au && au.id === 'shu_zhugeliang' && !isUnitSilenced(au));
        if (hasZhuge) {
          drawCard(G, ownerIdx, '龐統·獻策');
        }
        const validSlots = [];
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s] && !unitHasShroud(enemy.board[s])) validSlots.push(s);
        }
        if (validSlots.length === 1) {
          const ts = validSlots[0];
          pushSkillAnim(G, ownerIdx, unit, '獻策', `重創敵將【${enemy.board[ts].name}】2傷、-1攻並施加鐵索（2大回合）！`, 'burn');
          applyEffect(G, enemyIdx, ts, { type: 'atk_buff', val: -1, halfTurns: 4, label: '獻策-1攻' });
          applyEffect(G, enemyIdx, ts, { type: 'chained', val: 1, halfTurns: 4, label: '鐵索' });
          dealDamageToUnit(G, enemyIdx, ts, 2, '【龐統·獻策】');
        } else if (validSlots.length > 1) {
          G.pendingPrompt = {
            kind: 'TARGET_ENEMY',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '獻策',
            desc: '選擇敵方一名武將，使其 -1 攻、施加「鐵索」（2大回合）並造成 2 點傷害：',
            context: { type: 'PANGTONG_XIANCE_SINGLE', sourceSlot: slotIdx, validSlots }
          };
        }
        break;
      }
      case 'wei_xunyu': {
        const hardCap = typeof MAX_EXPANDED_FOOD_CAP === 'number' ? MAX_EXPANDED_FOOD_CAP : 10;
        const prevCap = typeof p.foodCap === 'number' ? p.foodCap : MAX_FOOD_CAP;
        p.foodCap = Math.min(hardCap, prevCap + 1);
        addReserveFood(G, ownerIdx, 1, '【荀彧·王佐】');
        const hasCaocao = p.board.some(au => au && au.id === 'wei_caocao' && !isUnitSilenced(au));
        if (hasCaocao) drawCard(G, ownerIdx, '荀彧·王佐');
        pushSkillAnim(G, ownerIdx, unit, '王佐', `糧草上限升至 ${p.foodCap} 並存 1 糧倉${hasCaocao ? '，曹操在場抽 1 牌' : ''}！`, 'buff');
        addLog(G, `📜【荀彧·王佐】個人糧草上限提升至 ${p.foodCap}，並存入 1 點糧倉${hasCaocao ? '；曹操在場額外抽 1 張牌' : ''}！`);
        break;
      }
      case 'wu_sunshangxiang': {
        if (p.hand.length >= 5) {
          unit.isPrep = false;
          applyEffect(G, ownerIdx, slotIdx, { type: 'rush_buff', val: 1, halfTurns: 1, label: '突襲', _noXiaoji: true });
          pushSkillAnim(G, ownerIdx, unit, '梟姬', '手牌充盈（≥5張），本回合獲得「突襲」！', 'buff');
          addLog(G, `🏹【孫尚香·梟姬】登場時我方手牌 ≥ 5 張，本回合獲得「突襲」！`);
        }
        break;
      }
      case 'wu_lusu': {
        drawCard(G, ownerIdx, '魯肅·好施');
        drawCard(G, enemyIdx, '魯肅·好施');
        if (p.hand.length > enemy.hand.length) {
          addReserveFood(G, ownerIdx, 1, '【魯肅·好施】');
          if (slotIdx > 0 && p.board[slotIdx - 1]) buffUnitStats(G, ownerIdx, slotIdx - 1, 1, 1, '【魯肅·好施】');
          if (slotIdx < BOARD_SIZE - 1 && p.board[slotIdx + 1]) buffUnitStats(G, ownerIdx, slotIdx + 1, 1, 1, '【魯肅·好施】');
          pushSkillAnim(G, ownerIdx, unit, '好施', '手牌領先！存 1 點糧倉並使相鄰友軍 +1/+1！', 'buff');
        } else {
          pushSkillAnim(G, ownerIdx, unit, '好施', '雙方各抽 1 張牌！', 'skill');
        }
        break;
      }
      case 'qun_hetaihou': {
        const validSlots = [];
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s] && !unitHasShroud(enemy.board[s])) validSlots.push(s);
        }
        if (validSlots.length === 1) {
          const ts = validSlots[0];
          applyEffect(G, enemyIdx, ts, { type: 'poison', val: 1, turns: 2, label: '中毒' });
          pushSkillAnim(G, ownerIdx, unit, '鴆毒', `對【${enemy.board[ts].name}】施加中毒（2回合）！`, 'poison');
        } else if (validSlots.length > 1) {
          G.pendingPrompt = {
            kind: 'TARGET_ENEMY',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '鴆毒',
            desc: '選擇一名敵方武將施加「中毒」（每回合扣 1 血且 -1 攻，持續 2 回合）：',
            context: { type: 'HETAIOU_ZHENDU', sourceSlot: slotIdx, validSlots }
          };
        }
        break;
      }
      case 'qun_liru': {
        checkLiruDongzhuoBond(G, ownerIdx);
        if (enemy.hand.length > 0) {
          const shuffledIdx = enemy.hand.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, Math.min(2, enemy.hand.length));
          const revealed = shuffledIdx.map(i => enemy.hand[i]);
          const tactics = revealed.filter(c => c.type === 'TACTIC');
          if (tactics.length === 1) {
            const tc = tactics[0];
            tc.cost += 2;
            tc.tempCostMod = (tc.tempCostMod || 0) + 2;
            tc.debuffExpiresAfterTurn = enemy.turnsTaken + 2;
            pushSkillAnim(G, ownerIdx, unit, '滅計', `封鎖敵手牌謀略【${tc.name}】，費用 +2（2大回合）！`, 'poison');
            addLog(G, `☠️【李儒·滅計】查獲敵方謀略【${tc.name}】，使其費用 +2（持續 2 大回合）！`);
          } else if (tactics.length >= 2) {
            G.pendingPrompt = {
              kind: 'CHOICE',
              owner: ownerIdx,
              sourceName: unit.name,
              sourceIcon: unit.icon,
              skillName: '滅計',
              desc: '查獲敵方 2 張謀略牌，選擇 1 張使其費用 +2（2大回合）：',
              options: tactics.map(tc => ({ id: `liru_tc_${tc.uid}`, label: `【${tc.name}】（目前 ${tc.cost} 費 → ${tc.cost + 2} 費）` })),
              context: { type: 'LIRU_MIEJI', sourceSlot: slotIdx }
            };
          } else {
            let bestS = -1, bestA = -1;
            for (let s = 0; s < BOARD_SIZE; s++) {
              if (enemy.board[s] && getUnitAtk(enemy.board[s], G) > bestA) { bestA = getUnitAtk(enemy.board[s], G); bestS = s; }
            }
            if (bestS !== -1) {
              applyEffect(G, enemyIdx, bestS, { type: 'poison', val: 1, turns: 2, label: '中毒' });
              pushSkillAnim(G, ownerIdx, unit, '滅計', `未見謀略牌，改使敵最高攻【${enemy.board[bestS].name}】中毒（2回合）！`, 'poison');
            }
          }
        } else {
          let bestS = -1, bestA = -1;
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (enemy.board[s] && getUnitAtk(enemy.board[s], G) > bestA) { bestA = getUnitAtk(enemy.board[s], G); bestS = s; }
          }
          if (bestS !== -1) {
            applyEffect(G, enemyIdx, bestS, { type: 'poison', val: 1, turns: 2, label: '中毒' });
            pushSkillAnim(G, ownerIdx, unit, '滅計', `敵無手牌，使敵最高攻【${enemy.board[bestS].name}】中毒（2回合）！`, 'poison');
          }
        }
        break;
      }

      case 'shu_baier':
        checkBaierLiubeiBond(G, ownerIdx);
    checkLiruDongzhuoBond(G, ownerIdx);
        break;
      case 'shu_wudang':
        if (p.board.some(u => u && u.id === 'shu_wangping')) {
          pushSkillAnim(G, ownerIdx, unit, '飛矢', '王平在場！無當飛軍抽 1 張牌！', 'skill');
          drawCard(G, ownerIdx, '無當飛軍·飛矢');
        }
        break;
      case 'wei_xiahouyuan': {
        const enemyCount = enemy.board.filter(u => u !== null).length;
        const allyCount = p.board.filter(u => u !== null).length;
        if (enemyCount >= allyCount) {
          applyEffect(G, ownerIdx, slotIdx, { type: 'atk_buff', val: 1, halfTurns: 1, label: '+1攻' });
          applyEffect(G, ownerIdx, slotIdx, { type: 'combo_buff', val: 1, halfTurns: 1, label: '連擊' });
        }
        break;
      }
      case 'shu_liubei': {
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (p.board[s]) buffUnitStats(G, ownerIdx, s, 1, 1, '【劉備·昭烈】');
        }
        if (p.board.some(u => u && (u.id === 'shu_guanyu' || u.id === 'shu_zhangfei'))) {
          healHero(G, ownerIdx, 2, '【劉備·昭烈】');
          drawCard(G, ownerIdx, '劉備·昭烈');
        }
        break;
      }
      case 'shu_masu': {
        if (enemy.hand.length > 0) {
          const sample = shuffle(enemy.hand).slice(0, Math.min(2, enemy.hand.length));
          if (sample.some(c => c.type === 'TACTIC')) {
            drawCard(G, ownerIdx, '馬謖·心戰');
            let bestS = -1, bestA = -1;
            for (let s = 0; s < BOARD_SIZE; s++) {
              if (enemy.board[s] && getUnitAtk(enemy.board[s], G) > bestA) { bestA = getUnitAtk(enemy.board[s], G); bestS = s; }
            }
            if (bestS !== -1) dealDamageToUnit(G, enemyIdx, bestS, 1, '【馬謖·心戰】');
          }
        }
        break;
      }
      case 'shu_liyan':
        addReserveFood(G, ownerIdx, 2, '【李嚴·督糧】');
        break;
      case 'wu_xusheng':
        if (p.hand.length >= 4) {
          applyEffect(G, ownerIdx, slotIdx, { type: 'armor_buff', val: 2, halfTurns: 4, label: '+2甲' });
          applyEffect(G, ownerIdx, slotIdx, { type: 'shroud_buff', val: 1, halfTurns: 2, label: '帷幕' });
        }
        if (hasEnemyUnits) {
          G.pendingPrompt = {
            kind: 'TARGET_ENEMY',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '破軍',
            desc: '清除指定敵方武將護甲並凍結（若為護衛額外造成2傷）：',
            context: { type: 'XUSHENG_POJUN', sourceSlot: slotIdx }
          };
        }
        break;
      case 'wu_zhangzhao':
        if (p.board.some(u => u && u.id === 'wu_zhanghong')) {
          drawCard(G, ownerIdx, '張昭·固政');
        }
        if (p.hand.length > 0) {
          G.pendingPrompt = {
            kind: 'ZHANGZHAO_DISCARD',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '固政',
            slotIdx
          };
        }
        break;
      case 'qun_gaoshun':
        if (p.board.some(u => u && u.id === 'qun_lubu')) {
          unit.isPrep = false;
          if (!unit.keywords.includes('RUSH')) unit.keywords.push('RUSH');
        }
        break;
      case 'neu_chengong': {
        const hasOtherAlly = p.board.some((au, idx) => au && idx !== slotIdx);
        const opts = [];
        if (hasOtherAlly) {
          opts.push({ id: 'chengong_ally', label: '⚔️ 明策授計', desc: '指定一名其他友方武將，本回合 +1 攻且本次攻擊破甲' });
        }
        opts.push({ id: 'chengong_store', label: '🌾 屯糧入倉', desc: '往己方糧倉存入 1 點糧草' });
        if (p.reserveFood >= 1) {
          opts.push({ id: 'chengong_draw', label: '📜 耗倉抽牌', desc: '消耗 1 點糧倉，抽 1 張牌' });
        }
        if (opts.length === 1) {
          pushSkillAnim(G, ownerIdx, unit, '明策', '往己方糧倉存入 1 點糧草！', 'skill');
          addReserveFood(G, ownerIdx, 1, '【陳宮·明策】');
        } else {
          G.pendingPrompt = {
            kind: 'CHOICE',
            owner: ownerIdx,
            sourceName: unit.name,
            sourceIcon: unit.icon,
            skillName: '明策',
            options: opts,
            context: { sourceSlot: slotIdx }
          };
        }
        break;
      }
      case 'wei_chengyu': {
        const targetSlots = [];
        for (let s = Math.max(0, slotIdx - 1); s <= Math.min(BOARD_SIZE - 1, slotIdx + 1); s++) {
          if (enemy.board[s]) {
            targetSlots.push(s);
            applyEffect(G, enemyIdx, s, { type: 'atk_buff', val: -1, halfTurns: 4, label: '設伏-1攻' });
            pushVfx(G, `unit-${enemyIdx}-${s}`, '-1攻(2回)', 'text-indigo-300');
          }
        }
        if (enemy.reserveFood > 0) {
          enemy.reserveFood = Math.max(0, enemy.reserveFood - 1);
          pushVfx(G, `hero-${enemyIdx}`, '-1 糧倉', 'text-rose-400');
          pushSkillAnim(G, ownerIdx, unit, '設伏', `正面及相鄰敵將 -1 攻（2大回合），並扣除敵方 1 糧倉！`, 'skill');
          addLog(G, `🕸️【程昱·設伏】敵方正面及相鄰敵將 -1 攻（2大回合），並扣除 ${enemy.name} 1 點糧倉！`);
        } else {
          for (const s of targetSlots) {
            if (enemy.board[s]) dealDamageToUnit(G, enemyIdx, s, 1, '【程昱·設伏】');
          }
          pushSkillAnim(G, ownerIdx, unit, '設伏', `正面及相鄰敵將 -1 攻（2大回合），敵無糧倉各受 1 傷！`, 'slash');
          addLog(G, `🕸️【程昱·設伏】敵方正面及相鄰敵將 -1 攻（2大回合），敵無糧倉改受各 1 點傷害！`);
        }
        break;
      }
      case 'shu_zhurong': {
        const frontEnemy = enemy.board[slotIdx];
        if (frontEnemy) {
          dealDamageToUnit(G, enemyIdx, slotIdx, 1, '【祝融·巨象】');
          if (enemy.board[slotIdx] && enemy.board[slotIdx].hp > 0) {
            applyEffect(G, enemyIdx, slotIdx, { type: 'burn', val: 1, turns: 2, label: '灼燒' });
          }
        }
        const hasMenghuo = p.board.some(au => au && au.id === 'shu_menghuo' && !isUnitSilenced(au));
        if (hasMenghuo) {
          buffUnitStats(G, ownerIdx, slotIdx, 1, 1, '【祝融·巨象】');
          unit.isPrep = false;
          pushSkillAnim(G, ownerIdx, unit, '巨象', `孟獲在場！永久 +1/+1 並獲得突襲${frontEnemy ? '，正面敵將受 1 傷並灼燒' : ''}！`, 'burn');
          addLog(G, `🐘【祝融·巨象】場上有孟獲，祝融永久 +1/+1 且本回合獲得「突襲」！`);
        } else if (frontEnemy) {
          pushSkillAnim(G, ownerIdx, unit, '巨象', `對正面【${frontEnemy.name}】造成 1 傷並施加灼燒（2回合）！`, 'burn');
        }
        break;
      }
      case 'shu_mizhu': {
        p.tempFood += 1;
        pushVfx(G, `hero-${ownerIdx}`, '+1 臨糧', 'text-amber-300');
        healHero(G, ownerIdx, 2, '【糜竺·資助】');
        const hasLiubei = p.board.some(au => au && au.id === 'shu_liubei' && !isUnitSilenced(au));
        if (hasLiubei) {
          drawCard(G, ownerIdx, '糜竺·資助');
          pushSkillAnim(G, ownerIdx, unit, '資助', '本回合 +1 臨時糧草、回 2 國力，劉備在場額外抽 1 牌！', 'buff');
        } else {
          pushSkillAnim(G, ownerIdx, unit, '資助', '本回合 +1 臨時糧草並回復 2 點國力！', 'buff');
        }
        break;
      }
      case 'wu_sunjian': {
        if (p.hp <= 16 || p.hp < enemy.hp) {
          buffUnitStats(G, ownerIdx, slotIdx, 1, 1, '【孫堅·破虜】');
          for (const adj of [slotIdx - 1, slotIdx + 1]) {
            if (adj >= 0 && adj < BOARD_SIZE && p.board[adj]) {
              applyEffect(G, ownerIdx, adj, { type: 'atk_buff', val: 1, halfTurns: 1, label: '破虜+1攻' });
              pushVfx(G, `unit-${ownerIdx}-${adj}`, '+1攻', 'text-amber-300');
            }
          }
          pushSkillAnim(G, ownerIdx, unit, '破虜', '國力處於劣勢/≤16！永久 +1/+1 且相鄰友軍本回合 +1 攻！', 'buff');
        }
        break;
      }
      case 'qun_kuailiang': {
        healHero(G, ownerIdx, 2, '【蒯良·治荊】');
        let bestS = -1;
        let minHp = Infinity;
        for (let s = 0; s < BOARD_SIZE; s++) {
          const au = p.board[s];
          if (au && au.hp < minHp) {
            minHp = au.hp;
            bestS = s;
          }
        }
        if (bestS !== -1) {
          applyEffect(G, ownerIdx, bestS, { type: 'armor_buff', val: 2, halfTurns: 2, label: '治荊+2甲' });
          pushVfx(G, `unit-${ownerIdx}-${bestS}`, '+2🛡️', 'text-sky-300');
          pushSkillAnim(G, ownerIdx, unit, '治荊', `回復 2 國力，使生命最低的【${p.board[bestS].name}】獲 +2 臨時護甲！`, 'shield');
        }
        break;
      }
      case 'qun_chendeng': {
        const validEnemySlots = [];
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s] && !unitHasShroud(enemy.board[s], G, enemyIdx, s)) validEnemySlots.push(s);
        }
        const options = [
          { id: 'chendeng_store', label: '① 屯糧協防', desc: '存 1 糧倉，並使相鄰友軍本回合 +1 攻' }
        ];
        if (validEnemySlots.length > 0) {
          options.push({
            id: 'chendeng_freeze',
            label: '② 縱橫制敵',
            desc: '指定 1 名敵將下回合無法攻擊，敵抽 1 牌（敵場 ≤ 2 將時不抽）'
          });
        }
        G.pendingPrompt = {
          kind: 'CHOICE',
          owner: ownerIdx,
          sourceName: unit.name,
          sourceIcon: unit.icon,
          skillName: '周旋',
          options,
          context: { type: 'QUN_CHENDENG_ZHOUXUAN', sourceSlot: slotIdx }
        };
        break;
      }
    }
    cleanupDeadUnits(G);
    checkVictory(G);
  }

  function activateUnitSkill(G, pIdx, slotIdx) {
    if (!canUseActiveSkill(G, pIdx, slotIdx)) return false;
    if (pIdx === 0 && G.combatMetrics) G.combatMetrics.lastCardType = 'skill';
    const p = G.players[pIdx];
    const enemyIdx = 1 - pIdx;
    const enemy = G.players[enemyIdx];
    const u = p.board[slotIdx];

    if (u.id === 'wu_sunquan') {
      G.pendingPrompt = {
        kind: 'ZHIHENG',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '制衡',
        maxDiscard: Math.min(3, p.hand.length),
        slotIdx
      };
      return true;
    }

    if (u.id === 'shu_zhugeliang') {
      G.pendingPrompt = {
        kind: 'CHOICE',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '八陣',
        options: [
          { id: 'zgl_armor', label: '🛡️ 八陣護軍', desc: '消耗 1 糧，全友軍 +1 臨時護甲（1大回合）並移除負面減益' },
          { id: 'zgl_draw', label: '🏯 屯糧積穀', desc: '消耗 1 糧，往己方糧倉存入 2 點糧草' }
        ],
        context: { sourceSlot: slotIdx, cost: 1 }
      };
      return true;
    }

    if (u.id === 'neu_huatuo') {
      G.pendingPrompt = {
        kind: 'CHOICE',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '青囊',
        options: [
          { id: 'huatuo_hero', label: '💚 國力回春', desc: '消耗 1 糧，回復己方國力 2 點' },
          { id: 'huatuo_units', label: '🌿 妙手仁心', desc: '消耗 1 糧，所有友方武將回復 2 點生命（不超過上限）' }
        ],
        context: { sourceSlot: slotIdx, cost: 1 }
      };
      return true;
    }

    if (u.id === 'qun_zhangjiao') {
      if (!enemy.board.some(eu => eu !== null)) return false;
      G.pendingPrompt = {
        kind: 'TARGET_ENEMY',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '雷擊',
        desc: '獻祭 1 名黃巾力士（或耗 1 糧倉），對指定敵將造成 3 傷並回自身 1 血：',
        context: { type: 'ZHANGJIAO_LEIJI', sourceSlot: slotIdx, cost: 1 }
      };
      return true;
    }

    if (u.id === 'shu_liushan') {
      G.pendingPrompt = {
        kind: 'TARGET_ALLY',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '放權',
        desc: '選擇一名友方武將本回合 +1 攻（若為諸葛亮或姜維額外抽 1 張牌）：',
        context: { type: 'LIUSHAN_FANGQUAN', sourceSlot: slotIdx }
      };
      return true;
    }

    if (u.id === 'wu_guyong') {
      G.pendingPrompt = {
        kind: 'GUYONG_DISCARD',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '慎行',
        slotIdx
      };
      return true;
    }

    if (u.id === 'wei_caozhang') {
      G.pendingPrompt = {
        kind: 'CHOICE',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '將馳',
        options: [
          { id: 'caozhang_atk', label: '⚔️ 虎威激戰', desc: '耗 1 糧，本回合 +1 攻，回合末自損 1 血（無視護甲）' },
          { id: 'caozhang_def', label: '🛡️ 持重戒備', desc: '耗 1 糧，本回合無法攻擊，改獲 +2 臨時護甲（1大回合）並抽 1 牌' }
        ],
        context: { sourceSlot: slotIdx, cost: 1 }
      };
      return true;
    }

    if (u.id === 'wei_chengyu') {
      const validSlots = [];
      for (let s = 0; s < BOARD_SIZE; s++) {
        const eu = enemy.board[s];
        if (eu && getUnitAtk(eu, G) <= 2 && !unitHasShroud(eu, G, enemyIdx, s)) validSlots.push(s);
      }
      if (validSlots.length === 0) return false;
      G.pendingPrompt = {
        kind: 'TARGET_ENEMY',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '賁育',
        desc: '消耗 1 糧，對 1 名攻擊力 ≤ 2 的敵將造 3 傷並使敵下回合糧草收入 -1：',
        context: { type: 'WEI_CHENGYU_BENYU', sourceSlot: slotIdx, cost: 1, validSlots }
      };
      return true;
    }

    if (u.id === 'shu_mizhu') {
      G.pendingPrompt = {
        kind: 'TARGET_ALLY',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '散財',
        desc: '消耗 1 糧，指定 1 名友將永久 +1/+1 並回國力 1 點（蜀將再獲 +1 臨時護甲 1 大回合）：',
        context: { type: 'SHU_MIZHU_SANCAI', sourceSlot: slotIdx, cost: 1 }
      };
      return true;
    }

    if (u.id === 'wu_zhugeke') {
      if (p.hand.length === 0) return false;
      G.pendingPrompt = {
        kind: 'ZHUGEKE_DISCARD',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '專權',
        maxDiscard: Math.min(2, p.hand.length),
        slotIdx
      };
      return true;
    }

    if (u.id === 'qun_kuailiang') {
      if (p.hp <= enemy.hp) {
        spendFood(p, 1, 'TACTIC');
        u.activeUsedThisTurn = true;
        u.activeUsesTotal = (u.activeUsesTotal || 0) + 1;
        G.actedThisTurn = true;
        playSound(G, 'playTactic');
        triggerSimayiFanshi(G, pIdx);
        drawCard(G, pIdx, '蒯良·審時');
        drawCard(G, pIdx, '蒯良·審時');
        let bestS = -1, bestA = -1;
        for (let s = 0; s < BOARD_SIZE; s++) {
          const eu = enemy.board[s];
          if (eu && getUnitAtk(eu, G) > bestA) { bestA = getUnitAtk(eu, G); bestS = s; }
        }
        if (bestS !== -1) {
          applyEffect(G, enemyIdx, bestS, { type: 'atk_buff', val: -1, halfTurns: 4, label: '審時-1攻' });
          pushVfx(G, `unit-${enemyIdx}-${bestS}`, '-1攻(2回)', 'text-indigo-300');
          pushSkillAnim(G, pIdx, u, '審時', `國力 ≤ 敵方！抽 2 牌並使敵最高攻【${enemy.board[bestS].name}】-1 攻（2大回合）！`, 'skill');
        } else {
          pushSkillAnim(G, pIdx, u, '審時', '國力 ≤ 敵方！抽 2 張牌！', 'skill');
        }
        cleanupDeadUnits(G);
        checkVictory(G);
        if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
          global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
        }
        return true;
      }
      G.pendingPrompt = {
        kind: 'TARGET_ALLY',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '審時',
        desc: '消耗 1 糧，存 1 糧倉並使 1 名友將永久 +0/+2：',
        context: { type: 'QUN_KUAILIANG_SHENSHI', sourceSlot: slotIdx, cost: 1 }
      };
      return true;
    }

    if (u.id === 'wu_zhouyu') {
      if (!enemy.board.some(eu => eu !== null)) return false;
      G.pendingPrompt = {
        kind: 'TARGET_ENEMY',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '火計',
        desc: '指定一名敵將：若已灼燒，造成 2 傷並本回合 -1 攻；若未灼燒，施加灼燒（2回合）並抽 1 張牌：',
        context: { type: 'ZHOUYU_HUOJI', sourceSlot: slotIdx, cost: 1 }
      };
      return true;
    }

    if (u.id === 'qun_dongzhuo') {
      spendFood(p, 1, 'TACTIC');
      u.activeUsedThisTurn = true;
      u.activeUsesTotal = (u.activeUsesTotal || 0) + 1;
      G.actedThisTurn = true;
      playSound(G, 'playTactic');
      triggerSimayiFanshi(G, pIdx);
      const hasLiru = p.board.some(au => au && au.id === 'qun_liru' && !isUnitSilenced(au));
      const jcCost = hasLiru ? 1 : 2;
      pushSkillAnim(G, pIdx, u, '酒池', `耗國力 ${jcCost} 點${hasLiru ? '（李儒輔虐-1）' : ''}，回 2 血、永久 +1 攻並抽 1 牌！`, 'buff');
      dealDamageToHero(G, pIdx, jcCost, '【董卓·酒池】', { selfDamage: true });
      healUnit(G, pIdx, slotIdx, 2, '【董卓·酒池】');
      buffUnitStats(G, pIdx, slotIdx, 1, 0, '【董卓·酒池】');
      drawCard(G, pIdx, '董卓·酒池');
      cleanupDeadUnits(G);
      checkVictory(G);
      if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
        global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
      }
      return true;
    }

    if (u.id === 'wei_dianwei') {
      if (!enemy.board.some(eu => eu !== null)) return false;
      G.pendingPrompt = {
        kind: 'TARGET_ENEMY',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '強襲',
        desc: '典韋自損 1 點生命（無視護甲），對指定敵方武將造成 2 點傷害（無視護衛）',
        context: { type: 'DIANWEI_QIANGXI', sourceSlot: slotIdx, cost: 1 }
      };
      return true;
    }

    if (u.id === 'shu_zhaoyun') {
      if (isUnitMoveImmune(u, G, pIdx, slotIdx)) return false;
      const options = [];
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (s === slotIdx) continue;
        if (p.floodedSlots && p.floodedSlots[s] > 0) continue;
        const occupant = p.board[s];
        if (occupant && isUnitMoveImmune(occupant, G, pIdx, s)) continue;
        const enemyFront = enemy.board[s] ? `（正面有【${enemy.board[s].name}】→獲破甲）` : '';
        options.push({
          id: `zy_slot_${s}`,
          label: occupant
            ? `與 ${SLOT_NAMES[s]}【${occupant.name}】互換位置${enemyFront}`
            : `移動至 ${SLOT_NAMES[s]}（空位）${enemyFront}`
        });
      }
      if (options.length === 0) return false;
      G.pendingPrompt = {
        kind: 'CHOICE',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '七進七出',
        desc: '選擇趙雲移動或互換的目標位置（解除自身減益、本回合 +1 攻，正面有敵將獲破甲）：',
        options,
        context: { type: 'ZHAOYUN_QIJIN', sourceSlot: slotIdx, cost: 1 }
      };
      return true;
    }

    if (u.id === 'shu_pangtong') {
      const validSlots = [];
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (enemy.board[s] && !unitHasShroud(enemy.board[s])) validSlots.push(s);
      }
      if (validSlots.length === 0) return false;
      G.pendingPrompt = {
        kind: 'TARGET_ENEMY',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '連環',
        desc: '指定一名敵方武將施加「鐵索」（2大回合，受傷時左右相鄰敵將同步受 1 傷）：',
        context: { type: 'PANGTONG_LIANHUAN', sourceSlot: slotIdx, cost: 1, validSlots }
      };
      return true;
    }

    if (u.id === 'wei_zhenji') {
      let bestS = -1, bestA = -1;
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (enemy.board[s] && getUnitAtk(enemy.board[s], G) > bestA) { bestA = getUnitAtk(enemy.board[s], G); bestS = s; }
      }
      if (bestS === -1) return false;
      spendFood(p, 1, 'TACTIC');
      u.activeUsedThisTurn = true;
      u.activeUsesTotal = (u.activeUsesTotal || 0) + 1;
      G.actedThisTurn = true;
      playSound(G, 'playTactic');
      triggerSimayiFanshi(G, pIdx);
      applyEffect(G, enemyIdx, bestS, { type: 'atk_buff', val: -2, halfTurns: 2, label: '傾國-2攻' });
      pushSkillAnim(G, pIdx, u, '傾國', `使敵方最高攻【${enemy.board[bestS].name}】-2 攻（1大回合）！`, 'skill');
      addLog(G, `🌙【甄姬·傾國】使敵方最高攻【${enemy.board[bestS].name}】攻擊力 -2（持續 1 大回合）！`);
      cleanupDeadUnits(G);
      checkVictory(G);
      if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
        global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
      }
      return true;
    }

    if (u.id === 'wei_xunyu') {
      const validSlots = [];
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (enemy.board[s] && !unitHasShroud(enemy.board[s])) validSlots.push(s);
      }
      if (validSlots.length === 0) return false;
      G.pendingPrompt = {
        kind: 'TARGET_ENEMY',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '驅虎',
        desc: '指定一名敵將，使其對相鄰敵將造成等同自身攻擊力的傷害（無相鄰則改受 2 傷且 -2 攻）：',
        context: { type: 'XUNYU_QUHU', sourceSlot: slotIdx, cost: 1, validSlots }
      };
      return true;
    }

    if (u.id === 'wu_sunshangxiang') {
      if (p.hand.length === 0) return false;
      G.pendingPrompt = {
        kind: 'GUYONG_DISCARD',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '結姻',
        slotIdx,
        context: { type: 'SUNSHANGXIANG_JIEYIN', sourceSlot: slotIdx }
      };
      return true;
    }

    if (u.id === 'wu_lusu') {
      if (p.hand.length === 0) return false;
      G.pendingPrompt = {
        kind: 'GUYONG_DISCARD',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '締盟',
        slotIdx,
        context: { type: 'LUSU_DIMENG', sourceSlot: slotIdx }
      };
      return true;
    }

    if (u.id === 'qun_hetaihou') {
      const options = [];
      if (p.hp > 3 && enemy.board.some(eu => eu && eu.effects.some(e => e.type === 'poison'))) {
        options.push({ id: 'hetaihou_detonate', label: '① 耗 3 國力：對所有中毒敵將造 1 傷並抽 1 牌（擊殺回 2 國力）' });
      }
      if (p.hp > 1 && enemy.board.some(eu => eu && !unitHasShroud(eu) && !eu.effects.some(e => e.type === 'poison'))) {
        options.push({ id: 'hetaihou_poison', label: '② 耗 1 國力：指定一名未中毒敵將施加「中毒」（2回合）' });
      }
      if (options.length === 0) return false;
      G.pendingPrompt = {
        kind: 'CHOICE',
        owner: pIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '戚亂',
        desc: '選擇【戚亂】發動效果（消耗 1 糧）：',
        options,
        context: { type: 'HETAIOU_QILUAN_CHOICE', sourceSlot: slotIdx }
      };
      return true;
    }

    if (u.id === 'qun_zhangxiu') {
      spendFood(p, 1, 'TACTIC');
      u.activeUsedThisTurn = true;
      u.activeUsesTotal = (u.activeUsesTotal || 0) + 1;
      G.actedThisTurn = true;
      playSound(G, 'playTactic');
      triggerSimayiFanshi(G, pIdx);
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (enemy.board[s]) {
          applyEffect(G, enemyIdx, s, { type: 'no_guard', val: 1, halfTurns: 1, label: '破衛' });
          applyEffect(G, enemyIdx, s, { type: 'no_active', val: 1, halfTurns: 1, label: '封技' });
        }
      }
      applyEffect(G, pIdx, slotIdx, { type: 'atk_buff', val: 2, halfTurns: 1, label: '雄亂+2攻' });
      u.xiongluanSilenceAtEnd = true;
      pushSkillAnim(G, pIdx, u, '雄亂', '封鎖敵全體護衛與主動技，自身 +2 攻（回合結束陷入沉默）！', 'buff');
      addLog(G, `🔱【張繡·雄亂】封鎖敵方全體護衛與主動技，自身本回合 +2 攻（回合結束後將永久沉默）！`);
      return true;
    }

    if (u.id === 'qun_jiaxu') {
      spendFood(p, 1, 'TACTIC');
      u.activeUsedThisTurn = true;
      u.activeUsesTotal = (u.activeUsesTotal || 0) + 1;
      G.actedThisTurn = true;
      playSound(G, 'playTactic');
      triggerSimayiFanshi(G, pIdx);

      if (enemy.hand.length === 0) {
        pushSkillAnim(G, pIdx, u, '亂武', '敵方無手牌！對敵全體造成 2 點傷害！', 'poison');
          if (!G.silent && G.stats && G.stats.players && G.stats.players[pIdx]) G.stats.players[pIdx].luanwuEmptyHandHit = true;
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s]) dealDamageToUnit(G, enemyIdx, s, 2, '【賈詡·亂武】');
        }
        cleanupDeadUnits(G);
        checkVictory(G);
        return true;
      }

      if (enemy.isAI) {
        const enemyUnits = enemy.board.filter(Boolean);
        const wouldKill = enemyUnits.some(eu => eu.hp <= 1);
        if (enemyUnits.length >= 2 || wouldKill) {
          // AI chooses to discard its least valuable hand card (highest cost or non-playable)
          const sorted = enemy.hand.slice().sort((a, b) => b.cost - a.cost);
          const pick = sorted[0];
          const idx = enemy.hand.findIndex(c => c.uid === pick.uid);
          if (idx !== -1) {
            const [removed] = enemy.hand.splice(idx, 1);
            pushToDiscardPile(G, enemyIdx, removed, 'DISCARD', '賈詡·亂武');
            triggerGuzhengOnDiscard(G, enemyIdx);
            pushSkillAnim(G, pIdx, u, '亂武', `敵方被迫棄置【${removed.name}】！`, 'poison');
            addLog(G, `☠️【賈詡·亂武】${enemy.name} 選擇棄置 1 張手牌【${removed.name}】。`);
          }
        } else {
          pushSkillAnim(G, pIdx, u, '亂武', '敵方選擇承受全體 1 傷且 -1 攻（1大回合）！', 'poison');
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (enemy.board[s]) {
              dealDamageToUnit(G, enemyIdx, s, 1, '【賈詡·亂武】');
              if (enemy.board[s] && enemy.board[s].hp > 0) {
                applyEffect(G, enemyIdx, s, { type: 'atk_buff', val: -1, halfTurns: 2, label: '-1攻' });
              }
            }
          }
          addLog(G, `☠️【賈詡·亂武】${enemy.name} 選擇保留手牌，敵全體受 1 傷且 -1 攻（1大回合）！`);
        }
        cleanupDeadUnits(G);
        checkVictory(G);
        return true;
      }

      G.pendingPrompt = {
        kind: 'JIAXU_LUANWU',
        owner: enemyIdx,
        sourceName: u.name,
        sourceIcon: u.icon,
        skillName: '亂武',
        desc: '敵方【賈詡】發動【亂武】！請二選一：點選棄置 1 張手牌，或承受己方全體武將 1 傷且 -1 攻（1大回合）。',
        context: { attackerOwner: pIdx, sourceSlot: slotIdx }
      };
      return true;
    }



    // Direct active skills (no modal needed)
    spendFood(p, u.activeSkill.cost, 'TACTIC');
    u.activeUsedThisTurn = true;
    u.activeUsesTotal = (u.activeUsesTotal || 0) + 1;
    G.actedThisTurn = true;
    playSound(G, 'playTactic');

    switch (u.id) {

      case 'wei_caoren':
        // v3.2: 1糧，取消自降 1 攻，自己與相鄰友軍 +1 臨時護甲（1大回合）
        pushSkillAnim(G, pIdx, u, '據守', '自己與相鄰友軍 +1 臨時護甲（1大回合）！', 'shield');
        for (let s = Math.max(0, slotIdx - 1); s <= Math.min(BOARD_SIZE - 1, slotIdx + 1); s++) {
          if (p.board[s]) {
            applyEffect(G, pIdx, s, { type: 'armor_buff', val: 1, halfTurns: 2, label: '+1甲' });
            pushVfx(G, `unit-${pIdx}-${s}`, '+1🛡️', 'text-sky-300');
          }
        }
        addLog(G, `🏰【曹仁·據守】消耗 1 糧，自身 -1 攻，自己及相鄰友軍獲得 +1 臨時護甲（1大回合）！`);
        break;
      case 'qun_diaochan': {
        let bestSlot = -1, bestAtk = -1;
        for (let s = 0; s < BOARD_SIZE; s++) {
          const eu = enemy.board[s];
          if (eu && getUnitAtk(eu, G) > bestAtk) { bestAtk = getUnitAtk(eu, G); bestSlot = s; }
        }
        const rem = Math.max(0, 2 - u.activeUsesTotal);
        pushSkillAnim(G, pIdx, u, '離間', bestSlot !== -1 ? `使敵方【${enemy.board[bestSlot].name}】-2 攻擊力（剩餘 ${rem} 次）！` : '敵方無武將。', 'skill');
        if (bestSlot !== -1) {
          applyEffect(G, enemyIdx, bestSlot, { type: 'atk_buff', val: -2, halfTurns: 2, label: '-2攻' });
          pushVfx(G, `unit-${enemyIdx}-${bestSlot}`, '-2攻', 'text-indigo-300');
          addLog(G, `🌸【貂蟬·離間】使敵方【${enemy.board[bestSlot].name}】攻擊力 -2（1大回合，剩餘 ${rem}/2 次）！`);
        }
        break;
      }
      case 'wu_huanggai':
        pushSkillAnim(G, pIdx, u, '苦肉', '自損 2 點國力，抽 1 張牌並獲得 +1 臨時糧草！', 'burn');
        dealDamageToHero(G, pIdx, 2, '【黃蓋·苦肉】');
        drawCard(G, pIdx, '黃蓋·苦肉');
        p.tempFood += 1;
        pushVfx(G, `hero-${pIdx}`, '+1 臨糧', 'text-amber-300');
        break;
      case 'wei_guojia': {
        const drawn = drawCard(G, pIdx, '郭嘉·奇佐');
        if (drawn && drawn.type === 'TACTIC' && drawn.cost > 1) {
          drawn.cost -= 1;
          drawn.tempCostMod = (drawn.tempCostMod || 0) - 1;
          drawn.debuffExpiresAfterTurn = p.turnsTaken;
        }
        break;
      }
      case 'shu_liyan':
        if (p.reserveFood >= 1) {
          p.reserveFood -= 1;
          p.tempFood += 2;
        } else {
          addReserveFood(G, pIdx, 1, '【李嚴·督糧】');
        }
        break;
      case 'wei_simayi': {
        const stacks = u.quanmou || 0;
        u.quanmou = 0;
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s]) dealDamageToUnit(G, enemyIdx, s, stacks, '【司馬懿·反噬】');
        }
        buffUnitStats(G, pIdx, slotIdx, 2, 2, '【司馬懿·反噬】');
        break;
      }
    }

    triggerSimayiFanshi(G, pIdx);
    cleanupDeadUnits(G);
    checkVictory(G);
    if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
      global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
    }
    if (pIdx === 0) recordAllyBoardPeak(G);
    return true;
  }

  function resolvePendingPrompt(G, pIdx, response) {
    const prompt = G.pendingPrompt;
    if (!prompt || prompt.owner !== pIdx) return false;
    const p = G.players[pIdx];
    const enemyIdx = 1 - pIdx;
    const enemy = G.players[enemyIdx];

    if (prompt.kind === 'REVEAL_ENEMY_HAND') {
      G.pendingPrompt = null;
      return true;
    }

    if (prompt.kind === 'PICK_ENEMY_HAND') {
      const cardUid = response && response.cardUid;
      const targetCard = enemy.hand.find(c => c.uid === cardUid) || enemy.hand[0];
      G.pendingPrompt = null;
      if (!targetCard) return true;
      const srcUnit = p.board[prompt.context.sourceSlot] || { name: prompt.sourceName, icon: prompt.sourceIcon, faction: p.faction, slot: prompt.context.sourceSlot };
      const expiresAfter = enemy.turnsTaken + 1;
      if (targetCard.type === 'TACTIC') {
        targetCard.cost += 1;
        targetCard.tempCostMod = (targetCard.tempCostMod || 0) + 1;
        targetCard.debuffExpiresAfterTurn = expiresAfter;
        pushSkillAnim(G, pIdx, srcUnit, '料敵', `洞悉【${targetCard.name}】（謀略），下回合費用 +1！`, 'skill');
        addLog(G, `🎯【張郃·料敵】選中敵方手牌【${targetCard.name}】，使其下回合費用 +1（變為 ${targetCard.cost} 糧）！`);
      } else {
        const atkDrop = Math.min(1, targetCard.baseAtk);
        const hpDrop = targetCard.baseHp > 1 ? 1 : 0;
        targetCard.baseAtk -= atkDrop;
        targetCard.baseHp -= hpDrop;
        targetCard.tempAtkDrop = (targetCard.tempAtkDrop || 0) + atkDrop;
        targetCard.tempHpDrop = (targetCard.tempHpDrop || 0) + hpDrop;
        targetCard.debuffExpiresAfterTurn = expiresAfter;
        pushSkillAnim(G, pIdx, srcUnit, '料敵', `洞悉【${targetCard.name}】（武將），下回合 -1/-1！`, 'skill');
        addLog(G, `🎯【張郃·料敵】選中敵方手牌【${targetCard.name}】，使其下回合變為 ${targetCard.baseAtk}/${targetCard.baseHp}！`);
      }
      return true;
    }

    if (prompt.kind === 'DISCARD') {
      const uids = Array.isArray(response && response.selectedUids) ? response.selectedUids : [];
      if (uids.length < prompt.count) return false;
      const toDrop = new Set(uids.slice(0, prompt.count));
      const kept = [];
      for (const c of p.hand) {
        if (toDrop.has(c.uid)) {
          pushToDiscardPile(G, pIdx, c, 'DISCARD', '手牌上限');
          addLog(G, `【手牌上限】${p.name} 棄置了【${c.name}】。`);
        } else {
          kept.push(c);
        }
      }
      p.hand = kept;
      triggerGuzhengOnDiscard(G, pIdx);
      G.pendingPrompt = null;
      if (prompt.afterEndTurn) {
        finishEndTurn(G);
      }
      return true;
    }

    if (prompt.kind === 'ZHIHENG') {
      const uids = Array.isArray(response && response.selectedUids) ? response.selectedUids : [];
      if (uids.length === 0) {
        G.pendingPrompt = null;
        return true;
      }
      const x = Math.min(3, uids.length);
      const u = p.board[prompt.slotIdx];
      if (!u) { G.pendingPrompt = null; return false; }

      u.activeUsedThisTurn = true;
      u.activeUsesTotal = (u.activeUsesTotal || 0) + 1;
      G.actedThisTurn = true;
      const dropSet = new Set(uids.slice(0, x));
      const kept = [];
      const droppedCards = [];
      for (const c of p.hand) {
        if (dropSet.has(c.uid)) droppedCards.push(c);
        else kept.push(c);
      }
      const dropped = droppedCards.length;
      p.hand = kept;
      if (dropped > 0) triggerGuzhengOnDiscard(G, pIdx);
      for (let i = 0; i < dropped; i++) drawCard(G, pIdx, '孫權·制衡');
      if (dropped >= 2) {
        drawCard(G, pIdx, '孫權·制衡額外');
        addReserveFood(G, pIdx, 1, '【孫權·制衡】');
      }
      for (const dc of droppedCards) shuffleIntoDeck(p, dc);
      if (dropped > 0) addLog(G, `♻️【孫權·制衡】已將 ${dropped} 張棄牌洗回牌庫。`);
      triggerSimayiFanshi(G, pIdx);
      G.pendingPrompt = null;
      checkVictory(G);
      return true;
    }

    if (prompt.kind === 'GUYONG_DISCARD') {
      const cardUid = response && response.cardUid;
      const idx = p.hand.findIndex(c => c.uid === cardUid);
      const u = p.board[prompt.slotIdx];
      if (idx === -1 || !u || getTotalFood(p, 'TACTIC') < 1) {
        G.pendingPrompt = null;
        return false;
      }
      spendFood(p, 1, 'TACTIC');
      u.activeUsedThisTurn = true;
      u.activeUsesTotal = (u.activeUsesTotal || 0) + 1;
      G.actedThisTurn = true;
      const [dropped] = p.hand.splice(idx, 1);
      triggerGuzhengOnDiscard(G, pIdx);
      const pType = prompt.context && prompt.context.type;
      if (pType === 'LUSU_DIMENG') {
        shuffleIntoDeck(p, dropped);
        if (enemy.hand.length > 0) {
          const rIdx = Math.floor(Math.random() * enemy.hand.length);
          const [eDrop] = enemy.hand.splice(rIdx, 1);
          pushToDiscardPile(G, enemyIdx, eDrop, 'DISCARD', '魯肅·締盟');
          triggerGuzhengOnDiscard(G, enemyIdx);
          addLog(G, `🤝【魯肅·締盟】迫使 ${enemy.name} 隨機棄置【${eDrop.name}】！`);
        }
        drawCard(G, pIdx, '魯肅·締盟');
        if (dropped.type === 'TACTIC' && enemy.reserveFood > 0) {
          enemy.reserveFood = Math.max(0, enemy.reserveFood - 1);
          pushVfx(G, `hero-${enemyIdx}`, '-1 糧倉', 'text-rose-400');
        }
        pushSkillAnim(G, pIdx, u, '締盟', `洗回【${dropped.name}】並抽 1 牌，迫敵棄 1 牌${dropped.type === 'TACTIC' ? '且損 1 糧倉' : ''}！`, 'skill');
      } else if (pType === 'SUNSHANGXIANG_JIEYIN') {
        shuffleIntoDeck(p, dropped);
        addLog(G, `🏹【孫尚香·結姻】已將【${dropped.name}】洗回牌庫，請選擇一名受傷友軍。`);
        triggerSimayiFanshi(G, pIdx);
        G.pendingPrompt = {
          kind: 'TARGET_ALLY',
          owner: pIdx,
          sourceName: u.name,
          sourceIcon: u.icon,
          skillName: '結姻',
          desc: '選擇一名受傷友方武將，與孫尚香各回復 2 血並本回合 +1 攻（若為蜀將額外抽 1 牌）：',
          context: { type: 'SUNSHANGXIANG_JIEYIN_TARGET', sourceSlot: prompt.slotIdx, excludeSlot: prompt.slotIdx, injuredOnly: true }
        };
        return true;
      } else {
        addReserveFood(G, pIdx, 1, '【顧雍·慎行】');
        drawCard(G, pIdx, '顧雍·慎行');
        if (dropped.type === 'TACTIC') drawCard(G, pIdx, '顧雍·慎行');
        shuffleIntoDeck(p, dropped);
        addLog(G, `♻️【顧雍·慎行】已將【${dropped.name}】洗回牌庫。`);
      }
      triggerSimayiFanshi(G, pIdx);
      G.pendingPrompt = null;
      checkVictory(G);
      return true;
    }

    if (prompt.kind === 'ZHUGEKE_DISCARD') {
      if (response && response.cancel) {
        G.pendingPrompt = null;
        return true;
      }
      const uids = Array.isArray(response && response.selectedUids) ? response.selectedUids : [];
      if (uids.length === 0) {
        G.pendingPrompt = null;
        return true;
      }
      const u = p.board[prompt.slotIdx];
      if (!u || getTotalFood(p, 'TACTIC') < 1) {
        G.pendingPrompt = null;
        return false;
      }
      const maxDrop = Math.min(2, p.hand.length);
      const dropSet = new Set(uids.slice(0, maxDrop));
      const kept = [];
      const droppedCards = [];
      for (const c of p.hand) {
        if (dropSet.has(c.uid)) droppedCards.push(c);
        else kept.push(c);
      }
      if (droppedCards.length === 0) {
        G.pendingPrompt = null;
        return false;
      }
      spendFood(p, 1, 'TACTIC');
      u.activeUsedThisTurn = true;
      u.activeUsesTotal = (u.activeUsesTotal || 0) + 1;
      G.actedThisTurn = true;
      playSound(G, 'playTactic');
      p.hand = kept;
      triggerGuzhengOnDiscard(G, pIdx);
      for (const dc of droppedCards) shuffleIntoDeck(p, dc);
      const dmg = droppedCards.length;
      let killedAny = false;
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (enemy.board[s]) {
          const res = dealDamageToUnit(G, enemyIdx, s, dmg, '【諸葛恪·專權】');
          if (res.killed) killedAny = true;
        }
      }
      if (!killedAny) {
        dealDamageToHero(G, pIdx, 1, '【諸葛恪·專權反噬】', { selfDamage: true });
      }
      pushSkillAnim(G, pIdx, u, '專權', `洗回 ${dmg} 牌，對敵方全體造 ${dmg} 傷${killedAny ? '！' : '（未擊殺，己方國力 -1）！'}`, 'slash');
      addLog(G, `📜【諸葛恪·專權】洗回 ${dmg} 張手牌，對敵全體武將造成 ${dmg} 點傷害${killedAny ? '' : '（未擊殺任何敵將，己方國力 -1）'}！`);
      triggerSimayiFanshi(G, pIdx);
      G.pendingPrompt = null;
      cleanupDeadUnits(G);
      checkVictory(G);
      if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
        global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
      }
      return true;
    }

    if (prompt.kind === 'ZHANGZHAO_DISCARD') {
      const cardUid = response && response.cardUid;
      G.pendingPrompt = null;
      if (!cardUid) return true;
      const idx = p.hand.findIndex(c => c.uid === cardUid);
      if (idx === -1) return true;
      const [dropped] = p.hand.splice(idx, 1);
      triggerGuzhengOnDiscard(G, pIdx);
      drawCard(G, pIdx, '張昭·固政');
      shuffleIntoDeck(p, dropped);
      addLog(G, `♻️【張昭·固政】已將【${dropped.name}】洗回牌庫。`);
      return true;
    }

    if (prompt.kind === 'JIAXU_LUANWU') {
      const mode = response && response.mode;
      G.pendingPrompt = null;
      if (mode === 'DISCARD') {
        const uid = response.cardUid;
        const idx = p.hand.findIndex(c => c.uid === uid);
        if (idx === -1) return false;
        const [removed] = p.hand.splice(idx, 1);
        pushToDiscardPile(G, pIdx, removed, 'DISCARD', '賈詡·亂武');
        triggerGuzhengOnDiscard(G, pIdx);
        addLog(G, `☠️【賈詡·亂武】${p.name} 選擇棄置手牌【${removed.name}】。`);
      } else {
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (p.board[s]) {
            dealDamageToUnit(G, pIdx, s, 1, '【賈詡·亂武】');
            if (p.board[s] && p.board[s].hp > 0) {
              applyEffect(G, pIdx, s, { type: 'atk_buff', val: -1, halfTurns: 2, label: '-1攻' });
            }
          }
        }
        addLog(G, `☠️【賈詡·亂武】${p.name} 選擇保留手牌，全體武將受 1 傷且 -1 攻（1大回合）！`);
      }
      cleanupDeadUnits(G);
      checkVictory(G);
      if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
        global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
      }
      return true;
    }

    if (prompt.kind === 'TARGET_ALLY') {
      if (response && response.cancel && prompt.context && prompt.context.cost) {
        G.pendingPrompt = null;
        return true;
      }
      const slot = response && typeof response.slot === 'number' ? response.slot : -1;
      if (prompt.context && typeof prompt.context.excludeSlot === 'number' && slot === prompt.context.excludeSlot) return false;
      const au = p.board[slot];
      if (!au) return false;
      const srcUnit = p.board[prompt.context.sourceSlot];
      if (prompt.context && prompt.context.cost) {
        if (getTotalFood(p, 'TACTIC') < prompt.context.cost) return false;
        spendFood(p, prompt.context.cost, 'TACTIC');
        if (srcUnit) {
          srcUnit.activeUsedThisTurn = true;
          srcUnit.activeUsesTotal = (srcUnit.activeUsesTotal || 0) + 1;
        }
        G.actedThisTurn = true;
        playSound(G, 'playTactic');
        triggerSimayiFanshi(G, pIdx);
      }
      G.pendingPrompt = null;
      if (prompt.context.type === 'FAZHENG_SNIPE') {
        applyEffect(G, pIdx, slot, { type: 'snipe_buff', val: 1, halfTurns: 1, label: '狙擊' });
      } else if (prompt.context.type === 'CHENGONG_MINGCE') {
        applyEffect(G, pIdx, slot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '明策+1攻' });
        applyEffect(G, pIdx, slot, { type: 'next_attack_pierce', val: 1, halfTurns: 1, label: '本次破甲' });
        if (srcUnit) pushSkillAnim(G, pIdx, srcUnit, '明策', `使【${au.name}】本回合 +1 攻且本次攻擊破甲！`, 'buff');
        pushVfx(G, `unit-${pIdx}-${slot}`, '+1攻 破甲', 'text-amber-300');
        addLog(G, `📜【陳宮·明策】使【${au.name}】本回合 +1 攻且本次攻擊獲得破甲！`);
      } else if (prompt.context.type === 'SUNSHANGXIANG_JIEYIN_TARGET') {
        const srcU = p.board[prompt.context.sourceSlot];
        if (srcU) {
          healUnit(G, pIdx, prompt.context.sourceSlot, 2, '【孫尚香·結姻】');
          applyEffect(G, pIdx, prompt.context.sourceSlot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '結姻+1攻' });
        }
        healUnit(G, pIdx, slot, 2, '【孫尚香·結姻】');
        applyEffect(G, pIdx, slot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '結姻+1攻' });
        const isShu = au.faction === 'SHU';
        if (isShu) drawCard(G, pIdx, '孫尚香·結姻');
        pushSkillAnim(G, pIdx, srcUnit, '結姻', `與【${au.name}】各回 2 血並 +1 攻${isShu ? '（蜀將額外抽 1 牌）' : ''}！`, 'buff');
      } else if (prompt.context.type === 'LIUSHAN_FANGQUAN') {
        if (srcUnit) {
          srcUnit.activeUsedThisTurn = true;
          srcUnit.activeUsesTotal = (srcUnit.activeUsesTotal || 0) + 1;
          srcUnit.attacksUsed = 99;
        }
        G.actedThisTurn = true;
        p.tempFood += 1;
        applyEffect(G, pIdx, slot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '+1攻' });
        if (au.id === 'shu_zhugeliang' || au.id === 'shu_jiangwei') {
          drawCard(G, pIdx, '劉禪·放權');
        }
        triggerSimayiFanshi(G, pIdx);
        checkVictory(G);
      } else if (prompt.context.type === 'SHU_MIZHU_SANCAI') {
        buffUnitStats(G, pIdx, slot, 1, 1, '【糜竺·散財】');
        healHero(G, pIdx, 1, '【糜竺·散財】');
        const isShu = au.faction === 'SHU';
        if (isShu) {
          applyEffect(G, pIdx, slot, { type: 'armor_buff', val: 1, halfTurns: 2, label: '散財+1甲' });
          pushVfx(G, `unit-${pIdx}-${slot}`, '+1🛡️', 'text-sky-300');
        }
        pushSkillAnim(G, pIdx, srcUnit, '散財', `使【${au.name}】永久 +1/+1 並回 1 國力${isShu ? '（蜀將 +1 臨時護甲）' : ''}！`, 'buff');
        checkVictory(G);
      } else if (prompt.context.type === 'QUN_KUAILIANG_SHENSHI') {
        addReserveFood(G, pIdx, 1, '【蒯良·審時】');
        buffUnitStats(G, pIdx, slot, 0, 2, '【蒯良·審時】');
        pushSkillAnim(G, pIdx, srcUnit, '審時', `存入 1 糧倉，並使【${au.name}】永久 +0/+2！`, 'buff');
        checkVictory(G);
      }
      if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
        global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
      }
      return true;
    }

    if (prompt.kind === 'TARGET_ENEMY') {
      if (response && response.cancel && (!enemy.board.some(eu => eu !== null) || prompt.context.cost)) {
        G.pendingPrompt = null;
        return true;
      }
      const slot = response && typeof response.slot === 'number' ? response.slot : -1;
      const eu = enemy.board[slot];
      if (!eu) return false;
      const srcUnit = p.board[prompt.context.sourceSlot] || { name: prompt.sourceName, icon: prompt.sourceIcon, faction: p.faction, slot: prompt.context.sourceSlot };

      if (prompt.context.cost) {
        if (prompt.context.type === 'ZHANGJIAO_LEIJI') {
          const turbanSlot = p.board.findIndex(au => au && au.id === 'qun_yellow_turban');
          if (turbanSlot !== -1) {
            if (getTotalFood(p, 'TACTIC') < prompt.context.cost) return false;
            p.board[turbanSlot] = null;
            pushToDiscardPile(G, pIdx, createCardInstance('qun_yellow_turban'), 'DEAD', '黃巾獻祭');
            spendFood(p, prompt.context.cost, 'TACTIC');
          } else {
            if (p.reserveFood < 1 || (p.food + p.tempFood + (p.reserveFood - 1)) < prompt.context.cost) return false;
            p.reserveFood -= 1;
            spendFood(p, prompt.context.cost, 'TACTIC');
          }
        } else {
          if (getTotalFood(p, 'TACTIC') < prompt.context.cost) return false;
          spendFood(p, prompt.context.cost, 'TACTIC');
        }
        if (p.board[prompt.context.sourceSlot]) {
          p.board[prompt.context.sourceSlot].activeUsedThisTurn = true;
          p.board[prompt.context.sourceSlot].activeUsesTotal = (p.board[prompt.context.sourceSlot].activeUsesTotal || 0) + 1;
        }
        G.actedThisTurn = true;
        playSound(G, 'playTactic');
        triggerSimayiFanshi(G, pIdx);
      }

      G.pendingPrompt = null;

      if (prompt.context.type === 'SILENCE') {
        pushSkillAnim(G, pIdx, srcUnit, prompt.skillName, `使【${eu.name}】失去所有技能！`, 'silence');
        silenceUnit(G, enemyIdx, slot, `【${srcUnit.name}·${prompt.skillName}】`);
      } else if (prompt.context.type === 'LUMENG_GONGXIN') {
        // v3.2: 技能之後 2 大回合無效 + 攻擊力 -1（2大回合）
        pushSkillAnim(G, pIdx, srcUnit, '攻心', `使【${eu.name}】2 大回合內技能無效且攻擊力 -1！`, 'silence');
        applyEffect(G, enemyIdx, slot, { type: 'temp_silence', val: 1, halfTurns: 4, label: '技能無效' });
        applyEffect(G, enemyIdx, slot, { type: 'atk_buff', val: -1, halfTurns: 4, label: '-1攻' });
        pushVfx(G, `unit-${enemyIdx}-${slot}`, '🔇技無效 -1攻', 'text-indigo-300');
        addLog(G, `⛵【呂蒙·攻心】使【${eu.name}】技能 2 大回合無效且攻擊力 -1！`);
      } else if (prompt.context.type === 'SIMAYI_LANGGU') {
        // v3.1: 指定敵將 -1 攻且下回合無法用主動技（1大回合）
        pushSkillAnim(G, pIdx, srcUnit, '狼顧', `震懾【${eu.name}】！攻擊力 -1 且下回合無法使用主動技！`, 'skill');
        applyEffect(G, enemyIdx, slot, { type: 'atk_buff', val: -1, halfTurns: 2, label: '-1攻' });
        applyEffect(G, enemyIdx, slot, { type: 'no_active', val: 1, halfTurns: 2, label: '禁主動' });
        pushVfx(G, `unit-${enemyIdx}-${slot}`, '-1攻 禁主動', 'text-indigo-300');
        addLog(G, `🐺【司馬懿·狼顧】使【${eu.name}】攻擊力 -1 且下回合無法使用主動技（1大回合）！`);
      } else if (prompt.context.type === 'SHENSHE') {
        pushSkillAnim(G, pIdx, srcUnit, '神射', `遠射【${eu.name}】造成 2 點傷害（無反擊）！`, 'slash');
        const res = dealDamageToUnit(G, enemyIdx, slot, 2, '【太史慈·神射】');
        cleanupDeadUnits(G);
        if (res.killed && p.board[prompt.context.sourceSlot]) {
          buffUnitStats(G, pIdx, prompt.context.sourceSlot, 1, 1, '【太史慈·神射擊殺】');
        }
      } else if (prompt.context.type === 'FREEZE') {
        eu.frozenNextTurn = true;
        pushSkillAnim(G, pIdx, srcUnit, '緩兵', `牽制【${eu.name}】，使其下回合無法攻擊！`, 'skill');
        pushVfx(G, `unit-${enemyIdx}-${slot}`, '🕊️緩兵', 'text-sky-300');
        addLog(G, `🕊️【諸葛瑾·緩兵】使敵方【${eu.name}】下回合無法攻擊！`);
      } else if (prompt.context.type === 'XUNYOU_DMG') {
        pushSkillAnim(G, pIdx, srcUnit, '奇策', `對【${eu.name}】造成 3 點傷害！`, 'burn');
        dealDamageToUnit(G, enemyIdx, slot, 3, '【荀攸·奇策】');
      } else if (prompt.context.type === 'XUSHENG_POJUN') {
        const wasGuard = unitHasGuard(eu);
        eu.armor = 0;
        eu.frozenNextTurn = true;
        if (wasGuard) {
          dealDamageToUnit(G, enemyIdx, slot, 2, '【徐盛·破軍】');
        }
      } else if (prompt.context.type === 'ZHANGJIAO_LEIJI') {
        pushSkillAnim(G, pIdx, srcUnit, '雷擊', `天雷轟擊【${eu.name}】造成 3 點傷害並回復自身 1 血！`, 'burn');
        dealDamageToUnit(G, enemyIdx, slot, 3, '【張角·雷擊】');
        if (p.board[prompt.context.sourceSlot]) {
          healUnit(G, pIdx, prompt.context.sourceSlot, 1, '【張角·雷擊】');
        }
      } else if (prompt.context.type === 'DIANWEI_QIANGXI') {
        pushSkillAnim(G, pIdx, srcUnit, '強襲', `自損 1 血，對【${eu.name}】造成 2 點傷害！`, 'slash');
        if (p.board[prompt.context.sourceSlot]) {
          dealDamageToUnit(G, pIdx, prompt.context.sourceSlot, 1, '【典韋·強襲自損】', { ignoreArmor: true, selfDamage: true });
        }
        dealDamageToUnit(G, enemyIdx, slot, 2, '【典韋·強襲】', { ignoreArmor: true, sourceOwner: pIdx, sourceUnit: srcUnit });
      } else if (prompt.context.type === 'JIAXU_WANSHA') {
        dispelPositiveBuffs(eu);
        pushSkillAnim(G, pIdx, srcUnit, '完殺', `清除敵方【${eu.name}】所有正向增益！`, 'poison');
        pushVfx(G, `unit-${enemyIdx}-${slot}`, '☠️驅散增益', 'text-purple-300');
        addLog(G, `☠️【賈詡·完殺】清除了敵方【${eu.name}】的所有正向增益（攻／甲／護衛增益）！`);
      } else if (prompt.context.type === 'LUXUN_LIANYING') {
        pushSkillAnim(G, pIdx, srcUnit, '連營', `火燒【${eu.name}】2傷並向左右相鄰蔓延！`, 'burn');
        dealDamageToUnit(G, enemyIdx, slot, 2, '【陸遜·連營】');
        if (enemy.board[slot] && enemy.board[slot].hp > 0) {
          applyEffect(G, enemyIdx, slot, { type: 'burn', val: 1, turns: 2, label: '灼燒' });
        }
        for (const adj of [slot - 1, slot + 1]) {
          if (adj >= 0 && adj < BOARD_SIZE && enemy.board[adj]) {
            dealDamageToUnit(G, enemyIdx, adj, 1, '【陸遜·連營蔓延】');
            if (enemy.board[adj] && enemy.board[adj].hp > 0) {
              applyEffect(G, enemyIdx, adj, { type: 'burn', val: 1, turns: 2, label: '灼燒' });
            }
          }
        }
      } else if (prompt.context.type === 'PANGTONG_XIANCE_SINGLE') {
        pushSkillAnim(G, pIdx, srcUnit, '獻策', `重創敵將【${eu.name}】2傷、-1攻並施加鐵索（2大回合）！`, 'burn');
        applyEffect(G, enemyIdx, slot, { type: 'atk_buff', val: -1, halfTurns: 4, label: '獻策-1攻' });
        applyEffect(G, enemyIdx, slot, { type: 'chained', val: 1, halfTurns: 4, label: '鐵索' });
        dealDamageToUnit(G, enemyIdx, slot, 2, '【龐統·獻策】');
        addLog(G, `🔥【龐統·獻策】使敵方【${eu.name}】-1 攻、施加「鐵索」（2大回合）並造成 2 點傷害！`);
      } else if (prompt.context.type === 'PANGTONG_LIANHUAN') {
        spendFood(p, 1, 'TACTIC');
        if (p.board[prompt.context.sourceSlot]) {
          p.board[prompt.context.sourceSlot].activeUsedThisTurn = true;
          p.board[prompt.context.sourceSlot].activeUsesTotal = (p.board[prompt.context.sourceSlot].activeUsesTotal || 0) + 1;
        }
        G.actedThisTurn = true;
        triggerSimayiFanshi(G, pIdx);
        applyEffect(G, enemyIdx, slot, { type: 'chained', val: 1, halfTurns: 4, label: '鐵索' });
        pushSkillAnim(G, pIdx, srcUnit, '連環', `對【${eu.name}】施加鐵索（2大回合）！`, 'burn');
        addLog(G, `⛓️【龐統·連環】對敵方【${eu.name}】施加「鐵索」（2大回合），受傷時左右相鄰敵將同步受 1 傷！`);
      } else if (prompt.context.type === 'XUNYU_QUHU') {
        spendFood(p, 1, 'TACTIC');
        if (p.board[prompt.context.sourceSlot]) {
          p.board[prompt.context.sourceSlot].activeUsedThisTurn = true;
          p.board[prompt.context.sourceSlot].activeUsesTotal = (p.board[prompt.context.sourceSlot].activeUsesTotal || 0) + 1;
        }
        G.actedThisTurn = true;
        triggerSimayiFanshi(G, pIdx);
        const adjSlots = [slot - 1, slot + 1].filter(s => s >= 0 && s < BOARD_SIZE && enemy.board[s]);
        if (adjSlots.length > 0) {
          // 優先撞擊攻擊力較高的相鄰敵將
          adjSlots.sort((a, b) => getUnitAtk(enemy.board[b], G) - getUnitAtk(enemy.board[a], G));
          const hitSlot = adjSlots[0];
          const dmg = Math.max(1, getUnitAtk(eu, G));
          const hitName = enemy.board[hitSlot].name;
          pushSkillAnim(G, pIdx, srcUnit, '驅虎', `驅使【${eu.name}】對相鄰【${hitName}】造成 ${dmg} 點傷害！`, 'burn');
          dealDamageToUnit(G, enemyIdx, hitSlot, dmg, '【荀彧·驅虎】');
          addLog(G, `📜【荀彧·驅虎】驅使【${eu.name}】撞擊相鄰【${hitName}】，造成 ${dmg} 點傷害！`);
        } else {
          pushSkillAnim(G, pIdx, srcUnit, '驅虎', `目標無相鄰友軍，對【${eu.name}】造 2 傷且 -2 攻（2大回合）！`, 'burn');
          dealDamageToUnit(G, enemyIdx, slot, 2, '【荀彧·驅虎】');
          if (enemy.board[slot] && enemy.board[slot].hp > 0) {
            applyEffect(G, enemyIdx, slot, { type: 'atk_buff', val: -2, halfTurns: 4, label: '驅虎-2攻' });
          }
        }
      } else if (prompt.context.type === 'HETAIOU_ZHENDU') {
        applyEffect(G, enemyIdx, slot, { type: 'poison', val: 1, turns: 2, label: '中毒' });
        pushSkillAnim(G, pIdx, srcUnit, '鴆毒', `對【${eu.name}】施加中毒（2回合）！`, 'poison');
        addLog(G, `🧪【何太后·鴆毒】對敵方【${eu.name}】施加「中毒」（每回合 -1 血且 -1 攻，持續 2 回合）！`);
      } else if (prompt.context.type === 'HETAIOU_QILUAN_POISON') {
        spendFood(p, 1, 'TACTIC');
        if (p.board[prompt.context.sourceSlot]) {
          p.board[prompt.context.sourceSlot].activeUsedThisTurn = true;
          p.board[prompt.context.sourceSlot].activeUsesTotal = (p.board[prompt.context.sourceSlot].activeUsesTotal || 0) + 1;
        }
        G.actedThisTurn = true;
        triggerSimayiFanshi(G, pIdx);
        dealDamageToHero(G, pIdx, 1, '【何太后·戚亂】', { selfDamage: true });
        applyEffect(G, enemyIdx, slot, { type: 'poison', val: 1, turns: 2, label: '中毒' });
        pushSkillAnim(G, pIdx, srcUnit, '戚亂', `耗 1 國力，對【${eu.name}】施加中毒（2回合）！`, 'poison');
      } else if (prompt.context.type === 'ZHOUYU_HUOJI') {
        const hasBurn = eu.effects.some(e => e.type === 'burn');
        if (hasBurn) {
          pushSkillAnim(G, pIdx, srcUnit, '火計', `引爆【${eu.name}】灼燒！造成 2 傷並本回合 -1 攻！`, 'burn');
          dealDamageToUnit(G, enemyIdx, slot, 2, '【周瑜·火計】');
          if (enemy.board[slot] && enemy.board[slot].hp > 0) {
            applyEffect(G, enemyIdx, slot, { type: 'atk_buff', val: -1, halfTurns: 1, label: '-1攻' });
          }
        } else {
          pushSkillAnim(G, pIdx, srcUnit, '火計', `對【${eu.name}】施加灼燒（2回合）並抽 1 張牌！`, 'burn');
          applyEffect(G, enemyIdx, slot, { type: 'burn', val: 1, turns: 2, label: '灼燒' });
          drawCard(G, pIdx, '周瑜·火計');
        }
      } else if (prompt.context.type === 'WEI_CHENGYU_BENYU') {
        if (getUnitAtk(eu, G) > 2 || unitHasShroud(eu, G, enemyIdx, slot)) return false;
        dealDamageToUnit(G, enemyIdx, slot, 3, '【程昱·賁育】');
        enemy.nextTurnFoodPenalty = (enemy.nextTurnFoodPenalty || 0) + 1;
        pushVfx(G, `hero-${enemyIdx}`, '下回-1糧', 'text-rose-300');
        pushSkillAnim(G, pIdx, srcUnit, '賁育', `對【${eu.name}】造成 3 傷，並使敵方下回合糧草收入 -1！`, 'slash');
        addLog(G, `📜【程昱·賁育】對【${eu.name}】造成 3 點傷害，並使 ${enemy.name} 下回合糧草收入 -1！`);
      } else if (prompt.context.type === 'QUN_CHENDENG_FREEZE') {
        if (unitHasShroud(eu, G, enemyIdx, slot)) return false;
        eu.frozenNextTurn = true;
        pushVfx(G, `unit-${enemyIdx}-${slot}`, '🕊️下回禁攻', 'text-amber-300');
        const enemyCount = enemy.board.filter(x => x !== null).length;
        if (enemyCount > 2) {
          drawCard(G, enemyIdx, '陳登·周旋');
          pushSkillAnim(G, pIdx, srcUnit, '周旋', `使【${eu.name}】下回合無法攻擊（敵將 > 2，敵抽 1 牌）！`, 'skill');
        } else {
          pushSkillAnim(G, pIdx, srcUnit, '周旋', `使【${eu.name}】下回合無法攻擊（敵將 ≤ 2，敵不抽牌）！`, 'skill');
        }
      }
      cleanupDeadUnits(G);
      checkVictory(G);
      if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
        global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
      }
      return true;
    }

    if (prompt.kind === 'CHOICE') {
      const choiceId = response && response.choiceId;
      const srcSlot = prompt.context.sourceSlot;
      if (prompt.context.type === 'TORCH_PICK') {
        G.pendingPrompt = null;
        const pickUid = parseInt(String(choiceId).replace('torch_g_', ''), 10);
        const idx = p.graveyard.findIndex(c => c.uid === pickUid);
        if (idx !== -1) {
          const [picked] = p.graveyard.splice(idx, 1);
          const revived = createTorchRevivedCard(picked);
          if (revived) {
            shuffleIntoDeck(p, revived, G);
            addLog(G, `🏮【薪火相傳】將墓地的【${revived.name}】以費用 ${revived.cost} 糧（上限 6）洗回牌庫！`);
          }
        }
        drawCard(G, pIdx, '薪火相傳');
        cleanupDeadUnits(G);
        checkVictory(G);
        return true;
      }
      const u = p.board[srcSlot];
      G.pendingPrompt = null;
      if (!u) return false;

      if (prompt.context.cost) {
        if (getTotalFood(p, 'TACTIC') < prompt.context.cost) return false;
        spendFood(p, prompt.context.cost, 'TACTIC');
        u.activeUsedThisTurn = true;
        u.activeUsesTotal = (u.activeUsesTotal || 0) + 1;
        G.actedThisTurn = true;
        playSound(G, 'playTactic');
        triggerSimayiFanshi(G, pIdx);
      }
if (prompt.context.type === 'ZHAOYUN_QIJIN') {
        const destSlot = parseInt(String(choiceId).replace('zy_slot_', ''), 10);
        if (!Number.isNaN(destSlot) && destSlot >= 0 && destSlot < BOARD_SIZE && destSlot !== srcSlot && !(p.floodedSlots && p.floodedSlots[destSlot] > 0) && !isUnitMoveImmune(u, G, pIdx, srcSlot)) {
          const other = p.board[destSlot];
          if (other && isUnitMoveImmune(other, G, pIdx, destSlot)) {
            cleanupDeadUnits(G); checkVictory(G); return true;
          }
          p.board[destSlot] = u;
          p.board[srcSlot] = other;
          u.slot = destSlot;
          if (other) other.slot = srcSlot;
          // 解除自身負面減益
          const isNeg = ef => ef.type === 'burn' || ef.type === 'poison' || ef.type === 'temp_silence' || ef.type === 'no_active' || ef.type === 'no_guard' || ef.type === 'chained' || (ef.type === 'atk_buff' && ef.val < 0);
          u.frozenNextTurn = false;
          u.effects = u.effects.filter(ef => !isNeg(ef));
          applyEffect(G, pIdx, destSlot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '七進+1攻' });
          const hasFrontEnemy = Boolean(enemy.board[destSlot]);
          if (hasFrontEnemy) {
            applyEffect(G, pIdx, destSlot, { type: 'pierce_buff', val: 1, halfTurns: 1, label: '七進破甲' });
          }
          pushSkillAnim(G, pIdx, u, '七進七出', `轉進 ${SLOT_NAMES[destSlot]}，淨化並 +1 攻${hasFrontEnemy ? '且獲得破甲' : ''}！`, 'buff');
          addLog(G, `🐉【趙雲·七進七出】移動至 ${SLOT_NAMES[destSlot]}，解除負面減益並本回合 +1 攻${hasFrontEnemy ? '，正面對敵獲得「破甲」' : ''}！`);
          checkBaierLiubeiBond(G, pIdx);
        }
        cleanupDeadUnits(G); checkVictory(G); return true;
      } else if (prompt.context.type === 'PANGTONG_XIANCE') {
        const s = parseInt(String(choiceId).replace('pair_', ''), 10);
        if (!Number.isNaN(s) && s >= 0 && s < BOARD_SIZE - 1 && enemy.board[s] && enemy.board[s + 1]) {
          pushSkillAnim(G, pIdx, u, '獻策', `重創相鄰敵將【${enemy.board[s].name}】【${enemy.board[s+1].name}】各2傷且-1攻！`, 'burn');
          applyEffect(G, enemyIdx, s, { type: 'atk_buff', val: -1, halfTurns: 4, label: '獻策-1攻' });
          applyEffect(G, enemyIdx, s + 1, { type: 'atk_buff', val: -1, halfTurns: 4, label: '獻策-1攻' });
          dealDamageToUnit(G, enemyIdx, s, 2, '【龐統·獻策】');
          dealDamageToUnit(G, enemyIdx, s + 1, 2, '【龐統·獻策】');
        }
      } else if (prompt.context.type === 'LIRU_MIEJI') {
        const uid = parseInt(String(choiceId).replace('liru_tc_', ''), 10);
        const tc = enemy.hand.find(c => c.uid === uid);
        if (tc) {
          tc.cost += 2;
          tc.tempCostMod = (tc.tempCostMod || 0) + 2;
          tc.debuffExpiresAfterTurn = enemy.turnsTaken + 2;
          pushSkillAnim(G, pIdx, u, '滅計', `封鎖敵謀略【${tc.name}】，費用 +2（2大回合）！`, 'poison');
          addLog(G, `☠️【李儒·滅計】使敵方謀略【${tc.name}】費用 +2（持續 2 大回合）！`);
        }
      } else if (prompt.context.type === 'HETAIOU_QILUAN_CHOICE') {
        if (choiceId === 'hetaihou_detonate') {
          spendFood(p, 1, 'TACTIC');
          if (u) { u.activeUsedThisTurn = true; u.activeUsesTotal = (u.activeUsesTotal || 0) + 1; }
          G.actedThisTurn = true;
          triggerSimayiFanshi(G, pIdx);
          dealDamageToHero(G, pIdx, 3, '【何太后·戚亂】', { selfDamage: true });
          let anyKilled = false;
          for (let s = 0; s < BOARD_SIZE; s++) {
            const eu = enemy.board[s];
            if (eu && eu.effects.some(e => e.type === 'poison')) {
              const r = dealDamageToUnit(G, enemyIdx, s, 1, '【何太后·戚亂】');
              if (r.killed) anyKilled = true;
            }
          }
          drawCard(G, pIdx, '何太后·戚亂');
          if (anyKilled) healHero(G, pIdx, 2, '【何太后·戚亂擊殺】');
          pushSkillAnim(G, pIdx, u, '戚亂', `催毒全中毒敵將並抽 1 牌${anyKilled ? '，擊殺回 2 國力' : ''}！`, 'poison');
        } else if (choiceId === 'hetaihou_poison') {
          const validSlots = [];
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (enemy.board[s] && !unitHasShroud(enemy.board[s]) && !enemy.board[s].effects.some(e => e.type === 'poison')) validSlots.push(s);
          }
          if (validSlots.length > 0) {
            G.pendingPrompt = {
              kind: 'TARGET_ENEMY',
              owner: pIdx,
              sourceName: u ? u.name : '何太后',
              sourceIcon: u ? u.icon : '🧪',
              skillName: '戚亂・施毒',
              desc: '消耗 1 點國力，選擇一名未中毒敵將施加「中毒」（2回合）：',
              context: { type: 'HETAIOU_QILUAN_POISON', sourceSlot: prompt.context.sourceSlot, validSlots }
            };
            return true;
          }
        }
        cleanupDeadUnits(G); checkVictory(G); return true;
      }
      
      switch (choiceId) {
        case 'caocao_atk':
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p.board[s]) {
              applyEffect(G, pIdx, s, { type: 'atk_buff', val: 2, halfTurns: 1, label: '+2攻' });
            }
          }
          break;
        case 'caocao_draw':
          pushSkillAnim(G, pIdx, u, '奸雄', '運籌帷幄！抽 2 張牌並存入 1 點糧倉！', 'skill');
          drawCard(G, pIdx, '曹操·奸雄');
          drawCard(G, pIdx, '曹操·奸雄');
          addReserveFood(G, pIdx, 1, '【曹操·奸雄】');
          break;
        case 'xuchu_luoyi':
        case 'xuchu_yes':
          pushSkillAnim(G, pIdx, u, '裸衣', '自損 2 生命、永久 +2 攻，本回合獲得突襲！', 'buff');
          u.hp = Math.max(1, u.hp - 2);
          buffUnitStats(G, pIdx, srcSlot, 2, 0, '【許褚·裸衣】');
          u.isPrep = false;
          applyEffect(G, pIdx, srcSlot, { type: 'rush_buff', val: 1, halfTurns: 1, label: '突襲' });
          pushVfx(G, `unit-${pIdx}-${srcSlot}`, '🐯+2攻 突襲', 'text-amber-300');
          break;
        case 'xuchu_guard':
        case 'xuchu_no':
          pushSkillAnim(G, pIdx, u, '裸衣', '選擇堅守！獲得護衛與 +2 臨時護甲（1大回合）！', 'shield');
          applyEffect(G, pIdx, srcSlot, { type: 'guard_buff', val: 1, halfTurns: 2, label: '護衛' });
          applyEffect(G, pIdx, srcSlot, { type: 'armor_buff', val: 2, halfTurns: 2, label: '+2甲' });
          pushVfx(G, `unit-${pIdx}-${srcSlot}`, '🛡️護衛 +2甲', 'text-sky-300');
          break;
        case 'chengong_ally':
          if (p.board.some((au, idx) => au && idx !== srcSlot)) {
            G.pendingPrompt = {
              kind: 'TARGET_ALLY',
              owner: pIdx,
              sourceName: u.name,
              sourceIcon: u.icon,
              skillName: '明策',
              desc: '指定一名其他友方武將，本回合 +1 攻且本次攻擊獲得破甲',
              context: { type: 'CHENGONG_MINGCE', sourceSlot: srcSlot, excludeSlot: srcSlot }
            };
          }
          break;
        case 'chengong_store':
          pushSkillAnim(G, pIdx, u, '明策', '往己方糧倉存入 1 點糧草！', 'skill');
          addReserveFood(G, pIdx, 1, '【陳宮·明策】');
          break;
        case 'chengong_draw':
          if (p.reserveFood >= 1) {
            p.reserveFood -= 1;
            pushSkillAnim(G, pIdx, u, '明策', '消耗 1 點糧倉，抽 1 張牌！', 'skill');
            drawCard(G, pIdx, '陳宮·明策');
          }
          break;
        case 'xunyou_draw':
          pushSkillAnim(G, pIdx, u, '奇策', '抽 2 張牌！', 'skill');
          drawCard(G, pIdx, '荀攸·奇策');
          drawCard(G, pIdx, '荀攸·奇策');
          break;
        case 'xunyou_dmg':
          if (enemy.board.some(eu => eu !== null)) {
            G.pendingPrompt = {
              kind: 'TARGET_ENEMY',
              owner: pIdx,
              sourceName: u.name,
              sourceIcon: u.icon,
              skillName: '奇策',
              desc: '請選擇一名敵方武將造成 3 點傷害：',
              context: { type: 'XUNYOU_DMG', sourceSlot: srcSlot }
            };
          } else {
            pushSkillAnim(G, pIdx, u, '奇策', '對敵方國力造成 2 點傷害！', 'burn');
            dealDamageToHero(G, enemyIdx, 2, '【荀攸·奇策】');
          }
          break;
        case 'xunyou_buff':
          pushSkillAnim(G, pIdx, u, '奇策', '所有友方武將獲得 +1/+1！', 'buff');
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p.board[s]) buffUnitStats(G, pIdx, s, 1, 1, '【荀攸·奇策】');
          }
          break;
        case 'zgl_armor':
          pushSkillAnim(G, pIdx, u, '八陣', '八陣護軍！全友軍 +1 臨時護甲並移除負面減益！', 'buff');
          for (let s = 0; s < BOARD_SIZE; s++) {
            const au = p.board[s];
            if (au) {
              au.effects = au.effects.filter(e => e.type !== 'burn' && e.type !== 'poison' && e.type !== 'no_active' && e.type !== 'temp_silence' && !(e.type === 'atk_buff' && e.val < 0));
              au.frozenNextTurn = false;
              applyEffect(G, pIdx, s, { type: 'armor_buff', val: 1, halfTurns: 2, label: '+1甲' });
            }
          }
          break;
        case 'zgl_draw':
          pushSkillAnim(G, pIdx, u, '八陣', '屯糧積穀！往己方糧倉存入 2 點糧草！', 'buff');
          addReserveFood(G, pIdx, 2, '【諸葛亮·八陣】');
          break;
        case 'huatuo_hero':
          // v3.1: 回復國力改為 +2
          pushSkillAnim(G, pIdx, u, '青囊', '國力回春！回復己方國力 2 點！', 'heal');
          healHero(G, pIdx, 2, '【華佗·青囊】');
          break;
        case 'huatuo_units':
          pushSkillAnim(G, pIdx, u, '青囊', '妙手仁心！所有友方武將回復 2 點生命（不超過上限）！', 'heal');
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p.board[s]) healUnit(G, pIdx, s, 2, '【華佗·青囊】');
          }
          break;
        case 'caozhang_atk':
          applyEffect(G, pIdx, srcSlot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '將馳+1攻' });
          u._caozhangSelfDmgThisTurn = true;
          pushVfx(G, `unit-${pIdx}-${srcSlot}`, '+1攻(末-1血)', 'text-amber-300');
          pushSkillAnim(G, pIdx, u, '將馳', '虎威激戰！本回合 +1 攻，回合末自損 1 血（無視護甲）！', 'slash');
          break;
        case 'caozhang_def':
          u.attacksUsed = 99;
          applyEffect(G, pIdx, srcSlot, { type: 'armor_buff', val: 2, halfTurns: 2, label: '將馳+2甲' });
          pushVfx(G, `unit-${pIdx}-${srcSlot}`, '+2🛡️(禁攻)', 'text-sky-300');
          drawCard(G, pIdx, '曹彰·將馳');
          pushSkillAnim(G, pIdx, u, '將馳', '持重戒備！本回合無法攻擊，獲得 +2 臨時護甲（1大回合）並抽 1 牌！', 'shield');
          break;
        case 'chendeng_store': {
          addReserveFood(G, pIdx, 1, '【陳登·周旋】');
          for (const adj of [srcSlot - 1, srcSlot + 1]) {
            if (adj >= 0 && adj < BOARD_SIZE && p.board[adj]) {
              applyEffect(G, pIdx, adj, { type: 'atk_buff', val: 1, halfTurns: 1, label: '周旋+1攻' });
              pushVfx(G, `unit-${pIdx}-${adj}`, '+1攻', 'text-amber-300');
            }
          }
          pushSkillAnim(G, pIdx, u, '周旋', '存 1 糧倉並使相鄰友軍本回合 +1 攻！', 'buff');
          break;
        }
        case 'chendeng_freeze': {
          const validSlots = [];
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (enemy.board[s] && !unitHasShroud(enemy.board[s], G, enemyIdx, s)) validSlots.push(s);
          }
          if (validSlots.length > 0) {
            G.pendingPrompt = {
              kind: 'TARGET_ENEMY',
              owner: pIdx,
              sourceName: u.name,
              sourceIcon: u.icon,
              skillName: '周旋',
              desc: '指定 1 名敵將下回合無法攻擊（敵場 ≤ 2 將時不觸發敵抽牌）：',
              context: { type: 'QUN_CHENDENG_FREEZE', sourceSlot: srcSlot, validSlots }
            };
          }
          break;
        }
      }
      cleanupDeadUnits(G);
      checkVictory(G);
      if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
        global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
      }
      return true;
    }
    return false;
  }

  function createTorchRevivedCard(picked) {
    if (!picked) return null;
    const def = CARD_DB[picked.id];
    const baseCost = def ? def.cost : (picked.baseCost || 1);
    const desiredDelta = (picked.costDelta || 0) + 1;
    const cappedDelta = Math.min(Math.max(0, 6 - baseCost), desiredDelta);
    const revived = createCardInstance({
      instanceId: picked.instanceId,
      cardId: picked.id,
      atkBonus: picked.atkBonus || 0,
      hpBonus: picked.hpBonus || 0,
      costDelta: cappedDelta,
      mods: picked.mods || [],
      baizhanKills: picked.baizhanKills || 0
    });
    if (revived && revived.cost > 6) revived.cost = 6;
    return revived;
  }

  function playGeneral(G, pIdx, cardUid, slotIdx) {
    const p = G.players[pIdx];
    if (G.phase !== 'MAIN' || G.activePlayer !== pIdx || G.pendingPrompt) return false;
    if (G.mode === 'CAMPAIGN' && pIdx === 1) {
      if (p.enemyHandMode === 'intent_only') return false;
      if ((p.cardsPlayedThisTurn || 0) >= getEnemyMaxPlays(G)) return false;
    }
    if (slotIdx < 0 || slotIdx >= BOARD_SIZE || p.board[slotIdx] !== null) return false;
    if (p.barricades && p.barricades[slotIdx] > 0) return false;
    if (p.floodedSlots && p.floodedSlots[slotIdx] > 0) return false;
    const handIdx = p.hand.findIndex(c => c.uid === cardUid);
    if (handIdx === -1) return false;
    const card = p.hand[handIdx];
    const effCost = getEffectiveCardCost(G, pIdx, card, slotIdx);
    if (card.type !== 'GENERAL' || getTotalFood(p, 'GENERAL') < effCost) return false;

    G.firstGeneralPlayed = true;
    p.cardsPlayedThisTurn = (p.cardsPlayedThisTurn || 0) + 1;

    spendFood(p, effCost, 'GENERAL');
    p.hand.splice(handIdx, 1);
    const unit = createUnitFromCard(card, pIdx, slotIdx, G.turnNumber);
    p.board[slotIdx] = unit;
    if (pIdx === 0 && G.combatMetrics) {
      G.combatMetrics.lastCardType = 'general';
      recordAllyBoardPeak(G);
    }
    G.actedThisTurn = true;
    playSound(G, 'playDeploy');

    if (Array.isArray(p.playedHistory)) {
      p.playedHistory.push({ id: card.id, name: card.name, faction: card.faction, type: 'GENERAL', cost: effCost, icon: card.icon, round: Math.max(1, Math.ceil(G.turnNumber / 2)), turn: G.turnNumber });
    }
    pushAnim(G, { kind: 'deploy', owner: pIdx, slot: slotIdx });
    if (global.Sanguo && global.Sanguo.Stats) global.Sanguo.Stats.recordUnitDeploy(G, pIdx, unit);
    addLog(G, `${p.name} 消耗 ${effCost} 糧草，將【${unit.name}】部署於 ${SLOT_NAMES[slotIdx]}（${unit.isPrep ? '整備中' : '突襲就緒'}）。`);
    triggerOnPlay(G, pIdx, slotIdx, unit);
    triggerCampaignForgeOnPlay(G, pIdx, card, slotIdx);
    if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
      global.Sanguo.ExpeditionStages.runStageHook(G, 'onUnitDeploy', { pIdx, slotIdx, unit, card });
    }
    if (G.mode === 'CAMPAIGN' && G.campaignCache) {
      const cc = G.campaignCache;
      if (pIdx === 0) {
        if (cc.enterTempArmor > 0 && (p._enterTempArmorCount || 0) < (cc.enterTempArmorCap || 3)) {
          p._enterTempArmorCount = (p._enterTempArmorCount || 0) + 1;
          applyEffect(G, 0, slotIdx, { type: 'armor_buff', val: cc.enterTempArmor, halfTurns: 2, label: '玄鐵+1甲' });
          unit.armor += cc.enterTempArmor;
        }
        if (cc.lowCostAtkBonus > 0 && card.cost <= 3) {
          unit.atk += cc.lowCostAtkBonus;
        }
        if (cc.firstHeavyFoodRefund > 0 && card.cost >= 5 && !p._imperialSealUsed) {
          p._imperialSealUsed = true;
          p.tempFood += cc.firstHeavyFoodRefund;
          addLog(G, `👑 軍印【傳國玉璽（殘印）】首張高費名將登場，回復 ${cc.firstHeavyFoodRefund} 點臨時糧草！`);
        }
      } else if (pIdx === 1) {
        if (G._pendingStartPoisonLeft) {
          G._pendingStartPoisonLeft = false;
          unit.effects.push({ type: 'poison', val: 1, turns: 2, label: '中毒' });
          addLog(G, `☠️ 軍印【鴆羽毒囊印】使首位進場的敵將【${unit.name}】陷入中毒！`);
        }
        if (cc.bossPassiveId === 'yaowu_xiandeng' && !p._yaowuUsed && card.cost <= 3) {
          p._yaowuUsed = true;
          unit.atk += 1;
          addLog(G, `⚔️ Boss 天命【耀武先登】敵方先鋒【${unit.name}】獲得 +1 攻！`);
        }
        if (cc.bossPassiveId === 'sishi_sangong' && !p._sishiArmorUsedThisTurn) {
          p._sishiArmorUsedThisTurn = true;
          applyEffect(G, 1, slotIdx, { type: 'armor_buff', val: 1, halfTurns: 2, label: '四世+1甲' });
          unit.armor += 1;
        }
      }
    }
    checkBaierLiubeiBond(G, pIdx);
    checkTaoyuanTrio(G, pIdx);
    triggerJianyingOnCardPlay(G, pIdx);
    // 曹操幻影【奸雄借勢】：玩家打出 SR/SSR 卡（含寶物），曹操護甲 +2（每回合限 2 次）
    if (pIdx === 0 && G.mode === 'CAMPAIGN' && G.campaignCache && G.campaignCache.bossPassiveId === 'overtime_caocao_phantom') {
      if ((card.rarity === 'SR' || card.rarity === 'SSR' || card.isTreasure) && (G._caocaoBorrowCountThisTurn || 0) < 2) {
        const p1 = G.players[1];
        const caoSlot = p1.board.findIndex(eu => eu && eu.bossRole === 'caocao' && eu.hp > 0);
        if (caoSlot !== -1) {
          G._caocaoBorrowCountThisTurn = (G._caocaoBorrowCountThisTurn || 0) + 1;
          applyEffect(G, 1, caoSlot, { type: 'armor_buff', val: 2, halfTurns: 2, label: '奸雄+2甲' });
          pushVfx(G, `unit-1-${caoSlot}`, '🛡️奸雄+2甲', 'text-amber-300');
          addLog(G, `👑【曹操幻影·奸雄借勢】感應強卡【${card.name}】，獲得護甲 +2（本回 ${G._caocaoBorrowCountThisTurn}/2）！`);
        }
      }
    }
    if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
      global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
    }
    if (pIdx === 0) recordAllyBoardPeak(G);
    return true;
  }

  function playTactic(G, pIdx, cardUid, targetSlot = null) {
    const p = G.players[pIdx];
    const enemyIdx = 1 - pIdx;
    const enemy = G.players[enemyIdx];
    if (G.phase !== 'MAIN' || G.activePlayer !== pIdx || G.pendingPrompt) return false;
    if (G.mode === 'CAMPAIGN' && pIdx === 1) {
      if (p.enemyHandMode === 'intent_only') return false;
      if ((p.cardsPlayedThisTurn || 0) >= getEnemyMaxPlays(G)) return false;
    }
    const handIdx = p.hand.findIndex(c => c.uid === cardUid);
    if (handIdx === -1) return false;
    const card = p.hand[handIdx];
    if (isBlockedByCaocaoXieTianzi(G, card)) return false;
    const effCost = getEffectiveCardCost(G, pIdx, card);
    if (card.type !== 'TACTIC' || getTotalFood(p, 'TACTIC') < effCost) return false;

    const isMirrorAI = (pIdx === 1 && G.mode === 'CAMPAIGN' && G.campaignCache && G.campaignCache.bossPassiveId === 'overtime_zhuge_mirror' && card.isTreasure);
    if (!isMirrorAI) {
      if (card.target === 'enemy_general') {
        const eu = targetSlot !== null ? enemy.board[targetSlot] : null;
        if (!eu || eu.fortified || eu.immuneSingleTargetTactic || unitHasShroud(eu)) return false;
      } else if (card.target === 'enemy_adjacent_pair') {
        const left = (targetSlot !== null && targetSlot >= 0 && targetSlot < BOARD_SIZE - 1) ? enemy.board[targetSlot] : null;
        const right = left ? enemy.board[targetSlot + 1] : null;
        if (!left || !right || left.fortified || right.fortified || left.immuneSingleTargetTactic || right.immuneSingleTargetTactic) return false;
        if ((!isUnitSilenced(left) && left.keywords.includes('SHROUD')) ||
            (!isUnitSilenced(right) && right.keywords.includes('SHROUD'))) return false;
      } else if (card.target === 'ally_general') {
        const au = targetSlot !== null ? p.board[targetSlot] : null;
        if (!au || au.fortified || unitHasShroud(au)) return false;
      } else if (card.target === 'ally_slot') {
        if (targetSlot === null || targetSlot < 0 || targetSlot >= BOARD_SIZE) return false;
      }
      if (card.requireCenterAlly && !p.board[2]) return false;
    }
    if (card.id === 'exp_token_torch' && p._torchUsedThisMatch) return false;

    spendFood(p, effCost, 'TACTIC');
    const wasFirstTactic = !p.tacticPlayedThisTurn;
    p.tacticPlayedThisTurn = true;
    p.cardsPlayedThisTurn = (p.cardsPlayedThisTurn || 0) + 1;
    if (card.subType !== 'CURSE' && !card.exhaustOnPlay) {
      p.nonCurseTacticsPlayed = (p.nonCurseTacticsPlayed || 0) + 1;
    }
    p.hand.splice(handIdx, 1);
    G.actedThisTurn = true;
    playSound(G, 'playTactic');
    pushAnim(G, {
      kind: 'tactic',
      owner: pIdx,
      ownerName: p.name,
      targetSlot,
      card: { id: card.id, name: card.name, faction: card.faction, cost: card.cost, icon: card.icon, text: card.text, flavor: card.flavor || '', target: card.target }
    });
    if (Array.isArray(p.playedHistory)) {
      p.playedHistory.push({ id: card.id, name: card.name, faction: card.faction, type: 'TACTIC', cost: effCost, icon: card.icon, round: Math.max(1, Math.ceil(G.turnNumber / 2)), turn: G.turnNumber });
    }
    addLog(G, `${p.name} 消耗 ${effCost} 糧草打出謀略【${card.name}】！`);

    if (global.Sanguo && global.Sanguo.Stats) global.Sanguo.Stats.recordTacticPlay(G, pIdx, card);
    triggerCampaignForgeOnPlay(G, pIdx, card);
    if (G.mode === 'CAMPAIGN' && G.campaignCache && pIdx === 0) {
      const cc = G.campaignCache;
      if (wasFirstTactic && cc.firstTacticDraw > 0) {
        drawCard(G, 0, '隆中羽扇印');
        addLog(G, `🪶 軍印【隆中羽扇印】本回合首張錦囊減費並額外抽 1 張牌！`);
      }
      if (cc.tacticPairPingDmg > 0) {
        p._campaignTacticsCount = (p._campaignTacticsCount || 0) + 1;
        if (p._campaignTacticsCount % 2 === 0) {
          const targets = enemy.board
            .map((u, s) => (u ? { u, s } : null))
            .filter(Boolean)
            .sort((a, b) => a.u.hp - b.u.hp || a.s - b.s)
            .slice(0, 2);
          for (const t of targets) {
            dealDamageToUnit(G, enemyIdx, t.s, cc.tacticPairPingDmg, '【赤壁火油罐】', { ignoreArmor: true });
          }
          if (targets.length > 0) {
            cleanupDeadUnits(G);
            addLog(G, `🔥 軍印【赤壁火油罐】連施 2 錦囊，灼傷 ${targets.length} 名血量最低敵將！`);
          }
        }
      }
    }
    // 張紘【文采】：每當我方打出謀略牌時，張紘獲得 +1/+1
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (u && u.id === 'wu_zhanghong' && !isUnitSilenced(u)) {
        pushSkillAnim(G, pIdx, u, '文采', '感應謀略，獲得 +1/+1！', 'buff');
        buffUnitStats(G, pIdx, s, 1, 1, '【張紘·文采】');
      }
    }
    // v3.8 黃月英【集智】：每當我方打出謀略牌時，存 1 點糧倉並抽 1 張牌（每回合限 1 次）
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (u && u.id === 'shu_huangyueying' && !isUnitSilenced(u) && !u.jizhiUsedThisTurn) {
        u.jizhiUsedThisTurn = true;
        pushSkillAnim(G, pIdx, u, '集智', '感應謀略，存入 1 點糧倉並抽 1 張牌！', 'skill');
        addReserveFood(G, pIdx, 1, '【黃月英·集智】');
        drawCard(G, pIdx, '黃月英·集智');
      }
    }
    // v3.8 孫尚香【梟姬】：每當我方打出謀略牌時，永久獲得 +1 攻（每回合限 1 次）
    triggerSunshangxiangXiaoji(G, pIdx);
    // v3.6 丹陽兵【死士】：每當我方打出謀略牌時，本回合獲得 +1 攻並獲得「護衛」
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (u && u.id === 'wu_danyang' && !isUnitSilenced(u)) {
        applyEffect(G, pIdx, s, { type: 'atk_buff', val: 1, halfTurns: 1, label: '死士+1攻' });
        applyEffect(G, pIdx, s, { type: 'guard_buff', val: 1, halfTurns: 1, label: '護衛' });
        pushVfx(G, `unit-${pIdx}-${s}`, '+1攻🛡️(死士)', 'text-emerald-300');
      }
    }
    // 曹操幻影【奸雄借勢】：玩家打出 SR/SSR 卡（含寶物），曹操護甲 +2（每回合限 2 次）
    if (pIdx === 0 && G.mode === 'CAMPAIGN' && G.campaignCache && G.campaignCache.bossPassiveId === 'overtime_caocao_phantom') {
      if ((card.rarity === 'SR' || card.rarity === 'SSR' || card.isTreasure) && (G._caocaoBorrowCountThisTurn || 0) < 2) {
        const caoSlot = enemy.board.findIndex(eu => eu && eu.bossRole === 'caocao' && eu.hp > 0);
        if (caoSlot !== -1) {
          G._caocaoBorrowCountThisTurn = (G._caocaoBorrowCountThisTurn || 0) + 1;
          applyEffect(G, enemyIdx, caoSlot, { type: 'armor_buff', val: 2, halfTurns: 2, label: '奸雄+2甲' });
          pushVfx(G, `unit-${enemyIdx}-${caoSlot}`, '🛡️奸雄+2甲', 'text-amber-300');
          addLog(G, `👑【曹操幻影·奸雄借勢】感應強卡【${card.name}】，獲得護甲 +2（本回 ${G._caocaoBorrowCountThisTurn}/2）！`);
        }
      }
    }

    if (pIdx === 0 && G.combatMetrics) {
      G.combatMetrics.lastCardType = card.isTreasure ? 'treasure' : (card.isCurse ? 'curse' : 'tactic');
      recordAllyBoardPeak(G);
    }
    G._resolvingTactic = true;
    try {
    switch (card.id) {
      case 'rapid_march':
        p.tempFood += 1;
        pushVfx(G, `hero-${pIdx}`, '+1 臨時糧草', 'text-amber-300');
        break;
      case 'shu_guagu': {
        const au = p.board[targetSlot];
        if (au) {
          const isNeg = ef => ef.type === 'burn' || ef.type === 'poison' || ef.type === 'temp_silence' || ef.type === 'no_active' || (ef.type === 'atk_buff' && ef.val < 0);
          const hadNeg = au.frozenNextTurn || au.effects.some(isNeg);
          if (hadNeg) {
            au.frozenNextTurn = false;
            au.effects = au.effects.filter(ef => !isNeg(ef));
            pushVfx(G, `unit-${pIdx}-${targetSlot}`, '🩺淨化減益', 'text-emerald-300');
            addLog(G, `🩺【刮骨療毒】移除了【${au.name}】的所有負面減益！`);
          } else {
            healUnit(G, pIdx, targetSlot, 2, '【刮骨療毒】');
          }
        }
        break;
      }
      case 'shu_muniuliuma':
        addReserveFood(G, pIdx, 2, '【木牛流馬】');
        drawCard(G, pIdx, '木牛流馬');
        break;
      case 'shu_taoyuan':
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (p.board[s]) buffUnitStats(G, pIdx, s, 1, 1);
        }
        healHero(G, pIdx, 2, '【桃園結義】');
        break;
      case 'shu_kongcheng':
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (p.board[s]) {
            applyEffect(G, pIdx, s, { type: 'armor_buff', val: 2, halfTurns: 4, label: '+2甲' });
            pushVfx(G, `unit-${pIdx}-${s}`, '+2🛡️', 'text-sky-300');
          }
        }
        drawCard(G, pIdx, '空城計');
        break;
      case 'shu_jushui': {
        // v3.5 更新：據水斷橋
        const au = p.board[targetSlot];
        if (au) {
          applyEffect(G, pIdx, targetSlot, { type: 'guard_buff', val: 1, halfTurns: 2, label: '護衛' });
          applyEffect(G, pIdx, targetSlot, { type: 'armor_buff', val: 2, halfTurns: 2, label: '+2甲' });
          pushVfx(G, `unit-${pIdx}-${targetSlot}`, '🛡️護衛 +2甲', 'text-sky-300');
          let bestSlot = -1, bestAtk = -1;
          for (let s = 0; s < BOARD_SIZE; s++) {
            const eu = enemy.board[s];
            if (eu && getUnitAtk(eu, G) > bestAtk) { bestAtk = getUnitAtk(eu, G); bestSlot = s; }
          }
          if (bestSlot !== -1) {
            enemy.board[bestSlot].frozenNextTurn = true;
            pushVfx(G, `unit-${enemyIdx}-${bestSlot}`, '❄️下回禁攻', 'text-sky-300');
            addLog(G, `🌉【據水斷橋】震懾敵方【${enemy.board[bestSlot].name}】，使其下回合無法攻擊！`);
          }
          if (au.id === 'shu_zhangfei') {
            drawCard(G, pIdx, '據水斷橋·張飛');
          }
        }
        break;
      }
      case 'shu_beifa': {
        const euBefore = enemy.board[targetSlot];
        const hadRetreat = Boolean(euBefore && euBefore.fortifyRetreat);
        const res = dealDamageToUnit(G, enemyIdx, targetSlot, 4, '【出師北伐】');
        cleanupDeadUnits(G);
        if (res.killed && !hadRetreat) drawCard(G, pIdx, '出師北伐擊殺獎勵');
        break;
      }
      case 'wei_wangmei': {
        const au = p.board[targetSlot];
        if (au) {
          const hasRush = !isUnitSilenced(au) && au.keywords.includes('RUSH');
          const bonus = hasRush ? 2 : 1;
          applyEffect(G, pIdx, targetSlot, { type: 'atk_buff', val: bonus, halfTurns: 1, label: `+${bonus}攻` });
          pushVfx(G, `unit-${pIdx}-${targetSlot}`, `+${bonus}攻`, 'text-amber-300');
        }
        break;
      }
      case 'wei_xietianzi': {
        // v3.5 重製為【號令天下】
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (p.board[s]) {
            applyEffect(G, pIdx, s, { type: 'atk_buff', val: 1, halfTurns: 1, label: '號令+1攻' });
            pushVfx(G, `unit-${pIdx}-${s}`, '+1攻', 'text-amber-300');
          }
          if (enemy.board[s]) {
            applyEffect(G, enemyIdx, s, { type: 'atk_buff', val: -1, halfTurns: 2, label: '號令-1攻' });
            pushVfx(G, `unit-${enemyIdx}-${s}`, '-1攻', 'text-indigo-300');
          }
        }
        drawCard(G, pIdx, '號令天下');
        break;
      }
      case 'wei_duanliang': {
        const stolen = Math.min(2, enemy.reserveFood);
        if (stolen > 0) {
          enemy.reserveFood -= stolen;
          p.tempFood += stolen;
          pushVfx(G, `hero-${pIdx}`, `+${stolen} 臨糧`, 'text-amber-300');
          addLog(G, `【斷糧奇兵】從 ${enemy.name} 糧倉掠奪了 ${stolen} 點糧草！`);
        } else {
          drawCard(G, pIdx, '斷糧奇兵');
        }
        let bestSlot = -1, bestAtk = -1;
        for (let s = 0; s < BOARD_SIZE; s++) {
          const eu = enemy.board[s];
          if (eu && getUnitAtk(eu, G) > bestAtk) { bestAtk = getUnitAtk(eu, G); bestSlot = s; }
        }
        if (bestSlot !== -1) {
          applyEffect(G, enemyIdx, bestSlot, { type: 'atk_buff', val: -1, halfTurns: 4, label: '-1攻' });
        }
        break;
      }
      case 'wei_jianbi':
        // v3.1 新增：堅壁清野
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (p.board[s]) {
            applyEffect(G, pIdx, s, { type: 'armor_buff', val: 1, halfTurns: 2, label: '+1甲' });
            pushVfx(G, `unit-${pIdx}-${s}`, '+1🛡️', 'text-sky-300');
          }
        }
        enemy.nextTurnFoodPenalty = (enemy.nextTurnFoodPenalty || 0) + 1;
        pushVfx(G, `hero-${enemyIdx}`, '下回糧-1', 'text-rose-300');
        addLog(G, `🧱【堅壁清野】所有友軍獲得 +1 臨時護甲，並使 ${enemy.name} 下回合糧草收入 -1！`);
        break;
      case 'wei_quhu': {
        const euBefore = enemy.board[targetSlot];
        const hadRetreat = Boolean(euBefore && euBefore.fortifyRetreat);
        const res = dealDamageToUnit(G, enemyIdx, targetSlot, 3, '【驅虎吞狼】');
        const eu = enemy.board[targetSlot];
        if (eu && eu.hp > 0) applyEffect(G, enemyIdx, targetSlot, { type: 'atk_buff', val: -2, halfTurns: 4, label: '-2攻' });
        if (res.killed && !hadRetreat) addReserveFood(G, pIdx, 1, '【驅虎吞狼擊殺】');
        break;
      }
      case 'wei_guandu': {
        enemy.maxFood = Math.max(1, enemy.maxFood - 1);
        p.tempFood += 1;
        pushVfx(G, `hero-${enemyIdx}`, '-1 糧草上限', 'text-rose-400');
        pushVfx(G, `hero-${pIdx}`, '+1 臨時糧草', 'text-amber-300');
        let bestSlot = -1, bestAtk = -1;
        for (let s = 0; s < BOARD_SIZE; s++) {
          const eu = enemy.board[s];
          if (eu && getUnitAtk(eu, G) > bestAtk) { bestAtk = getUnitAtk(eu, G); bestSlot = s; }
        }
        if (bestSlot !== -1) dealDamageToUnit(G, enemyIdx, bestSlot, 2, '【奇襲烏巢】');
        addLog(G, `🔥【奇襲烏巢】焚毀敵軍輜重！${enemy.name} 糧草上限 -1（目前 ${enemy.maxFood}），${p.name} 獲得 +1 臨時糧草！`);
        break;
      }
      case 'wu_kurouji': {
        const res = dealDamageToUnit(G, pIdx, targetSlot, 1, '【苦肉計】', { selfDamage: true });
        const au = p.board[targetSlot];
        if (!res.killed && au && au.hp > 0) {
          drawCard(G, pIdx, '苦肉計');
          applyEffect(G, pIdx, targetSlot, { type: 'atk_buff', val: 2, halfTurns: 1, label: '+2攻' });
        }
        break;
      }
      case 'wu_shensu': {
        const au = p.board[targetSlot];
        if (au) {
          au.isPrep = false;
          applyEffect(G, pIdx, targetSlot, { type: 'shensu_kill_draw', val: 1, halfTurns: 1, label: '神速擊殺抽牌' });
          if (targetSlot !== 2) {
            applyEffect(G, pIdx, targetSlot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '+1攻' });
            pushVfx(G, `unit-${pIdx}-${targetSlot}`, '神速 +1攻', 'text-emerald-300');
          } else {
            pushVfx(G, `unit-${pIdx}-${targetSlot}`, '神速就緒', 'text-emerald-300');
          }
          addLog(G, `【兵貴神速】使【${au.name}】立即解除整備，本回合擊殺敵將時抽 1 張牌！`);
        }
        break;
      }
      case 'wu_lianhuan': {
        dealDamageToUnit(G, enemyIdx, targetSlot, 2, '【連環計】');
        const eu = enemy.board[targetSlot];
        if (eu && eu.hp > 0) applyEffect(G, enemyIdx, targetSlot, { type: 'burn', val: 1, turns: 3, label: '灼燒' });
        drawCard(G, pIdx, '連環計');
        break;
      }
      case 'wu_dongfeng': {
        // v3.5 更新：東風助火（全體灼燒引爆／鋪火）
        const burningSlots = [];
        for (let s = 0; s < BOARD_SIZE; s++) {
          const eu = enemy.board[s];
          if (eu && eu.effects.some(e => e.type === 'burn')) burningSlots.push(s);
        }
        if (burningSlots.length > 0) {
          for (const s of burningSlots) {
            dealDamageToUnit(G, enemyIdx, s, 2, '【東風助火】', { isDot: false });
            pushAnim(G, { kind: 'fx', fxType: 'burn', owner: enemyIdx, slot: s });
          }
          dealDamageToHero(G, enemyIdx, burningSlots.length, '【東風助火】');
          addLog(G, `🌬️【東風助火】引爆 ${burningSlots.length} 名灼燒敵將（各 2 傷），並對敵國力造成 ${burningSlots.length} 點傷害！`);
        } else {
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (enemy.board[s]) {
              applyEffect(G, enemyIdx, s, { type: 'burn', val: 1, turns: 2, label: '灼燒' });
              pushAnim(G, { kind: 'fx', fxType: 'burn', owner: enemyIdx, slot: s });
            }
          }
          drawCard(G, pIdx, '東風助火');
          addLog(G, `🌬️【東風助火】場上無灼燒目標，改為對敵全體施加灼燒（2回合）並抽 1 張牌！`);
        }
        break;
      }
      case 'wu_huogong':
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s]) {
            dealDamageToUnit(G, enemyIdx, s, 2, '【火燒赤壁】');
            if (enemy.board[s] && enemy.board[s].hp > 0) {
              applyEffect(G, enemyIdx, s, { type: 'burn', val: 1, turns: 2, label: '灼燒' });
            }
          }
        }
        break;
      case 'wu_jiangdong':
        dealDamageToHero(G, enemyIdx, 2, '【江東水師】');
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (p.board[s]) {
            applyEffect(G, pIdx, s, { type: 'atk_buff', val: 1, halfTurns: 4, label: '+1攻' });
            applyEffect(G, pIdx, s, { type: 'armor_buff', val: 1, halfTurns: 4, label: '+1甲' });
            pushVfx(G, `unit-${pIdx}-${s}`, '+1攻 +1🛡️', 'text-sky-300');
          }
        }
        break;
      case 'qun_ertao': {
        const left = enemy.board[targetSlot];
        const right = enemy.board[targetSlot + 1];
        if (left && right) {
          const sameAtk = getUnitAtk(left, G) === getUnitAtk(right, G);
          applyEffect(G, enemyIdx, targetSlot, { type: 'atk_buff', val: -1, halfTurns: 2, label: '-1攻' });
          applyEffect(G, enemyIdx, targetSlot + 1, { type: 'atk_buff', val: -1, halfTurns: 2, label: '-1攻' });
          if (sameAtk) drawCard(G, pIdx, '二桃殺三士');
        }
        break;
      }
      case 'qun_manli':
        dealDamageToUnit(G, enemyIdx, targetSlot, 3, '【鐵騎突襲】');
        break;
      case 'qun_wushuang': {
        const au = p.board[targetSlot];
        if (au) {
          applyEffect(G, pIdx, targetSlot, { type: 'atk_buff', val: 3, halfTurns: 2, label: '+3攻' });
          applyEffect(G, pIdx, targetSlot, { type: 'armor_buff', val: 1, halfTurns: 2, label: '+1甲' });
          pushVfx(G, `unit-${pIdx}-${targetSlot}`, '+3攻 +1🛡️', 'text-amber-300');
        }
        break;
      }
      case 'qun_meirenji': {
        // v3.1 新增：美人計
        const eu = enemy.board[targetSlot];
        if (eu) {
          let maxAtk = -1;
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (enemy.board[s]) maxAtk = Math.max(maxAtk, getUnitAtk(enemy.board[s], G));
          }
          const isHighest = getUnitAtk(eu, G) >= maxAtk;
          const drop = isHighest ? -3 : -2;
          applyEffect(G, enemyIdx, targetSlot, { type: 'atk_buff', val: drop, halfTurns: 4, label: `${drop}攻` });
          pushVfx(G, `unit-${enemyIdx}-${targetSlot}`, `${drop}攻`, 'text-indigo-300');
          addLog(G, `🌺【美人計】使【${eu.name}】攻擊力 ${drop}（2大回合）！`);
        }
        break;
      }
      case 'qun_huoshao':
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s]) dealDamageToUnit(G, enemyIdx, s, 2, '【焚城掠地】');
        }
        dealDamageToHero(G, enemyIdx, 2, '【焚城掠地】');
        break;
      case 'neu_tuntian': {
        const hardCap = typeof MAX_EXPANDED_FOOD_CAP === 'number' ? MAX_EXPANDED_FOOD_CAP : 10;
        const prevCap = typeof p.foodCap === 'number' ? p.foodCap : MAX_FOOD_CAP;
        p.foodCap = Math.min(hardCap, prevCap + 1);
        p.maxFood = Math.min(p.foodCap, p.maxFood + 1);
        pushVfx(G, `hero-${pIdx}`, `糧上限 ${p.maxFood}/${p.foodCap}`, 'text-amber-300');
        addLog(G, `🌾【屯田積糧】${p.name} 個人糧草上限提升至 ${p.foodCap}，當前最大糧草提升至 ${p.maxFood}！`);
        break;
      }
      case 'neu_huanwei': {
        const moving = p.board[targetSlot];
        if (moving && !isUnitMoveImmune(moving, G, pIdx, targetSlot)) {
          const dest = targetSlot === 2 ? 1 : 2;
          const other = p.board[dest];
          if (!(p.floodedSlots && p.floodedSlots[dest] > 0) && (!other || !isUnitMoveImmune(other, G, pIdx, dest))) {
            p.board[dest] = moving;
            p.board[targetSlot] = other;
            moving.slot = dest;
            if (other) other.slot = targetSlot;
            applyEffect(G, pIdx, dest, { type: 'armor_buff', val: 2, halfTurns: 2, label: '+2甲' });
            applyEffect(G, pIdx, dest, { type: 'guard_buff', val: 1, halfTurns: 2, label: '護衛' });
            pushVfx(G, `unit-${pIdx}-${dest}`, '+2🛡️ 護衛', 'text-sky-300');
            addLog(G, `【移形換位】將【${moving.name}】調至 ${SLOT_NAMES[dest]}，獲得 +2 臨時護甲與護衛（1大回合）！`);
          }
        }
        break;
      }
      case 'neu_anfuminxin':
        healHero(G, pIdx, 4, '【安撫民心】');
        break;
      case 'neu_guwu':
        buffUnitStats(G, pIdx, targetSlot, 2, 2, '【擂鼓助威】');
        break;
      case 'neu_pojia': {
        const eu = enemy.board[targetSlot];
        if (eu) {
          if (eu.armor > 0) {
            addLog(G, `【破甲強弩】粉碎了【${eu.name}】的 ${eu.armor} 點護甲！`);
            eu.armor = 0;
            pushAnim(G, { kind: 'fx', fxType: 'shield_break', owner: enemyIdx, slot: targetSlot });
          }
          dealDamageToUnit(G, enemyIdx, targetSlot, 2, '【破甲強弩】');
        }
        break;
      }
      case 'neu_fudichouxin': {
        // v3.5 新增：釜底抽薪
        const eu = enemy.board[targetSlot];
        if (eu) {
          applyEffect(G, enemyIdx, targetSlot, { type: 'temp_silence', val: 1, halfTurns: 2, label: '沉默' });
          dispelPositiveBuffs(eu);
          pushVfx(G, `unit-${enemyIdx}-${targetSlot}`, '🪓沉默 驅散', 'text-purple-300');
          addLog(G, `🪓【釜底抽薪】使敵方【${eu.name}】沉默 1 大回合並清除所有正向增益！`);
        }
        drawCard(G, pIdx, '釜底抽薪');
        break;
      }
      case 'qun_pofuchenzhou': {
        // v3.5 新增：破釜沈舟
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (p.board[s]) {
            applyEffect(G, pIdx, s, { type: 'atk_buff', val: 1, halfTurns: 1, label: '破釜+1攻' });
            applyEffect(G, pIdx, s, { type: 'pierce_buff', val: 1, halfTurns: 1, label: '破甲' });
            pushVfx(G, `unit-${pIdx}-${s}`, '🔥+1攻 破甲', 'text-amber-300');
          }
        }
        p.pofuEndTurnDamage = (p.pofuEndTurnDamage || 0) + 3;
        addLog(G, `🔥【破釜沈舟】本回合全體友軍獲得 +1 攻與破甲；回合結束時己方國力 -3！`);
        break;
      }
      case 'neu_jianyu':
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s]) dealDamageToUnit(G, enemyIdx, s, 1, '【萬箭齊發】');
        }
        drawCard(G, pIdx, '萬箭齊發');
        break;
      case 'exp_tactic_duzhan': {
        const au = p.board[targetSlot];
        if (au) {
          applyEffect(G, pIdx, targetSlot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '督戰+1攻' });
          pushVfx(G, `unit-${pIdx}-${targetSlot}`, '🚩+1攻', 'text-amber-300');
        }
        break;
      }
      case 'exp_tactic_guzhen': {
        const au = p.board[targetSlot];
        if (au) {
          applyEffect(G, pIdx, targetSlot, { type: 'armor_buff', val: 2, halfTurns: 2, label: '固陣+2甲' });
          pushVfx(G, `unit-${pIdx}-${targetSlot}`, '🛡️+2甲', 'text-sky-300');
        }
        break;
      }
      case 'exp_tactic_qixi_budao': {
        if (targetSlot !== null && enemy.board[targetSlot]) {
          dealDamageToUnit(G, enemyIdx, targetSlot, 2, '【奇襲補刀】', { sourceOwner: pIdx });
        }
        break;
      }
      case 'exp_tactic_lianying': {
        const au = p.board[targetSlot];
        if (au) {
          applyEffect(G, pIdx, targetSlot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '連營+1攻' });
          applyEffect(G, pIdx, targetSlot, { type: 'armor_buff', val: 1, halfTurns: 2, label: '連營+1甲' });
          const adjSlots = [targetSlot - 1, targetSlot + 1].filter(s => s >= 0 && s < BOARD_SIZE && p.board[s]);
          if (adjSlots.length > 0) {
            const adj = adjSlots[0];
            applyEffect(G, pIdx, adj, { type: 'atk_buff', val: 1, halfTurns: 1, label: '連營+1攻' });
            applyEffect(G, pIdx, adj, { type: 'armor_buff', val: 1, halfTurns: 2, label: '連營+1甲' });
          }
        }
        break;
      }
      case 'exp_tactic_junliang': {
        healHero(G, pIdx, 3, '【軍糧補給】');
        p.tempFood += 1;
        pushVfx(G, `hero-${pIdx}`, '+3血 +1臨糧', 'text-amber-300');
        break;
      }
      case 'exp_tactic_qishe': {
        const eSlots = [0, 1, 2, 3, 4].filter(s => Boolean(enemy.board[s]));
        if (eSlots.length > 0) {
          const pickE = eSlots[Math.floor(nextRand(G) * eSlots.length)];
          dealDamageToUnit(G, enemyIdx, pickE, 1, '【齊射掩護】', { sourceOwner: pIdx });
        }
        const aSlots = [0, 1, 2, 3, 4].filter(s => Boolean(p.board[s]));
        if (aSlots.length > 0) {
          const pickA = aSlots[Math.floor(nextRand(G) * aSlots.length)];
          applyEffect(G, pIdx, pickA, { type: 'armor_buff', val: 1, halfTurns: 2, label: '齊射+1甲' });
        }
        break;
      }
      case 'exp_tactic_jianbi': {
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (p.board[s]) {
            applyEffect(G, pIdx, s, { type: 'armor_buff', val: 2, halfTurns: 2, label: '堅壁+2甲' });
          }
        }
        break;
      }
      case 'exp_chengxiang_seal': {
        if (isMirrorAI) {
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p.board[s]) buffUnitStats(G, pIdx, s, 1, 1, '【鏡像・丞相帥印】');
          }
          addLog(G, `🪞【鏡像・丞相帥印】簡化生效：敵全體獲得 +1/+1！`);
          break;
        }
        const centerU = p.board[2];
        if (centerU) {
          buffUnitStats(G, pIdx, 2, 2, 2, '【丞相帥印】');
          const centerMods = Array.isArray(centerU.mods) ? centerU.mods.slice() : [];
          for (const adjSlot of [1, 3]) {
            const adjU = p.board[adjSlot];
            if (!adjU) continue;
            for (const mId of centerMods) {
              if (!Array.isArray(adjU.mods)) adjU.mods = [];
              if (adjU.mods.includes(mId) || adjU.mods.length >= 2) continue;
              if (mId === 'sharp') adjU.atk += 2;
              else if (mId === 'ironclad') {
                adjU.maxHp += 2;
                adjU.hp += 2;
                adjU.baseArmor += 1;
                adjU.armor += 1;
                if (!adjU.keywords.includes('ARMOR')) adjU.keywords.push('ARMOR');
              }
              adjU.mods.push(mId);
              adjU.campaignMod = adjU.mods[0];
              adjU.campaignModLabel = adjU.mods.map(m => (FORGE_MOD_TEXT_MAP[m] ? FORGE_MOD_TEXT_MAP[m].label : m)).join('・');
            }
            pushVfx(G, `unit-${pIdx}-${adjSlot}`, '🔱承接帥印詞綴', 'text-amber-300');
          }
          addLog(G, `🔱【丞相帥印】3 號位【${centerU.name}】獲 +2/+2，並將詞綴複製給 2、4 號位友軍！`);
        }
        break;
      }
      case 'exp_muniu_mk2': {
        drawCard(G, pIdx, '木牛流馬·改');
        drawCard(G, pIdx, '木牛流馬·改');
        if (!isMirrorAI && p.board[0] && p.board[4]) {
          p.tempFood += 3;
          p.handCostDiscountThisTurn = (p.handCostDiscountThisTurn || 0) + 1;
          pushVfx(G, `hero-${pIdx}`, '+3糧 手牌-1費', 'text-amber-300');
          addLog(G, `🐂【木牛流馬·改】兩翼齊備！額外獲得 +3 糧草，且本回合手牌費用 -1！`);
        }
        break;
      }
      case 'exp_bazhen_scroll': {
        if (isMirrorAI) {
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (enemy.board[s]) dealDamageToUnit(G, enemyIdx, s, 2, '【鏡像・八陣圖】');
          }
          addLog(G, `🪞【鏡像・八陣圖】簡化生效：對我方全體武將造成 2 點傷害！`);
          break;
        }
        const movableSlots = [];
        const movableUnits = [];
        for (let s = 0; s < BOARD_SIZE; s++) {
          const eu = enemy.board[s];
          if (eu && isUnitMoveImmune(eu, G, enemyIdx, s)) continue;
          movableSlots.push(s);
          movableUnits.push(eu ? { unit: eu, origSlot: s } : null);
        }
        const enemyUnitCount = movableUnits.filter(Boolean).length;
        if (enemyUnitCount > 0) {
          let shuffled = shuffle(movableUnits, G);
          if (movableSlots.length >= 2 && enemyUnitCount >= 1) {
            let tries = 0;
            while (tries < 6 && shuffled.every((item, i) => (!item && !movableUnits[i]) || (item && item.origSlot === movableSlots[i]))) {
              shuffled = shuffle(movableUnits, G);
              tries += 1;
            }
          }
          for (let i = 0; i < movableSlots.length; i++) {
            const destSlot = movableSlots[i];
            const entry = shuffled[i];
            enemy.board[destSlot] = entry ? entry.unit : null;
            if (entry && entry.unit) {
              entry.unit.slot = destSlot;
              if (entry.origSlot !== destSlot) {
                dealDamageToUnit(G, enemyIdx, destSlot, 3, '【八陣圖殘卷】');
                if (enemy.board[destSlot] && enemy.board[destSlot].hp > 0) {
                  enemy.board[destSlot].frozenNextTurn = true;
                  pushVfx(G, `unit-${enemyIdx}-${destSlot}`, '🌀陣亂-3 禁攻', 'text-sky-300');
                }
              }
            }
          }
          addLog(G, `🌀【八陣圖殘卷】打亂敵陣！位置變動之敵軍受 3 傷且下回合無法攻擊！`);
        }
        break;
      }
      case 'exp_seven_star_lamp': {
        if (isMirrorAI) {
          let lowSlot = -1, lowHp = Infinity;
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p.board[s] && p.board[s].hp < lowHp) { lowHp = p.board[s].hp; lowSlot = s; }
          }
          if (lowSlot !== -1) {
            const u = p.board[lowSlot];
            u.hp = u.maxHp;
            applyEffect(G, pIdx, lowSlot, { type: 'armor_buff', val: 2, halfTurns: 2, label: '續命+2甲' });
            addLog(G, `🪞【鏡像・七星續命燈】簡化生效：敵將【${u.name}】回滿血並獲 +2 護甲！`);
          } else {
            healHero(G, pIdx, 4, '【鏡像・七星續命燈】');
          }
          break;
        }
        if (targetSlot !== null && targetSlot >= 0 && targetSlot < BOARD_SIZE) {
          p.sevenStarSlots[targetSlot] = true;
          pushVfx(G, `unit-${pIdx}-${targetSlot}`, '🕯️七星續命燈', 'text-sky-300');
          addLog(G, `🕯️【七星續命燈】已標記己方 ${SLOT_NAMES[targetSlot]}，守護下一次友軍陣亡滿血復活！`);
        }
        break;
      }
      case 'exp_east_wind_fire': {
        if (isMirrorAI) {
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (enemy.board[s]) dealDamageToUnit(G, enemyIdx, s, 3, '【鏡像・借東風】');
          }
          addLog(G, `🪞【鏡像・借東風】簡化生效：對我方全體武將造成 3 點火傷！`);
          break;
        }
        let emptyCount = 0;
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (!p.board[s]) emptyCount += 1;
        }
        const dmg = 3 + emptyCount;
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (enemy.board[s]) {
            dealDamageToUnit(G, enemyIdx, s, dmg, '【借東風·天火】');
            pushAnim(G, { kind: 'fx', fxType: 'burn', owner: enemyIdx, slot: s });
          }
        }
        addLog(G, `🔥【借東風·天火】己方共有 ${emptyCount} 個空格，對敵方全體造成 ${dmg} 點火傷！`);
        break;
      }
      case 'exp_qinglong_halberd': {
        if (isMirrorAI) {
          let bestS = -1, bestA = -1;
          for (let s = 0; s < BOARD_SIZE; s++) {
            if (p.board[s] && getUnitAtk(p.board[s], G) > bestA) { bestA = getUnitAtk(p.board[s], G); bestS = s; }
          }
          if (bestS !== -1) buffUnitStats(G, pIdx, bestS, 3, 2, '【鏡像・青龍偃月】');
          break;
        }
        const au = p.board[targetSlot];
        if (au) {
          buffUnitStats(G, pIdx, targetSlot, 3, 2, '【青龍破軍偃月】');
          au.qinglongEquipped = true;
          pushVfx(G, `unit-${pIdx}-${targetSlot}`, '🌙青龍偃月 +3/+2', 'text-emerald-300');
          addLog(G, `🌙【青龍破軍偃月】裝備於【${au.name}】，獲得 +3/+2、50% 相鄰濺射與破陣直擊！`);
        }
        break;
      }
      case 'exp_curse_morale':
      case 'exp_curse_supply':
      case 'exp_curse_spy':
      case 'exp_curse_plague':
        pushVfx(G, `hero-${pIdx}`, `✨解除【${card.name}】`, 'text-emerald-300');
        addLog(G, `✨ ${p.name} 支付軍資整肅軍紀，將詛咒【${card.name}】從本場移除消耗！`);
        break;
      case 'exp_token_torch': {
        p._torchUsedThisMatch = true;
        const candidates = p.graveyard.filter(c => c && c.type === 'GENERAL' && !c.token && !c.exhaustOnPlay && !c.isTreasure && !(CARD_DB[c.id] && (CARD_DB[c.id].isTreasure || CARD_DB[c.id].token || CARD_DB[c.id].exhaustOnPlay)));
        if (candidates.length > 0 && pIdx === 0 && !G.silent) {
          G.pendingPrompt = {
            kind: 'CHOICE',
            owner: pIdx,
            sourceName: '薪火相傳',
            sourceIcon: '🏮',
            skillName: '薪火相傳',
            desc: '選擇 1 張墓地中的非寶物武將，以費用 +1（上限 6 糧）洗回牌庫並抽 1 張牌：',
            options: candidates.slice(-6).map(c => {
              const nextC = Math.min(6, c.cost + 1);
              return {
                id: `torch_g_${c.uid}`,
                label: `【${c.name}】(${nextC}糧 ${c.baseAtk}/${c.baseHp})`,
                desc: `原費用 ${c.cost} → 洗回後 ${nextC} 糧草（上限 6 糧）`
              };
            }),
            context: { type: 'TORCH_PICK', sourceSlot: null }
          };
        } else if (candidates.length > 0) {
          const picked = candidates[candidates.length - 1];
          const idx = p.graveyard.findIndex(c => c.uid === picked.uid);
          if (idx !== -1) p.graveyard.splice(idx, 1);
          const revived = createTorchRevivedCard(picked);
          if (revived) shuffleIntoDeck(p, revived, G);
          drawCard(G, pIdx, '薪火相傳');
        } else {
          drawCard(G, pIdx, '薪火相傳');
          addLog(G, `🏮【薪火相傳】墓地尚無可回收的非寶物武將，直接抽 1 張牌！`);
        }
        break;
      }
    }

    } finally { G._resolvingTactic = false; }
    if (!card.exhaustOnPlay && card.subType !== 'CURSE') {
      pushToDiscardPile(G, pIdx, card, 'TACTIC', '計策施放');
    }
    triggerCaocaoWeiwu(G, pIdx);
    triggerSimayiFanshi(G, pIdx);
    triggerJianyingOnCardPlay(G, pIdx);
    cleanupDeadUnits(G);
    checkVictory(G);
    if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
      global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
    }
    if (pIdx === 0) recordAllyBoardPeak(G);
    return true;
  }

  function executeAttack(G, pIdx, attackerSlot, targetType, targetSlot = null) {
    if (G.phase !== 'MAIN' || G.activePlayer !== pIdx || G.pendingPrompt) return false;
    const p = G.players[pIdx];
    const enemyIdx = 1 - pIdx;
    const enemy = G.players[enemyIdx];
    const attacker = p.board[attackerSlot];
    if (!canUnitAttack(attacker, G)) return false;

    const valid = getValidAttackTargets(G, pIdx, attackerSlot);
    if (pIdx === 0 && G.combatMetrics && ((targetType === 'HERO' && valid.canHitHero) || (targetType === 'UNIT' && targetSlot !== null && valid.slots.includes(targetSlot)))) {
      G.combatMetrics.lastCardType = 'attack';
    }
    if (targetType === 'HERO') {
      if (!valid.canHitHero) return false;
      // v3.3 劉備【激將】：相鄰友軍發動攻擊時，本回合攻擊力 +1
      const hasAdjLiubeiH = (attackerSlot > 0 && p.board[attackerSlot - 1] && p.board[attackerSlot - 1].id === 'shu_liubei' && !isUnitSilenced(p.board[attackerSlot - 1]))
        || (attackerSlot < BOARD_SIZE - 1 && p.board[attackerSlot + 1] && p.board[attackerSlot + 1].id === 'shu_liubei' && !isUnitSilenced(p.board[attackerSlot + 1]));
      if (hasAdjLiubeiH) applyEffect(G, pIdx, attackerSlot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '激將+1攻' });

      let dmg = getUnitAtk(attacker, G);
      if (attacker.id === 'qun_gaoshun' && !isUnitSilenced(attacker)) dmg += 1;
      if (attacker.id === 'shu_jiangwei' && !isUnitSilenced(attacker) && enemy.hp <= 13) {
        dmg += 2;
        pushSkillAnim(G, pIdx, attacker, '九伐', '敵方國力 ≤ 13，額外造成 2 點傷害！', 'slash');
      }
      if (attacker.id === 'wei_dengai' && !isUnitSilenced(attacker) && enemy.board.some(u => u !== null)) {
        pushSkillAnim(G, pIdx, attacker, '急襲', '偷渡陰平，無視敵陣直擊國力！', 'slash');
      }
      attacker.attacksUsed += 1;
      G.actedThisTurn = true;
      playSound(G, 'playAttack');
      pushAnim(G, { kind: 'attack', attackerOwner: pIdx, attackerSlot, targetType: 'HERO', targetOwner: enemyIdx, targetSlot: null, slashDir: attacker.attacksUsed });
      let ziwuSelfDmg = false;
      if (attacker.id === 'shu_weiyan' && !isUnitSilenced(attacker) && attacker.ziwuHeroBonusThisTurn) {
        dmg += 1;
        ziwuSelfDmg = true;
      }
      if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
        dmg = global.Sanguo.ExpeditionStages.modifyCombatDamage(G, {
          dmg,
          targetType: 'HERO',
          targetOwner: enemyIdx,
          targetSlot: null,
          attackerOwner: pIdx,
          attackerSlot
        });
      }
      let chevauxReflectDmg = 0;
      if (G.mode === 'CAMPAIGN' && !enemy.board[attackerSlot] && isSlotBuffActive(enemy, attackerSlot) && enemy.slotBuffs[attackerSlot].type === 'chevaux_de_frise') {
        const sb = enemy.slotBuffs[attackerSlot];
        if (dmg > 0) {
          const beforeChevaux = dmg;
          dmg = Math.max(1, Math.ceil(dmg / 2));
          pushVfx(G, `hero-${enemyIdx}`, `🪵拒馬減半 ${beforeChevaux}→${dmg}`, 'text-sky-300');
        }
        chevauxReflectDmg = sb.overloaded ? 4 : 2;
      }
      const hadHeroPierce = !isUnitSilenced(attacker) && (attacker.keywords.includes('PIERCE') || attacker.effects.some(e => e.type === 'pierce_buff' || e.type === 'next_attack_pierce'));
      dealDamageToHero(G, enemyIdx, dmg, `【${attacker.name}】直擊`, {
        isNormalAttack: true,
        ignoreArmor: hadHeroPierce,
        sourceOwner: pIdx,
        sourceUnit: attacker,
        attackerOwner: pIdx,
        attackerSlot
      });
      G._phaseGateTriggeredNow = false;
      if (chevauxReflectDmg > 0 && attacker.hp > 0) {
        pushVfx(G, `unit-${pIdx}-${attackerSlot}`, `🪵拒馬反彈-${chevauxReflectDmg}`, 'text-rose-400');
        addLog(G, `🪵【拒馬防線】空路直擊傷減半為 ${dmg}，並反彈 ${chevauxReflectDmg} 點傷害給【${attacker.name}】！`);
        dealDamageToUnit(G, pIdx, attackerSlot, chevauxReflectDmg, '【拒馬防線·反彈】', { isNormalAttack: false, sourceOwner: enemyIdx });
      }
      if (ziwuSelfDmg && attacker.hp > 0) {
        dealDamageToUnit(G, pIdx, attackerSlot, 1, '【魏延·子午反噬】', { selfDamage: true });
      }
      if (attacker.id === 'shu_weiyan' && !isUnitSilenced(attacker) && dmg > 0 && attacker.hp > 0) {
        triggerWeiyanKuanggu(G, pIdx, attackerSlot);
      }
      if (attacker.id === 'shu_zhaoyun' && !isUnitSilenced(attacker) && attacker.attacksUsed === 1 && attacker.hp > 0) {
        applyEffect(G, pIdx, attackerSlot, { type: 'armor_buff', val: 1, halfTurns: 2, label: '龍膽+1甲' });
        pushVfx(G, `unit-${pIdx}-${attackerSlot}`, '🛡️+1甲(龍膽)', 'text-sky-300');
      }
      if (ziwuSelfDmg || chevauxReflectDmg > 0) cleanupDeadUnits(G);
      // v3.3 關平【龍吟】：相鄰友軍發動普通攻擊後
      for (const adj of [attackerSlot - 1, attackerSlot + 1]) {
        const gp = adj >= 0 && adj < BOARD_SIZE ? p.board[adj] : null;
        if (gp && gp.id === 'shu_guanping' && !isUnitSilenced(gp) && !gp.longyinUsedThisTurn) {
          gp.longyinUsedThisTurn = true;
          if (attacker.id === 'shu_guanyu') drawCard(G, pIdx, '關平·龍吟');
          else if (attacker.hp > 0) applyEffect(G, pIdx, attackerSlot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '龍吟+1攻' });
        }
      }
      checkVictory(G);
      return true;
    }

    if (targetType === 'UNIT') {
      if (!valid.slots.includes(targetSlot)) return false;
      const defender = enemy.board[targetSlot];
      if (!defender) return false;

      // v3.1 樂進【驍果】：攻擊生命值不低於自身的敵將 +1 攻；若目標為護衛改為 +2 攻
      if (attacker.id === 'wei_yuejin' && !isUnitSilenced(attacker)) {
        if (unitHasGuard(defender)) {
          applyEffect(G, pIdx, attackerSlot, { type: 'atk_buff', val: 2, halfTurns: 1, label: '驍果+2攻' });
          pushSkillAnim(G, pIdx, attacker, '驍果', '直搗護衛敵將，本回合 +2 攻擊力！', 'buff');
        } else if (defender.hp >= attacker.hp) {
          applyEffect(G, pIdx, attackerSlot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '驍果+1攻' });
          pushSkillAnim(G, pIdx, attacker, '驍果', '以弱克強，本回合 +1 攻擊力！', 'buff');
        }
      }

      // v3.3 劉備【激將】
      const hasAdjLiubeiU = (attackerSlot > 0 && p.board[attackerSlot - 1] && p.board[attackerSlot - 1].id === 'shu_liubei' && !isUnitSilenced(p.board[attackerSlot - 1]))
        || (attackerSlot < BOARD_SIZE - 1 && p.board[attackerSlot + 1] && p.board[attackerSlot + 1].id === 'shu_liubei' && !isUnitSilenced(p.board[attackerSlot + 1]));
      if (hasAdjLiubeiU) applyEffect(G, pIdx, attackerSlot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '激將+1攻' });

      // v3.3 丁奉【短兵】：攻擊擁有護甲或護衛的敵將時，本回合 +2 攻並破甲
      let extraPierce = false;
      if (attacker.id === 'wu_dingfeng' && !isUnitSilenced(attacker) && (defender.armor > 0 || unitHasGuard(defender))) {
        applyEffect(G, pIdx, attackerSlot, { type: 'atk_buff', val: 2, halfTurns: 1, label: '短兵+2攻' });
        extraPierce = true;
      }
      // v3.6 無當飛軍【飛矢】：攻擊擁有護甲的敵將時本次攻擊獲得破甲
      if (attacker.id === 'shu_wudang' && !isUnitSilenced(attacker) && defender.armor > 0) {
        extraPierce = true;
        pushVfx(G, `unit-${pIdx}-${attackerSlot}`, '🏹飛矢破甲', 'text-amber-300');
      }

      let atkDmg = getUnitAtk(attacker, G);
      const defDmg = getUnitAtk(defender, G);
      const hadOneShotPierce = attacker.effects.some(e => e.type === 'next_attack_pierce');
      let hasPierce = (!isUnitSilenced(attacker) && (attacker.keywords.includes('PIERCE') || attacker.effects.some(e => e.type === 'pierce_buff'))) || hadOneShotPierce || extraPierce;
      if (hadOneShotPierce) {
        attacker.effects = attacker.effects.filter(e => e.type !== 'next_attack_pierce');
      }

      // v3.3 黃忠【烈弓】：攻擊受相鄰護衛保護的敵將時，傷害 +2 且無視護甲
      if (attacker.id === 'shu_huangzhong' && !isUnitSilenced(attacker) && isProtectedByAdjacentGuard(enemy.board, targetSlot)) {
        atkDmg += 2;
        hasPierce = true;
      }

      // v3.3 高順【陷陣】：攻擊護衛武將傷害 +1
      if (attacker.id === 'qun_gaoshun' && !isUnitSilenced(attacker) && unitHasGuard(defender)) {
        atkDmg += 1;
      }
      // v4.0 Phase 2: 青釭破甲印（對護甲敵將 +2 傷且貫穿）與 虎豹騎兵符（<=3費首攻反擊上限 2）
      let effectiveDefDmg = defDmg;
      if (G.mode === 'CAMPAIGN' && G.campaignCache && pIdx === 0) {
        const cc = G.campaignCache;
        if (cc.antiArmorBonus > 0 && defender.armor > 0) {
          atkDmg += cc.antiArmorBonus;
          if (cc.antiArmorPierce) hasPierce = true;
        }
        if (cc.firstAttackCounterCap < 99 && attacker.cost <= 3 && attacker.attacksUsed === 1) {
          effectiveDefDmg = Math.min(effectiveDefDmg, cc.firstAttackCounterCap);
        }
      }
      // v3.6 虎豹騎【鐵騎突陣】：攻擊正處於減攻狀態的敵方武將時，本次傷害 +2
      if (attacker.id === 'wei_hubao' && !isUnitSilenced(attacker) && defender.effects.some(e => e.type === 'atk_buff' && e.val < 0)) {
        atkDmg += 2;
        pushSkillAnim(G, pIdx, attacker, '鐵騎突陣', '乘虛突襲減攻敵將，傷害 +2！', 'slash');
      }

      if (defender.id === 'wei_zhangliao' && !isUnitSilenced(defender)) {
        atkDmg = Math.max(0, atkDmg - 1);
        pushSkillAnim(G, enemyIdx, defender, '威震', '震懾來犯敵將，本次攻擊力 -1！', 'shield');
        addLog(G, `⚡【張遼·威震】使【${attacker.name}】本次攻擊力 -1（變為 ${atkDmg}）！`);
      }

      if (defender.id === 'shu_wangping' && !isUnitSilenced(defender) && atkDmg <= 2) {
        atkDmg = Math.max(0, atkDmg - 1);
        pushSkillAnim(G, enemyIdx, defender, '無當', '無當飛軍堅守，抵消 1 點傷害！', 'shield');
      }

      // v3.8 馬超【鐵騎】：攻擊敵將前先使其陷入本回合臨時沉默；若原為護衛則本次傷害 +1
      const defHpBeforeMaChao = defender.hp;
      if (attacker.id === 'shu_machao' && !isUnitSilenced(attacker)) {
        const wasGuard = unitHasGuard(defender);
        applyEffect(G, enemyIdx, targetSlot, { type: 'temp_silence', val: 1, halfTurns: 1, label: '鐵騎沉默' });
        pushVfx(G, `unit-${enemyIdx}-${targetSlot}`, '🔇鐵騎封技', 'text-amber-300');
        if (wasGuard) {
          atkDmg += 1;
          pushSkillAnim(G, pIdx, attacker, '鐵騎', '封技破衛！目標臨時沉默且傷害 +1！', 'slash');
        } else {
          pushSkillAnim(G, pIdx, attacker, '鐵騎', '鐵騎突陣，目標本回合陷入臨時沉默！', 'slash');
        }
      } else if (attacker.id === 'qun_mateng' && !isUnitSilenced(attacker) && unitHasGuard(defender)) {
        atkDmg += 1;
        pushSkillAnim(G, pIdx, attacker, '鐵騎', '衝破護衛陣線，傷害 +1！', 'slash');
      }

      if (attacker.id === 'shu_zhurong' && !isUnitSilenced(attacker) && defender.effects.some(e => e.type === 'burn')) {
        atkDmg += 2;
        pushSkillAnim(G, pIdx, attacker, '烈刃', '目標已處於灼燒狀態，本次攻擊傷害 +2！', 'burn');
      }

      attacker.attacksUsed += 1;
      G.actedThisTurn = true;
      playSound(G, 'playAttack');
      addLog(G, `⚔️ ${p.name} 的【${attacker.name}】攻擊 ${enemy.name} 的【${defender.name}】！`);
      pushAnim(G, { kind: 'attack', attackerOwner: pIdx, attackerSlot, targetType: 'UNIT', targetOwner: enemyIdx, targetSlot, pierce: hasPierce, slashDir: attacker.attacksUsed });

      if (defender.id === 'exp_enemy_decoy') {
        defender.hp = 0;
        defender.disguised = null;
        if (!hasEnemyScepterAura(G, pIdx)) {
          attacker.frozenNextTurn = true;
        }
        pushVfx(G, `unit-${enemyIdx}-${targetSlot}`, '🌾草人碎裂！', 'text-amber-300');
        pushVfx(G, `unit-${pIdx}-${attackerSlot}`, '😵下回暈眩', 'text-purple-300');
        addLog(G, `🌾【草人疑城】受單體普攻立即碎裂！【${attacker.name}】中伏下回合暈眩！`);
        p.killsThisTurn = (p.killsThisTurn || 0) + 1;
        p.unitsKilledTotal = (p.unitsKilledTotal || 0) + 1;
        cleanupDeadUnits(G);
        checkVictory(G);
        if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
          global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
        }
        return true;
      }

      if (defender.id === 'qun_zhangren' && !isUnitSilenced(defender) && defDmg >= attacker.hp) {
        pushSkillAnim(G, enemyIdx, defender, '伏擊', '先發制人！反殺來敵且自身不受傷害！', 'slash');
        addLog(G, `🏹【張任·伏擊】反殺【${attacker.name}】且自身不受傷害！`);
        const defRes = dealDamageToUnit(G, pIdx, attackerSlot, defDmg, `【${defender.name}·伏擊】`, { ignoreArmor: true });
        cleanupDeadUnits(G);
        if (defRes.killed) triggerKillBonus(G, defender, enemyIdx);
        cleanupDeadUnits(G);
        checkVictory(G);
        return true;
      }

      const atkRes = dealDamageToUnit(G, enemyIdx, targetSlot, atkDmg, `【${attacker.name}】攻擊`, { isNormalAttack: true, ignoreArmor: hasPierce, attackerOwner: pIdx, attackerSlot });
      if (attacker.id === 'shu_zhurong' && !isUnitSilenced(attacker) && enemy.board[targetSlot] && enemy.board[targetSlot].hp > 0) {
        applyEffect(G, enemyIdx, targetSlot, { type: 'burn', val: 1, turns: 2, label: '灼燒' });
        pushVfx(G, `unit-${enemyIdx}-${targetSlot}`, '🔥灼燒(2回)', 'text-orange-400');
        addLog(G, `🔥【祝融·烈刃】主動攻擊後對【${enemy.board[targetSlot].name}】施加「灼燒」（2回合）！`);
      }
      const defRes = effectiveDefDmg > 0
        ? dealDamageToUnit(G, pIdx, attackerSlot, effectiveDefDmg, `【${defender.name}】反擊`, { isNormalAttack: true, attackerOwner: enemyIdx, attackerSlot: targetSlot })
        : { actualHpLoss: 0, killed: false, totalDmg: 0 };
      if (G.mode === 'CAMPAIGN' && G.campaignCache && pIdx === 0 && G.campaignCache.onKillBuff > 0 && atkRes.killed && attacker.hp > 0 && !attacker._wushuangUsedThisTurn) {
        attacker._wushuangUsedThisTurn = true;
        attacker.atk += G.campaignCache.onKillBuff;
        attacker.maxHp += G.campaignCache.onKillBuff;
        attacker.hp += G.campaignCache.onKillBuff;
        addLog(G, `🔥 軍印【無雙戰意印】【${attacker.name}】斬將獲得永久 +1/+1 並回復 1 血！`);
      }

      let phaseGateInterrupted = false;
      // v3.8 馬超【神威】：擊殺敵將時溢出傷害貫穿敵方國力（上限 2）
      if (attacker.id === 'shu_machao' && !isUnitSilenced(attacker) && atkRes.killed) {
        const overflow = Math.min(2, Math.max(0, atkRes.totalDmg - defHpBeforeMaChao));
        if (overflow > 0) {
          pushSkillAnim(G, pIdx, attacker, '神威', `溢出傷害貫穿敵方國力 ${overflow} 點！`, 'slash');
          dealDamageToHero(G, enemyIdx, overflow, '【馬超·神威】');
          if (G._phaseGateTriggeredNow) {
            G._phaseGateTriggeredNow = false;
            phaseGateInterrupted = true;
          }
        }
      }

      // 《青龍破軍偃月》裝備：對目標左右相鄰格位造成 50% 攻擊力（無條件進位）濺射傷害；擊殺正對面敵軍溢出傷直擊敵主將
      if (!phaseGateInterrupted && attacker.qinglongEquipped) {
        const splashDmg = Math.ceil(atkDmg * 0.5);
        if (splashDmg > 0) {
          for (const adj of [targetSlot - 1, targetSlot + 1]) {
            if (adj >= 0 && adj < BOARD_SIZE && enemy.board[adj]) {
              dealDamageToUnit(G, enemyIdx, adj, splashDmg, '【青龍破軍偃月·濺射】', { isNormalAttack: false, sourceOwner: pIdx, sourceUnit: attacker });
            }
          }
        }
        if (targetSlot === attackerSlot && atkRes.killed) {
          const overflow = Math.max(0, atkRes.totalDmg - defHpBeforeMaChao);
          if (overflow > 0) {
            pushVfx(G, `hero-${enemyIdx}`, `🌙溢出直擊 -${overflow}`, 'text-rose-400');
            dealDamageToHero(G, enemyIdx, overflow, '【青龍破軍偃月】');
            if (G._phaseGateTriggeredNow) {
              G._phaseGateTriggeredNow = false;
              phaseGateInterrupted = true;
            }
          }
        }
      }

      // v3.8 趙雲【龍膽】：每回合首次攻擊後獲得 +1 臨時護甲（1大回合）
      if (attacker.id === 'shu_zhaoyun' && !isUnitSilenced(attacker) && attacker.attacksUsed === 1 && attacker.hp > 0) {
        applyEffect(G, pIdx, attackerSlot, { type: 'armor_buff', val: 1, halfTurns: 2, label: '龍膽+1甲' });
        pushVfx(G, `unit-${pIdx}-${attackerSlot}`, '🛡️+1甲(龍膽)', 'text-sky-300');
      }

      // v3.8 魏延【狂骨】：造成傷害後（含防守反擊）回復 1 生命；滿血改為永久 +1 攻（每回合限 1 次）
      if (attacker.id === 'shu_weiyan' && !isUnitSilenced(attacker) && atkRes.actualHpLoss > 0 && attacker.hp > 0) {
        triggerWeiyanKuanggu(G, pIdx, attackerSlot);
      }
      if (defender.id === 'shu_weiyan' && !isUnitSilenced(defender) && defRes.actualHpLoss > 0 && defender.hp > 0) {
        triggerWeiyanKuanggu(G, enemyIdx, targetSlot);
      }

      // v3.6 錦帆賊【劫掠】：造成傷害後，若目標帶有「灼燒」，抽 1 張牌（每回合限 1 次）
      if (attacker.id === 'wu_jinfan' && !isUnitSilenced(attacker) && !attacker.jinfanDrawUsedThisTurn && atkRes.actualHpLoss > 0 && defender.effects.some(e => e.type === 'burn')) {
        attacker.jinfanDrawUsedThisTurn = true;
        pushSkillAnim(G, pIdx, attacker, '劫掠', '趁火劫掠，抽 1 張牌！', 'skill');
        drawCard(G, pIdx, '錦帆賊·劫掠');
      }
      if (defender.id === 'wu_jinfan' && !isUnitSilenced(defender) && !defender.jinfanDrawUsedThisTurn && defRes.actualHpLoss > 0 && attacker.effects.some(e => e.type === 'burn')) {
        defender.jinfanDrawUsedThisTurn = true;
        pushSkillAnim(G, enemyIdx, defender, '劫掠', '趁火劫掠，抽 1 張牌！', 'skill');
        drawCard(G, enemyIdx, '錦帆賊·劫掠');
      }

      // v3.3 紀靈【雙刃】：主動攻擊敵將時，對相鄰敵將造 1 傷；主目標陣亡對敵國力造 1 傷
      if (!phaseGateInterrupted && attacker.id === 'qun_jiling' && !isUnitSilenced(attacker)) {
        for (const adj of [targetSlot - 1, targetSlot + 1]) {
          if (adj >= 0 && adj < BOARD_SIZE && enemy.board[adj]) {
            dealDamageToUnit(G, enemyIdx, adj, 1, '【紀靈·雙刃】');
          }
        }
        if (atkRes.killed) dealDamageToHero(G, enemyIdx, 1, '【紀靈·雙刃】');
        G._phaseGateTriggeredNow = false;
      }

      // v3.3 關平【龍吟】
      for (const adj of [attackerSlot - 1, attackerSlot + 1]) {
        const gp = adj >= 0 && adj < BOARD_SIZE ? p.board[adj] : null;
        if (gp && gp.id === 'shu_guanping' && !isUnitSilenced(gp) && !gp.longyinUsedThisTurn) {
          gp.longyinUsedThisTurn = true;
          if (attacker.id === 'shu_guanyu') drawCard(G, pIdx, '關平·龍吟');
          else if (attacker.hp > 0) applyEffect(G, pIdx, attackerSlot, { type: 'atk_buff', val: 1, halfTurns: 1, label: '龍吟+1攻' });
        }
      }

      const defenderRetreated = Boolean(defender && defender.fortifyRetreat && atkRes.killed);
      cleanupDeadUnits(G);
      if (atkRes.killed && !defenderRetreated) {
        p.killsThisTurn = (p.killsThisTurn || 0) + 1;
        p.unitsKilledTotal = (p.unitsKilledTotal || 0) + 1;
        const baizhanSealed = (p.zhonghuiSealedSlot === attackerSlot && Array.isArray(attacker.mods) && attacker.mods[0] === 'baizhan');
        if (Array.isArray(attacker.mods) && attacker.mods.includes('baizhan') && !baizhanSealed) {
          attacker.baizhanKills = (attacker.baizhanKills || 0) + 1;
          if (attacker.hp > 0) {
            attacker.atk += 1;
            pushVfx(G, `unit-${pIdx}-${attackerSlot}`, '⚔️百戰+1攻', 'text-amber-300');
          }
          if (attacker.instanceId) {
            G.baizhanDelta[attacker.instanceId] = (G.baizhanDelta[attacker.instanceId] || 0) + 1;
          }
          addLog(G, `⚔️ 詞條【百戰】觸發：【${attacker.name}】親手擊殺敵將，永久攻擊 +1 並帶到下一關！`);
        }
        const shensuIdx = attacker.effects.findIndex(e => e.type === 'shensu_kill_draw');
        if (shensuIdx !== -1) {
          attacker.effects.splice(shensuIdx, 1);
          drawCard(G, pIdx, '兵貴神速擊殺');
          addLog(G, `💨【兵貴神速】${attacker.name} 本回合擊殺敵將，額外抽 1 張牌！`);
        }
        triggerKillBonus(G, attacker, pIdx);
      }
      if (defRes.killed) {
        enemy.killsThisTurn = (enemy.killsThisTurn || 0) + 1;
        enemy.unitsKilledTotal = (enemy.unitsKilledTotal || 0) + 1;
        triggerKillBonus(G, defender, enemyIdx);
      }
      cleanupDeadUnits(G);
      checkVictory(G);
      if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
        global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
      }
      return true;
    }
    return false;
  }

  function hasAnyLegalAction(G, pIdx) {
    const p = G.players[pIdx];
    for (const c of p.hand) {
      if (canPlayCard(G, pIdx, c)) return true;
    }
    for (let s = 0; s < BOARD_SIZE; s++) {
      if (canUnitAttack(p.board[s], G) || canUseActiveSkill(G, pIdx, s)) return true;
    }
    return false;
  }

  function endTurn(G) {
    if (G.phase !== 'MAIN' || G.pendingPrompt) return false;
    if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.Campaign) {
      global.Sanguo.Campaign.runHook(G, 'onTurnEnd', { pIdx: G.activePlayer });
    }
    if (G.mode === 'CAMPAIGN' && G.campaignCache) {
      const cc = G.campaignCache;
      const curP = G.players[G.activePlayer];
      if (G.activePlayer === 0 && cc.carryFoodCap > 0 && curP.food > 0) {
        curP._carryFoodNextTurn = Math.min(cc.carryFoodCap, curP.food);
      }
      if (G.activePlayer === 1) {
        if (cc.bossPassiveId === 'cangtian_yisi' && curP.turnsTaken % 2 === 0) {
          const emptySlot = curP.board.findIndex(u => u === null);
          if (emptySlot !== -1 && CARD_DB['qun_yellow_turban']) {
            const ytCard = createCardInstance('qun_yellow_turban');
            ytCard.baseAtk = 2; ytCard.baseHp = 2;
            curP.board[emptySlot] = createUnitFromCard(ytCard, 1, emptySlot, G.turnNumber);
            addLog(G, `🔱 Boss 天命【蒼天已死】召喚 2/2 黃巾力士於 ${SLOT_NAMES[emptySlot]}！`);
          }
        }
        if (cc.bossPassiveId === 'weicai_shiju' && curP.food > 0 && (curP._weicaiDraws || 0) < 4) {
          curP._weicaiDraws = (curP._weicaiDraws || 0) + 1;
          drawCard(G, 1, '唯才是舉');
          addLog(G, `📜 Boss 天命【唯才是舉】敵軍保留餘糧額外抽 1 張牌！`);
        }
      }
    }
    const pIdx = G.activePlayer;
    const p = G.players[pIdx];
    const handLimit = getHandLimit(p.hp, G.mode);

    if (p.hand.length > handLimit) {
      const needDrop = p.hand.length - handLimit;
      G.pendingPrompt = {
        kind: 'DISCARD',
        owner: pIdx,
        count: needDrop,
        reason: `目前國力 ${p.hp}（手牌上限 ${handLimit} 張），請選擇棄置 ${needDrop} 張手牌後結束回合`,
        afterEndTurn: true
      };
      return false;
    }
    finishEndTurn(G);
    return true;
  }

  function finishEndTurn(G) {
    const pIdx = G.activePlayer;
    const p = G.players[pIdx];
    const enemyIdx = 1 - pIdx;
    const enemy = G.players[enemyIdx];

    if (p.deck.length === 0 && enemy.deck.length === 0 && !G.actedThisTurn && !hasAnyLegalAction(G, pIdx)) {
      G.consecutiveNoActionEmptyDeckTurns += 1;
    } else {
      G.consecutiveNoActionEmptyDeckTurns = 0;
    }

    if (p.pofuEndTurnDamage > 0) {
      const pofuDmg = p.pofuEndTurnDamage;
      p.pofuEndTurnDamage = 0;
      dealDamageToHero(G, pIdx, pofuDmg, '【破釜沈舟反噬】', { selfDamage: true });
    }
    if (pIdx === 0 && (p.board[0] || p.board[4])) {
      p.flankOccupiedTurns = (p.flankOccupiedTurns || 0) + 1;
    }
    if (Array.isArray(p.barricades)) {
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (p.barricades[s] > 0) p.barricades[s] -= 1;
      }
    }
    if (Array.isArray(p.slotDisabledTurns)) {
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (p.slotDisabledTurns[s] > 0) p.slotDisabledTurns[s] -= 1;
      }
    }
    if (Array.isArray(p.floodedSlots)) {
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (p.floodedSlots[s] > 0) p.floodedSlots[s] -= 1;
      }
    }
    if (G.mode === 'CAMPAIGN' && G.campaign) {
      triggerCurseInHandAtEndTurn(G, pIdx);
      if (global.Sanguo && global.Sanguo.ExpeditionStages) {
        global.Sanguo.ExpeditionStages.runStageHook(G, 'onTurnEnd', { pIdx });
      }
      flushEffectQueue(G);
    }
    if (p.tempFood > 0) {
      addLog(G, `【結束階段】清除 ${p.name} 未使用的 ${p.tempFood} 點臨時糧草。`);
      p.tempFood = 0;
    }
    if (p.food > 0) {
      const space = getReserveFoodCap(G, pIdx) - p.reserveFood;
      const stored = Math.min(space, p.food);
      if (stored > 0) {
        p.reserveFood += stored;
        addLog(G, `【屯糧】${p.name} 將剩餘 ${stored} 點糧草存入糧倉（目前 ${p.reserveFood}/${getReserveFoodCap(G, pIdx)}）。`);
      }
      p.food = 0;
    }

    // 還原張郃【料敵】在本回合到期的敵手牌臨時減益
    for (const c of p.hand) {
      if (c.debuffExpiresAfterTurn && p.turnsTaken >= c.debuffExpiresAfterTurn) {
        if (c.tempCostMod) { c.cost = Math.max(0, c.cost - c.tempCostMod); c.tempCostMod = 0; }
        if (c.tempAtkDrop) { c.baseAtk += c.tempAtkDrop; c.tempAtkDrop = 0; }
        if (c.tempHpDrop) { c.baseHp += c.tempHpDrop; c.tempHpDrop = 0; }
        c.debuffExpiresAfterTurn = null;
      }
    }

    // 當前玩家回合結束被動效果
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (!u || isUnitSilenced(u)) continue;
      if (u.xiongluanSilenceAtEnd) {
        u.xiongluanSilenceAtEnd = false;
        silenceUnit(G, pIdx, s, '【張繡·雄亂反噬】');
        continue;
      }
      if (u.id === 'wu_luxun') {
        const burningSlots = [];
        for (let k = 0; k < BOARD_SIZE; k++) {
          const eu = enemy.board[k];
          if (eu && eu.effects.some(e => e.type === 'burn')) burningSlots.push(k);
        }
        if (burningSlots.length >= 2) {
          pushSkillAnim(G, pIdx, u, '度勢', `敵方有 ${burningSlots.length} 名灼燒武將！所有灼燒敵將受 1 傷，並對敵國力造 2 傷！`, 'burn');
          for (const k of burningSlots) {
            if (enemy.board[k]) dealDamageToUnit(G, enemyIdx, k, 1, '【陸遜·度勢】');
          }
          dealDamageToHero(G, enemyIdx, 2, '【陸遜·度勢】');
        }
      } else if (u.id === 'qun_diaochan') {
        // v3.1: 閉月國力改為 +1
        healHero(G, pIdx, 1, '【貂蟬·閉月】');
        if (s > 0 && p.board[s - 1]) healUnit(G, pIdx, s - 1, 1, '【貂蟬·閉月】');
        if (s < BOARD_SIZE - 1 && p.board[s + 1]) healUnit(G, pIdx, s + 1, 1, '【貂蟬·閉月】');
      } else if (u.id === 'qun_yuanshu') {
        pushSkillAnim(G, pIdx, u, '眾叛', '眾叛親離！回合結束己方國力 -2！', 'burn');
        dealDamageToHero(G, pIdx, 2, '【袁術·眾叛】');
      } else if (u.id === 'wei_zhonghui') {
        if (!G.zhonghuiZiliUsed) G.zhonghuiZiliUsed = [false, false];
        if (p.reserveFood >= 2 && !G.zhonghuiZiliUsed[pIdx]) {
          G.zhonghuiZiliUsed[pIdx] = true;
          p.reserveFood -= 2;
          buffUnitStats(G, pIdx, s, 2, 2, '【鍾會·自立】');
          if (!u.keywords.includes('PIERCE')) u.keywords.push('PIERCE');
          drawCard(G, pIdx, '鍾會·自立');
        }
      } else if (u.id === 'wu_sunquan') {
        if (p.hand.length >= enemy.hand.length) {
          healHero(G, pIdx, 2, '【孫權·坐斷東南】');
          for (const adj of [s - 1, s + 1]) {
            if (adj >= 0 && adj < BOARD_SIZE && p.board[adj]) {
              applyEffect(G, pIdx, adj, { type: 'atk_buff', val: 1, halfTurns: 2, label: '+1攻' });
            }
          }
        }
        if (p.hand.length >= 6) {
          dealDamageToHero(G, enemyIdx, 2, '【孫權·坐斷東南】');
        }
      } else if (u.id === 'shu_liyan') {
        if (p.reserveFood === 0) {
          dealDamageToHero(G, pIdx, 1, '【李嚴·督糧】');
        }
      }
    }

    // 曹彰【將馳】①：回合末自損 1 血（無視護甲）
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (u && u._caozhangSelfDmgThisTurn) {
        u._caozhangSelfDmgThisTurn = false;
        dealDamageToUnit(G, pIdx, s, 1, '【曹彰·將馳反噬】', { ignoreArmor: true, selfDamage: true });
      }
    }

    // 灼燒與中毒：僅在持有單位的己方回合結束時結算傷害與回合數
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (!u) continue;
      const keep = [];
      for (const eff of u.effects) {
        if (eff.type === 'burn' || eff.type === 'poison') {
          pushAnim(G, { kind: 'fx', fxType: eff.type, owner: pIdx, slot: s });
          let dotVal = eff.val;
          if (G.mode === 'CAMPAIGN' && G.campaignCache) {
            if (eff.type === 'poison' && pIdx === 1 && G.campaignCache.poisonBonusDmg > 0) dotVal += G.campaignCache.poisonBonusDmg;
            if (eff.type === 'burn' && G.campaignCache.bossBurnBonus > 0) dotVal += G.campaignCache.bossBurnBonus;
          }
          dealDamageToUnit(G, pIdx, s, dotVal, `【${eff.label}持續】`, { isDot: true });
          eff.turns -= 1;
          if (eff.turns > 0) keep.push(eff);
        } else {
          keep.push(eff);
        }
      }
      u.effects = keep;
    }

    // v3.1 大回合制：雙方場上所有非 DoT 狀態每次回合結束皆扣 1 半回合
    for (let owner = 0; owner < 2; owner++) {
      for (let s = 0; s < BOARD_SIZE; s++) {
        const u = G.players[owner].board[s];
        if (!u) continue;
        const remaining = [];
        for (const eff of u.effects) {
          if (eff.type === 'burn' || eff.type === 'poison') {
            remaining.push(eff);
            continue;
          }
          eff.halfTurns = (typeof eff.halfTurns === 'number' ? eff.halfTurns : (eff.turns || 1) * 2) - 1;
          if (eff.halfTurns > 0) {
            eff.turns = Math.ceil(eff.halfTurns / 2);
            remaining.push(eff);
          } else if (eff.type === 'armor_buff') {
            u.armor = Math.max(0, u.armor - eff.val);
          }
        }
        u.effects = remaining;
      }
    }

    cleanupDeadUnits(G);
    if (pIdx === 0) {
      p.lastTurnFoodSpent = p.foodSpentThisTurn || 0;
      p.foodSpentThisTurn = 0;
      if (G.caocaoDuanGeTurns > 0) G.caocaoDuanGeTurns -= 1;
      if (G.caocaoGuiSuiTurns > 0) G.caocaoGuiSuiTurns -= 1;
    } else if (pIdx === 1) {
      if (p.retreatedBoss && p.retreatedBoss.retreatedOnTurn !== G.turnNumber) {
        p.retreatedBoss.turnsRemaining -= 1;
        if (p.retreatedBoss.turnsRemaining <= 0) {
          restoreRetreatedBoss(G);
        }
      }
      if (typeof G.slotSwapRemainingTurns === 'number' && G.slotSwapRemainingTurns > 0) {
        G.slotSwapRemainingTurns -= 1;
        if (G.slotSwapRemainingTurns === 0) {
          G.slotSwapRemainingTurns = null;
          enqueueEffect(G, { kind: 'SWAP_SLOT_BUFFS' });
          flushEffectQueue(G);
          addLog(G, `⚖️【天命難違】陣地對調 3 回合期滿，雙方陣地恢復原位！`);
        }
      }
      if (G.mode === 'CAMPAIGN' && global.Sanguo && global.Sanguo.ExpeditionStages) {
        global.Sanguo.ExpeditionStages.computeEnemyIntent(G);
      }
    }
    if (checkVictory(G)) return;

    if (G.turnTimer && G.turnTimer.enabled && G.turnTimer.turnStartedAt) {
      const elapsed = Math.max(0, Date.now() - G.turnTimer.turnStartedAt);
      if (elapsed > G.turnTimer.baseTurnMs) {
        const usedExtra = elapsed - G.turnTimer.baseTurnMs;
        G.turnTimer.extraBankMs[pIdx] = Math.max(0, (G.turnTimer.extraBankMs[pIdx] || 0) - usedExtra);
      }
      G.turnTimer.turnStartedAt = null;
      G.turnTimer.pausedAt = null;
    }

    playSound(G, 'playTurn');
    startTurn(G, enemyIdx);
  }

  function forceTimeoutTurnEnd(G, opts = {}) {
    if (!G || G.phase !== 'MAIN' || G.winner !== null) return false;
    if (!G.turnTimer || !G.turnTimer.enabled) return false;
    const pIdx = G.activePlayer;
    const p = G.players[pIdx];
    const bankMs = (G.turnTimer.extraBankMs && typeof G.turnTimer.extraBankMs[pIdx] === 'number')
      ? G.turnTimer.extraBankMs[pIdx]
      : 0;
    const totalAllowed = (G.turnTimer.baseTurnMs || 20000) + bankMs;
    if (!opts.force && G.turnTimer.turnStartedAt) {
      const elapsed = Date.now() - G.turnTimer.turnStartedAt;
      if (elapsed < totalAllowed - 250) return false;
    }

    G.turnTimer.extraBankMs[pIdx] = 0;
    addLog(G, `⏰【回合超時】${p.name} 思考時間耗盡，系統自動結束回合！`);
    pushVfx(G, `hero-${pIdx}`, '⏰回合超時', 'text-rose-400');

    let safety = 0;
    while (G.pendingPrompt && G.phase === 'MAIN' && safety < 6) {
      safety += 1;
      const pr = G.pendingPrompt;
      const prOwner = typeof pr.owner === 'number' ? pr.owner : pIdx;
      const ownerP = G.players[prOwner];
      let resolved = false;
      if (pr.kind === 'DISCARD') {
        resolved = resolvePendingPrompt(G, prOwner, {
          selectedUids: ownerP.hand.slice(0, pr.count).map(c => c.uid)
        });
      } else if (pr.kind === 'ZHIHENG' || pr.kind === 'ZHUGEKE_DISCARD') {
        resolved = resolvePendingPrompt(G, prOwner, { selectedUids: [], cancel: true });
      } else if (pr.kind === 'ZHANGZHAO_DISCARD') {
        resolved = resolvePendingPrompt(G, prOwner, {});
      } else if (pr.kind === 'JIAXU_LUANWU') {
        resolved = resolvePendingPrompt(G, prOwner, { mode: 'KEEP' });
      } else if (pr.kind === 'PICK_ENEMY_HAND') {
        const oppHand = G.players[1 - prOwner].hand;
        resolved = resolvePendingPrompt(G, prOwner, { cardUid: oppHand[0] ? oppHand[0].uid : null });
      } else if (pr.kind === 'CHOICE' && Array.isArray(pr.options) && pr.options.length > 0) {
        resolved = resolvePendingPrompt(G, prOwner, { choiceId: pr.options[0].id });
      } else if (pr.kind === 'TARGET_ALLY') {
        if (pr.context && pr.context.cost) {
          resolved = resolvePendingPrompt(G, prOwner, { cancel: true });
        } else {
          const validAlly = ownerP.board.findIndex((au, s) => au && !(pr.context && pr.context.excludeSlot === s) && !(pr.context && pr.context.injuredOnly && au.hp >= au.maxHp));
          if (validAlly !== -1) resolved = resolvePendingPrompt(G, prOwner, { slot: validAlly });
        }
      } else if (pr.kind === 'TARGET_ENEMY') {
        if (pr.context && pr.context.cost) {
          resolved = resolvePendingPrompt(G, prOwner, { cancel: true });
        } else {
          const vSlots = pr.context && Array.isArray(pr.context.validSlots) ? pr.context.validSlots : [];
          const pick = vSlots.length > 0 ? vSlots[0] : G.players[1 - prOwner].board.findIndex(eu => eu !== null);
          if (pick !== -1) resolved = resolvePendingPrompt(G, prOwner, { slot: pick });
        }
      }
      if (!resolved && G.pendingPrompt === pr) {
        G.pendingPrompt = null;
      }
    }

    if (G.phase === 'MAIN' && G.activePlayer === pIdx && !G.pendingPrompt) {
      const ended = endTurn(G);
      if (!ended && G.pendingPrompt && G.pendingPrompt.kind === 'DISCARD' && G.phase === 'MAIN') {
        resolvePendingPrompt(G, pIdx, {
          selectedUids: p.hand.slice(0, G.pendingPrompt.count).map(c => c.uid)
        });
      }
    }
    return true;
  }

  function hasGeneralAvailable(p) {
    return p.board.some(u => u !== null) || p.hand.some(c => c.type === 'GENERAL');
  }

  function hasPlayableTacticInEndgame(G, pIdx) {
    const p = G.players[pIdx];
    const maxBudget = p.maxFood + (p.reserveFood || 0);
    for (const c of p.hand) {
      if (c.type !== 'TACTIC') continue;
      if (c.cost > maxBudget) continue;
      const t = getValidTacticTargets(G, pIdx, c);
      if (t.type === 'none' || t.slots.length > 0) return true;
    }
    return false;
  }

  function recordAllyBoardPeak(G) {
    if (!G || !G.combatMetrics || !G.players || !G.players[0] || !Array.isArray(G.players[0].board)) return;
    const count = G.players[0].board.filter(Boolean).length;
    if (count > (G.combatMetrics.maxSimultaneousAllies || 0)) {
      G.combatMetrics.maxSimultaneousAllies = count;
    }
  }

  function emitCombatEndAchievementEvent(G) {
    if (!G || G.silent || G.isTutorial || G._achEventEmitted) return;
    if (G.winner !== 0 && G.winner !== 1) return;
    if (!global.Sanguo || !global.Sanguo.AchievementManager || typeof global.Sanguo.AchievementManager.emit !== 'function') return;
    G._achEventEmitted = true;
    const p0 = G.players && G.players[0];
    if (!p0) return;
    const isCurseCard = c => Boolean(c && (c.isCurse || (c.id && String(c.id).startsWith('exp_curse_')) || (c.cardId && String(c.cardId).startsWith('exp_curse_'))));
    const zoneCurseCount = [p0.deck, p0.hand, p0.graveyard]
      .reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.filter(isCurseCard).length : 0), 0);
    const metaCurseCount = (G.campaign && Array.isArray(G.campaign.deckInstances))
      ? G.campaign.deckInstances.filter(isCurseCard).length
      : 0;
    const stageNo = (G.campaign && typeof G.campaign.stageNo === 'number') ? G.campaign.stageNo : 0;
    const isBossStage = Boolean(
      G.mode === 'CAMPAIGN' && G.campaign && (
        G.campaign.isOvertime ||
        [3, 5, 7, 8, 9, 10].includes(stageNo) ||
        (G.campaign.mode === 'CRUSADE' && stageNo === 5) ||
        (G.campaign.stageDef && (G.campaign.stageDef.isElite || G.campaign.stageDef.isDualPhase))
      )
    );
    const ctx = {
      stage: stageNo,
      isOvertime: Boolean(G.campaign && G.campaign.isOvertime),
      overtimeRouteId: G.overtimeRouteId || (G.campaign && G.campaign.overtimeRouteId) || null,
      isBossStage,
      allyUnitCountOnBoard: p0.board.filter(Boolean).length,
      remainingDeckCount: p0.deck.length,
      totalCurseCountInDeck: Math.max(zoneCurseCount, metaCurseCount),
      metrics: Object.assign({}, G.combatMetrics || {}, {
        turnCount: Math.max(1, Math.ceil((G.turnNumber || 1) / 2))
      })
    };
    global.Sanguo.AchievementManager.emit(G.winner === 0 ? 'COMBAT_WIN' : 'COMBAT_DEFEAT', ctx);
  }

  function finalizeGameOverOutcome(G) {
    addLog(G, `🏆 ${G.winReason}`);
    if (global.Sanguo && global.Sanguo.Profile && !G.silent) {
      const humanIdx = (G.mode === 'ONLINE' && typeof G.localPlayerIdx === 'number') ? G.localPlayerIdx : 0;
      global.Sanguo.Profile.recordMatchResult(G, humanIdx);
    }
    emitCombatEndAchievementEvent(G);
    playSound(G, 'playVictory');
  }

  function checkVictory(G) {
    if (G.phase === 'GAMEOVER') return true;
    const p0 = G.players[0];
    const p1 = G.players[1];

    if (p0.hp <= 0 && p1.hp <= 0) {
      G.phase = 'GAMEOVER';
      G.winner = 'DRAW';
      G.winReason = '雙方國力同時歸零，平局！';
      finalizeGameOverOutcome(G);
      return true;
    }
    if (p1.hp <= 0) {
      G.phase = 'GAMEOVER';
      G.winner = 0;
      G.winReason = `${p1.name} 國力降至 ${p1.hp}，${p0.name} 獲得勝利！`;
      finalizeGameOverOutcome(G);
      return true;
    }
    if (p0.hp <= 0) {
      G.phase = 'GAMEOVER';
      G.winner = 1;
      G.winReason = `${p0.name} 國力降至 ${p0.hp}，${p1.name} 獲得勝利！`;
      finalizeGameOverOutcome(G);
      return true;
    }

    // v3.1 殘局判勝規則：
    // 1) 若一方牌庫歸零且場上與手牌皆無武將牌，而另一方仍有武將（場上或手牌），直接判有武將方勝
    // 注意：北伐模式（第 1～10 關）玩家擁有《絕境死士》保底，永不因空牌庫判敗；意圖主導或休整中 Boss 亦不因牌庫空判敗
    const isOvertimeRun = Boolean(G.mode === 'CAMPAIGN' && G.campaign && (G.campaign.isOvertime || G.campaign.mode === 'EXPEDITION'));
    const p0HasGen = isOvertimeRun ? true : hasGeneralAvailable(p0);
    const isCampaignBossIntentOrRetreat = Boolean(G.mode === 'CAMPAIGN' && (p1.enemyHandMode === 'intent_only' || p1.retreatedBoss));
    const p1HasGen = isCampaignBossIntentOrRetreat ? true : hasGeneralAvailable(p1);

    if (p0.deck.length === 0 && !p0HasGen && p1HasGen) {
      G.phase = 'GAMEOVER';
      G.winner = 1;
      G.winReason = `${p0.name} 牌庫耗盡且無任何武將可用，${p1.name} 憑藉存續兵力直接獲勝！`;
      finalizeGameOverOutcome(G);
      return true;
    }
    if (p1.deck.length === 0 && !p1HasGen && p0HasGen) {
      G.phase = 'GAMEOVER';
      G.winner = 0;
      G.winReason = `${p1.name} 牌庫耗盡且無任何武將可用，${p0.name} 憑藉存續兵力直接獲勝！`;
      finalizeGameOverOutcome(G);
      return true;
    }

    // 2) 若雙方皆無牌庫且皆無武將，須待可用謀略牌耗盡（或連續無法行動）後比較剩餘國力
    if (p0.deck.length === 0 && p1.deck.length === 0 && !p0HasGen && !p1HasGen) {
      const anyTacticLeft = hasPlayableTacticInEndgame(G, 0) || hasPlayableTacticInEndgame(G, 1);
      if (!anyTacticLeft || G.consecutiveNoActionEmptyDeckTurns >= 2) {
        G.phase = 'GAMEOVER';
        if (p0.hp > p1.hp) {
          G.winner = 0;
          G.winReason = `雙方皆無武將與可用謀略，${p0.name} 以較高國力（${p0.hp} vs ${p1.hp}）獲勝！`;
        } else if (p1.hp > p0.hp) {
          G.winner = 1;
          G.winReason = `雙方皆無武將與可用謀略，${p1.name} 以較高國力（${p1.hp} vs ${p0.hp}）獲勝！`;
        } else {
          G.winner = 'DRAW';
          G.winReason = `雙方皆無武將與可用謀略，國力相同（${p0.hp} vs ${p1.hp}），平局！`;
        }
        finalizeGameOverOutcome(G);
        return true;
      }
    }
    return false;
  }

  // ==========================================================================
  // Developer Sandbox Actions (blocked in ONLINE matches)
  // ==========================================================================
  function guardDevState(G) {
    if (!G || typeof G !== 'object') return false;
    if (G.mode === 'ONLINE') return false;
    return true;
  }

  function devAddCardToHand(G, pIdx, cardId, opts = {}) {
    if (!guardDevState(G)) return { ok: false, error: '連線對戰或無效局勢中無法使用開發者功能' };
    const p = G.players && G.players[pIdx];
    if (!p) return { ok: false, error: '無效的玩家索引' };
    if (!CARD_DB[cardId]) return { ok: false, error: `找不到卡牌：${cardId}` };
    if (p.hand.length >= MAX_HAND_SIZE + 5) return { ok: false, error: '手牌已達測試上限（15張）' };
    const card = createCardInstance(cardId);
    if (opts.zeroCost) {
      card.cost = 0;
      card._devZeroCost = true;
    }
    p.hand.push(card);
    addLog(G, `🛠️ [DEV] 將【${card.name}】${opts.zeroCost ? '（0費）' : ''}加入 ${p.name} 手牌。`);
    return { ok: true, card };
  }

  function devSetFood(G, pIdx, { food, maxFood, reserveFood } = {}) {
    if (!guardDevState(G)) return { ok: false, error: '連線對戰或無效局勢中無法使用開發者功能' };
    const p = G.players && G.players[pIdx];
    if (!p) return { ok: false, error: '無效的玩家索引' };
    const cap = p.foodCap || MAX_FOOD_CAP;
    if (typeof maxFood === 'number' && Number.isFinite(maxFood)) {
      p.maxFood = Math.max(0, Math.min(Math.max(cap, MAX_EXPANDED_FOOD_CAP), Math.floor(maxFood)));
      if (p.maxFood > cap) p.foodCap = p.maxFood;
    }
    if (typeof food === 'number' && Number.isFinite(food)) {
      p.food = Math.max(0, Math.min(MAX_EXPANDED_FOOD_CAP, Math.floor(food)));
    }
    if (typeof reserveFood === 'number' && Number.isFinite(reserveFood)) {
      const rCap = getReserveFoodCap(G, pIdx);
      p.reserveFood = Math.max(0, Math.min(rCap, Math.floor(reserveFood)));
    }
    addLog(G, `🛠️ [DEV] 調整 ${p.name} 糧草：${p.food}/${p.maxFood}（儲備 ${p.reserveFood}）。`);
    return { ok: true };
  }

  function devAdjustHp(G, pIdx, { delta, exact } = {}) {
    if (!guardDevState(G)) return { ok: false, error: '連線對戰或無效局勢中無法使用開發者功能' };
    const p = G.players && G.players[pIdx];
    if (!p) return { ok: false, error: '無效的玩家索引' };
    if (typeof exact === 'number' && Number.isFinite(exact)) {
      p.hp = Math.max(0, Math.min(p.maxHp, Math.floor(exact)));
    } else if (typeof delta === 'number' && Number.isFinite(delta)) {
      p.hp = Math.max(0, Math.min(p.maxHp, p.hp + Math.floor(delta)));
    }
    addLog(G, `🛠️ [DEV] 調整 ${p.name} 國力為 ${p.hp}/${p.maxHp}。`);
    if (p.hp <= 0) checkVictory(G);
    return { ok: true, hp: p.hp };
  }

  function devReadyAllUnits(G, pIdx) {
    if (!guardDevState(G)) return { ok: false, error: '連線對戰或無效局勢中無法使用開發者功能' };
    const p = G.players && G.players[pIdx];
    if (!p) return { ok: false, error: '無效的玩家索引' };
    let count = 0;
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (!u) continue;
      u.playedOnTurn = -1;
      u.attacksUsed = 0;
      u.activeSkillUsed = false;
      if (Array.isArray(u.effects)) {
        u.effects = u.effects.filter(ef => ef.type !== 'freeze' && ef.type !== 'stun' && ef.type !== 'cantAttack');
      }
      count++;
    }
    addLog(G, `🛠️ [DEV] 已重置 ${p.name} 場上 ${count} 名武將行動狀態（可立即攻擊與施放主動技）。`);
    return { ok: true, count };
  }

  function devHealBoard(G, pIdx) {
    if (!guardDevState(G)) return { ok: false, error: '連線對戰或無效局勢中無法使用開發者功能' };
    const p = G.players && G.players[pIdx];
    if (!p) return { ok: false, error: '無效的玩家索引' };
    let count = 0;
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (!u) continue;
      if (u.hp < u.maxHp) {
        healUnit(G, pIdx, s, u.maxHp - u.hp, '【DEV】');
        count++;
      }
    }
    addLog(G, `🛠️ [DEV] 已將 ${p.name} 場上武將回復至滿血（${count} 名受治療）。`);
    return { ok: true, count };
  }

  function devSilenceBoard(G, pIdx) {
    if (!guardDevState(G)) return { ok: false, error: '連線對戰或無效局勢中無法使用開發者功能' };
    const p = G.players && G.players[pIdx];
    if (!p) return { ok: false, error: '無效的玩家索引' };
    let count = 0;
    for (let s = 0; s < BOARD_SIZE; s++) {
      if (p.board[s]) {
        silenceUnit(G, pIdx, s, '【DEV】');
        count++;
      }
    }
    addLog(G, `🛠️ [DEV] 已沉默 ${p.name} 場上 ${count} 名武將。`);
    return { ok: true, count };
  }

  function devClearBoard(G, pIdx, triggerDeathrattles = true) {
    if (!guardDevState(G)) return { ok: false, error: '連線對戰或無效局勢中無法使用開發者功能' };
    const p = G.players && G.players[pIdx];
    if (!p) return { ok: false, error: '無效的玩家索引' };
    let count = 0;
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (!u) continue;
      count++;
      if (triggerDeathrattles) {
        u.hp = 0;
      } else {
        p.graveyard.push({ id: u.id, name: u.name, type: 'GENERAL' });
        p.board[s] = null;
      }
    }
    if (triggerDeathrattles && count > 0) {
      cleanupDeadUnits(G);
    }
    checkVictory(G);
    addLog(G, `🛠️ [DEV] 已清除 ${p.name} 場上 ${count} 名武將（${triggerDeathrattles ? '觸發遺計' : '靜默移除'}）。`);
    return { ok: true, count };
  }

  function devSkipMulligan(G) {
    if (!guardDevState(G)) return { ok: false, error: '連線對戰或無效局勢中無法使用開發者功能' };
    if (G.phase !== 'MULLIGAN') return { ok: false, error: '目前不在換牌階段' };
    let safety = 0;
    while (G.phase === 'MULLIGAN' && safety < 4) {
      performMulligan(G, G.mulliganActor, []);
      safety++;
    }
    addLog(G, '🛠️ [DEV] 已快速跳過雙方換牌階段。');
    return { ok: true };
  }

  function devForceVictory(G, winnerIdx) {
    if (!guardDevState(G)) return { ok: false, error: '連線對戰或無效局勢中無法使用開發者功能' };
    if (G.phase === 'GAMEOVER') return { ok: false, error: '對局已經結束' };
    G.pendingPrompt = null;
    G.phase = 'GAMEOVER';
    G.winner = winnerIdx;
    const wName = (G.players[winnerIdx] && G.players[winnerIdx].name) || `玩家${winnerIdx + 1}`;
    G.winReason = `🛠️ [DEV] 開發者測試直接判定 ${wName} 獲勝`;
    addLog(G, `🏆 ${G.winReason}`);
    playSound(G, 'playVictory');
    return { ok: true };
  }

  function enqueueEffect(G, evt) {
    if (!G || !evt || typeof evt !== 'object') return;
    if (!Array.isArray(G.effectQueue)) G.effectQueue = [];
    G.effectQueue.push(Object.assign({}, evt));
  }

  function shiftBoardUnitsRight(G, ownerIdx) {
    const p = G.players && G.players[ownerIdx];
    if (!p) return;
    const fixed = Array(BOARD_SIZE).fill(false);
    const movableSlots = [];
    const movableUnits = [];
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p.board[s];
      if (u && isUnitMoveImmune(u, G, ownerIdx, s)) {
        fixed[s] = true;
      } else {
        movableSlots.push(s);
        movableUnits.push(u || null);
      }
    }
    if (movableSlots.length <= 1 || !movableUnits.some(Boolean)) return;
    const shifted = [movableUnits[movableUnits.length - 1], ...movableUnits.slice(0, -1)];
    for (let i = 0; i < movableSlots.length; i++) {
      const destSlot = movableSlots[i];
      const u = shifted[i];
      p.board[destSlot] = u;
      if (u) u.slot = destSlot;
    }
  }

  function flushEffectQueue(G) {
    if (!G || !Array.isArray(G.effectQueue) || G.effectQueue.length === 0) return;
    let safety = 0;
    while (G.effectQueue.length > 0 && safety < 32) {
      safety += 1;
      const evt = G.effectQueue.shift();
      if (!evt) continue;
      if (evt.kind === 'TIDAL_SHIFT') {
        shiftBoardUnitsRight(G, 0);
        shiftBoardUnitsRight(G, 1);
        pushVfx(G, 'hero-0', '🌊潮汐右移', 'text-sky-300');
        pushVfx(G, 'hero-1', '🌊潮汐右移', 'text-sky-300');
        addLog(G, `🌊【潮汐平移】雙方非免疫位移武將統一向右平移 1 格（5 號位繞回 1 號位）！`);
      } else if (evt.kind === 'SUMMON_HUBAO') {
        const p1 = G.players[1];
        for (let s = 0; s < BOARD_SIZE; s++) {
          p1.board[s] = null;
          if (global.Sanguo && global.Sanguo.ExpeditionStages && typeof global.Sanguo.ExpeditionStages.spawnEnemyToken === 'function') {
            global.Sanguo.ExpeditionStages.spawnEnemyToken(G, s, 'exp_token_hubao', { rush: true });
          }
        }
        addLog(G, `🐆【大魏國運】清除雜兵並於敵方 1～5 號位召滿【禁軍虎豹騎】（4/4/2 先攻）！`);
      } else if (evt.kind === 'SWAP_SLOT_BUFFS') {
        if (G.combatMetrics) G.combatMetrics.slotSwappedOccurred = true;
        const p0 = G.players[0];
        const p1 = G.players[1];
        const tmp = (p0.slotBuffs || Array(BOARD_SIZE).fill(null)).map(sb => (sb ? Object.assign({}, sb) : null));
        p0.slotBuffs = (p1.slotBuffs || Array(BOARD_SIZE).fill(null)).map(sb => (sb ? Object.assign({}, sb) : null));
        p1.slotBuffs = tmp;
        pushVfx(G, 'hero-0', '⚖️陣地對調', 'text-amber-300');
        pushVfx(G, 'hero-1', '⚖️陣地對調', 'text-amber-300');
        addLog(G, `⚖️【天命難違】敵我雙方 5 格戰場陣地已完全對調！`);
      }
    }
  }

  Object.assign(global.Sanguo, {
    isUnitSilenced,
    isWanshaBlocking,
    isWanshaActive,
    getUnitAtk,
    getUnitMaxAttacks,
    unitHasGuard,
    unitHasSnipe,
    isProtectedByAdjacentGuard,
    canUnitAttack,
    canUseActiveSkill,
    createGameState,
    createCardInstance,
    createUnitFromCard,
    getEffectiveCardCost,
    getTotalFood,
    getReserveFoodCap,
    drawCard,
    addCardToHand,
    shuffleIntoDeck,
    nextRand,
    performMulligan,
    startTurn,
    getValidAttackTargets,
    getValidTacticTargets,
    canPlayCard,
    playGeneral,
    playTactic,
    activateUnitSkill,
    resolvePendingPrompt,
    executeAttack,
    endTurn,
    forceTimeoutTurnEnd,
    isUnitMoveImmune,
    getBossImmunityDamage,
    tryBossImmunityBlock,
    restoreRetreatedBoss,
    EngineHooks: {
      applyEffect,
      dealDamageToUnit,
      dealDamageToHero,
      healUnit,
      healHero,
      buffUnitStats,
      cleanupDeadUnits,
      addCardToHand,
      drawCard,
      shuffleIntoDeck,
      enqueueEffect,
      flushEffectQueue,
      isUnitMoveImmune,
      getBossImmunityDamage,
      tryBossImmunityBlock,
      restoreRetreatedBoss,
      pushUnitTowardCenter,
      returnLowestNonCurseToDeckBottom,
      addLog,
      pushVfx,
      pushAnim,
      pushSkillAnim
    },
    DevActions: Object.freeze({
      addCardToHand: devAddCardToHand,
      setFood: devSetFood,
      adjustHp: devAdjustHp,
      readyAllUnits: devReadyAllUnits,
      healBoard: devHealBoard,
      silenceBoard: devSilenceBoard,
      clearBoard: devClearBoard,
      skipMulligan: devSkipMulligan,
      forceVictory: devForceVictory
    })
  });

  global.__SANGUO_ENGINE__ = global.Sanguo;
})(window);