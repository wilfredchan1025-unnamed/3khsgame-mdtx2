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
      hp: 20,
      deckSize: 16,
      isOvertime: false,
      passiveId: 'expedition_xiahou_mao',
      passiveName: '貴戚輕敵',
      passiveDesc: '敵軍對面為空格時對國力傷害 +1；被正對面友軍攻擊時承受傷害 +1。',
      ambushDesc: '開局 2、4 號位額外召喚 1/2 先鋒弓手',
      rewardGold: 60,
      signatureCards: ['wei_yuejin', 'wei_qingzhou', 'wei_lidian', 'wei_wangmei']
    },
    {
      stageNo: 2,
      id: 'exp_jiangwei',
      name: '天水奇才・姜維',
      theme: '走位教學',
      faction: 'WEI',
      aiDifficulty: 'easy',
      hp: 20,
      deckSize: 17,
      isOvertime: false,
      passiveId: 'expedition_jiang_wei',
      passiveName: '天水麒麟',
      passiveDesc: '敵方回合結束時，自動移動至正對玩家最高攻武將的空格並獲護甲 +1。（5 回合內擊敗，收編降卒必出蜀漢 SR/SSR 且免塞詛咒）',
      ambushDesc: '第 3 大回合開始時，每 2 大回合額外將 1 張《軍心動搖》塞入玩家牌庫頂',
      rewardGold: 70,
      signatureCards: ['wei_xuhuang', 'wei_xiahouyuan', 'wei_caoren', 'wei_jianbi']
    },
    {
      stageNo: 3,
      id: 'exp_zhanghe',
      name: '街亭急襲・張郃',
      theme: '精英 Boss',
      faction: 'WEI',
      aiDifficulty: 'normal',
      hp: 25,
      deckSize: 18,
      isOvertime: false,
      isElite: true,
      passiveId: 'expedition_zhang_he',
      passiveName: '斷水絕糧',
      passiveDesc: '玩家回合結束若 1 和 5 號位皆為空，塞入《糧道被截》到牌庫；3 大回合循環：兩翼召街亭輕騎 → 塞《軍心動搖》 → 休整。',
      rewardGold: 85,
      signatureCards: ['wei_zhanghe', 'wei_hubao', 'wei_duanliang', 'wei_xuhuang']
    },
    {
      stageNo: 4,
      id: 'exp_caozhen',
      name: '祁山大營・曹真',
      theme: '中期硬仗',
      faction: 'WEI',
      aiDifficulty: 'normal',
      hp: 25,
      deckSize: 19,
      isOvertime: false,
      passiveId: 'expedition_cao_zhen',
      passiveName: '虎豹連營',
      passiveDesc: '敵軍左或右相鄰有其他敵軍時獲得 +1/+1（左右皆有則 +2/+2），考驗點殺切斷陣型。',
      ambushDesc: '敵方 3 號位自帶【帥帳】，每回合回 2 血',
      rewardGold: 90,
      signatureCards: ['wei_caoren', 'wei_lidian', 'wei_yujin', 'wei_xiahoudun']
    },
    {
      stageNo: 5,
      id: 'exp_haozhao',
      name: '鐵壁陳倉・郝昭',
      theme: '守關 Boss',
      faction: 'WEI',
      aiDifficulty: 'hard',
      hp: 30,
      deckSize: 20,
      isOvertime: false,
      isElite: true,
      passiveId: 'expedition_hao_zhao',
      passiveName: '堅城難下',
      passiveDesc: '敵方全體攻擊 -1（最低 1），2、3、4 號位常駐護甲 +2 且三格皆有人時全軍受傷 -1（最低 1）；3 大回合循環：補滿中路重裝守軍並全體護甲 +2 → 塞《營中疫病》並傷最高攻友將 2 血 → 休整。',
      rewardGold: 105,
      signatureCards: ['wei_caoren', 'wei_dianwei', 'wei_xuchu', 'wei_jianbi']
    },
    {
      stageNo: 6,
      id: 'exp_guohuai',
      name: '渭水截擊・郭淮',
      theme: '門神考驗',
      faction: 'WEI',
      aiDifficulty: 'hard',
      hp: 30,
      deckSize: 21,
      isOvertime: false,
      passiveId: 'expedition_guo_huai',
      passiveName: '料敵先機',
      passiveDesc: '每 2 大回合隨機鎖定玩家 2 個格位掛上【箭雨預警】，回合結束仍停留該格的友軍受 1 點穿甲傷。',
      ambushDesc: '預警格部署費用 +1',
      rewardGold: 115,
      signatureCards: ['wei_xiahouyuan', 'wei_zhangliao', 'wei_guojia', 'wei_quhu']
    },
    {
      stageNo: 7,
      id: 'exp_simayi',
      name: '五丈原・司馬懿',
      theme: '雙階段最終 Boss',
      faction: 'WEI',
      aiDifficulty: 'master',
      hp: 35,
      deckSize: 22,
      isOvertime: false,
      isDualPhase: true,
      phase2Threshold: 0.50,
      passiveId: 'expedition_sima_yi',
      passiveName: '堅壁清野 / 鷹視狼顧',
      passiveDesc: '一階段（>50%血）：坐鎮 3 號位免疫位移、每回合頂洗《內奸密信》、第 4 張牌起費用 +1，血歸零改入【固守】退守大營。二階段（≤50%血）：解除固守回滿並清負面、手牌直塞《軍心動搖》與《糧道被截》、封鎖 1 空格 2 大回合。',
      rewardGold: 150,
      signatureCards: ['wei_simayi', 'wei_caocao', 'wei_xunyu', 'wei_zhanghe']
    },
    // ==========================================
    // 第 8～10 關可選加時終章：《星落不滅・逆天改命》
    // ==========================================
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
      passiveDesc: '1 號位鄧艾（封鎖空白兩翼並直傷主將）與 5 號位鍾會（封印玩家 3 號位首詞綴與陣地）雙帥同場；同時存活每回合回 3 血，一人陣亡另一人永久 +3 攻與先攻。',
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
      passiveDesc: '一階段（>40%血）：每回合窺視玩家最高費手牌，打出費用減半之鏡像複製體並塞入隨機詛咒。二階段（≤40%血）：清空雜兵召滿 5 格精銳虎豹騎，雙方全卡費用 -1；玩家回合末未擊殺敵軍受 5 點天命反噬傷。',
      rewardGold: 200,
      signatureCards: ['wei_caocao', 'wei_simayi', 'wei_xunyu', 'wei_xuchu']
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
      p.deck.push(card); // drawCard uses deck.pop()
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
    if (opts.immuneMove) unit.immuneMove = true;
    if (opts.bossRole) unit.bossRole = opts.bossRole;
    if (opts.rush && !unit.keywords.includes('RUSH')) {
      unit.keywords.push('RUSH');
      unit.isPrep = false;
    }
    p1.board[slotIdx] = unit;
    return unit;
  }

  function syncCaoZhenAura(G) {
    if (!G || !G.campaignCache || G.campaignCache.bossPassiveId !== 'expedition_cao_zhen') return;
    const p1 = G.players[1];
    for (let s = 0; s < BOARD_SIZE; s++) {
      const u = p1.board[s];
      if (!u) continue;
      const desired = ((s > 0 && p1.board[s - 1]) ? 1 : 0) + ((s < BOARD_SIZE - 1 && p1.board[s + 1]) ? 1 : 0);
      const prev = u._caozhenHpBonus || 0;
      if (desired !== prev) {
        const diff = desired - prev;
        u.maxHp = Math.max(1, u.maxHp + diff);
        u.hp = Math.max(1, u.hp + diff);
        u._caozhenHpBonus = desired;
      }
    }
  }

  function syncHaozhaoFortress(G) {
    if (!G || !G.campaignCache || G.campaignCache.bossPassiveId !== 'expedition_hao_zhao') return;
    const p1 = G.players[1];
    for (const s of [1, 2, 3]) {
      const u = p1.board[s];
      if (u && !u._haozhaoArmored) {
        u._haozhaoArmored = true;
        u.baseArmor += 2;
        u.armor += 2;
        if (!u.keywords.includes('ARMOR')) u.keywords.push('ARMOR');
      }
    }
  }

  function syncZhonghuiSeal(G) {
    if (!G || !G.campaignCache || G.campaignCache.bossPassiveId !== 'expedition_deng_zhong') return;
    const p0 = G.players[0];
    const p1 = G.players[1];
    const hasZhonghui = p1.board.some(u => u && u.bossRole === 'zhonghui' && u.hp > 0);
    p0.zhonghuiSealedSlot = hasZhonghui ? 2 : null;
  }

  function checkBossPhaseTransition(G) {
    if (!G || !G.campaignCache || !G.players || !G.players[1]) return;
    const p0 = G.players[0];
    const p1 = G.players[1];
    const hooks = Sanguo.EngineHooks || {};
    const passId = G.campaignCache.bossPassiveId;

    if (passId === 'expedition_sima_yi' && G.bossPhase === 1 && p1.hp > 0 && p1.hp <= Math.floor(p1.maxHp * 0.5)) {
      G.bossPhase = 2;
      if (hooks.addLog) hooks.addLog(G, `🐺【五丈原・司馬懿】血量低於 50%，進入二階段【鷹視狼顧】！`);
      if (hooks.pushVfx) hooks.pushVfx(G, 'hero-1', '🐺二階段：鷹視狼顧', 'text-rose-400');

      // 1. 解除【固守】回滿血；若仍活躍則保留當前血量
      // 2. 僅清除司馬懿自身負面狀態（保留正面攻/血/甲增益）
      const simayi = p1.board[2];
      if (simayi && simayi.bossRole === 'simayi') {
        if (simayi.fortified) {
          simayi.fortified = false;
          simayi.hp = simayi.maxHp;
          if (hooks.addLog) hooks.addLog(G, `🏯 司馬懿解除【固守】並回復至滿血（${simayi.hp}）！`);
        }
        simayi.silenced = false;
        simayi.frozenNextTurn = false;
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

      // 3. 將《軍心動搖》與《糧道被截》各 1 張直接加入玩家手牌（不觸發 onDraw）
      if (typeof Sanguo.createCardInstance === 'function' && hooks.addCardToHand) {
        const morale = Sanguo.createCardInstance('exp_curse_morale');
        const supply = Sanguo.createCardInstance('exp_curse_supply');
        if (morale) hooks.addCardToHand(G, 0, morale);
        if (supply) hooks.addCardToHand(G, 0, supply);
      }

      // 4. 封鎖玩家方 1 個隨機空格持續 2 大回合（滿場則延後至下一個空出的格子）
      const emptySlots = [];
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (!p0.board[s] && !(p0.barricades[s] > 0)) emptySlots.push(s);
      }
      const blockDur = G.activePlayer === 0 ? 3 : 2;
      if (emptySlots.length > 0) {
        const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : Math.random();
        const pick = emptySlots[Math.floor(rand * emptySlots.length)];
        p0.barricades[pick] = Math.max(p0.barricades[pick] || 0, blockDur);
        if (hooks.addLog) hooks.addLog(G, `🚧 司馬懿【鷹視狼顧】塞入雙詛咒至手牌，並封鎖己方 ${SLOT_NAMES[pick]} 2 大回合！`);
      } else {
        p0.pendingDelayedBlock = (p0.pendingDelayedBlock || 0) + 1;
        if (hooks.addLog) hooks.addLog(G, `🚧 司馬懿【鷹視狼顧】塞入雙詛咒至手牌；己方滿場，下一個空出之格位將被封鎖 2 大回合！`);
      }
    }

    if (passId === 'expedition_sima_zhao' && G.bossPhase === 1 && p1.hp > 0 && p1.hp <= Math.floor(p1.maxHp * 0.4)) {
      G.bossPhase = 2;
      if (hooks.addLog) hooks.addLog(G, `🐉【洛陽決戰・司馬昭】血量低於 40%，進入二階段【曹魏國運・決死反撲】！`);
      if (hooks.pushVfx) hooks.pushVfx(G, 'hero-1', '🐉二階段：虎豹精銳盡出', 'text-rose-400');
      for (let s = 0; s < BOARD_SIZE; s++) {
        p1.board[s] = null;
        spawnEnemyToken(G, s, 'exp_token_hubao', { rush: true });
      }
      if (hooks.addLog) hooks.addLog(G, `🐆 司馬昭清空雜兵召滿 5 格【精銳虎豹騎】，雙方全卡費用 -1！回合末未擊殺敵將則承擔 5 點天命反噬！`);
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
          summary: '對面空格打主將 +1 傷',
          detail: '敵軍攻擊若正對玩家為空格則對國力傷害 +1；反過來被正對面友軍攻擊時會多受 1 傷。',
          targetSlots: [0, 1, 2, 3, 4].filter(s => Boolean(p1.board[s]) && !p0.board[s]),
          dangerLevel: 'normal'
        };
        break;
      case 'expedition_jiang_wei':
        bossAction = {
          id: 'jiangwei_move',
          title: '天水麒麟',
          icon: '🌟',
          summary: '對位最高攻空格 +1甲',
          detail: '敵方回合末將自動移向正對玩家最高攻武將的空格並獲得 +1 護甲。',
          targetSlots: [],
          dangerLevel: 'normal'
        };
        break;
      case 'expedition_zhang_he': {
        const mod = nextEnemyTurn % 3;
        if (mod === 1) {
          bossAction = {
            id: 'zhanghe_flank_summon',
            title: '兩翼奇兵',
            icon: '🐎',
            summary: '1、5號位召街亭輕騎',
            detail: '下回合敵方將於 1、5 號位空位召喚 3/2 突襲【街亭輕騎】；我方回合末 1 與 5 號位皆空會塞入《糧道被截》。',
            targetSlots: [0, 4],
            dangerLevel: 'warn'
          };
        } else if (mod === 2) {
          bossAction = {
            id: 'zhanghe_curse',
            title: '斷糧動搖',
            icon: '💔',
            summary: '塞入《軍心動搖》至牌庫',
            detail: '下回合敵方結束時將塞入 1 張《軍心動搖》至玩家牌庫！',
            targetSlots: [],
            dangerLevel: 'warn'
          };
        } else {
          bossAction = {
            id: 'zhanghe_rest',
            title: '收斂兵鋒',
            icon: '🛡️',
            summary: '休整蓄勢（安全窗口）',
            detail: '下回合敵方處於 3 回合循環之休整拍，無額外召喚或詛咒干擾。',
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
          summary: p1.enemyCommandTentSlot === 2 ? '相鄰 +1/+1・3號位帥帳回2' : '相鄰敵軍 +1/+1（雙鄰+2/+2）',
          detail: '敵軍左或右相鄰有同伴時獲得 +1/+1，左右皆有相鄰同伴則獲得 +2/+2，請點殺切斷其陣型。',
          targetSlots: p1.enemyCommandTentSlot === 2 ? [2] : [],
          dangerLevel: 'normal'
        };
        break;
      case 'expedition_hao_zhao': {
        const mod = nextEnemyTurn % 3;
        const midFull = Boolean(p1.board[1] && p1.board[2] && p1.board[3]);
        if (mod === 1) {
          bossAction = {
            id: 'haozhao_reinforce',
            title: '堅城補防',
            icon: '🏰',
            summary: `補滿中路重裝守軍＋全軍 +2甲${midFull ? '（受傷-1）' : ''}`,
            detail: '下回合將補滿 2、3、4 號位空位為 2/3/3【重裝守軍】，並使敵全軍本輪獲 +2 護甲；中路三格皆有人時全軍受傷 -1。',
            targetSlots: [1, 2, 3],
            dangerLevel: 'warn'
          };
        } else if (mod === 2) {
          bossAction = {
            id: 'haozhao_plague',
            title: '圍城疫病',
            icon: '☣️',
            summary: '塞《營中疫病》＋傷最高攻友將 2 血',
            detail: '下回合將塞入 1 張《營中疫病》進牌庫，並對我方攻擊最高之武將造成 2 點傷害！',
            targetSlots: [1, 2, 3],
            dangerLevel: 'lethal'
          };
        } else {
          bossAction = {
            id: 'haozhao_rest',
            title: '固守待援',
            icon: '🛡️',
            summary: '休整蓄勢（安全窗口）',
            detail: '下回合敵方處於 3 回合循環之休整拍，無額外補兵或疫病干擾。',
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
            ? `鎖定 ${p0.arrowRainSlots.map(s => `${s + 1}號`).join('、')}（回合末 1 穿甲傷）`
            : '本大回合無箭雨預警',
          detail: '每 2 大回合（奇數回合）鎖定 2 格掛上【箭雨預警】，回合結束仍停留該格友軍受 1 點穿甲傷害。',
          targetSlots: (p0.arrowRainSlots || []).slice(),
          dangerLevel: (p0.arrowRainSlots && p0.arrowRainSlots.length) ? 'warn' : 'normal'
        };
        break;
      case 'expedition_sima_yi': {
        const simayiUnit = p1.board[2];
        const isFortified = Boolean(simayiUnit && simayiUnit.fortified);
        if (G.bossPhase === 1) {
          bossAction = {
            id: 'simayi_p1',
            title: isFortified ? '退守大營（固守中）' : '堅壁清野（一階段）',
            icon: isFortified ? '🏯' : '✉️',
            summary: isFortified ? '已固守免戰・暫停密信與第4張+1費依舊' : '牌庫頂洗《內奸密信》・第4張+1費',
            detail: isFortified
              ? '司馬懿處於【固守】狀態：免疫傷害與目標指定，暫停《內奸密信》洗入；敵主將 ≤50% 血將解除並進入二階段！'
              : '司馬懿坐鎮 3 號位免疫位移；每回合將《內奸密信》洗至玩家牌庫頂，且第 4 張牌起費用 +1；血量歸零則退守【固守】。',
            targetSlots: [2],
            dangerLevel: 'warn'
          };
        } else {
          bossAction = {
            id: 'simayi_p2',
            title: '鷹視狼顧（二階段）',
            icon: '🐺',
            summary: '中軍壓制恢復・每回合頂洗《內奸密信》',
            detail: '已移除【以逸待勞】與【退守大營】，司馬懿可被真正擊殺；【中軍壓制】持續運作。',
            targetSlots: [2],
            dangerLevel: 'lethal'
          };
        }
        break;
      }
      case 'expedition_sima_shi':
        bossAction = {
          id: 'simashi_inherit',
          title: '承勢奪權',
          icon: '⚡',
          summary: (nextEnemyTurn % 2 === 0) ? '陣亡傳攻+2甲＋下回塞《內奸密信》' : '敵陣亡傳半攻至鄰軍＋2甲',
          detail: '敵軍陣亡時將一半攻擊力轉移給相鄰敵軍並賦予 +2 護甲；每 2 回合塞入《內奸密信》。',
          targetSlots: [],
          dangerLevel: 'warn'
        };
        break;
      case 'expedition_deng_zhong': {
        const hasDeng = p1.board.some(u => u && u.bossRole === 'dengai');
        const hasZhong = p1.board.some(u => u && u.bossRole === 'zhonghui');
        bossAction = {
          id: 'deng_zhong_dual',
          title: '雙帥爭功',
          icon: '⚔️',
          summary: `${hasDeng ? '鄧艾封兩翼+打主將2' : ''}${hasDeng && hasZhong ? '・' : ''}${hasZhong ? '鍾會封3號位' : ''}` || '雙帥聯動',
          detail: '鄧艾封鎖玩家空白兩翼並直傷主將 2 點；鍾會封印玩家 3 號位首詞綴與陣地；雙帥同活回 3 血，一人陣亡另一人永久 +3 攻與先攻。',
          targetSlots: [0, 2, 4],
          dangerLevel: 'lethal'
        };
        break;
      }
      case 'expedition_sima_zhao':
        if (G.bossPhase === 1) {
          bossAction = {
            id: 'simazhao_p1',
            title: '鏡像窺視（一階段）',
            icon: '🪞',
            summary: '窺視最高費手牌打出鏡像＋塞詛咒',
            detail: '一階段每回合末窺視玩家最高費手牌，召喚減半費用之鏡像並塞入 1 張隨機詛咒牌。',
            targetSlots: [],
            dangerLevel: 'warn'
          };
        } else {
          bossAction = {
            id: 'simazhao_p2',
            title: '洛陽決死（二階段）',
            icon: '🔥',
            summary: '全卡-1費・未擊殺敵將自傷 5',
            detail: '二階段雙方全卡費用 -1；若玩家回合結束未能擊殺至少 1 名敵軍，主將承受 5 點天命反噬傷！',
            targetSlots: [0, 1, 2, 3, 4],
            dangerLevel: 'lethal'
          };
        }
        break;
      default:
        if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.computeOvertimeIntent === 'function') {
          bossAction = Sanguo.OvertimeRegistry.computeOvertimeIntent(G, nextEnemyTurn);
        }
        break;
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

      // 簡化但精確之目標預測：優先正對位 -> 護衛 -> 其他敵將 -> 直擊主將
      if (p0.board[s]) {
        targetType = 'UNIT';
        targetSlot = s;
      } else {
        const guardIdx = p0.board.findIndex(au => au && typeof Sanguo.unitHasGuard === 'function' && Sanguo.unitHasGuard(au));
        if (guardIdx !== -1) {
          targetType = 'UNIT';
          targetSlot = guardIdx;
        } else {
          const anyAlly = p0.board.findIndex(Boolean);
          if (anyAlly !== -1) {
            targetType = 'UNIT';
            targetSlot = anyAlly;
          } else {
            targetType = 'HERO';
            if (passId === 'expedition_xiahou_mao') expectedDmg += 1;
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
      // 敵軍對面為空格時對國力傷害 +1
      if (ctx.attackerOwner === 1 && ctx.targetType === 'HERO' && typeof ctx.attackerSlot === 'number') {
        if (!G.players[0].board[ctx.attackerSlot]) dmg += 1;
      }
      // 敵軍被正對面友軍攻擊時承受傷害 +1
      if (ctx.targetOwner === 1 && ctx.attackerOwner === 0 && typeof ctx.attackerSlot === 'number' && ctx.attackerSlot === ctx.targetSlot) {
        dmg += 1;
      }
    }

    if (passId === 'expedition_hao_zhao' && ctx.targetOwner === 1 && ctx.targetType === 'UNIT') {
      const b = G.players[1].board;
      if (b[1] && b[2] && b[3] && dmg > 0) {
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
      if (G.campaign.nextBattleBonusFood > 0) {
        p0.reserveFood = Math.min(3, (p0.reserveFood || 0) + G.campaign.nextBattleBonusFood);
        if (hooks.addLog) hooks.addLog(G, `🎒【掠奪輜重】開局額外獲得 +${G.campaign.nextBattleBonusFood} 點儲備糧草！`);
      }
      if (cc.startReserveFood > 0) {
        p0.reserveFood = Math.min(3, (p0.reserveFood || 0) + cc.startReserveFood);
      }
      if (cc.bossReserveCapBonus > 0) {
        p1.reserveFoodCapBonus = cc.bossReserveCapBonus;
      }
      // 奇襲險道詞綴：第 1/2/4/6 關使用專屬險道詞綴；第 3/5/7 關保留通用 +1 攻/+1 甲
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
        } else if (!passId || !passId.startsWith('overtime_')) {
          for (const c of [...p1.deck, ...p1.hand]) {
            if (c && c.type === 'GENERAL') {
              c.baseAtk += 1;
              c.baseArmor += 1;
            }
          }
          if (hooks.addLog) hooks.addLog(G, `⚠️【奇襲險道】敵軍全體武將獲得強化詞綴（+1 攻、+1 護甲）！`);
        }
      }
      // 加時賽三大規則之一：每場開局固定發給 1 張 0 費《薪火相傳》
      if (G.campaign.isOvertime && typeof Sanguo.createCardInstance === 'function') {
        const torch = Sanguo.createCardInstance('exp_token_torch');
        if (torch) {
          p0.hand.push(torch);
          if (hooks.addLog) hooks.addLog(G, `🏮【星落不滅・加時規則】開局獲贈 0 費保底技能卡《薪火相傳》！`);
        }
      }
      // 關卡開局站位
      if (passId === 'expedition_sima_yi') {
        spawnEnemyToken(G, 2, 'wei_simayi', { immuneMove: true, bossRole: 'simayi' });
        if (hooks.addLog) hooks.addLog(G, `🐺【堅壁清野】司馬懿坐鎮敵方 3 號位（免疫普通位移）！`);
      } else if (passId === 'expedition_deng_zhong') {
        spawnEnemyToken(G, 0, 'wei_dengai', { bossRole: 'dengai', atk: 3, hp: 5 });
        spawnEnemyToken(G, 4, 'wei_zhonghui', { bossRole: 'zhonghui', atk: 3, hp: 5 });
        syncZhonghuiSeal(G);
        if (hooks.addLog) hooks.addLog(G, `⚔️【雙帥爭功】鄧艾（1 號位）與鍾會（5 號位）同場現身！`);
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
      syncCaoZhenAura(G);
      syncHaozhaoFortress(G);
      syncZhonghuiSeal(G);
      if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.runOvertimeHook === 'function') {
        Sanguo.OvertimeRegistry.runOvertimeHook(G, 'onUnitDeploy', ctx);
      }
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onUnitDeath') {
      const { owner, slot, unit } = ctx;
      const deadOwner = G.players[owner];
      const oppIdx = 1 - owner;
      const oppP = G.players[oppIdx];
      // 陣地【伏兵林】反擊（支援玩家與鏡像敵方）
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
      // 舊版第 8 關司馬師
      if (owner === 1 && unit && passId === 'expedition_sima_shi') {
        const baseAtk = typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(unit, G) : unit.atk;
        const transfer = Math.max(1, Math.floor(baseAtk / 2));
        for (const adj of [slot - 1, slot + 1]) {
          if (adj >= 0 && adj < BOARD_SIZE && p1.board[adj]) {
            p1.board[adj].atk += transfer;
            p1.board[adj].armor += 2;
            if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${adj}`, `⚡承勢+${transfer}攻+2甲`, 'text-amber-300');
          }
        }
        if (hooks.addLog) hooks.addLog(G, `⚡【承勢奪權】敵將【${unit.name}】陣亡，轉移 ${transfer} 攻與 +2 護甲予相鄰敵軍！`);
      }
      // 舊版第 9 關鄧艾＆鍾會
      if (owner === 1 && unit && passId === 'expedition_deng_zhong' && (unit.bossRole === 'dengai' || unit.bossRole === 'zhonghui')) {
        syncZhonghuiSeal(G);
        const otherRole = unit.bossRole === 'dengai' ? 'zhonghui' : 'dengai';
        const survivorSlot = p1.board.findIndex(u => u && u.bossRole === otherRole && u.hp > 0);
        if (survivorSlot !== -1) {
          const surv = p1.board[survivorSlot];
          surv.atk += 3;
          if (!surv.keywords.includes('RUSH')) surv.keywords.push('RUSH');
          surv.isPrep = false;
          if (hooks.pushVfx) hooks.pushVfx(G, `unit-1-${survivorSlot}`, '🔥獨領+3攻先攻', 'text-rose-400');
          if (hooks.addLog) hooks.addLog(G, `🔥【雙帥爭功】【${unit.name}】陣亡，【${surv.name}】永久 +3 攻並獲得先攻！`);
        }
      }
      if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.runOvertimeHook === 'function') {
        Sanguo.OvertimeRegistry.runOvertimeHook(G, 'onUnitDeath', ctx);
      }
      syncCaoZhenAura(G);
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onTurnStart') {
      const { pIdx } = ctx;
      checkBossPhaseTransition(G);
      const roundNum = Math.ceil((G.turnNumber || 1) / 2);

      // 第 2 關姜維奇襲險道：第 3 大回合開始時，每 2 大回合額外將 1 張《軍心動搖》塞入玩家牌庫頂
      if (pIdx === 0 && passId === 'expedition_jiang_wei' && G.campaign.routeType === 'AMBUSH') {
        if (roundNum >= 3 && (roundNum - 3) % 2 === 0 && G._jiangweiAmbushRound !== roundNum) {
          G._jiangweiAmbushRound = roundNum;
          insertCurseCard(G, 0, 'exp_curse_morale', true);
          if (hooks.addLog) hooks.addLog(G, `⚠️【奇襲險道・姜維】第 ${roundNum} 大回合，將 1 張《軍心動搖》塞入玩家牌庫頂！`);
        }
      }

      // 第 6 關郭淮：每 2 大回合（奇數大回合）鎖定玩家 2 個箭雨預警格位
      if (pIdx === 0 && passId === 'expedition_guo_huai') {
        if (roundNum % 2 === 1) {
          const allSlots = [0, 1, 2, 3, 4];
          const picked = [];
          for (let k = 0; k < 2; k++) {
            const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : Math.random();
            const idx = Math.floor(rand * allSlots.length);
            picked.push(allSlots.splice(idx, 1)[0]);
          }
          p0.arrowRainSlots = picked;
          if (hooks.addLog) hooks.addLog(G, `🎯【渭水截擊・郭淮】第 ${roundNum} 大回合鎖定我方 ${picked.map(s => SLOT_NAMES[s]).join('、')} 掛上【箭雨預警】！`);
        } else {
          p0.arrowRainSlots = [];
        }
      }

      if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.runOvertimeHook === 'function') {
        Sanguo.OvertimeRegistry.runOvertimeHook(G, 'onTurnStart', ctx);
      }
      syncCaoZhenAura(G);
      syncHaozhaoFortress(G);
      syncZhonghuiSeal(G);
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onTurnEnd') {
      const { pIdx } = ctx;
      const actorP = G.players[pIdx];
      // 中軍帳存活回糧（支援雙方，且受毀營禁用檢查）
      if (actorP) {
        const resCap = 3 + (actorP.reserveFoodCapBonus || 0);
        for (let s = 0; s < BOARD_SIZE; s++) {
          if (isSlotBuffUsable(actorP, s) && actorP.slotBuffs[s].type === 'command_tent' && actorP.board[s]) {
            const gain = actorP.slotBuffs[s].overloaded ? 2 : 1;
            actorP.reserveFood = Math.min(resCap, (actorP.reserveFood || 0) + gain);
            if (hooks.pushVfx) hooks.pushVfx(G, `unit-${pIdx}-${s}`, `⛺中軍帳+${gain}糧`, 'text-amber-300');
          }
        }
      }
      if (pIdx === 0) {
        // 第 6 關郭淮箭雨結算（1 點穿甲傷後清除）
        if (passId === 'expedition_guo_huai' && Array.isArray(p0.arrowRainSlots) && p0.arrowRainSlots.length > 0) {
          for (const s of p0.arrowRainSlots) {
            if (p0.board[s] && hooks.dealDamageToUnit) {
              hooks.dealDamageToUnit(G, 0, s, 1, '【郭淮·箭雨】', { ignoreArmor: true, isDot: true });
            }
          }
          if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
          p0.arrowRainSlots = [];
        }
        // 第 3 關張郃：玩家回合結束若 1 和 5 號位皆為空（AND），塞入《糧道被截》到牌庫
        if (passId === 'expedition_zhang_he' && !p0.board[0] && !p0.board[4]) {
          insertCurseCard(G, 0, 'exp_curse_supply', false);
          if (hooks.addLog) hooks.addLog(G, `🚧【街亭急襲・張郃】1 與 5 號位皆空，塞入 1 張《糧道被截》至牌庫！`);
        }
        // 舊版第 10 關司馬昭二階段
        if (passId === 'expedition_sima_zhao' && G.bossPhase === 2 && (p0.killsThisTurn || 0) === 0) {
          if (hooks.dealDamageToHero) hooks.dealDamageToHero(G, 0, 5, '【司馬昭·天命反噬】', { selfDamage: true });
        }
      } else if (pIdx === 1) {
        // 第 2 關姜維：自動移至正對玩家最高攻武將的空格並獲護甲 +1
        if (passId === 'expedition_jiang_wei') {
          let bestP0Slot = -1, bestP0Atk = -1;
          for (let s = 0; s < BOARD_SIZE; s++) {
            const au = p0.board[s];
            if (au) {
              const a = typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(au, G) : au.atk;
              if (a > bestP0Atk) { bestP0Atk = a; bestP0Slot = s; }
            }
          }
          if (bestP0Slot !== -1 && !p1.board[bestP0Slot]) {
            const moverSlot = p1.board.findIndex((eu, idx) => eu && idx !== bestP0Slot && !eu.immuneMove);
            if (moverSlot !== -1) {
              const mover = p1.board[moverSlot];
              p1.board[moverSlot] = null;
              p1.board[bestP0Slot] = mover;
              mover.slot = bestP0Slot;
              mover.armor += 1;
              if (hooks.addLog) hooks.addLog(G, `🌟【天水奇才・姜維】【${mover.name}】移至 ${SLOT_NAMES[bestP0Slot]} 對峙並獲得 +1 護甲！`);
            }
          }
        }
        // 第 3 關張郃 3 大回合循環：1. 兩翼召街亭輕騎 -> 2. 塞《軍心動搖》 -> 3. 休整
        if (passId === 'expedition_zhang_he') {
          const mod = p1.turnsTaken % 3;
          if (mod === 1) {
            [0, 4].forEach(s => { if (!p1.board[s]) spawnEnemyToken(G, s, 'exp_token_cavalry', { rush: true }); });
            if (hooks.addLog) hooks.addLog(G, `🐎【張郃】兩翼召喚 3/2 突襲【街亭輕騎】！`);
          } else if (mod === 2) {
            insertCurseCard(G, 0, 'exp_curse_morale', false);
            if (hooks.addLog) hooks.addLog(G, `💔【張郃】將 1 張《軍心動搖》塞入玩家牌庫！`);
          } else {
            if (hooks.addLog) hooks.addLog(G, `🛡️【張郃】收斂兵鋒休整蓄勢。`);
          }
        }
        // 第 4 關曹真險道：敵方 3 號位帥帳每回合回 2 血
        if (passId === 'expedition_cao_zhen' && p1.enemyCommandTentSlot === 2 && p1.board[2] && hooks.healUnit) {
          hooks.healUnit(G, 1, 2, 2, '【帥帳】');
        }
        // 第 5 關郝昭 3 大回合循環：1. 補滿中路重裝守軍並全體護甲 +2 -> 2. 塞《營中疫病》並對最高攻友將造 2 傷 -> 3. 休整
        if (passId === 'expedition_hao_zhao') {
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
                hooks.applyEffect(G, 1, s, { type: 'armor_buff', val: 2, halfTurns: 2, label: '堅城+2甲' });
              }
            }
            if (hooks.addLog) hooks.addLog(G, `🏰【郝昭】補滿中路【重裝守軍】並使敵全軍獲得護甲 +2！`);
          } else if (mod === 2) {
            insertCurseCard(G, 0, 'exp_curse_plague', false);
            let bestP0Slot = -1, bestP0Atk = -1;
            for (let s = 0; s < BOARD_SIZE; s++) {
              const au = p0.board[s];
              if (au && !au.fortified) {
                const a = typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(au, G) : au.atk;
                if (a > bestP0Atk) { bestP0Atk = a; bestP0Slot = s; }
              }
            }
            if (bestP0Slot !== -1 && hooks.dealDamageToUnit) {
              hooks.dealDamageToUnit(G, 0, bestP0Slot, 2, '【郝昭·城防矢石】', { isNormalAttack: false });
              if (hooks.cleanupDeadUnits) hooks.cleanupDeadUnits(G);
            }
            if (hooks.addLog) hooks.addLog(G, `☣️【郝昭】塞入 1 張《營中疫病》進牌庫並對我方最高攻武將造成 2 傷！`);
          } else {
            if (hooks.addLog) hooks.addLog(G, `🛡️【郝昭】固守待援，本回合休整。`);
          }
        }
        // 第 7 關司馬懿：一階段(未固守)與二階段運作【中軍壓制】，固守時暫停
        if (passId === 'expedition_sima_yi') {
          const simayi = p1.board[2];
          if (simayi && simayi.bossRole === 'simayi' && !simayi.fortified && simayi.hp > 0) {
            insertCurseCard(G, 0, 'exp_curse_spy', true);
            if (hooks.addLog) hooks.addLog(G, `✉️【司馬懿・中軍壓制】將《內奸密信》洗入玩家牌庫頂！`);
          }
        }
        // 舊版第 8 關司馬師
        if (passId === 'expedition_sima_shi' && p1.turnsTaken % 2 === 0) {
          insertCurseCard(G, 0, 'exp_curse_spy', false);
          if (hooks.addLog) hooks.addLog(G, `✉️【司馬師】每 2 回合塞入 1 張《內奸密信》至牌庫！`);
        }
        // 舊版第 9 關鄧艾＆鍾會
        if (passId === 'expedition_deng_zhong') {
          const hasDeng = p1.board.some(u => u && u.bossRole === 'dengai' && u.hp > 0);
          const hasZhong = p1.board.some(u => u && u.bossRole === 'zhonghui' && u.hp > 0);
          if (hasDeng) {
            const emptyFlanks = [0, 4].filter(s => !p0.board[s]);
            if (emptyFlanks.length > 0) {
              const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : Math.random();
              const fSlot = emptyFlanks[Math.floor(rand * emptyFlanks.length)];
              p0.barricades[fSlot] = Math.max(p0.barricades[fSlot] || 0, 1);
            }
            if (hooks.dealDamageToHero) hooks.dealDamageToHero(G, 0, 2, '【鄧艾·偷渡直擊】');
          }
          if (hasDeng && hasZhong && hooks.healHero) {
            hooks.healHero(G, 1, 3, '【雙帥同場】');
          }
        }
        // 舊版第 10 關司馬昭一階段
        if (passId === 'expedition_sima_zhao' && G.bossPhase === 1) {
          let maxC = null;
          for (const c of p0.hand) {
            if (!maxC || c.cost > maxC.cost) maxC = c;
          }
          const emptyS = p1.board.findIndex(u => u === null);
          if (maxC && maxC.type === 'GENERAL' && emptyS !== -1) {
            spawnEnemyToken(G, emptyS, maxC.id, { rush: true });
            if (hooks.addLog) hooks.addLog(G, `🪞【司馬昭・窺視鏡像】複製玩家高費武將【${maxC.name}】登場！`);
          } else if (maxC && hooks.dealDamageToHero) {
            const mirrorDmg = Math.max(1, Math.ceil(maxC.cost / 2));
            hooks.dealDamageToHero(G, 0, mirrorDmg, `【司馬昭·鏡像反制(${maxC.name})】`);
          }
          const curses = ['exp_curse_morale', 'exp_curse_supply', 'exp_curse_spy', 'exp_curse_plague'];
          const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : Math.random();
          insertCurseCard(G, 0, curses[Math.floor(rand * curses.length)], false);
        }
      }
      if (Sanguo.OvertimeRegistry && typeof Sanguo.OvertimeRegistry.runOvertimeHook === 'function') {
        Sanguo.OvertimeRegistry.runOvertimeHook(G, 'onTurnEnd', ctx);
      }
      checkBossPhaseTransition(G);
      syncCaoZhenAura(G);
      syncHaozhaoFortress(G);
      syncZhonghuiSeal(G);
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
    insertCurseCard,
    spawnEnemyToken
  };
})(typeof window !== 'undefined' ? window : globalThis);
