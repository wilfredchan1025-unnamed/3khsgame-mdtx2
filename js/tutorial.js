(function (global) {
  'use strict';

  const Sanguo = global.Sanguo = global.Sanguo || {};

  const STORAGE_KEY = 'sanguo_tutorial_v37_done';

  function safeGetStorage(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function safeSetStorage(key, val) {
    try {
      if (global.localStorage) global.localStorage.setItem(key, val);
    } catch (_) {}
  }

  function safeRemoveStorage(key) {
    try {
      if (global.localStorage) global.localStorage.removeItem(key);
    } catch (_) {}
  }

  function isCompleted() {
    return safeGetStorage(STORAGE_KEY) === '1';
  }

  function markCompleted() {
    safeSetStorage(STORAGE_KEY, '1');
  }

  function resetProgress() {
    safeRemoveStorage(STORAGE_KEY);
  }

  // 偵測是否為既有老玩家（有對局紀錄、自訂卡組或已設定過主題）
  function isOldPlayer() {
    // 1. 檢查 Profile 紀錄（v3.6 / v3.5）
    try {
      if (Sanguo.Profile && typeof Sanguo.Profile.load === 'function') {
        const prof = Sanguo.Profile.load();
        if (prof && prof.lifetime && ((prof.lifetime.totalMatches || 0) > 0 || (prof.lifetime.totalWins || 0) > 0)) {
          return true;
        }
        if (prof && prof.achievements && Object.keys(prof.achievements).length > 0) {
          return true;
        }
      }
    } catch (_) {}

    for (const pKey of ['sanguo_profile_v37', 'sanguo_profile_v36', 'sanguo_profile_v35']) {
      const raw = safeGetStorage(pKey);
      if (raw) {
        try {
          const parsedRaw = JSON.parse(raw);
          const parsed = (parsedRaw && parsedRaw.data) ? parsedRaw.data : parsedRaw;
          if (parsed && parsed.lifetime && ((parsed.lifetime.totalMatches || 0) > 0 || (parsed.lifetime.totalWins || 0) > 0)) {
            return true;
          }
          if (parsed && parsed.achievements && Object.keys(parsed.achievements).length > 0) {
            return true;
          }
        } catch (_) {}
      }
    }

    // 2. 檢查是否已有自訂卡組或卡組存檔
    const customRaw = safeGetStorage('sanguo_custom_decks_v3');
    if (customRaw) {
      try {
        const obj = JSON.parse(customRaw);
        if (obj && typeof obj === 'object' && Object.keys(obj).length > 0) return true;
      } catch (_) {}
    }

    const savedRaw = safeGetStorage('sanguo_saved_decks_v32');
    if (savedRaw) {
      try {
        const arr = JSON.parse(savedRaw);
        if (Array.isArray(arr) && arr.some(slot => slot && Array.isArray(slot.cards) && slot.cards.length > 0)) {
          return true;
        }
      } catch (_) {}
    }

    // 3. 檢查是否已切換並儲存過主題設定
    if (safeGetStorage('sanguo_theme_v34')) return true;

    return false;
  }

  // 判斷透過連結進入時是否應自動彈出新手教學
  function shouldAutoSpawn(searchStr) {
    const query = typeof searchStr === 'string'
      ? searchStr
      : (global.location && typeof global.location.search === 'string' ? global.location.search : '');

    try {
      const params = new URLSearchParams(query);
      // 支援 ?tutorial=1 強制開啟教學（方便分享教學連結或測試）
      if (params.get('tutorial') === '1') return true;
      // 透過線上好友邀請房號連結進入時，不以教學彈窗阻擋加入房間
      if (params.get('room')) return false;
    } catch (_) {}

    if (isCompleted()) return false;

    if (isOldPlayer()) {
      // 老玩家自動標記完成，往後不再重複偵測或彈出
      markCompleted();
      return false;
    }

    return true;
  }

  // 建立 2 回合精簡互動教學戰局（使用真實引擎與真實卡牌）
  function createTutorialGameState() {
    const { createGameState } = Sanguo;
    const p0DeckIds = [
      'shu_baier', 'shu_liaohua', 'neu_guwu', 'shu_zhangfei',
      'shu_guanping', 'shu_weiyan', 'shu_wangping', 'shu_guagu',
      'shu_muniuliuma', 'shu_zhaoyun', 'shu_huangzhong', 'shu_guanyu',
      'shu_baier', 'shu_liaohua', 'neu_guwu', 'shu_zhangfei',
      'shu_guanping', 'shu_weiyan', 'shu_wangping', 'shu_guagu',
      'shu_muniuliuma', 'shu_zhaoyun', 'shu_huangzhong', 'shu_guanyu',
      'neu_jianyu', 'neu_pojia', 'neu_tuntian', 'neu_huanwei', 'shu_kongcheng', 'shu_taoyuan'
    ];
    const p1DeckIds = [
      'wei_qingzhou', 'wei_lidian', 'wei_xuhuang', 'wei_caoren',
      'wei_yuejin', 'wei_xiahouyuan', 'wei_qingzhou', 'wei_lidian',
      'wei_xuhuang', 'wei_caoren', 'wei_yuejin', 'wei_xiahouyuan',
      'wei_guojia', 'wei_zhangliao', 'wei_dianwei', 'wei_xunyou',
      'wei_guojia', 'wei_zhangliao', 'wei_dianwei', 'wei_xunyou',
      'neu_pojia', 'neu_jianyu', 'neu_tuntian', 'neu_guwu', 'neu_huanwei',
      'wei_hubao', 'wei_hubao', 'wei_zhonghui', 'wei_zhonghui', 'wei_xiahoudun'
    ];

    const G = createGameState({
      mode: 'AI',
      p0Faction: 'SHU',
      p1Faction: 'WEI',
      firstPlayer: 0,
      p0Deck: p0DeckIds,
      p1Deck: p1DeckIds,
      aiDifficulty: 'easy'
    });

    G.isTutorial = true;
    G.phase = 'MAIN';
    G.activePlayer = 0;
    G.turnNumber = 1;

    const p0 = G.players[0];
    const p1 = G.players[1];
    p0.name = '新手主公（你）';
    p1.name = '演武教頭（魏）';
    p0.mulliganDone = true;
    p1.mulliganDone = true;
    p0.hp = 30;
    p0.maxHp = 30;
    p1.hp = 8;
    p1.maxHp = 30;

    // 第 1 回合給予 4 普通糧草，讓玩家打出 2費+1費後剛好剩 1 糧體驗「屯入糧倉」
    p0.turnsTaken = 1;
    p0.maxFood = 4;
    p0.food = 4;
    p0.tempFood = 0;
    p0.reserveFood = 0;

    p1.turnsTaken = 0;
    p1.maxFood = 2;
    p1.food = 0;
    p1.tempFood = 0;
    p1.reserveFood = 0;

    // 整理玩家起手手牌（白毦兵、廖化、擂鼓助威）並將張飛置於牌庫頂（deck 尾端，供第 2 回合必抽）
    const p0Pool = p0.hand.concat(p0.deck);
    const takeCard = (pool, id) => {
      const idx = pool.findIndex(c => c.id === id);
      return idx >= 0 ? pool.splice(idx, 1)[0] : null;
    };
    const baier = takeCard(p0Pool, 'shu_baier');
    const liaohua = takeCard(p0Pool, 'shu_liaohua');
    const guwu = takeCard(p0Pool, 'neu_guwu');
    const zhangfei = takeCard(p0Pool, 'shu_zhangfei');

    p0.hand = [baier, liaohua, guwu].filter(Boolean);
    p0.deck = p0Pool;
    if (zhangfei) p0.deck.push(zhangfei);

    // 整理教頭手牌（確保持有青州兵於敵方第 1 回合登場）
    const p1Pool = p1.hand.concat(p1.deck);
    const qingzhou = takeCard(p1Pool, 'wei_qingzhou');
    p1.hand = qingzhou ? [qingzhou] : p1Pool.splice(0, 1);
    p1.deck = p1Pool;

    G.log = [
      '【演武教學】歡迎來到《三國·謀定天下》互動實戰教學',
      '【教學目標】將演武教頭的國力（8 點）降至 0 以下即可通關'
    ];

    return G;
  }

  // 依據目前真實戰局狀態計算當前互動引導步驟（確保永不卡關或脫節）
  function getCurrentStep(G, uiState) {
    if (!G || !G.isTutorial) return null;
    if (G.phase === 'GAMEOVER') {
      return {
        id: 'DONE',
        stepNum: 8,
        totalSteps: 8,
        title: '演武通關',
        desc: '你已掌握排陣護衛、屯糧施計、突襲與直擊國力的核心玩法，隨時可進大廳展開正式對決。',
        allow: 'ANY',
        highlightSelector: null
      };
    }

    const p0 = G.players[0];
    const p1 = G.players[1];
    const selHandUid = uiState ? uiState.selectedHandUid : null;
    const selAtkSlot = uiState ? uiState.selectedAttackerSlot : null;

    if (G.activePlayer === 1) {
      return {
        id: 'ENEMY_TURN',
        stepNum: 3,
        totalSteps: 8,
        title: '演武教頭回合',
        desc: '敵軍正在調度兵力。留意教頭派出【青州兵】站上 3 號位中軍，稍後輪到你反擊。',
        allow: 'NONE',
        highlightSelector: null
      };
    }

    const findHandById = (id) => p0.hand.find(c => c.id === id);
    const hasBoardId = (player, id) => player.board.some(u => u && u.id === id);
    const findBoardSlotById = (player, id) => player.board.findIndex(u => u && u.id === id);

    // Turn 1: 部署白毦兵 -> 部署廖化 -> 結束回合屯糧
    if (p0.turnsTaken <= 1) {
      const baierHand = findHandById('shu_baier');
      if (baierHand && !hasBoardId(p0, 'shu_baier')) {
        if (selHandUid !== baierHand.uid) {
          return {
            id: 'SELECT_BAIER',
            stepNum: 1,
            totalSteps: 8,
            title: '步驟 1／8：部署護衛武將',
            desc: '先點選下方手牌中的【白毦兵】（2 費・護甲・護衛），準備將他部署到戰場中央。',
            allow: { type: 'HAND_CARD', uid: baierHand.uid },
            highlightSelector: `[data-hand-card="${baierHand.uid}"]`
          };
        }
          return {
            id: 'DEPLOY_BAIER',
            stepNum: 1,
            totalSteps: 8,
            title: '步驟 1／8：佔領 3 號位・中軍',
            desc: '點擊標記框內的「3號位・中軍」讓白毦兵上陣。【護衛】能保護左右相鄰一格（2號位與4號位）的非護衛友軍。',
            allow: { type: 'DEPLOY_SLOT', slot: 2 },
            highlightSelector: '[data-empty-slot="0:2"]'
          };
        }

        const liaohuaHand = findHandById('shu_liaohua');
        if (liaohuaHand && !hasBoardId(p0, 'shu_liaohua')) {
          if (selHandUid !== liaohuaHand.uid) {
            return {
              id: 'SELECT_LIAOHUA',
              stepNum: 2,
              totalSteps: 8,
              title: '步驟 2／8：五格站位與相鄰協戰',
              desc: '白毦兵剛上場會進入「整備中」（下回合才能攻擊）。現在點選手牌中的【廖化】（1 費・先鋒）。',
              allow: { type: 'HAND_CARD', uid: liaohuaHand.uid },
              highlightSelector: `[data-hand-card="${liaohuaHand.uid}"]`
            };
          }
          return {
            id: 'DEPLOY_LIAOHUA',
            stepNum: 2,
            totalSteps: 8,
            title: '步驟 2／8：部署在護衛身旁',
            desc: '點擊白毦兵左側的「2號位・左輔」。廖化會觸發【先鋒】獲得 +1 攻，同時受到中軍護衛的掩護。',
            allow: { type: 'DEPLOY_SLOT', slot: 1 },
            highlightSelector: '[data-empty-slot="0:1"]'
          };
        }

        return {
          id: 'END_TURN_1',
          stepNum: 3,
          totalSteps: 8,
          title: '步驟 3／8：結束回合與「糧倉」屯糧',
          desc: '注意你還剩 1 點普通糧草，點擊「結束回合」後，剩餘糧草會自動存入【糧倉】（最多存 3 點，專供謀略與主動技使用）。',
          allow: { type: 'END_TURN' },
          highlightSelector: '[data-action="end-turn"]'
        };
      }

      // Turn 2+: 普攻清場 -> 突襲登場 -> 消耗糧倉施放謀略 -> 直擊國力奪勝
      const enemySlot = p1.board.findIndex(u => u !== null);
      const liaohuaSlot = findBoardSlotById(p0, 'shu_liaohua');
      if (enemySlot >= 0 && liaohuaSlot >= 0 && p0.board[liaohuaSlot].attacksUsed === 0) {
        if (selAtkSlot !== liaohuaSlot) {
          return {
            id: 'SELECT_LIAOHUA_ATK',
            stepNum: 4,
            totalSteps: 8,
            title: '步驟 4／8：發動普通攻擊',
            desc: '新回合普通糧草成長為 5 點，上回合剩餘的 1 糧也已存入糧倉。先點選綠框標記的【廖化】（3 攻）準備進攻。',
            allow: { type: 'SELECT_UNIT', owner: 0, slot: liaohuaSlot },
            highlightSelector: `[data-unit-click="0:${liaohuaSlot}"]`
          };
        }
        return {
          id: 'ATTACK_QINGZHOU',
          stepNum: 4,
          totalSteps: 8,
          title: '步驟 4／8：擊破敵將清出通道',
          desc: '點擊敵方中軍的【青州兵】（1/3）發動攻擊。武將交鋒會同時承受反擊，擊破敵將後就能直擊對手國力。',
          allow: { type: 'ATTACK_UNIT', owner: 1, slot: enemySlot },
          highlightSelector: `[data-unit-click="1:${enemySlot}"]`
        };
      }

      const zhangfeiHand = findHandById('shu_zhangfei');
      if (zhangfeiHand && !hasBoardId(p0, 'shu_zhangfei')) {
        if (selHandUid !== zhangfeiHand.uid) {
          return {
            id: 'SELECT_ZHANGFEI',
            stepNum: 5,
            totalSteps: 8,
            title: '步驟 5／8：認識【突襲】關鍵字',
            desc: '敵陣已清空。現在點選手牌中的【張飛】（4 費・突襲），【突襲】武將登場當回合不需整備，可立刻進攻。',
            allow: { type: 'HAND_CARD', uid: zhangfeiHand.uid },
            highlightSelector: `[data-hand-card="${zhangfeiHand.uid}"]`
          };
        }
        return {
          id: 'DEPLOY_ZHANGFEI',
          stepNum: 5,
          totalSteps: 8,
          title: '步驟 5／8：部署張飛至右輔',
          desc: '點擊「4號位・右輔」讓張飛登場，部署後你將剩 1 點普通糧草與 1 點糧倉。',
          allow: { type: 'DEPLOY_SLOT', slot: 3 },
          highlightSelector: '[data-empty-slot="0:3"]'
        };
      }

      const zhangfeiSlot = findBoardSlotById(p0, 'shu_zhangfei');
      const guwuHand = findHandById('neu_guwu');
      if (guwuHand && zhangfeiSlot >= 0) {
        if (selHandUid !== guwuHand.uid) {
          return {
            id: 'SELECT_GUWU',
            stepNum: 6,
            totalSteps: 8,
            title: '步驟 6／8：動用【糧倉】施放謀略牌',
            desc: '點選手牌中的 2 費謀略【擂鼓助威】。雖然普通糧草只剩 1 點，但加上【糧倉】的 1 點剛好湊齊 2 費施放謀略。',
            allow: { type: 'HAND_CARD', uid: guwuHand.uid },
            highlightSelector: `[data-hand-card="${guwuHand.uid}"]`
          };
        }
        return {
          id: 'CAST_GUWU',
          stepNum: 6,
          totalSteps: 8,
          title: '步驟 6／8：指定友將強化戰力',
          desc: '點擊 4 號位的【張飛】施放【擂鼓助威】，讓他獲得 +2/+2 變成 6 攻 6 血猛將。',
          allow: { type: 'CAST_ON_ALLY', owner: 0, slot: zhangfeiSlot },
          highlightSelector: `[data-unit-click="0:${zhangfeiSlot}"]`
        };
      }

      if (zhangfeiSlot >= 0 && p0.board[zhangfeiSlot] && p0.board[zhangfeiSlot].attacksUsed === 0) {
        if (selAtkSlot !== zhangfeiSlot) {
          return {
            id: 'SELECT_ZHANGFEI_ATK',
            stepNum: 7,
            totalSteps: 8,
            title: '步驟 7／8：突襲直擊敵方國力',
            desc: '敵方目前空場，我方武將可直接攻擊敵方國力。先點選剛剛強化至 6 攻的【張飛】。',
            allow: { type: 'SELECT_UNIT', owner: 0, slot: zhangfeiSlot },
            highlightSelector: `[data-unit-click="0:${zhangfeiSlot}"]`
          };
        }
        return {
          id: 'HERO_STRIKE_1',
          stepNum: 7,
          totalSteps: 8,
          title: '步驟 7／8：重創敵軍國力',
          desc: '點擊畫面上方的【敵方國力條】，讓張飛直擊對手造成 6 點傷害。',
          allow: { type: 'ATTACK_HERO', owner: 1 },
          highlightSelector: '[data-hero-click="1"]'
        };
      }

      const baierSlot = findBoardSlotById(p0, 'shu_baier');
      if (baierSlot >= 0 && p0.board[baierSlot] && p0.board[baierSlot].attacksUsed === 0) {
        if (selAtkSlot !== baierSlot) {
          return {
            id: 'SELECT_BAIER_ATK',
            stepNum: 8,
            totalSteps: 8,
            title: '步驟 8／8：乘勝追擊奪下勝利',
            desc: '對手只剩 2 點國力。點選中軍的【白毦兵】（2 攻）發動最後一擊。',
            allow: { type: 'SELECT_UNIT', owner: 0, slot: baierSlot },
            highlightSelector: `[data-unit-click="0:${baierSlot}"]`
          };
        }
        return {
          id: 'HERO_STRIKE_2',
          stepNum: 8,
          totalSteps: 8,
          title: '步驟 8／8：降敵國力至 0',
          desc: '點擊上方【敵方國力條】完成斬殺，結束新手演武教學。',
          allow: { type: 'ATTACK_HERO', owner: 1 },
          highlightSelector: '[data-hero-click="1"]'
        };
      }

      // 保底：若玩家已處於其他合法狀態則自由行動
      return {
        id: 'FREE_PLAY',
        stepNum: 8,
        totalSteps: 8,
        title: '自由演武',
        desc: '點擊剩餘可攻擊武將直擊敵方國力，或結束回合繼續對戰',
        allow: 'ANY',
        highlightSelector: null
      };
    }

    // 檢查玩家點擊是否符合當前引導步驟，避免誤操作導致教學卡關
    function checkActionAllowed(G, uiState, actionType, payload) {
      const step = getCurrentStep(G, uiState);
      if (!step || step.allow === 'ANY') return { ok: true };
      if (step.allow === 'NONE') return { ok: false, hint: '請稍候，演武教頭正在行動…' };

      const a = step.allow;
      if (a.type === actionType) {
        if (actionType === 'HAND_CARD' && payload && payload.uid === a.uid) return { ok: true };
        if (actionType === 'DEPLOY_SLOT' && payload && payload.slot === a.slot) return { ok: true };
        if (actionType === 'END_TURN') return { ok: true };
        if (actionType === 'SELECT_UNIT' && payload && payload.owner === a.owner && payload.slot === a.slot) return { ok: true };
        if (actionType === 'ATTACK_UNIT' && payload && payload.owner === a.owner && payload.slot === a.slot) return { ok: true };
        if (actionType === 'CAST_ON_ALLY' && payload && payload.owner === a.owner && payload.slot === a.slot) return { ok: true };
        if (actionType === 'ATTACK_HERO' && payload && payload.owner === a.owner) return { ok: true };
      }
      return { ok: false, hint: `軍師指引：${step.desc}` };
    }

    // 演武教頭腳本 AI（單步執行）
    function runEnemyStep(G) {
      if (!G || !G.isTutorial || G.phase !== 'MAIN' || G.activePlayer !== 1) return false;
      const { playGeneral, endTurn } = Sanguo;
      const p1 = G.players[1];

      if (!p1.board[2] && p1.hand.length > 0) {
        const qz = p1.hand.find(c => c.id === 'wei_qingzhou') || p1.hand[0];
        if (qz && qz.type === 'GENERAL' && p1.food >= qz.cost) {
          playGeneral(G, 1, qz.uid, 2);
          return true;
        }
      }

      endTurn(G);
      return false;
    }

    // 套用發光指引框至畫面上當前目標元素
    function applySpotlight(step) {
      if (typeof document === 'undefined') return;
      document.querySelectorAll('.tutorial-spotlight').forEach(el => el.classList.remove('tutorial-spotlight'));
      if (!step || !step.highlightSelector) return;
      const target = document.querySelector(step.highlightSelector);
      if (target) {
        target.classList.add('tutorial-spotlight');
      }
    }

    // 渲染教學頂部軍師引導橫幅 HTML
    function renderCoachBanner(step) {
      if (!step) return '';
      const pct = Math.min(100, Math.round((step.stepNum / step.totalSteps) * 100));
      return `
        <div class="tutorial-coach-bar mb-2 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div class="flex-1 min-w-[220px]">
            <div class="flex items-center gap-2 mb-1">
              <span class="seal-stamp seal-accent">演武指引</span>
              <span class="font-serif-tc font-semibold text-sm sm:text-base ui-text-primary">${step.title}</span>
            </div>
            <p class="text-xs sm:text-sm ui-text-secondary leading-relaxed">${step.desc}</p>
            <div class="mt-2 h-1.5 w-full max-w-md rounded bg-[var(--bg-deep)] border border-[var(--border-hairline)] overflow-hidden">
              <div class="h-full bg-[var(--accent)] transition-[width] duration-300" style="width:${pct}%"></div>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" data-action="skip-tutorial" class="ui-btn ui-btn-sm">
              跳過教學
            </button>
          </div>
        </div>
      `;
    }

  Sanguo.Tutorial = {
    STORAGE_KEY,
    isCompleted,
    markCompleted,
    resetProgress,
    isOldPlayer,
    shouldAutoSpawn,
    createTutorialGameState,
    getCurrentStep,
    checkActionAllowed,
    runEnemyStep,
    applySpotlight,
    renderCoachBanner
  };
})(window);