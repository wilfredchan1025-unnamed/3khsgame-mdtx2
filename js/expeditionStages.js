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
      theme: '熱身試鋒',
      faction: 'WEI',
      aiDifficulty: 'easy',
      hp: 20,
      deckSize: 14,
      isOvertime: false,
      passiveId: 'expedition_xiahou_mao',
      passiveName: '虛驕失守',
      passiveDesc: '敵軍對面為空格時傷害 +1；被正對面友軍攻擊時承受傷害 +1。',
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
      hp: 24,
      deckSize: 15,
      isOvertime: false,
      passiveId: 'expedition_jiang_wei',
      passiveName: '奇才機動',
      passiveDesc: '敵方回合結束時，自動移動至正對玩家最高攻武將的空格並獲護甲 +1。（5 回合內擊敗必贈無詛咒蜀漢高稀有度卡）',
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
      hp: 28,
      deckSize: 16,
      isOvertime: false,
      isElite: true,
      passiveId: 'expedition_zhang_he',
      passiveName: '斷水圍山',
      passiveDesc: '玩家回合結束若 1 或 5 號位為空塞入《糧道被截》；循環兩翼召騎兵塞《軍心動搖》、穿甲狙擊兩翼、隨機移位加攻。',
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
      hp: 30,
      deckSize: 16,
      isOvertime: false,
      passiveId: 'expedition_cao_zhen',
      passiveName: '連營並進',
      passiveDesc: '敵軍左或右相鄰有其他敵軍時獲得 +1/+1（左右皆有則 +2/+2），考驗點殺切斷陣型。',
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
      hp: 34,
      deckSize: 17,
      isOvertime: false,
      isElite: true,
      passiveId: 'expedition_hao_zhao',
      passiveName: '鐵壁陳倉',
      passiveDesc: '敵方 2、3、4 號位常駐護甲 +3 且三格皆有人時全軍減傷 50%；循環補守軍、塞《營中疫病》、護甲轉攻反衝。',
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
      hp: 36,
      deckSize: 17,
      isOvertime: false,
      passiveId: 'expedition_guo_huai',
      passiveName: '箭雨覆蓋',
      passiveDesc: '每回合隨機鎖定玩家 2 個格位掛上【箭雨預警】，回合結束仍停留該格的友軍受 2 點穿甲傷。',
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
      hp: 42,
      deckSize: 18,
      isOvertime: false,
      isDualPhase: true,
      phase2Threshold: 0.50,
      passiveId: 'expedition_sima_yi',
      passiveName: '堅壁清野 / 鷹視狼顧',
      passiveDesc: '一階段（>50%血）：坐鎮 3 號位免疫位移、每回合頂洗《內奸密信》、玩家第 4 張牌起費用 +1。二階段（≤50%血）：塞《軍心動搖》與《糧道被截》並封鎖 1 空格；若玩家牌庫 <6 張敵全體永久 +2 攻與先攻。',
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
        u.baseArmor += 3;
        u.armor += 3;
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
      insertCurseCard(G, 0, 'exp_curse_morale', false);
      insertCurseCard(G, 0, 'exp_curse_supply', false);
      const emptySlots = [];
      for (let s = 0; s < BOARD_SIZE; s++) {
        if (!p0.board[s] && !(p0.barricades[s] > 0)) emptySlots.push(s);
      }
      if (emptySlots.length > 0) {
        const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : Math.random();
        const pick = emptySlots[Math.floor(rand * emptySlots.length)];
        p0.barricades[pick] = Math.max(p0.barricades[pick] || 0, 1);
        if (hooks.addLog) hooks.addLog(G, `🚧 司馬懿【鷹視狼顧】塞入雙詛咒並封鎖己方 ${SLOT_NAMES[pick]}！`);
      }
      if (p0.deck.length < 6 && !p1._simaYiLowDeckBoost) {
        p1._simaYiLowDeckBoost = true;
        for (let s = 0; s < BOARD_SIZE; s++) {
          const eu = p1.board[s];
          if (eu) {
            eu.atk += 2;
            if (!eu.keywords.includes('RUSH')) eu.keywords.push('RUSH');
            eu.isPrep = false;
          }
        }
        if (hooks.addLog) hooks.addLog(G, `⚠️ 玩家牌庫少於 6 張！【鷹視狼顧】敵方全體永久 +2 攻並獲得先攻！`);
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
          title: '虛驕失守',
          icon: '⚔️',
          summary: '對面空格 +1 傷',
          detail: '敵軍攻擊若正對玩家為空格則傷害 +1；反過來被正對面友軍攻擊時會多受 1 傷。',
          targetSlots: [0, 1, 2, 3, 4].filter(s => Boolean(p1.board[s]) && !p0.board[s]),
          dangerLevel: 'normal'
        };
        break;
      case 'expedition_jiang_wei':
        bossAction = {
          id: 'jiangwei_move',
          title: '天水走位',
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
            summary: '兩翼召騎兵＋塞《軍心動搖》',
            detail: '下回合敵方將於 1、5 號位空位召喚西涼鐵騎並塞入 1 張《軍心動搖》；我方回合末 1 或 5 號位為空亦會塞入《糧道被截》。',
            targetSlots: [0, 4],
            dangerLevel: 'warn'
          };
        } else if (mod === 2) {
          bossAction = {
            id: 'zhanghe_snipe',
            title: '穿甲狙擊兩翼',
            icon: '🏹',
            summary: '1、5號位各受 2 穿甲傷',
            detail: '下回合敵方結束時將對玩家 1 號位與 5 號位友軍各造成 2 點穿甲傷害！',
            targetSlots: [0, 4],
            dangerLevel: 'lethal'
          };
        } else {
          bossAction = {
            id: 'zhanghe_shift',
            title: '變陣突進',
            icon: '⚡',
            summary: '敵陣移位＋全軍 +1 攻',
            detail: '下回合敵方將重整站位並使全體敵軍獲得 +1 攻擊力。',
            targetSlots: [],
            dangerLevel: 'warn'
          };
        }
        break;
      }
      case 'expedition_cao_zhen':
        bossAction = {
          id: 'caozhen_aura',
          title: '連營並進',
          icon: '🛡️',
          summary: '相鄰敵軍 +1/+1（雙鄰+2/+2）',
          detail: '敵軍左或右相鄰有同伴時獲得 +1/+1，左右皆有相鄰同伴則獲得 +2/+2，請點殺切斷其陣型。',
          targetSlots: [],
          dangerLevel: 'normal'
        };
        break;
      case 'expedition_hao_zhao': {
        const mod = nextEnemyTurn % 3;
        const midFull = Boolean(p1.board[1] && p1.board[2] && p1.board[3]);
        if (mod === 1) {
          bossAction = {
            id: 'haozhao_reinforce',
            title: '陳倉補防',
            icon: '🏰',
            summary: `補守卒至中路${midFull ? '（減傷50%生效）' : ''}`,
            detail: '下回合將補充陳倉守卒（護甲 +3）至 2、3、4 號位空位；三格皆有人時敵全軍減傷 50%。',
            targetSlots: [1, 2, 3],
            dangerLevel: 'warn'
          };
        } else if (mod === 2) {
          bossAction = {
            id: 'haozhao_plague',
            title: '圍城疫病',
            icon: '☣️',
            summary: '塞入《營中疫病》至牌庫',
            detail: '下回合將塞入 1 張《營中疫病》詛咒牌；滯留手牌於回合末將灼傷我方中路三格友軍。',
            targetSlots: [1, 2, 3],
            dangerLevel: 'warn'
          };
        } else {
          bossAction = {
            id: 'haozhao_ram',
            title: '鐵壁反衝',
            icon: '💥',
            summary: '中路護甲轉為等額攻擊力',
            detail: '下回合敵方 2、3、4 號位將把目前剩餘護甲直接轉化為本回合額外攻擊力發動衝鋒！',
            targetSlots: [1, 2, 3],
            dangerLevel: 'lethal'
          };
        }
        break;
      }
      case 'expedition_guo_huai':
        bossAction = {
          id: 'guohuai_arrow_rain',
          title: '箭雨預警',
          icon: '🎯',
          summary: p0.arrowRainSlots && p0.arrowRainSlots.length
            ? `鎖定 ${p0.arrowRainSlots.map(s => `${s + 1}號`).join('、')}（回合末 2 傷）`
            : '下回合鎖定 2 格箭雨',
          detail: '被箭雨標記的格位，若在玩家回合結束時仍有友軍停留，將承受 2 點穿甲傷害。',
          targetSlots: (p0.arrowRainSlots || []).slice(),
          dangerLevel: 'warn'
        };
        break;
      case 'expedition_sima_yi':
        if (G.bossPhase === 1) {
          bossAction = {
            id: 'simayi_p1',
            title: '堅壁清野（一階段）',
            icon: '✉️',
            summary: '牌庫頂洗入《內奸密信》・第4張+1費',
            detail: '司馬懿坐鎮 3 號位免疫位移；每回合將《內奸密信》洗至玩家牌庫頂，且玩家每回合第 4 張牌起費用 +1。',
            targetSlots: [2],
            dangerLevel: 'warn'
          };
        } else {
          bossAction = {
            id: 'simayi_p2',
            title: '鷹視狼顧（二階段）',
            icon: '🐺',
            summary: p0.deck.length < 6 ? '牌庫<6警告！敵全體+2攻先攻' : '牌庫<6將激發全軍+2攻先攻',
            detail: '二階段已塞入雙詛咒並封鎖格位；若玩家剩餘牌庫少於 6 張，敵方全體永久 +2 攻與先攻！',
            targetSlots: [],
            dangerLevel: p0.deck.length < 6 ? 'lethal' : 'warn'
          };
        }
        break;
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
    }

    const unitIntents = Array.from({ length: BOARD_SIZE }, (_, s) => {
      const eu = p1.board[s];
      if (!eu || eu.hp <= 0) return null;
      if (eu.frozenNextTurn) {
        return {
          slot: s,
          unitName: eu.name,
          targetType: 'HOLD',
          targetSlot: null,
          expectedDmg: 0,
          notes: '下回合無法攻擊'
        };
      }
      const atk = typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(eu, G) : eu.atk;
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
        unitName: eu.name,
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
      // 敵軍對面為空格時傷害 +1
      if (ctx.attackerOwner === 1 && typeof ctx.attackerSlot === 'number') {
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
        dmg = Math.max(1, Math.floor(dmg * 0.5));
      }
    }
    return dmg;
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
      // 奇襲險道敵軍詞綴強化：敵牌庫武將 +1 攻 +1 甲
      if (G.campaign.routeType === 'AMBUSH') {
        for (const c of [...p1.deck, ...p1.hand]) {
          if (c && c.type === 'GENERAL') {
            c.baseAtk += 1;
            c.baseArmor += 1;
          }
        }
        if (hooks.addLog) hooks.addLog(G, `⚠️【奇襲險道】敵軍全體武將獲得強化詞綴（+1 攻、+1 護甲）！`);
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
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onUnitDeploy') {
      const { pIdx, slotIdx, unit } = ctx;
      if (pIdx === 0 && unit && p0.slotBuffs && p0.slotBuffs[slotIdx]) {
        const sb = p0.slotBuffs[slotIdx];
        if (sb.type === 'vanguard_camp' && p0.zhonghuiSealedSlot !== slotIdx) {
          const val = sb.overloaded ? 4 : 2;
          unit.baseArmor += val;
          unit.armor += val;
          if (!unit.keywords.includes('ARMOR')) unit.keywords.push('ARMOR');
          if (hooks.pushVfx) hooks.pushVfx(G, `unit-0-${slotIdx}`, `🛡️先鋒寨+${val}甲`, 'text-sky-300');
        }
      }
      syncCaoZhenAura(G);
      syncHaozhaoFortress(G);
      syncZhonghuiSeal(G);
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onUnitDeath') {
      const { owner, slot, unit } = ctx;
      // 己方伏兵林陣地反擊
      if (owner === 0 && unit && p0.slotBuffs && p0.slotBuffs[slot]) {
        const sb = p0.slotBuffs[slot];
        if (sb.type === 'ambush_woods' && p0.zhonghuiSealedSlot !== slot) {
          const mult = sb.overloaded ? 2 : 1;
          const baseAtk = typeof Sanguo.getUnitAtk === 'function' ? Sanguo.getUnitAtk(unit, G) : unit.atk;
          const dmg = Math.max(1, baseAtk * mult);
          if (p1.board[slot] && hooks.dealDamageToUnit) {
            hooks.dealDamageToUnit(G, 1, slot, dmg, '【伏兵林反擊】', { isNormalAttack: false, sourceOwner: 0 });
            if (hooks.addLog) hooks.addLog(G, `🌲 陣地【伏兵林】觸發！【${unit.name}】陣亡反擊正對位敵軍 ${dmg} 點傷害！`);
          }
        }
      }
      // 第 8 關司馬師：敵軍陣亡將一半攻擊力轉給相鄰敵軍並賦予護甲 +2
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
      // 第 9 關鄧艾＆鍾會：一人陣亡另一人永久 +3 攻與先攻（RUSH）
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
      syncCaoZhenAura(G);
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onTurnStart') {
      const { pIdx } = ctx;
      checkBossPhaseTransition(G);
      // 第 6 關郭淮：在玩家回合開始時（或每大回合開始）鎖定 2 個箭雨預警格位
      if (pIdx === 0 && passId === 'expedition_guo_huai') {
        const allSlots = [0, 1, 2, 3, 4];
        const picked = [];
        for (let k = 0; k < 2; k++) {
          const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : Math.random();
          const idx = Math.floor(rand * allSlots.length);
          picked.push(allSlots.splice(idx, 1)[0]);
        }
        p0.arrowRainSlots = picked;
        if (hooks.addLog) hooks.addLog(G, `🎯【渭水截擊・郭淮】鎖定我方 ${picked.map(s => SLOT_NAMES[s]).join('、')} 掛上【箭雨預警】！`);
      }
      // 司馬懿二階段：若玩家牌庫少於 6 張，敵全體永久 +2 攻與先攻
      if (passId === 'expedition_sima_yi' && G.bossPhase === 2 && p0.deck.length < 6 && !p1._simaYiLowDeckBoost) {
        p1._simaYiLowDeckBoost = true;
        for (let s = 0; s < BOARD_SIZE; s++) {
          const eu = p1.board[s];
          if (eu) {
            eu.atk += 2;
            if (!eu.keywords.includes('RUSH')) eu.keywords.push('RUSH');
            eu.isPrep = false;
          }
        }
        if (hooks.addLog) hooks.addLog(G, `⚠️【鷹視狼顧】玩家牌庫 < 6 張，敵軍全體永久 +2 攻並獲得先攻！`);
      }
      syncCaoZhenAura(G);
      syncHaozhaoFortress(G);
      syncZhonghuiSeal(G);
      computeEnemyIntent(G);
      return;
    }

    if (hookName === 'onTurnEnd') {
      const { pIdx } = ctx;
      if (pIdx === 0) {
        // 中軍帳存活回糧
        for (let s = 0; s < BOARD_SIZE; s++) {
          const sb = p0.slotBuffs && p0.slotBuffs[s];
          if (sb && sb.type === 'command_tent' && p0.board[s] && p0.zhonghuiSealedSlot !== s) {
            const gain = sb.overloaded ? 2 : 1;
            p0.reserveFood = Math.min(3, (p0.reserveFood || 0) + gain);
            if (hooks.pushVfx) hooks.pushVfx(G, `unit-0-${s}`, `⛺中軍帳+${gain}糧`, 'text-amber-300');
          }
        }
        // 第 6 關郭淮箭雨結算
        if (passId === 'expedition_guo_huai' && Array.isArray(p0.arrowRainSlots) && p0.arrowRainSlots.length > 0) {
          for (const s of p0.arrowRainSlots) {
            if (p0.board[s] && hooks.dealDamageToUnit) {
              hooks.dealDamageToUnit(G, 0, s, 2, '【郭淮·箭雨】', { ignoreArmor: true, isDot: true });
            }
          }
          p0.arrowRainSlots = [];
        }
        // 第 3 關張郃：玩家回合末若 1 或 5 號位為空塞《糧道被截》
        if (passId === 'expedition_zhang_he' && (!p0.board[0] || !p0.board[4])) {
          insertCurseCard(G, 0, 'exp_curse_supply', false);
          if (hooks.addLog) hooks.addLog(G, `🚧【街亭急襲・張郃】偵測兩翼空虛，塞入 1 張《糧道被截》至牌庫！`);
        }
        // 第 10 關司馬昭二階段：未擊殺敵軍受 5 點天命反噬傷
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
        // 第 3 關張郃循環 3 招
        if (passId === 'expedition_zhang_he') {
          const mod = p1.turnsTaken % 3;
          if (mod === 1) {
            [0, 4].forEach(s => { if (!p1.board[s]) spawnEnemyToken(G, s, 'exp_token_cavalry', { rush: true }); });
            insertCurseCard(G, 0, 'exp_curse_morale', false);
            if (hooks.addLog) hooks.addLog(G, `🐎【張郃】兩翼召喚西涼鐵騎並塞入《軍心動搖》！`);
          } else if (mod === 2) {
            [0, 4].forEach(s => {
              if (p0.board[s] && hooks.dealDamageToUnit) {
                hooks.dealDamageToUnit(G, 0, s, 2, '【張郃·兩翼狙擊】', { ignoreArmor: true });
              }
            });
          } else {
            const units = [];
            for (let s = 0; s < BOARD_SIZE; s++) {
              if (p1.board[s]) { units.push(p1.board[s]); p1.board[s] = null; }
            }
            const slots = [0, 1, 2, 3, 4];
            for (const u of units) {
              const rand = typeof Sanguo.nextRand === 'function' ? Sanguo.nextRand(G) : Math.random();
              const pickIdx = Math.floor(rand * slots.length);
              const dest = slots.splice(pickIdx, 1)[0];
              u.slot = dest;
              u.atk += 1;
              p1.board[dest] = u;
            }
            if (hooks.addLog) hooks.addLog(G, `⚡【張郃】全軍隨機移位並各獲 +1 攻！`);
          }
        }
        // 第 5 關郝昭循環 3 招
        if (passId === 'expedition_hao_zhao') {
          const mod = p1.turnsTaken % 3;
          if (mod === 1) {
            for (const s of [1, 2, 3]) {
              if (!p1.board[s]) {
                spawnEnemyToken(G, s, 'exp_token_garrison', { armor: 5 });
                break;
              }
            }
            syncHaozhaoFortress(G);
            if (hooks.addLog) hooks.addLog(G, `🏰【郝昭】補充陳倉守卒至中路防線！`);
          } else if (mod === 2) {
            insertCurseCard(G, 0, 'exp_curse_plague', false);
            if (hooks.addLog) hooks.addLog(G, `☣️【郝昭】向我軍牌庫塞入 1 張《營中疫病》！`);
          } else {
            for (const s of [1, 2, 3]) {
              const u = p1.board[s];
              if (u && u.armor > 0 && hooks.applyEffect) {
                hooks.applyEffect(G, 1, s, { type: 'atk_buff', val: u.armor, halfTurns: 2, label: `反衝+${u.armor}攻` });
              }
            }
            if (hooks.addLog) hooks.addLog(G, `💥【郝昭】中路守軍將護甲轉為攻擊力反衝！`);
          }
        }
        // 第 7 關司馬懿一階段：每回合頂洗《內奸密信》
        if (passId === 'expedition_sima_yi' && G.bossPhase === 1) {
          insertCurseCard(G, 0, 'exp_curse_spy', true);
          if (hooks.addLog) hooks.addLog(G, `✉️【司馬懿・堅壁清野】將《內奸密信》洗入玩家牌庫頂！`);
        }
        // 第 8 關司馬師：每 2 回合塞入《內奸密信》
        if (passId === 'expedition_sima_shi' && p1.turnsTaken % 2 === 0) {
          insertCurseCard(G, 0, 'exp_curse_spy', false);
          if (hooks.addLog) hooks.addLog(G, `✉️【司馬師】每 2 回合塞入 1 張《內奸密信》至牌庫！`);
        }
        // 第 9 關鄧艾＆鍾會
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
        // 第 10 關司馬昭一階段：窺視最高費手牌打出費用減半鏡像並塞隨機詛咒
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
    checkBossPhaseTransition
  };
})(typeof window !== 'undefined' ? window : globalThis);
