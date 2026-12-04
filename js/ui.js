(function (global) {
  'use strict';

  // ==========================================================================
  // 1. Imports & Static Metadata
  // ==========================================================================
  const {
    FACTIONS, FACTION_LIST, BOARD_SIZE, SLOT_NAMES,
    MAX_FOOD_CAP, MAX_RESERVE_FOOD, MAX_SUB_FACTION_CARDS, SUB_FACTION_MAX_COST,
    DECK_SIZE, MAX_COPIES, getHandLimit, DISCARD_CATEGORIES, BATTLE_COMMS,
    CARD_DB, buildBasicDeckForFaction, STARTER_DECKS, RECOMMENDED_DECKS,
    buildRandomLegalDeck, customDecks, MAX_SAVED_DECK_SLOTS, savedDeckSlots,
    saveDeckToSlot, deleteDeckSlot, validateDeck, getDeckForFaction,
    Sound, Stats, VFX, Profile, Tutorial, Campaign, Shop,
    isUnitSilenced, getUnitAtk, getUnitMaxAttacks, unitHasGuard, unitHasSnipe,
    isProtectedByAdjacentGuard, canUnitAttack, canUseActiveSkill, createGameState,
    getTotalFood, performMulligan, getValidAttackTargets, getValidTacticTargets,
    canPlayCard, playGeneral, playTactic, activateUnitSkill,
    resolvePendingPrompt, executeAttack, endTurn,
    AI_DIFFICULTIES, setAIDifficulty, getAIDifficulty,
    aiChooseMulligan, runAIStep
  } = global.Sanguo;

  const THEME_STORAGE_KEY = 'sanguo_theme_v34';
  const ONLINE_TOPIC_PREFIX = 'sanguo-mdtx-v35/room/';
  const MQTT_BROKERS = [
    { id: 'E', name: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
    { id: 'C', name: 'Eclipse-443', url: 'wss://mqtt.eclipseprojects.io:443/mqtt' },
    { id: 'H', name: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' }
  ];
  const MQTT_CDN_URLS = [
    'https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js',
    'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js',
    'https://unpkg.com/mqtt/dist/mqtt.min.js'
  ];

  const KEYWORD_META = {
    COMBO: { label: '連擊', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/40' },
    KILL: { label: '斬殺', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/40' },
    ARMOR: { label: '護甲', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/40' },
    GUARD: { label: '護衛', cls: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/50' },
    PIERCE: { label: '破甲', cls: 'bg-orange-500/25 text-orange-200 border-orange-400/50' },
    SHROUD: { label: '帷幕', cls: 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/50' },
    RUSH: { label: '突襲', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' },
    DEATHRATTLE: { label: '遺計', cls: 'bg-purple-500/20 text-purple-300 border-purple-400/40' },
    SNIPE: { label: '狙擊', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40' }
  };

  const TACTIC_TARGET_LABELS = {
    none: '點擊施放',
    enemy_general: '指定敵將',
    enemy_adjacent_pair: '指定相鄰敵將',
    ally_general: '指定友將'
  };

  const SHOP_TABS = [
    { id: 'ALL', label: '全部商品' },
    { id: 'CARD_BACK', label: '🎴 水墨卡背' },
    { id: 'UNIT_FRAME', label: '🖼️ 武將邊框' },
    { id: 'BOARD_SKIN', label: '🗺️ 戰場桌布' },
    { id: 'TITLE', label: '🏷️ 稱號' }
  ];

  const SHOP_RARITY_LABELS = {
    COMMON: '普通',
    RARE: '稀有',
    EPIC: '史詩',
    LEGENDARY: '典藏'
  };

  const BOARD_SKIN_CATALOG = [
    { id: 'default', name: '預設水墨戰場', desc: '經典深墨／宣紙水墨戰場底圖。', previewClass: 'bg-slate-800 border-slate-600' },
    { id: 'bamboo_desk', name: '隆中竹簡案几', desc: '沉靜松煙青竹雕版戰場桌面。', previewClass: 'shop-prev-board-bamboo' },
    { id: 'redcliff_night', name: '赤壁夜火江面', desc: '赤壁水波硃砂暗紅戰場桌面。', previewClass: 'shop-prev-board-redcliff' },
    { id: 'luoyang_palace', name: '洛陽皇城金殿', desc: '典藏暗金回紋宮殿案台。', previewClass: 'shop-prev-board-luoyang' }
  ];

  // ==========================================================================
  // 2. UI State & Core Utility Helpers
  // ==========================================================================
  function safeStorageGet(key, fallback = null) {
    try {
      return global.localStorage ? (global.localStorage.getItem(key) || fallback) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    try {
      if (global.localStorage) global.localStorage.setItem(key, value);
    } catch (_) {}
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function copyToClipboard(text, onSuccessMsg, onFallbackPrompt = false) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text)
        .then(() => { if (onSuccessMsg) showToast(onSuccessMsg, 'success'); })
        .catch(() => {
          if (onFallbackPrompt) global.prompt('請複製以下內容：', text);
          else showToast('複製失敗，請手動複製或截圖', 'error');
        });
      return;
    }
    if (onFallbackPrompt) {
      global.prompt('請複製以下內容：', text);
    } else if (onSuccessMsg) {
      showToast(onSuccessMsg, 'gold');
    }
  }

  const UI = {
    screen: 'LOBBY',
    lobbyMode: 'AI',
    aiDifficulty: 'normal',
    p0Faction: 'SHU',
    p1Faction: 'WEI',
    firstChoice: 'RANDOM',
    G: null,
    selectedHandUid: null,
    selectedAttackerSlot: null,
    mulliganSelected: new Set(),
    promptSelected: new Set(),
    hotseatPrivacyFor: null,
    theme: safeStorageGet(THEME_STORAGE_KEY, 'dark'),
    showLogDrawer: false,
    showPlayedCol: (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true),
    aiTimer: null,
    _nextAiDelay: 620,
    _aiTurnTracker: 0,
    _aiStepsThisTurn: 0,
    selectedSavedSlot: null,
    selectedRecommendedFaction: null,
    dbFaction: 'SHU',
    dbSubFaction: null,
    dbCards: [],
    dbSlotIdx: 0,
    dbDeckName: '',
    dbSet: 'ALL',
    compFaction: 'ALL',
    compType: 'ALL',
    compSet: 'ALL',
    aiBasicOnly: false,
    guideTab: 'TUTORIAL',
    profileTab: 'ACHIEVEMENTS',
    shopTab: 'ALL',
    campaignRun: null,
    campaignSetupMode: 'EXPEDITION',
    campaignSetupFaction: 'SHU',
    campaignSetupPackId: null,
    campaignRemovingCard: false,
    onlineRole: null,
    onlineRoomCode: '',
    onlineInputCode: '',
    onlineStatus: 'IDLE',
    onlineHint: '',
    onlineError: '',
    onlineClient: null,
    onlineBrokerId: '',
    onlineBrokerName: '',
    onlinePreferredBroker: '',
    onlineSessionId: '',
    onlineGuestId: '',
    onlineHandshakeTimer: null,
    onlineReconnecting: false,
    onlineReconnectTimer: null,
    onlineGuestFaction: null,
    onlineGuestDeck: null,
    graveyardModalOwner: null,
    graveyardModalFilter: 'ALL',
    comms: {
      panelOpen: false,
      activeTab: 'ROAST_CLASSIC',
      mutedOpponent: false,
      lastSentAt: 0,
      lastAiSpokeAt: 0,
      lastAiText: '',
      aiReplyTimer: null,
      bubbles: { 0: null, 1: null },
      bubbleTimers: { 0: null, 1: null },
      cooldownTimer: null
    }
  };

  function resetBattleComms(resetMute = true) {
    if (!UI.comms) return;
    if (UI.comms.aiReplyTimer) {
      clearTimeout(UI.comms.aiReplyTimer);
      UI.comms.aiReplyTimer = null;
    }
    if (UI.comms.cooldownTimer) {
      clearTimeout(UI.comms.cooldownTimer);
      UI.comms.cooldownTimer = null;
    }
    [0, 1].forEach(idx => {
      if (UI.comms.bubbleTimers[idx]) {
        clearTimeout(UI.comms.bubbleTimers[idx]);
        UI.comms.bubbleTimers[idx] = null;
      }
      UI.comms.bubbles[idx] = null;
    });
    UI.comms.panelOpen = false;
    UI.comms.lastSentAt = 0;
    UI.comms.lastAiSpokeAt = 0;
    UI.comms.lastAiText = '';
    if (resetMute) UI.comms.mutedOpponent = false;
  }

  function resetMatchSelections(hotseatPrivacyFor = null) {
    UI.selectedHandUid = null;
    UI.selectedAttackerSlot = null;
    UI.mulliganSelected = new Set();
    UI.promptSelected = new Set();
    UI.hotseatPrivacyFor = hotseatPrivacyFor;
    UI.graveyardModalOwner = null;
    UI.graveyardModalFilter = 'ALL';
    resetBattleComms(true);
  }

  function resolveFirstPlayer() {
    if (UI.firstChoice === 'RANDOM') return Math.random() < 0.5 ? 0 : 1;
    return UI.firstChoice === 'P1' ? 1 : 0;
  }

  function resolvePlayerDeckForFaction(faction, allowBasicOverride = false) {
    const slot = UI.selectedSavedSlot !== null ? savedDeckSlots[UI.selectedSavedSlot] : null;
    const rec = UI.selectedRecommendedFaction && RECOMMENDED_DECKS[UI.selectedRecommendedFaction];
    if (slot && slot.faction === faction && Array.isArray(slot.cards)) return slot.cards.slice();
    if (rec && rec.faction === faction && Array.isArray(rec.cards)) return rec.cards.slice();
    if (allowBasicOverride && UI.aiBasicOnly) return buildBasicDeckForFaction(faction);
    return getDeckForFaction(faction);
  }

  function getViewingPlayerIdx() {
    const G = UI.G;
    if (!G) return 0;
    if (G.mode === 'AI' || G.mode === 'CAMPAIGN') return 0;
    if (G.mode === 'ONLINE') return UI.onlineRole === 'GUEST' ? 1 : 0;
    if (G.phase === 'MULLIGAN') return G.mulliganActor;
    if (G.pendingPrompt && typeof G.pendingPrompt.owner === 'number') return G.pendingPrompt.owner;
    return G.activePlayer;
  }

  function isLocalPlayersMainTurn(G, viewIdx) {
    return Boolean(G && G.phase === 'MAIN' && G.activePlayer === viewIdx && !G.players[viewIdx].isAI);
  }

  function unitHasShroudUI(u) {
    if (!u || isUnitSilenced(u)) return false;
    return (Array.isArray(u.keywords) && u.keywords.includes('SHROUD')) ||
      Boolean(u.liruBondedShroud) ||
      (Array.isArray(u.effects) && u.effects.some(e => e.type === 'shroud_buff'));
  }

  // Mirror engine.js dynamic tactic cost discounts so hand badges & error toasts match canPlayCard()
  function getEffectiveCardCostUI(G, pIdx, card) {
    if (!card) return 0;
    let cost = card.cost;
    if (!G || !G.players || !G.players[pIdx]) return cost;
    const p = G.players[pIdx];
    if (card.type === 'TACTIC' && !p.tacticPlayedThisTurn) {
      const hasMasu = p.board.some(u => u && u.id === 'shu_masu' && !isUnitSilenced(u));
      if (hasMasu && cost > 1) cost = Math.max(1, cost - 1);
      if (p.yueyingTacticDiscount) cost = Math.max(0, cost - 1);
      if (G.mode === 'CAMPAIGN' && G.campaignCache && pIdx === 0 && G.campaignCache.firstTacticDiscount > 0) {
        cost = Math.max(0, cost - G.campaignCache.firstTacticDiscount);
      }
    }
    return cost;
  }

  // Resolve a board click into a legal tactic targetSlot using engine's getValidTacticTargets
  function resolveTacticTargetSlot(G, viewIdx, card, clickedOwner, clickedSlot) {
    if (!G || !card || card.type !== 'TACTIC') return null;
    const valid = getValidTacticTargets
      ? getValidTacticTargets(G, viewIdx, card)
      : { type: card.target || 'none', slots: [] };

    if (card.target === 'enemy_general' && clickedOwner !== viewIdx) {
      return valid.slots.includes(clickedSlot) ? clickedSlot : null;
    }
    if (card.target === 'ally_general' && clickedOwner === viewIdx) {
      return valid.slots.includes(clickedSlot) ? clickedSlot : null;
    }
    if (card.target === 'enemy_adjacent_pair' && clickedOwner !== viewIdx) {
      if (valid.slots.includes(clickedSlot)) return clickedSlot;
      if (valid.slots.includes(clickedSlot - 1)) return clickedSlot - 1;
      return null;
    }
    return null;
  }

  function isUnitValidTacticTarget(G, viewIdx, card, ownerIdx, slotIdx) {
    if (!G || !card || card.type !== 'TACTIC') return false;
    return resolveTacticTargetSlot(G, viewIdx, card, ownerIdx, slotIdx) !== null;
  }

  // ==========================================================================
  // 3. Toast, Embedded Theme/FX Styles & Showcase Banners
  // ==========================================================================
  function showToast(msg, tone = 'gold') {
    const box = document.getElementById('toast-container');
    if (!box) return;
    const el = document.createElement('div');
    const colors = tone === 'error'
      ? 'bg-red-950/95 border-red-500/70 text-red-100'
      : tone === 'success'
      ? 'bg-emerald-950/95 border-emerald-500/70 text-emerald-100'
      : 'bg-slate-900/95 border-amber-500/60 text-amber-100';
    el.className = `px-4 py-2 rounded-lg border text-sm font-medium shadow-xl transition-all duration-300 ${colors}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      setTimeout(() => el.remove(), 260);
    }, 2200);
  }

  function ensureFxStyles() {
    if (!document.getElementById('sanguo-v21-fx')) {
      const style = document.createElement('style');
      style.id = 'sanguo-v21-fx';
      style.textContent = `
        @keyframes sgLungeUp {
          0% { transform: translateY(0) scale(1); }
          38% { transform: translateY(-28px) scale(1.07); box-shadow: 0 0 24px rgba(251,191,36,0.75); }
          100% { transform: translateY(0) scale(1); }
        }
        @keyframes sgLungeDown {
          0% { transform: translateY(0) scale(1); }
          38% { transform: translateY(28px) scale(1.07); box-shadow: 0 0 24px rgba(244,63,94,0.75); }
          100% { transform: translateY(0) scale(1); }
        }
        @keyframes sgHitShake {
          0%, 100% { transform: translateX(0); }
          18% { transform: translateX(-8px) rotate(-1.5deg); box-shadow: 0 0 22px rgba(244,63,94,0.85); }
          42% { transform: translateX(8px) rotate(1.5deg); }
          68% { transform: translateX(-5px); }
          85% { transform: translateX(4px); }
        }
        @keyframes sgDeathBurst {
          0% { opacity: 0.96; transform: scale(1); filter: saturate(1); }
          35% { opacity: 0.9; transform: scale(1.06) rotate(-2deg); filter: grayscale(0.7) brightness(1.3); }
          100% { opacity: 0; transform: scale(0.72) translateY(10px); filter: grayscale(1) blur(2px); }
        }
        @keyframes sgKillPulse {
          0% { box-shadow: 0 0 0 0 rgba(251,191,36,0.85); }
          50% { box-shadow: 0 0 26px 6px rgba(251,191,36,0.65); }
          100% { box-shadow: 0 0 0 0 rgba(251,191,36,0); }
        }
        @keyframes sgTacticBanner {
          0% { opacity: 0; transform: translate(-50%, -44%) scale(0.84); }
          14% { opacity: 1; transform: translate(-50%, -50%) scale(1.03); }
          22% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
          82% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -56%) scale(0.95); }
        }
        @keyframes sgTacticTargetFlash {
          0% { box-shadow: 0 0 0 0 rgba(56,189,248,0.9); }
          45% { box-shadow: 0 0 24px 6px rgba(56,189,248,0.8); }
          100% { box-shadow: 0 0 0 0 rgba(56,189,248,0); }
        }
        .anim-lunge-up { animation: sgLungeUp 0.44s cubic-bezier(0.22, 1, 0.36, 1); z-index: 20; }
        .anim-lunge-down { animation: sgLungeDown 0.44s cubic-bezier(0.22, 1, 0.36, 1); z-index: 20; }
        .anim-hit-shake { animation: sgHitShake 0.44s ease-out; }
        .anim-death-ghost { animation: sgDeathBurst 0.62s ease-out forwards; pointer-events: none; }
        .anim-kill-pulse { animation: sgKillPulse 0.65s ease-out; }
        .anim-tactic-target { animation: sgTacticTargetFlash 0.7s ease-out; }

        @keyframes sgFlameFlicker {
          0%, 100% { transform: scaleY(1) translateY(0); opacity: 0.85; }
          50% { transform: scaleY(1.18) translateY(-2px); opacity: 1; }
        }
        @keyframes sgPoisonBubble {
          0% { transform: translateY(6px) scale(0.7); opacity: 0; }
          50% { opacity: 0.9; }
          100% { transform: translateY(-16px) scale(1.15); opacity: 0; }
        }
        @keyframes sgSlashDraw {
          0% { opacity: 0; transform: scale(0.4) rotate(-25deg); }
          25% { opacity: 1; transform: scale(1.15) rotate(0deg); }
          100% { opacity: 0; transform: scale(1.3) rotate(6deg); }
        }
        @keyframes sgBurnBurst {
          0% { box-shadow: 0 0 0 0 rgba(249,115,22,0.95), inset 0 0 24px rgba(239,68,68,0.9); }
          50% { box-shadow: 0 0 28px 8px rgba(249,115,22,0.75), inset 0 0 32px rgba(251,146,60,0.8); }
          100% { box-shadow: 0 0 0 0 rgba(249,115,22,0); }
        }
        @keyframes sgShieldBreak {
          0% { box-shadow: 0 0 0 0 rgba(56,189,248,0.95); transform: scale(1.04); }
          50% { box-shadow: 0 0 24px 6px rgba(56,189,248,0.65); transform: scale(0.97); }
          100% { box-shadow: 0 0 0 0 rgba(56,189,248,0); transform: scale(1); }
        }
        @keyframes sgHealGlow {
          0% { box-shadow: 0 0 0 0 rgba(52,211,153,0.9); }
          50% { box-shadow: 0 0 24px 6px rgba(52,211,153,0.65); }
          100% { box-shadow: 0 0 0 0 rgba(52,211,153,0); }
        }
        @keyframes sgSkillPop {
          0% { opacity: 0; transform: translate(-50%, -18px) scale(0.88); }
          15% { opacity: 1; transform: translate(-50%, 0) scale(1.02); }
          82% { opacity: 1; transform: translate(-50%, 0) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -12px) scale(0.96); }
        }
        .burn-aura-card { box-shadow: inset 0 -18px 24px -10px rgba(239,68,68,0.65), 0 0 12px rgba(249,115,22,0.45) !important; border-color: rgba(249,115,22,0.75) !important; }
        .poison-aura-card { box-shadow: inset 0 -18px 24px -10px rgba(168,85,247,0.55), 0 0 12px rgba(34,197,94,0.4) !important; border-color: rgba(74,222,128,0.65) !important; }
        .flame-overlay { animation: sgFlameFlicker 0.8s ease-in-out infinite; pointer-events: none; }
        .poison-overlay { animation: sgPoisonBubble 1.3s ease-in-out infinite; pointer-events: none; }
        .slash-fx-overlay { animation: sgSlashDraw 0.48s cubic-bezier(0.16, 1, 0.3, 1) forwards; pointer-events: none; }
        .anim-burn-burst { animation: sgBurnBurst 0.65s ease-out; }
        .anim-shield-break { animation: sgShieldBreak 0.55s ease-out; }
        .anim-heal-glow { animation: sgHealGlow 0.65s ease-out; }
        .skill-showcase-banner {
          position: fixed;
          top: 66px;
          left: 50%;
          z-index: 65;
          pointer-events: none;
          animation: sgSkillPop 1.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .tactic-showcase-card {
          position: fixed;
          top: 48%;
          left: 50%;
          z-index: 70;
          pointer-events: none;
          animation: sgTacticBanner 1.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `;
      document.head.appendChild(style);
    }

    if (!document.getElementById('sanguo-v34-theme')) {
      const tStyle = document.createElement('style');
      tStyle.id = 'sanguo-v34-theme';
      tStyle.textContent = `
        /* 僅讓內層 #app 與內層 .bg-battlefield 透明，絕不覆蓋 body 本身的水墨底圖 */
        body.theme-dark #app,
        body.theme-light #app,
        body.theme-dark #app .bg-battlefield,
        body.theme-light #app .bg-battlefield {
          background: transparent !important;
          background-image: none !important;
        }

        /* ===== 深墨夜戰模式 ===== */
        body.theme-dark,
        body.theme-dark.bg-battlefield {
          background-color: #0b0f18 !important;
          background-image: url('./assets/lobby_dark.jpg') !important;
          background-size: cover !important;
          background-position: center !important;
          background-attachment: fixed !important;
          color: #f1ede4 !important;
        }
        body.theme-dark #app .ink-surface {
          background-color: rgba(16, 21, 32, 0.90) !important;
          color: #f1ede4;
        }
        body.theme-dark #app [class*="bg-amber-500/20"] {
          background-color: rgba(180, 120, 20, 0.34) !important;
          color: #fef08a !important;
        }

        /* ===== 宣紙水墨模式 ===== */
        body.theme-light,
        body.theme-light.bg-battlefield {
          background-color: #efe5d2 !important;
          background-image: url('./assets/lobby_light.jpg') !important;
          background-size: cover !important;
          background-position: center !important;
          background-attachment: fixed !important;
          color: #1c222b !important;
        }

        .lobby-ink-hero {
          background-size: cover !important;
          background-position: center !important;
        }
        body.theme-dark .lobby-ink-hero {
          background-image: url('./assets/lobby_dark.jpg') !important;
        }
        body.theme-light .lobby-ink-hero {
          background-image: url('./assets/lobby_light.jpg') !important;
        }

        .battle-ink-bg {
          background-size: cover !important;
          background-position: center !important;
          border-radius: 1rem;
        }
        body.theme-dark:not([data-board-skin]) .battle-ink-bg,
        body.theme-dark[data-board-skin="default"] .battle-ink-bg {
          background-image: url('./assets/board_dark.jpg') !important;
        }
        body.theme-light:not([data-board-skin]) .battle-ink-bg,
        body.theme-light[data-board-skin="default"] .battle-ink-bg {
          background-image: url('./assets/board_light.jpg') !important;
        }

        body:not([data-card-back]) .ink-card-back,
        body[data-card-back="default"] .ink-card-back {
          background-image: url('./assets/card_back.jpg') !important;
        }
        .ink-card-back {
          background-size: cover !important;
          background-position: center !important;
          border: 1px solid rgba(212, 175, 55, 0.65);
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
        }

        /* ===== 淺色宣紙主題高對比適配（僅作用於主畫面 #app > :not(.fixed)） ===== */
        body.theme-light #app > :not(.fixed) .ink-surface,
        body.theme-light #app > :not(.fixed) .ink-header {
          background-color: rgba(251, 246, 235, 0.93) !important;
          border-color: rgba(154, 118, 56, 0.48) !important;
          color: #1c222b !important;
        }
        body.theme-light #app > :not(.fixed) .ink-surface-soft,
        body.theme-light #app > :not(.fixed) [class*="bg-slate-900"],
        body.theme-light #app > :not(.fixed) [class*="bg-slate-950"],
        body.theme-light #app > :not(.fixed) [class*="bg-slate-800"],
        body.theme-light #app > :not(.fixed) [class*="bg-[#141a26]"],
        body.theme-light #app > :not(.fixed) [class*="bg-[#181f2e]"],
        body.theme-light #app > :not(.fixed) [class*="bg-[#111622]"],
        body.theme-light #app > :not(.fixed) [class*="bg-[#151a25]"],
        body.theme-light #app > :not(.fixed) [class*="bg-[#151b26]"] {
          background-color: rgba(246, 238, 222, 0.92) !important;
          border-color: rgba(154, 118, 56, 0.44) !important;
          color: #1c222b !important;
        }
        body.theme-light #app > :not(.fixed) .ink-card-unit,
        body.theme-light #app > :not(.fixed) .ink-card-hand {
          background: #f3ede0 !important;
          border-color: rgba(146, 108, 48, 0.62) !important;
          color: #1c222b !important;
          box-shadow: 0 3px 10px rgba(45, 32, 12, 0.14);
        }
        body.theme-light #app > :not(.fixed) .ink-title-text {
          color: #78350f !important;
          background: none !important;
          -webkit-text-fill-color: #78350f !important;
          text-shadow: 0 1px 10px rgba(255, 250, 238, 0.95);
        }
        body.theme-light #app > :not(.fixed) .text-slate-100,
        body.theme-light #app > :not(.fixed) .text-slate-200,
        body.theme-light #app > :not(.fixed) .text-amber-50,
        body.theme-light #app > :not(.fixed) .text-amber-100 {
          color: #1c222b !important;
        }
        body.theme-light #app > :not(.fixed) .text-slate-300,
        body.theme-light #app > :not(.fixed) .text-slate-400 {
          color: #475569 !important;
        }
        body.theme-light #app > :not(.fixed) [class*="text-amber-200"],
        body.theme-light #app > :not(.fixed) [class*="text-amber-300"],
        body.theme-light #app > :not(.fixed) [class*="text-yellow-200"],
        body.theme-light #app > :not(.fixed) [class*="text-yellow-300"] {
          color: #92400e !important;
        }
        body.theme-light #app > :not(.fixed) [class*="text-orange-200"],
        body.theme-light #app > :not(.fixed) [class*="text-orange-300"] {
          color: #9a3412 !important;
        }
        body.theme-light #app > :not(.fixed) [class*="text-fuchsia-200"],
        body.theme-light #app > :not(.fixed) [class*="text-fuchsia-300"] {
          color: #86198f !important;
        }
        body.theme-light #app > :not(.fixed) [class*="text-cyan-200"],
        body.theme-light #app > :not(.fixed) [class*="text-cyan-300"] {
          color: #155e75 !important;
        }
        body.theme-light #app > :not(.fixed) [class*="text-emerald-200"],
        body.theme-light #app > :not(.fixed) [class*="text-emerald-300"] {
          color: #065f46 !important;
        }
        body.theme-light #app > :not(.fixed) [class*="text-sky-200"],
        body.theme-light #app > :not(.fixed) [class*="text-sky-300"],
        body.theme-light #app > :not(.fixed) [class*="text-blue-200"],
        body.theme-light #app > :not(.fixed) [class*="text-blue-300"] {
          color: #075985 !important;
        }
        body.theme-light #app > :not(.fixed) [class*="text-rose-200"],
        body.theme-light #app > :not(.fixed) [class*="text-rose-300"],
        body.theme-light #app > :not(.fixed) [class*="text-rose-400"],
        body.theme-light #app > :not(.fixed) [class*="text-red-200"],
        body.theme-light #app > :not(.fixed) [class*="text-red-300"] {
          color: #9f1239 !important;
        }
        body.theme-light #app > :not(.fixed) [class*="text-indigo-100"],
        body.theme-light #app > :not(.fixed) [class*="text-indigo-200"],
        body.theme-light #app > :not(.fixed) [class*="text-purple-200"],
        body.theme-light #app > :not(.fixed) [class*="text-purple-300"] {
          color: #3730a3 !important;
        }
        body.theme-light #app > :not(.fixed) .bg-slate-700 {
          background-color: #f3e2d4 !important;
          color: #9f1239 !important;
          border: 1px solid rgba(159, 18, 57, 0.35);
        }
        body.theme-light #app > :not(.fixed) .bg-amber-400 {
          background-color: #f59e0b !important;
          color: #111827 !important;
        }
        body.theme-light #app > :not(.fixed) [class*="bg-sky-950"],
        body.theme-light #app > :not(.fixed) [class*="bg-sky-900"],
        body.theme-light #app > :not(.fixed) [class*="bg-red-900"],
        body.theme-light #app > :not(.fixed) [class*="bg-blue-900"],
        body.theme-light #app > :not(.fixed) [class*="bg-emerald-900"],
        body.theme-light #app > :not(.fixed) [class*="bg-purple-900"],
        body.theme-light #app > :not(.fixed) [class*="bg-indigo-950"],
        body.theme-light #app > :not(.fixed) [class*="bg-indigo-900"],
        body.theme-light #app > :not(.fixed) [class*="bg-rose-950"],
        body.theme-light #app > :not(.fixed) [class*="bg-emerald-950"],
        body.theme-light #app > :not(.fixed) [class*="bg-indigo-500"],
        body.theme-light #app > :not(.fixed) [class*="bg-emerald-600"],
        body.theme-light #app > :not(.fixed) [class*="bg-rose-600"] {
          color: #ffffff !important;
        }
        body.theme-light #app > :not(.fixed) [class*="bg-amber-500/20"],
        body.theme-light #app > :not(.fixed) [class*="bg-amber-500/25"] {
          background-color: rgba(245, 158, 11, 0.28) !important;
          color: #78350f !important;
          border-color: #d97706 !important;
        }

        /* ===== 藏寶閣戰場桌布、卡背與武將框底色保底（相容 styles.css 寫實圖檔覆疊） ===== */
        body.theme-dark[data-board-skin="bamboo_desk"] .battle-ink-bg {
          background-color: #162921 !important;
          border: 2px solid #4d7c6b !important;
        }
        body.theme-light[data-board-skin="bamboo_desk"] .battle-ink-bg {
          background-color: #dce3cd !important;
          border: 2px solid #5c7a52 !important;
        }
        body.theme-dark[data-board-skin="redcliff_night"] .battle-ink-bg {
          background-color: #291312 !important;
          border: 2px solid #b83b2a !important;
        }
        body.theme-light[data-board-skin="redcliff_night"] .battle-ink-bg {
          background-color: #ead7d0 !important;
          border: 2px solid #a12c1d !important;
        }
        body.theme-dark[data-board-skin="luoyang_palace"] .battle-ink-bg {
          background-color: #241c10 !important;
          border: 2px solid #c59b27 !important;
        }
        body.theme-light[data-board-skin="luoyang_palace"] .battle-ink-bg {
          background-color: #ece1c6 !important;
          border: 2px solid #9a7010 !important;
        }
        body[data-card-back="shop_shu_jade"] .ink-card-back { background-color: #1b3828 !important; border: 2px solid #c59b27 !important; }
        body[data-card-back="shop_wei_azure"] .ink-card-back { background-color: #182740 !important; border: 2px solid #60a5fa !important; }
        body[data-card-back="shop_wu_vermilion"] .ink-card-back { background-color: #3a1814 !important; border: 2px solid #ea580c !important; }
        body[data-card-back="shop_qun_crimson"] .ink-card-back { background-color: #24172b !important; border: 2px solid #b83b2a !important; }
        body[data-unit-frame="shop_bronze"] .unit-card-frame { border: 2px solid #9a7b4f !important; box-shadow: inset 0 0 0 1px #c7a97b !important; }
        body[data-unit-frame="shop_gilded"] .unit-card-frame { border: 2px solid #d4af37 !important; box-shadow: inset 0 0 0 1px #fef08a !important; }
        body[data-unit-frame="shop_ink_dragon"] .unit-card-frame { border: 2px solid #c59b27 !important; box-shadow: 0 2px 0 #090b0e, inset 0 0 0 2px #7c5808 !important; }
      `;
      document.head.appendChild(tStyle);
    }
  }

  function mountShowcaseBanner(rootId, className, innerHtml, durationMs) {
    ensureFxStyles();
    let root = document.getElementById(rootId);
    if (!root) {
      root = document.createElement('div');
      root.id = rootId;
      document.body.appendChild(root);
    }
    const el = document.createElement('div');
    el.className = className;
    el.innerHTML = innerHtml;
    root.innerHTML = '';
    root.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, durationMs);
  }

  function showTacticShowcase(evt) {
    const isMine = evt.owner === getViewingPlayerIdx();
    const c = evt.card;
    const f = FACTIONS[c.faction] || FACTIONS.NEU;
    const cls = 'tactic-showcase-card w-[290px] sm:w-[340px] rounded-2xl border-2 p-4 shadow-2xl ' +
      (isMine ? 'bg-[#161d2b] border-amber-400/90' : 'bg-[#26141a] border-rose-400/90');
    const html = `
      <div class="flex items-center justify-between gap-2 mb-2">
        <span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold ${isMine ? 'bg-amber-400 text-slate-950' : 'bg-rose-500 text-white'}">
          ${isMine ? '✨ 我方施放謀略' : '🔥 敵軍施放謀略'}（${escapeHtml(evt.ownerName)}）
        </span>
        <span class="px-2 py-0.5 rounded-full text-xs font-black bg-amber-500/20 text-amber-300 border border-amber-400/40">${c.cost} 糧</span>
      </div>
      <div class="flex items-center gap-3">
        <div class="w-12 h-12 rounded-xl bg-slate-900/90 border border-slate-700 flex items-center justify-center text-2xl shrink-0 shadow-inner">${c.icon}</div>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="font-serif-tc text-lg font-extrabold text-amber-50 truncate">${escapeHtml(c.name)}</span>
            <span class="text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${f.badgeBg}">${f.name}</span>
          </div>
          <p class="text-xs text-slate-200 mt-1 leading-relaxed">${escapeHtml(c.text)}</p>
          ${c.flavor ? `<p class="text-[10px] italic text-amber-300/80 mt-1">${escapeHtml(c.flavor)}</p>` : ''}
        </div>
      </div>
    `;
    mountShowcaseBanner('tactic-banner-root', cls, html, 1500);
  }

  function showSkillShowcase(evt) {
    const isMine = evt.owner === getViewingPlayerIdx();
    const f = FACTIONS[evt.faction] || FACTIONS.NEU;
    const cls = 'skill-showcase-banner flex items-center gap-3 px-4 py-2.5 rounded-2xl border-2 shadow-2xl max-w-[92vw] ' +
      (isMine
        ? 'bg-slate-900/95 border-amber-400/90 text-amber-50'
        : 'bg-rose-950/95 border-rose-400/90 text-rose-50');
    const html = `
      <span class="text-2xl shrink-0">${evt.icon || '✨'}</span>
      <div class="min-w-0">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="font-serif-tc font-black text-sm text-amber-300">${escapeHtml(evt.unitName)}・【${escapeHtml(evt.skillName)}】</span>
          <span class="text-[10px] px-1.5 py-0.5 rounded border ${f.badgeBg}">${f.name}</span>
        </div>
        <div class="text-xs text-slate-200 mt-0.5">${escapeHtml(evt.desc)}</div>
      </div>
    `;
    mountShowcaseBanner('skill-banner-root', cls, html, 1450);
  }

  // ==========================================================================
  // 4. Online 1v1 Multiplayer (Multi-Broker MQTT over WSS, Host-Authoritative)
  // ==========================================================================
  let mqttLoadPromise = null;
  let onlineConnectSeq = 0;

  function ensureMqttLoaded() {
    if (global.mqtt && typeof global.mqtt.connect === 'function') {
      return Promise.resolve(global.mqtt);
    }
    if (mqttLoadPromise) return mqttLoadPromise;
    mqttLoadPromise = new Promise((resolve, reject) => {
      let idx = 0;
      function tryLoad() {
        if (idx >= MQTT_CDN_URLS.length) {
          mqttLoadPromise = null;
          reject(new Error('無法載入線上連線模組（請確認網路連線或稍後重試）'));
          return;
        }
        const s = document.createElement('script');
        s.src = MQTT_CDN_URLS[idx++];
        s.async = true;
        s.onload = () => (global.mqtt && typeof global.mqtt.connect === 'function') ? resolve(global.mqtt) : tryLoad();
        s.onerror = () => tryLoad();
        document.head.appendChild(s);
      }
      tryLoad();
    });
    return mqttLoadPromise;
  }

  function genOnlineUid(prefix) {
    return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
  }

  function getOnlineTopic(code, channel) {
    return `${ONLINE_TOPIC_PREFIX}${code}/${channel}`;
  }

  function clearOnlineHandshakeTimer() {
    if (UI.onlineHandshakeTimer) {
      clearTimeout(UI.onlineHandshakeTimer);
      UI.onlineHandshakeTimer = null;
    }
  }

  function clearOnlineReconnectTimer() {
    if (UI.onlineReconnectTimer) {
      clearTimeout(UI.onlineReconnectTimer);
      UI.onlineReconnectTimer = null;
    }
  }

  function sendOnlineMessage(channel, payload) {
    if (!UI.onlineClient || !UI.onlineClient.connected || !UI.onlineRoomCode) return false;
    try {
      const topic = getOnlineTopic(UI.onlineRoomCode, channel);
      UI.onlineClient.publish(topic, JSON.stringify(payload), { qos: 1, retain: false });
      return true;
    } catch (err) {
      console.error('Online publish failed:', err);
      return false;
    }
  }

  function cleanupOnlineSession(notifyPeer = false) {
    onlineConnectSeq += 1;
    clearOnlineHandshakeTimer();
    clearOnlineReconnectTimer();
    if (notifyPeer && UI.onlineClient && UI.onlineClient.connected && UI.onlineRoomCode) {
      try {
        if (UI.onlineRole === 'HOST') {
          sendOnlineMessage('h2c', { type: 'LEAVE', hostId: UI.onlineSessionId, guestId: UI.onlineGuestId });
        } else if (UI.onlineRole === 'GUEST') {
          sendOnlineMessage('c2h', { type: 'LEAVE', guestId: UI.onlineSessionId });
        }
      } catch (_) {}
    }
    try {
      if (UI.onlineClient) {
        if (typeof UI.onlineClient.removeAllListeners === 'function') UI.onlineClient.removeAllListeners();
        UI.onlineClient.end(true);
      }
    } catch (_) {}
    UI.onlineClient = null;
    UI.onlineRole = null;
    UI.onlineRoomCode = '';
    UI.onlineStatus = 'IDLE';
    UI.onlineReconnecting = false;
    UI.onlineHint = '';
    UI.onlineError = '';
    UI.onlineBrokerId = '';
    UI.onlineBrokerName = '';
    UI.onlineSessionId = '';
    UI.onlineGuestId = '';
    UI.onlineGuestFaction = null;
    UI.onlineGuestDeck = null;
  }

  function connectMqttBroker(mqttLib, broker, subscribeTopic, timeoutMs = 5500) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const client = mqttLib.connect(broker.url, {
        clientId: genOnlineUid('sg'),
        clean: true,
        connectTimeout: timeoutMs,
        reconnectPeriod: 0,
        keepalive: 30
      });

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try { client.end(true); } catch (_) {}
        reject(new Error(`${broker.name} 連線逾時`));
      }, timeoutMs + 400);

      client.on('connect', () => {
        if (settled) return;
        client.subscribe(subscribeTopic, { qos: 1 }, (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (err) {
            try { client.end(true); } catch (_) {}
            reject(err);
          } else {
            if (client.options) client.options.reconnectPeriod = 2500;
            resolve(client);
          }
        });
      });

      client.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { client.end(true); } catch (_) {}
        reject(err || new Error(`${broker.name} 連線失敗`));
      });
    });
  }

  function attachOnlineReconnectHandlers(client, subscribeTopic, role) {
    const startDropWatchdog = () => {
      if (UI.onlineClient !== client) return;
      if (UI.onlineStatus !== 'CONNECTED' && UI.onlineStatus !== 'WAITING') return;
      if (!UI.onlineReconnecting) {
        UI.onlineReconnecting = true;
        showToast('⚠️ 網路波動，正在嘗試自動重連…', 'gold');
        render();
      }
      if (!UI.onlineReconnectTimer) {
        UI.onlineReconnectTimer = setTimeout(() => {
          UI.onlineReconnectTimer = null;
          if (UI.onlineClient === client && UI.onlineReconnecting) {
            showToast('斷線已超過 30 秒，系統仍會持續嘗試重連，或可返回大廳重開房間', 'error');
          }
        }, 30000);
      }
    };

    client.on('offline', startDropWatchdog);
    client.on('reconnect', startDropWatchdog);
    client.on('close', startDropWatchdog);

    client.on('connect', () => {
      if (UI.onlineClient !== client) return;
      client.subscribe(subscribeTopic, { qos: 1 }, (err) => {
        if (err || UI.onlineClient !== client) return;
        const wasReconnecting = UI.onlineReconnecting;
        UI.onlineReconnecting = false;
        clearOnlineReconnectTimer();
        if (wasReconnecting) showToast('🔄 連線已恢復！正在同步戰局…', 'success');

        if (role === 'HOST') {
          if (UI.G && UI.onlineGuestId) {
            UI.onlineStatus = 'CONNECTED';
            syncOnlineStateAndRender();
          } else {
            render();
          }
        } else if (role === 'GUEST') {
          if (UI.G) {
            UI.onlineStatus = 'CONNECTED';
            sendOnlineMessage('c2h', { type: 'SYNC_REQ', guestId: UI.onlineSessionId });
          }
          render();
        }
      });
    });
  }

  function maskStateForGuest(G) {
    const clone = JSON.parse(JSON.stringify(G));
    clone.players[0].hand = clone.players[0].hand.map((_, i) => ({ uid: -1000 - i, hidden: true }));
    clone.players[0].deck = new Array(clone.players[0].deck.length).fill(null);
    clone.players[1].deck = new Array(clone.players[1].deck.length).fill(null);
    // Strip Host-only achievement banner payload so Guest computes its own
    delete clone._newAchievements;
    return clone;
  }

  function syncOnlineStateAndRender() {
    if (UI.G && UI.G.mode === 'ONLINE' && UI.onlineRole === 'HOST' && UI.onlineClient && UI.onlineClient.connected) {
      sendOnlineMessage('h2c', {
        type: 'STATE',
        hostId: UI.onlineSessionId,
        guestId: UI.onlineGuestId,
        state: maskStateForGuest(UI.G)
      });
    }
    render();
  }

  function sendGuestAction(action, payload) {
    if (!UI.onlineClient || !UI.onlineClient.connected) {
      showToast('連線已中斷，無法傳送指令', 'error');
      return false;
    }
    return sendOnlineMessage('c2h', {
      type: 'ACTION',
      guestId: UI.onlineSessionId,
      action,
      payload
    });
  }

  // Unified game-action dispatcher: routes Guest over MQTT, or mutates local/Host state + syncs + schedules AI
  function dispatchGameAction(guestAction, guestPayload, localMutator) {
    if (!UI.G) return false;
    if (UI.G.mode === 'ONLINE' && UI.onlineRole === 'GUEST') {
      return sendGuestAction(guestAction, guestPayload);
    }
    const prevSnap = captureBanterSnapshot(UI.G);
    const ok = localMutator(UI.G);
    if (ok !== false) {
      syncOnlineStateAndRender();
      maybeTriggerAiBattleBanter(prevSnap, UI.G, false, false);
      scheduleAITurnIfNeeded();
    }
    return ok;
  }

  function startOnlineHostMatch() {
    clearAiTimer();
    if (VFX && typeof VFX.clear === 'function') VFX.clear();
    UI.G = createGameState({
      mode: 'ONLINE',
      p0Faction: UI.p0Faction,
      p1Faction: UI.onlineGuestFaction || 'WEI',
      firstPlayer: resolveFirstPlayer(),
      p0Deck: resolvePlayerDeckForFaction(UI.p0Faction, false),
      p1Deck: UI.onlineGuestDeck || getDeckForFaction(UI.onlineGuestFaction || 'WEI')
    });
    UI.G.localPlayerIdx = 0;
    UI.G._matchToken = genOnlineUid('m');
    UI.screen = 'GAME';
    resetMatchSelections(null);
    Sound.playTurn();
    syncOnlineStateAndRender();
  }

  function handleHostIncoming(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'HELLO') {
      const incomingGuestId = String(msg.guestId || '');
      if (UI.onlineGuestId && UI.onlineGuestId !== incomingGuestId && UI.G && UI.G.phase !== 'GAMEOVER') {
        sendOnlineMessage('h2c', { type: 'ROOM_FULL', guestId: incomingGuestId });
        return;
      }
      if (UI.onlineGuestId && UI.onlineGuestId === incomingGuestId && UI.G) {
        syncOnlineStateAndRender();
        return;
      }
      UI.onlineGuestId = incomingGuestId || genOnlineUid('g');
      UI.onlineGuestFaction = FACTION_LIST.includes(msg.faction) ? msg.faction : 'WEI';
      UI.onlineGuestDeck = Array.isArray(msg.deck) && validateDeck(UI.onlineGuestFaction, msg.deck).valid
        ? msg.deck
        : getDeckForFaction(UI.onlineGuestFaction);
      UI.onlineStatus = 'CONNECTED';
      showToast('好友已加入房間，對戰開始！', 'success');
      startOnlineHostMatch();
      return;
    }
    if (UI.onlineGuestId && msg.guestId && msg.guestId !== UI.onlineGuestId) return;
    if (msg.type === 'SYNC_REQ') {
      if (UI.G) syncOnlineStateAndRender();
      return;
    }
    if (msg.type === 'LEAVE') {
      showToast('好友已離開房間', 'error');
      UI.onlineGuestId = '';
      UI.onlineStatus = 'WAITING';
      render();
      return;
    }
    if (msg.type === 'REMATCH_REQ') {
      showToast('對手發起再戰一局！', 'success');
      startOnlineHostMatch();
      return;
    }
    if (msg.type === 'EMOTE' && UI.G) {
      const item = findBattleCommsItem(msg.itemId);
      if (item && !UI.comms.mutedOpponent) showBattleBubble(1, item);
      return;
    }
    if (msg.type === 'ACTION' && UI.G) {
      const G = UI.G;
      const p = msg.payload || {};
      if (msg.action === 'MULLIGAN' && G.phase === 'MULLIGAN' && G.mulliganActor === 1) {
        performMulligan(G, 1, Array.isArray(p.selectedUids) ? p.selectedUids : []);
        syncOnlineStateAndRender();
        return;
      }
      if (msg.action === 'RESOLVE_PROMPT' && G.pendingPrompt && G.pendingPrompt.owner === 1) {
        if (resolvePendingPrompt(G, 1, p.response)) syncOnlineStateAndRender();
        return;
      }
      if (G.phase !== 'MAIN' || G.activePlayer !== 1) return;
      if (msg.action === 'PLAY_GENERAL') {
        if (playGeneral(G, 1, p.cardUid, p.slotIdx)) syncOnlineStateAndRender();
      } else if (msg.action === 'PLAY_TACTIC') {
        if (playTactic(G, 1, p.cardUid, p.targetSlot ?? null)) syncOnlineStateAndRender();
      } else if (msg.action === 'ATTACK') {
        if (executeAttack(G, 1, p.attackerSlot, p.targetType, p.targetSlot ?? null)) syncOnlineStateAndRender();
      } else if (msg.action === 'ACTIVATE_SKILL') {
        if (activateUnitSkill(G, 1, p.slotIdx)) syncOnlineStateAndRender();
      } else if (msg.action === 'END_TURN') {
        endTurn(G);
        syncOnlineStateAndRender();
      }
    }
  }

  let lastGuestRecordedToken = '';
  let cachedGuestAchievements = [];

  function handleGuestIncoming(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.guestId && UI.onlineSessionId && msg.guestId !== UI.onlineSessionId) return;
    if (msg.type === 'ROOM_FULL') {
      clearOnlineHandshakeTimer();
      UI.onlineStatus = 'ERROR';
      UI.onlineError = '該房間目前已有其他玩家對戰中，請請房主建立新房間';
      render();
      return;
    }
    if (msg.type === 'LEAVE') {
      clearOnlineHandshakeTimer();
      showToast('房主已關閉房間或離開對戰', 'error');
      UI.onlineStatus = 'ERROR';
      UI.onlineError = '房主已關閉房間或離開對戰';
      render();
      return;
    }
    if (msg.type === 'EMOTE' && UI.G) {
      const item = findBattleCommsItem(msg.itemId);
      if (item && !UI.comms.mutedOpponent) showBattleBubble(0, item);
      return;
    }
    if (msg.type === 'STATE' && msg.state) {
      clearOnlineHandshakeTimer();
      const prevTurn = UI.G ? UI.G.turnNumber : 0;
      const prevPhase = UI.G ? UI.G.phase : null;
      UI.G = msg.state;
      UI.G.localPlayerIdx = 1;
      UI.screen = 'GAME';
      UI.onlineStatus = 'CONNECTED';
      UI.onlineHint = '';
      UI.onlineError = '';

      if (UI.G.phase === 'MAIN' && (prevPhase === 'MULLIGAN' || UI.G.turnNumber !== prevTurn)) {
        Sound.playTurn();
      }
      if (UI.G.phase === 'MAIN' && UI.G.activePlayer !== 1) {
        UI.selectedHandUid = null;
        UI.selectedAttackerSlot = null;
      }
      // Record match stats/coins/achievements on Guest once when GAMEOVER arrives
      if (UI.G.phase === 'GAMEOVER') {
        const token = UI.G._matchToken || `turn_${UI.G.turnNumber}_${UI.G.winner}`;
        if (lastGuestRecordedToken !== token) {
          lastGuestRecordedToken = token;
          cachedGuestAchievements = [];
          if (Profile && typeof Profile.recordMatchResult === 'function') {
            Profile.recordMatchResult(UI.G, 1);
            cachedGuestAchievements = UI.G._newAchievements || [];
          }
          if (Sound && typeof Sound.playVictory === 'function') Sound.playVictory();
        } else {
          UI.G._newAchievements = cachedGuestAchievements;
        }
      }
      render();
    }
  }

  async function hostOnlineRoom() {
    cleanupOnlineSession(true);
    const seq = ++onlineConnectSeq;
    UI.onlineRole = 'HOST';
    UI.onlineStatus = 'LOADING';
    UI.onlineHint = '正在載入連線模組…';
    UI.onlineError = '';
    render();
    try {
      const mqttLib = await ensureMqttLoaded();
      if (seq !== onlineConnectSeq) return;
      const code = String(Math.floor(1000 + Math.random() * 9000));
      const hostId = genOnlineUid('h');
      const subTopic = getOnlineTopic(code, 'c2h');

      let client = null;
      let chosenBroker = null;
      let lastErr = null;
      for (const broker of MQTT_BROKERS) {
        if (seq !== onlineConnectSeq) return;
        UI.onlineHint = `正在連線至中繼節點（${broker.name}）…`;
        render();
        try {
          client = await connectMqttBroker(mqttLib, broker, subTopic, 5500);
          chosenBroker = broker;
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (seq !== onlineConnectSeq) {
        if (client) try { client.end(true); } catch (_) {}
        return;
      }
      if (!client || !chosenBroker) {
        throw lastErr || new Error('所有中繼節點均無法連線，請確認目前網路未封鎖 WebSocket');
      }

      UI.onlineRoomCode = code;
      UI.onlineSessionId = hostId;
      UI.onlineClient = client;
      UI.onlineBrokerId = chosenBroker.id;
      UI.onlineBrokerName = chosenBroker.name;
      UI.onlineStatus = 'WAITING';
      UI.onlineHint = '';
      UI.onlineError = '';

      client.on('message', (_topic, payloadBuf) => {
        try {
          handleHostIncoming(JSON.parse(payloadBuf.toString()));
        } catch (err) {
          console.error('Host parse message failed:', err);
        }
      });
      attachOnlineReconnectHandlers(client, subTopic, 'HOST');
      render();
    } catch (err) {
      if (seq !== onlineConnectSeq) return;
      UI.onlineStatus = 'ERROR';
      UI.onlineHint = '';
      UI.onlineError = '建立房間失敗：' + (err && err.message ? err.message : '網路連線異常，請重試');
      render();
    }
  }

  async function joinOnlineRoom(rawCode) {
    const code = String(rawCode || '').replace(/[^0-9]/g, '').slice(0, 6);
    if (code.length < 4) {
      showToast('請輸入 4 位數字房號', 'error');
      return;
    }
    const preferred = UI.onlinePreferredBroker;
    cleanupOnlineSession(true);
    const seq = ++onlineConnectSeq;
    UI.onlineRole = 'GUEST';
    UI.onlineRoomCode = code;
    UI.onlineInputCode = code;
    UI.onlinePreferredBroker = preferred;
    UI.onlineStatus = 'CONNECTING';
    UI.onlineHint = '正在載入連線模組…';
    UI.onlineError = '';
    render();
    try {
      const mqttLib = await ensureMqttLoaded();
      if (seq !== onlineConnectSeq) return;
      const guestId = genOnlineUid('g');
      UI.onlineSessionId = guestId;
      const subTopic = getOnlineTopic(code, 'h2c');

      const orderedBrokers = preferred
        ? [
            ...MQTT_BROKERS.filter(b => b.id === preferred),
            ...MQTT_BROKERS.filter(b => b.id !== preferred)
          ]
        : MQTT_BROKERS.slice();

      const attemptBroker = async (idx) => {
        if (seq !== onlineConnectSeq) return;
        if (idx >= orderedBrokers.length) {
          UI.onlineStatus = 'ERROR';
          UI.onlineHint = '';
          UI.onlineError = `找不到房號 ${code}，請確認房主已建立房間且未關閉分頁`;
          render();
          return;
        }
        const broker = orderedBrokers[idx];
        UI.onlineHint = `正在透過 ${broker.name} 尋找房號 ${code}…`;
        render();

        let client = null;
        try {
          client = await connectMqttBroker(mqttLib, broker, subTopic, 5000);
        } catch (_) {
          return attemptBroker(idx + 1);
        }
        if (seq !== onlineConnectSeq) {
          try { client.end(true); } catch (_) {}
          return;
        }

        UI.onlineClient = client;
        UI.onlineBrokerId = broker.id;
        UI.onlineBrokerName = broker.name;

        let gotResponse = false;
        client.on('message', (_topic, payloadBuf) => {
          try {
            const msg = JSON.parse(payloadBuf.toString());
            if (msg && (!msg.guestId || msg.guestId === guestId)) gotResponse = true;
            handleGuestIncoming(msg);
          } catch (err) {
            console.error('Guest parse message failed:', err);
          }
        });
        attachOnlineReconnectHandlers(client, subTopic, 'GUEST');

        const sendHello = () => sendOnlineMessage('c2h', {
          type: 'HELLO',
          guestId,
          faction: UI.p0Faction,
          deck: resolvePlayerDeckForFaction(UI.p0Faction, false)
        });
        sendHello();

        clearOnlineHandshakeTimer();
        UI.onlineHandshakeTimer = setTimeout(() => {
          if (seq !== onlineConnectSeq || gotResponse || UI.onlineStatus === 'CONNECTED') return;
          sendHello();
          UI.onlineHandshakeTimer = setTimeout(() => {
            if (seq !== onlineConnectSeq || gotResponse || UI.onlineStatus === 'CONNECTED') return;
            try {
              if (typeof client.removeAllListeners === 'function') client.removeAllListeners();
              client.end(true);
            } catch (_) {}
            if (UI.onlineClient === client) UI.onlineClient = null;
            attemptBroker(idx + 1);
          }, 2200);
        }, 2000);
      };

      await attemptBroker(0);
    } catch (err) {
      if (seq !== onlineConnectSeq) return;
      UI.onlineStatus = 'ERROR';
      UI.onlineHint = '';
      UI.onlineError = err && err.message ? err.message : '無法載入連線服務';
      render();
    }
  }

  function handleOnlineResume() {
    if (!UI.onlineClient || (UI.onlineStatus !== 'CONNECTED' && UI.onlineStatus !== 'WAITING')) return;
    if (!UI.onlineClient.connected) {
      if (typeof UI.onlineClient.reconnect === 'function') {
        try { UI.onlineClient.reconnect(); } catch (_) {}
      }
    } else if (UI.onlineRole === 'GUEST' && UI.G) {
      sendOnlineMessage('c2h', { type: 'SYNC_REQ', guestId: UI.onlineSessionId });
    }
  }

  // ==========================================================================
  // 5. AI Scheduler & Match Lifecycle
  // ==========================================================================
  function clearAiTimer() {
    if (UI.aiTimer) {
      clearTimeout(UI.aiTimer);
      UI.aiTimer = null;
    }
  }

  function scheduleAITurnIfNeeded() {
    clearAiTimer();
    const G = UI.G;
    if (!G) return;

    if (G.phase === 'MULLIGAN' && G.players[G.mulliganActor] && G.players[G.mulliganActor].isAI) {
      UI.aiTimer = setTimeout(() => {
        if (!UI.G || UI.G !== G || G.phase !== 'MULLIGAN') return;
        const swaps = aiChooseMulligan(G, G.mulliganActor);
        performMulligan(G, G.mulliganActor, swaps);
        render();
        scheduleAITurnIfNeeded();
      }, 550);
      return;
    }

    if (G.phase === 'MAIN' && G.players[G.activePlayer] && G.players[G.activePlayer].isAI) {
      if (G.pendingPrompt && !G.players[G.pendingPrompt.owner].isAI) return;

      const delay = UI._nextAiDelay || 620;
      UI._nextAiDelay = 620;
      if (UI._aiTurnTracker !== G.turnNumber) {
        UI._aiTurnTracker = G.turnNumber;
        UI._aiStepsThisTurn = 0;
      }
      UI.aiTimer = setTimeout(() => {
        UI.aiTimer = null;
        if (!UI.G || UI.G !== G || G.phase !== 'MAIN' || !G.players[G.activePlayer].isAI) return;
        if (G.pendingPrompt && !G.players[G.pendingPrompt.owner].isAI) return;

        UI._aiStepsThisTurn = (UI._aiStepsThisTurn || 0) + 1;
        const prevSnap = captureBanterSnapshot(G);
        let acted = false;
        try {
          if (UI._aiStepsThisTurn > 22) {
            if (G.pendingPrompt && G.players[G.pendingPrompt.owner].isAI) G.pendingPrompt = null;
            endTurn(G);
            acted = false;
          } else {
            acted = (G.isTutorial && Tutorial) ? Tutorial.runEnemyStep(G) : runAIStep(G);
          }
        } catch (err) {
          console.error('[AI Step Error]', err);
          if (G.pendingPrompt && G.players[G.pendingPrompt.owner].isAI) G.pendingPrompt = null;
          endTurn(G);
          acted = false;
        }

        if (!acted && G.phase === 'MAIN' && G.players[G.activePlayer].isAI && !(G.pendingPrompt && !G.players[G.pendingPrompt.owner].isAI)) {
          if (G.pendingPrompt && G.players[G.pendingPrompt.owner].isAI) G.pendingPrompt = null;
          endTurn(G);
        }

        const hadTactic = Boolean(G.animEvents && G.animEvents.some(a => a.kind === 'tactic'));
        render();
        maybeTriggerAiBattleBanter(prevSnap, G, true, hadTactic);
        if (G.phase === 'MAIN' && G.players[G.activePlayer].isAI && !(G.pendingPrompt && !G.players[G.pendingPrompt.owner].isAI)) {
          UI._nextAiDelay = hadTactic ? 1350 : 680;
          scheduleAITurnIfNeeded();
        }
      }, delay);
    }
  }

  function startInteractiveTutorial() {
    if (!Tutorial) {
      showToast('教學模組尚未載入', 'error');
      return;
    }
    clearAiTimer();
    closeModal();
    resetMatchSelections(null);
    UI.G = Tutorial.createTutorialGameState();
    UI.screen = 'GAME';
    Sound.playTurn();
    render();
  }

  function startNewMatch() {
    clearAiTimer();
    if (VFX && typeof VFX.clear === 'function') VFX.clear();
    const first = resolveFirstPlayer();
    setAIDifficulty(UI.aiDifficulty);

    const p0CustomDeck = resolvePlayerDeckForFaction(UI.p0Faction, UI.lobbyMode === 'AI');
    const p1Deck = UI.lobbyMode === 'AI'
      ? (UI.aiBasicOnly ? buildBasicDeckForFaction(UI.p1Faction) : buildRandomLegalDeck(UI.p1Faction))
      : getDeckForFaction(UI.p1Faction);

    UI.G = createGameState({
      mode: UI.lobbyMode,
      p0Faction: UI.p0Faction,
      p1Faction: UI.p1Faction,
      firstPlayer: first,
      p0Deck: p0CustomDeck,
      p1Deck,
      aiDifficulty: UI.aiDifficulty
    });
    UI.screen = 'GAME';
    resetMatchSelections(UI.lobbyMode === 'HOTSEAT' ? first : null);
    Sound.playTurn();
    render();
    scheduleAITurnIfNeeded();
  }

  // ==========================================================================
  // 6. Reusable UI Primitives (Badges, Card Tiles & Modal Shell)
  // ==========================================================================
  function keywordBadgeHtml(kw) {
    const meta = KEYWORD_META[kw];
    if (!meta) return '';
    return `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold border ${meta.cls}">${meta.label}</span>`;
  }

  function renderPromptCardTile(c, { dataAttr, dataVal, isSelected = false, selectedLabel = '', subNote = '', borderClass = 'border-slate-700 hover:border-amber-400/60', interactive = true }) {
    const f = FACTIONS[c.faction] || FACTIONS.NEU;
    const activeCls = isSelected
      ? 'bg-rose-950/60 border-rose-400 ring-2 ring-rose-400/40'
      : `bg-[#1b2232] ${borderClass}`;
    const inner = `
      <div class="flex justify-between items-center">
        <span class="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">${c.cost}</span>
        <span class="text-[10px] px-1.5 py-0.5 rounded border ${f.badgeBg}">${f.name}</span>
      </div>
      <div class="font-serif-tc font-bold text-sm text-amber-50 mt-1.5">${c.icon} ${escapeHtml(c.name)}</div>
      ${subNote ? `<div class="text-[10px] text-amber-300/85 mt-0.5">${subNote}</div>` : ''}
      <p class="text-[10px] text-slate-300 mt-1 line-clamp-2">${escapeHtml(c.text)}</p>
      ${isSelected && selectedLabel ? `<div class="mt-1.5 text-[11px] font-bold text-rose-300">${selectedLabel}</div>` : ''}
    `;
    if (!interactive) {
      return `<div class="p-2.5 rounded-xl bg-[#1b2232] border border-slate-700">${inner}</div>`;
    }
    return `
      <button type="button" ${dataAttr}="${dataVal}" class="text-left p-2.5 rounded-xl border transition ${activeCls}">
        ${inner}
      </button>
    `;
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
    UI.graveyardModalOwner = null;
  }

  // ==========================================================================
  // 7. Modal Renderers (Tutorial Welcome, Guide/FAQ, Graveyard, Compendium, Card Detail, Shop)
  // ==========================================================================
  function openTutorialWelcomeModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `
      <div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
        <div class="bg-[#141923] gold-border rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
          <div class="px-6 py-5 border-b border-amber-500/25 bg-[#1b2230] text-center">
            <div class="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-200 border border-amber-400/35 mb-2">
              <span>v4.0 新手演武場</span>
            </div>
            <h2 class="font-serif-tc text-2xl font-black text-amber-300">歡迎來到《三國·謀定天下》</h2>
            <p class="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
              初次踏入三國戰場？用 2 分鐘互動實戰教學，親手學會部署排陣、相鄰護衛、糧倉施計與斬殺取勝！
            </p>
          </div>
          <div class="p-6 space-y-3 text-xs sm:text-sm text-slate-200">
            <div class="p-3 rounded-xl bg-slate-900/90 border border-slate-700/80 space-y-1.5 leading-relaxed">
              <div>🛡️ <b>五格排陣與護衛：</b>親手將武將部署至中軍，保護左右相鄰友軍</div>
              <div>🌾 <b>糧草與糧倉調度：</b>體驗剩餘糧草自動屯入糧倉，並用糧倉打出謀略</div>
              <div>⚔️ <b>突襲與直擊國力：</b>擊破敵陣後直取對手國力，將其降至 0 獲勝</div>
            </div>
            <div class="pt-2 flex flex-col gap-2.5">
              <button type="button" data-action="start-tutorial" class="w-full py-3 rounded-xl woodblock-btn-primary text-slate-950 font-extrabold text-sm sm:text-base shadow-lg gold-glow transition">
                ⚔️ 開始互動實戰教學（推薦新手）
              </button>
              <button type="button" data-action="dismiss-tutorial-welcome" class="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 text-xs sm:text-sm font-semibold transition">
                我是老手，直接進入大廳（往後不再自動提示）
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function openGuideFaqModal(tab) {
    if (tab) UI.guideTab = tab;
    const isTut = UI.guideTab === 'TUTORIAL';
    const root = document.getElementById('modal-root');
    if (!root) return;

    const tutorialHtml = `
      <div class="space-y-4">
        <div class="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-100 leading-relaxed">
          🎯 <b>遊戲目標：</b>把對手的「<b>國力</b>」（初始 30 點）降到 0 以下即獲勝！每一回合運用糧草部署武將、施放謀略、安排五格站位，拿下天下。
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80">
            <div class="text-amber-300 font-bold text-sm mb-1">1️⃣ 起手、糧草與糧倉</div>
            <ul class="list-disc pl-4 space-y-1 text-xs text-slate-300 leading-relaxed">
              <li>先手拿 3 張手牌（首回合不抽牌）；後手拿 4 張且第 1 回合正常抽 1 張牌並獲得《急行軍》。</li>
              <li>起手調度建議留下 <b>1～3 費武將</b>，確保前期能穩定鋪場。</li>
              <li>糧草隨回合自動成長，預設個人上限 <b>8 糧</b>（可透過《屯田積糧》或荀彧擴充至 <b>10 糧</b>）。</li>
              <li>回合結束沒花完的普通糧草會自動存入「<b>糧倉</b>」（上限 3 點，李嚴在場上限 +1），供謀略牌與主動技使用。</li>
            </ul>
          </div>

          <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80">
            <div class="text-amber-300 font-bold text-sm mb-1">2️⃣ 五格排陣與「相鄰護衛」</div>
            <ul class="list-disc pl-4 space-y-1 text-xs text-slate-300 leading-relaxed">
              <li>戰場分為 <b>1～5 號位</b>，沒有固定前排，但帶「<b>護衛</b>」的武將會保護左右相鄰一格的非護衛友軍。</li>
              <li>把高攻脆皮武將（如黃忠、呂布、貂蟬）放在護衛旁邊，能大幅提升存活率。</li>
              <li><b>2 號位、4 號位</b>可同時掩護左右兩格，也能觸發【聲東擊西】抽牌加成。</li>
            </ul>
          </div>

          <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80">
            <div class="text-amber-300 font-bold text-sm mb-1">3️⃣ 精簡卡面、出牌與紀錄</div>
            <ul class="list-disc pl-4 space-y-1 text-xs text-slate-300 leading-relaxed">
              <li><b>查看完整技能：</b>對戰中卡面僅顯示核心數值與關鍵字；點擊卡片上的 <b>ⓘ</b>、直接點敵方非目標武將，或選中己方牌後按「<b>📖 查看完整說明</b>」即可開窗看完整描述。</li>
              <li><b>部署與攻擊：</b>點手牌武將 → 點己方空格上陣；點綠框武將 → 點敵將或敵方空場國力條攻擊；點帶「✨主動」武將可於中間列發動主動技。</li>
              <li><b>出牌紀錄與風格：</b>右側「<b>🗂️ 雙方已打出卡牌</b>」可隨時追蹤雙方出牌並點擊檢視；頂部可切換「🌙 深墨夜戰／☀️ 宣紙水墨」風格。</li>
            </ul>
          </div>

          <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80">
            <div class="text-amber-300 font-bold text-sm mb-1">4️⃣ 國力防線、手牌上限與組牌</div>
            <ul class="list-disc pl-4 space-y-1 text-xs text-slate-300 leading-relaxed">
              <li><b>🛡️ 國力防線補償：</b>當己方國力<b>首次跌至 ≤ 20</b> 時，下一個己方回合開始時將額外抽 1 張牌並獲得 <b>+1 點臨時糧草</b>（每場限觸發 1 次）。</li>
              <li>動態手牌上限隨國力遞減：<b>21～30 上限 8 張</b>、<b>11～20 上限 6 張</b>、<b>1～10 上限 4 張</b>。</li>
              <li>支援 <b>${MAX_SAVED_DECK_SLOTS} 組自訂卡組存檔</b> 與 <b>4 套官方推薦卡組</b>；單人 AI 每場都會為敵軍隨機構築合法 30 張雙勢力牌組。</li>
            </ul>
          </div>
        </div>

        <div class="p-3.5 rounded-xl bg-slate-900/95 border border-amber-500/35 space-y-2">
          <div class="text-amber-300 font-bold text-sm">📜 進階規則手冊速查</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-300 leading-relaxed">
            <div><b class="text-amber-200">🌾 糧草自動成長：</b>回合自動成長為 <span class="text-amber-300 font-bold">1→2→3→4→5→5→6→6→7→7→8</span>；個人糧草上限初始 8，可透過《屯田積糧》或荀彧【王佐】擴充至最高 10。</div>
            <div><b class="text-amber-200">🛡️ 國力防線與動態手牌：</b>國力 21–30 手牌上限 8 張、11–20 降至 6 張、≤10 降至 4 張；國力首次跌至 ≤20 時，下回合觸發防線補償（額外 +1 牌與 +1 臨時糧）。</div>
            <div><b class="text-amber-200">⚔️ 傷害與狀態結算：</b>只有「普通攻擊」可被護甲／臨時護甲抵銷；謀略、技能、灼燒與中毒皆無視護甲。<b>中毒</b>每回合扣 1 血且攻擊力 -1（不可疊加）；<b>鐵索</b>受傷時左右相鄰敵將同步受 1 傷。</div>
            <div><b class="text-amber-200">🌱 基本版與擴展版：</b>新手可在大廳勾選「僅用基本版卡牌對戰 AI」，副陣營外掛上限維持 ${MAX_SUB_FACTION_CARDS} 張且費用 ≤ ${SUB_FACTION_MAX_COST}。</div>
          </div>
        </div>
      </div>
    `;

    const faqHtml = `
      <div class="space-y-3 text-xs sm:text-sm">
        <div class="p-4 rounded-xl bg-amber-500/10 border border-amber-500/35 space-y-2.5">
          <div class="font-bold text-amber-300 text-sm">📚 全 9 大關鍵字詳細說明與實戰舉例</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-200 leading-relaxed">
            <div class="p-2.5 rounded-lg bg-slate-900/85 border border-slate-700/80">
              <div class="mb-1">${keywordBadgeHtml('GUARD')} <b class="text-indigo-200">保護左右相鄰友軍</b></div>
              保護與自身左右相鄰（各 1 格）的非護衛友軍免受敵方普通攻擊。<br/>
              <span class="text-slate-400">例：<b>曹仁</b>站 3 號位時，敵方普通攻擊不能打 2 號位或 4 號位友軍，必須先擊破曹仁。</span>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-900/85 border border-slate-700/80">
              <div class="mb-1">${keywordBadgeHtml('ARMOR')} <b class="text-sky-200">抵銷普通攻擊傷害</b></div>
              每次受到<b>普通攻擊</b>時先扣除護甲值，且己方回合開始會重置；<b>謀略、技能與灼燒無視護甲</b>。<br/>
              <span class="text-slate-400">例：<b>于禁</b>有 2 點護甲，受到 3 攻普攻只扣 1 點血；但吃 3 傷【鐵騎突襲】會直接扣 3 血。</span>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-900/85 border border-slate-700/80">
              <div class="mb-1">${keywordBadgeHtml('PIERCE')} <b class="text-orange-200">普攻無視護甲</b></div>
              發動普通攻擊時完全無視目標護甲，直接扣除生命值。<br/>
              <span class="text-slate-400">例：<b>關羽</b>攻擊帶護甲的曹仁時，直接造成全額生命傷害。</span>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-900/85 border border-slate-700/80">
              <div class="mb-1">${keywordBadgeHtml('RUSH')} <b class="text-emerald-200">登場即可攻擊</b></div>
              部署上場當回合不進入「整備中」，可立刻攻擊敵方武將（敵方空場時亦可直擊國力）。<br/>
              <span class="text-slate-400">例：<b>張飛</b>、<b>馬超</b>上場當回合即可立即出手解場（註：鄧艾登場當回合不可直擊國力）。</span>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-900/85 border border-slate-700/80">
              <div class="mb-1">${keywordBadgeHtml('COMBO')} <b class="text-amber-200">每回合可攻擊兩次</b></div>
              解除整備後，單一己方回合內最多可主動發動 2 次普通攻擊。<br/>
              <span class="text-slate-400">例：<b>趙雲</b>、<b>孫策</b>可以先擊破敵方護衛，再立刻發動第二次攻擊直擊敵方主將或國力。</span>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-900/85 border border-slate-700/80">
              <div class="mb-1">${keywordBadgeHtml('KILL')} <b class="text-rose-200">擊殺敵將觸發獎勵</b></div>
              無論主動攻擊或防守反擊，只要擊殺敵方武將便會觸發專屬效果。<br/>
              <span class="text-slate-400">例：<b>關羽</b>擊殺敵將後抽牌並打敵國力；<b>呂布</b>斬殺後本回合可額外再攻 1 次並打敵國力 2 傷。</span>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-900/85 border border-slate-700/80">
              <div class="mb-1">${keywordBadgeHtml('DEATHRATTLE')} <b class="text-purple-200">陣亡時觸發效果</b></div>
              武將生命值歸零陣亡進入墓地時自動發動（若先被沉默則不會觸發）。<br/>
              <span class="text-slate-400">例：<b>郭嘉</b>陣亡時抽牌；<b>張角</b>陣亡時對敵全體武將造成 1 點傷害。</span>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-900/85 border border-slate-700/80">
              <div class="mb-1">${keywordBadgeHtml('SNIPE')} <b class="text-cyan-200">普攻無視護衛保護</b></div>
              普通攻擊可繞過敵方相鄰護衛，直接瞄準任意一名存活敵方武將。<br/>
              <span class="text-slate-400">例：<b>黃忠</b>可直接越過王平狙擊後排的諸葛亮，且打受護衛保護目標額外 +2 傷並無視護甲。</span>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-900/85 border border-slate-700/80 sm:col-span-2">
              <div class="mb-1">${keywordBadgeHtml('SHROUD')} <b class="text-fuchsia-200">無法成為指向性謀略目標</b></div>
              不能被任何「指定單一／相鄰武將」的謀略牌選為目標（但仍會受到全體謀略牌、普通攻擊與不限帷幕技能影響）。<br/>
              <span class="text-slate-400">例：<b>諸葛亮</b>、<b>陸遜</b>、<b>曹操</b>、<b>賈詡</b>不能被【出師北伐】或【火燒連營】指定，但仍會吃到【火燒赤壁】的全體傷害。</span>
            </div>
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-sky-950/50 border border-sky-400/50">
          <div class="font-bold text-sky-200">🛡️ 什麼是「臨時護甲」？與基礎護甲有什麼不同？</div>
          <p class="text-slate-200 mt-1 leading-relaxed"><b>臨時護甲</b>是由技能或謀略（如《空城計》、甄姬【傾城】、曹仁【據守】、諸葛亮【八陣】）附加的限時護甲值，會直接疊加在武將當前的護甲數字上。受到<b>普通攻擊</b>時會先消耗護甲抵銷傷害；當持續回合到期時，未消耗完的臨時護甲會自動消失（保留原本的基礎護甲）。臨時護甲同樣<b>無法抵銷謀略牌、主動技、灼燒或中毒傷害</b>。</p>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80">
          <div class="font-bold text-amber-300">Q1：什麼是「國力防線補償」？會重複觸發嗎？</div>
          <p class="text-slate-300 mt-1 leading-relaxed">當任一方國力<b>首次跌至 ≤ 20</b> 時會立即標記觸發，並在該玩家<b>下一個己方回合開始時</b>額外抽 1 張牌且獲得 +1 點臨時糧草。每名玩家每場對局僅觸發 1 次。</p>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80">
          <div class="font-bold text-amber-300">Q2：為什麼剛上場的武將不能攻擊？【鄧艾】明明有突襲，為什麼登場回合不能打敵方國力？</div>
          <p class="text-slate-300 mt-1 leading-relaxed">一般武將剛上場會進入「整備中」，需等到下一個己方回合才能攻擊；帶有「突襲」的武將可立刻攻擊敵方武將（若敵方空場則可直擊國力）。為平衡節奏，<b>鄧艾登場當回合無法攻擊敵方國力</b>，需等到下一回合起才能無視敵陣直擊國力。</p>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80">
          <div class="font-bold text-amber-300">Q3：牌庫抽乾了、其中一方完全沒武將了怎麼判勝負？</div>
          <p class="text-slate-300 mt-1 leading-relaxed">當一方<b>牌庫為 0 且場上與手牌均無武將牌</b>，而另一方場上或手牌仍有武將時，直接判定有武將方獲勝；若雙方都無牌庫且無武將，則待可用謀略牌打完後比較剩餘國力分勝負。</p>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80">
          <div class="font-bold text-amber-300">Q4：要怎麼跟朋友線上 1v1 對戰？</div>
          <p class="text-slate-300 mt-1 leading-relaxed">在主選單將對戰模式切換為「🌐 線上好友」，選好出戰陣營後按「建立房間」，把 4 位數房號或邀請連結傳給好友，好友輸入房號（或直接點連結）即可免伺服器直接開戰。</p>
        </div>
      </div>
    `;

    root.innerHTML = `
      <div class="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" data-close-backdrop="1">
        <div class="bg-[#141923] gold-border rounded-2xl max-w-3xl w-full mobile-modal-box max-h-[86vh] flex flex-col shadow-2xl overflow-hidden">
          <div class="px-5 py-3.5 border-b border-amber-500/25 flex items-center justify-between bg-[#1b2230]">
            <div class="flex items-center gap-2">
              <h2 class="font-serif-tc text-xl font-bold text-amber-300">🎓 規則教學與 FAQ</h2>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-200 border border-amber-400/30">v4.0</span>
            </div>
            <button type="button" data-close-modal="1" class="mobile-modal-close text-slate-400 hover:text-white px-2 py-1 rounded-lg hover:bg-slate-800 flex items-center justify-center">✕</button>
          </div>
          <div class="px-5 py-2.5 bg-[#101520] border-b border-slate-800 flex gap-2">
            <button type="button" data-guide-tab="TUTORIAL" class="px-4 py-1.5 rounded-lg text-xs font-bold border transition ${isTut ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'}">
              📖 遊戲教學與完整規則
            </button>
            <button type="button" data-guide-tab="FAQ" class="px-4 py-1.5 rounded-lg text-xs font-bold border transition ${!isTut ? 'bg-indigo-500 text-white border-indigo-300' : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'}">
              ❓ 常見問題 FAQ
            </button>
          </div>
          <div class="p-5 overflow-y-auto">${isTut ? tutorialHtml : faqHtml}</div>
          <div class="px-5 py-3 border-t border-slate-800 bg-[#11151e] flex justify-end">
            <button type="button" data-close-modal="1" class="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-sm">開始征戰</button>
          </div>
        </div>
      </div>
    `;
  }

  function getDiscardCategory(card) {
    if (!card) return 'DISCARD';
    if (card.discardCategory && ['DEAD', 'TACTIC', 'DISCARD'].includes(card.discardCategory)) {
      return card.discardCategory;
    }
    return card.type === 'TACTIC' ? 'TACTIC' : 'DEAD';
  }

  function getDiscardBadgeMeta(category) {
    if (category === 'DEAD') {
      return { cls: 'bg-rose-950/90 text-rose-200 border-rose-500/45', defaultLabel: '陣亡武將', dotCls: 'bg-rose-400' };
    }
    if (category === 'TACTIC') {
      return { cls: 'bg-sky-950/90 text-sky-200 border-sky-500/45', defaultLabel: '計策施放', dotCls: 'bg-sky-400' };
    }
    return { cls: 'bg-purple-950/90 text-purple-200 border-purple-500/45', defaultLabel: '棄置／爆牌', dotCls: 'bg-purple-400' };
  }

  function openGraveyardModal(pIdx, filter = 'ALL') {
    if (!UI.G || !UI.G.players[pIdx]) return;
    const p = UI.G.players[pIdx];
    const root = document.getElementById('modal-root');
    if (!root) return;

    const validFilter = ['ALL', 'DEAD', 'TACTIC', 'DISCARD'].includes(filter) ? filter : 'ALL';
    UI.graveyardModalOwner = pIdx;
    UI.graveyardModalFilter = validFilter;

    const allDesc = p.graveyard.slice().reverse();
    const counts = { ALL: allDesc.length, DEAD: 0, TACTIC: 0, DISCARD: 0 };
    allDesc.forEach(c => { counts[getDiscardCategory(c)] += 1; });

    const filtered = validFilter === 'ALL'
      ? allDesc
      : allDesc.filter(c => getDiscardCategory(c) === validFilter);

    const tabsHtml = ['ALL', 'DEAD', 'TACTIC', 'DISCARD'].map(catId => {
      const meta = (DISCARD_CATEGORIES && DISCARD_CATEGORIES[catId]) || { id: catId, label: catId, icon: '' };
      const active = validFilter === catId;
      return `
        <button type="button" data-graveyard-filter="${catId}"
          class="px-2.5 py-1.5 rounded-lg text-xs font-bold border transition flex items-center gap-1 ${active
            ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-sm'
            : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'}">
          <span>${meta.icon}</span>
          <span>${meta.label}</span>
          <span class="px-1.5 py-0.2 rounded-full text-[10px] ${active ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-slate-300'}">${counts[catId]}</span>
        </button>
      `;
    }).join('');

    const items = filtered.length === 0
      ? `<p class="text-slate-400 text-sm py-10 text-center">${p.graveyard.length === 0 ? '棄牌堆目前空無一物。' : '此分類下尚無卡牌。'}</p>`
      : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${filtered.map(c => {
          const f = FACTIONS[c.faction] || FACTIONS.NEU;
          const cat = getDiscardCategory(c);
          const badge = getDiscardBadgeMeta(cat);
          const reasonLabel = c.discardReason || badge.defaultLabel;
          return `
            <div class="p-3 rounded-xl bg-slate-900/90 border border-slate-700/70 flex items-start gap-3">
              <div class="w-10 h-10 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-xl shrink-0">${c.icon || '🃏'}</div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-bold text-slate-100 text-sm">${escapeHtml(c.name)}</span>
                  <span class="text-[10px] px-1.5 py-0.5 rounded border ${f.badgeBg}">${f.name}</span>
                  ${c.type === 'GENERAL' ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-200">⚔️${c.baseAtk || 0}/❤️${c.baseHp || 0}</span>` : ''}
                  <span class="text-xs text-amber-300 ml-auto font-bold">${c.cost} 糧</span>
                </div>
                <div class="flex items-center gap-1.5 flex-wrap mt-1">
                  <span class="text-[10px] px-1.5 py-0.5 rounded border font-semibold ${badge.cls}">${escapeHtml(reasonLabel)}</span>
                  ${c.discardRound ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-400 border border-slate-700/60">第 ${c.discardRound} 大回合</span>` : ''}
                </div>
                <p class="text-xs text-slate-400 mt-1.5 leading-relaxed">${escapeHtml(c.text)}</p>
              </div>
            </div>
          `;
        }).join('')}
      </div>`;

    root.innerHTML = `
      <div class="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" data-close-backdrop="1">
        <div class="bg-[#141923] gold-border rounded-2xl max-w-2xl w-full mobile-modal-box max-h-[82vh] flex flex-col shadow-2xl overflow-hidden">
          <div class="px-5 py-3.5 border-b border-amber-500/25 flex items-center justify-between bg-[#1b2230]">
            <div>
              <h2 class="font-serif-tc text-lg font-bold text-amber-300">🪦 ${escapeHtml(p.name)} 的棄牌堆（共 ${p.graveyard.length} 張）</h2>
              <p class="text-[11px] text-slate-400 mt-0.5">收錄陣亡武將、已施放計策與被棄置／爆牌之卡牌（最新在最前）</p>
            </div>
            <button type="button" data-close-modal="1" class="mobile-modal-close text-slate-400 hover:text-white px-2 py-1 rounded">✕</button>
          </div>
          <div class="px-4 py-2.5 border-b border-slate-800/90 bg-[#151b27] flex items-center gap-1.5 flex-wrap">
            ${tabsHtml}
          </div>
          <div class="p-4 overflow-y-auto">${items}</div>
        </div>
      </div>
    `;
  }

  function openCompendiumModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    const fac = UI.compFaction || 'ALL';
    const typ = UI.compType || 'ALL';
    const cSet = UI.compSet || 'ALL';
    const fOrder = { SHU: 0, WEI: 1, WU: 2, QUN: 3, NEU: 4 };

    const allCards = Object.values(CARD_DB).filter(c => {
      if (fac !== 'ALL' && c.faction !== fac) return false;
      if (typ !== 'ALL' && c.type !== typ) return false;
      if (cSet !== 'ALL' && (c.set || 'BASIC') !== cSet) return false;
      return true;
    }).sort((a, b) => (
      (a.token ? 1 : 0) - (b.token ? 1 : 0) ||
      (fOrder[a.faction] ?? 9) - (fOrder[b.faction] ?? 9) ||
      a.cost - b.cost
    ));

    const facTabs = [
      { id: 'ALL', label: '全部陣營' },
      { id: 'SHU', label: '蜀' },
      { id: 'WEI', label: '魏' },
      { id: 'WU', label: '吳' },
      { id: 'QUN', label: '群' },
      { id: 'NEU', label: '中立' }
    ];
    const setTabs = [
      { id: 'ALL', label: '全部版本' },
      { id: 'BASIC', label: '🌱 基本版' },
      { id: 'EXPANSION', label: '✨ 擴展版' }
    ];
    const typeTabs = [
      { id: 'ALL', label: '全部類型' },
      { id: 'GENERAL', label: '⚔️ 武將' },
      { id: 'TACTIC', label: '📜 謀略' }
    ];

    root.innerHTML = `
      <div class="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4" data-close-backdrop="1">
        <div class="bg-[#141923] gold-border rounded-2xl max-w-5xl w-full mobile-modal-box max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
          <div class="px-5 py-3.5 border-b border-amber-500/25 flex flex-wrap items-center justify-between gap-2 bg-[#1b2230]">
            <div class="flex items-center gap-2.5">
              <h2 class="font-serif-tc text-lg sm:text-xl font-bold text-amber-300">📚 全卡牌圖鑑</h2>
              <span class="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40">顯示 ${allCards.length} 張</span>
            </div>
            <button type="button" data-close-modal="1" class="mobile-modal-close text-slate-400 hover:text-white px-2 py-1 rounded-lg hover:bg-slate-800 flex items-center justify-center">✕</button>
          </div>
          <div class="px-5 py-3 bg-[#101520] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1.5">
              ${facTabs.map(t => `
                <button type="button" data-comp-faction="${t.id}" class="px-2.5 py-1 rounded-lg text-xs font-bold border transition ${fac === t.id ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'}">${t.label}</button>
              `).join('')}
            </div>
            <div class="flex gap-1.5 flex-wrap">
              ${setTabs.map(s => `
                <button type="button" data-comp-set="${s.id}" class="px-2.5 py-1 rounded-lg text-xs font-bold border transition ${cSet === s.id ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200' : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'}">${s.label}</button>
              `).join('')}
              ${typeTabs.map(t => `
                <button type="button" data-comp-type="${t.id}" class="px-2.5 py-1 rounded-lg text-xs font-bold border transition ${typ === t.id ? 'bg-indigo-500 text-white border-indigo-300' : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'}">${t.label}</button>
              `).join('')}
            </div>
          </div>
          <div class="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            ${allCards.map(c => {
              const f = FACTIONS[c.faction] || FACTIONS.NEU;
              return `
                <div class="p-3 rounded-xl bg-[#181f2d] border border-slate-700/80 flex flex-col justify-between gap-2">
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2 min-w-0">
                        <span class="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-base shrink-0">${c.icon}</span>
                        <div class="min-w-0">
                          <div class="flex items-center gap-1.5">
                            <span class="hand-card-name font-serif-tc font-bold text-sm text-amber-50 truncate">${escapeHtml(c.name)}</span>
                            ${c.token ? `<span class="text-[9px] px-1 py-0.5 rounded bg-slate-700 text-slate-300">衍生</span>` : ''}
                          </div>
                          <div class="flex items-center gap-1 mt-0.5">
                            <span class="text-[10px] px-1.5 py-0.5 rounded border ${f.badgeBg}">${f.name}</span>
                            <span class="text-[10px] text-slate-400">${c.type === 'GENERAL' ? '武將' : '謀略'}</span>
                          </div>
                        </div>
                      </div>
                      <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-black shrink-0">${c.cost} 糧</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 mt-2">
                      ${c.type === 'GENERAL' ? `
                        <span class="text-[11px] font-extrabold text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded">⚔️ ${c.atk}</span>
                        <span class="text-[11px] font-extrabold text-emerald-300 bg-emerald-500/10 px-1.5 py-0.5 rounded">❤️ ${c.hp}</span>
                        ${c.armor ? `<span class="text-[11px] font-extrabold text-sky-300 bg-sky-500/15 px-1.5 py-0.5 rounded">🛡️ ${c.armor}</span>` : ''}
                      ` : ''}
                      ${c.campaignModLabel ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/25 text-amber-200 border border-amber-400/70">⚒️ ${escapeHtml(c.campaignModLabel)}</span>` : ''}
                      ${(c.keywords || []).map(keywordBadgeHtml).join('')}
                    </div>
                    <p class="text-xs text-slate-200 mt-2 leading-relaxed">${escapeHtml(c.text)}</p>
                    ${c.type === 'TACTIC' && c.flavor ? `<p class="text-[11px] italic text-amber-300/75 mt-1">${escapeHtml(c.flavor)}</p>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function openCardDetailModal(cardOrUnit, ownerLabel = '') {
    if (!cardOrUnit) return;
    const def = CARD_DB[cardOrUnit.id] || cardOrUnit;
    const f = FACTIONS[def.faction || cardOrUnit.faction] || FACTIONS.NEU;
    const isUnit = typeof cardOrUnit.hp === 'number' && typeof cardOrUnit.maxHp === 'number';
    const isHandInstance = !isUnit && typeof cardOrUnit.uid === 'number';
    const costVal = (isHandInstance && UI.G)
      ? getEffectiveCardCostUI(UI.G, getViewingPlayerIdx(), cardOrUnit)
      : (cardOrUnit.cost ?? def.cost ?? 0);
    const atkVal = isUnit && UI.G
      ? getUnitAtk(cardOrUnit, UI.G)
      : (cardOrUnit.baseAtk ?? def.atk ?? 0);
    const hpText = isUnit
      ? `${cardOrUnit.hp}/${cardOrUnit.maxHp}`
      : `${cardOrUnit.baseHp ?? def.hp ?? 0}`;
    const armorVal = isUnit
      ? cardOrUnit.armor
      : (cardOrUnit.baseArmor ?? def.armor ?? 0);
    const kws = (isUnit ? cardOrUnit.keywords : (cardOrUnit.keywords || def.keywords || [])) || [];
    const displayText = cardOrUnit.text || def.text || '';

    const effectsHtml = isUnit && cardOrUnit.effects && cardOrUnit.effects.length > 0
      ? `<div class="pt-2 border-t border-slate-800">
           <div class="text-[11px] font-bold text-amber-300 mb-1">目前狀態效果</div>
           <div class="flex flex-wrap gap-1.5">
             ${cardOrUnit.effects.map(e => `<span class="px-2 py-0.5 rounded text-[11px] bg-slate-800 border border-slate-600 text-slate-200">${escapeHtml(e.label || e.type)} (${e.turns || Math.ceil((e.halfTurns || 1) / 2)}回合)</span>`).join('')}
           </div>
         </div>`
      : '';

    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `
      <div class="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" data-close-backdrop="1">
        <div class="bg-[#141925] gold-border rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-3.5">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-11 h-11 rounded-xl bg-slate-800 border border-amber-500/40 flex items-center justify-center text-2xl shrink-0">${def.icon || cardOrUnit.icon || '🃏'}</div>
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <h3 class="font-serif-tc text-xl font-black text-amber-100">${escapeHtml(def.name || cardOrUnit.name)}</h3>
                  <span class="text-[11px] px-2 py-0.5 rounded-full border ${f.badgeBg}">${f.name}陣營</span>
                  <span class="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black">${costVal} 糧</span>
                </div>
                <div class="text-xs text-slate-400 mt-0.5">${def.type === 'GENERAL' ? '武將牌' : '謀略牌'}${def.skillName ? ` • 【${escapeHtml(def.skillName)}】` : ''}${ownerLabel ? ` • ${escapeHtml(ownerLabel)}` : ''}</div>
              </div>
            </div>
            <button type="button" data-close-modal="1" class="mobile-modal-close px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs">✕</button>
          </div>

          ${def.type === 'GENERAL' ? `
            <div class="grid grid-cols-3 gap-2 text-center">
              <div class="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30"><div class="text-[10px] text-amber-200/80">攻擊力</div><div class="text-base font-black text-amber-300">⚔️ ${atkVal}</div></div>
              <div class="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30"><div class="text-[10px] text-emerald-200/80">生命值</div><div class="text-base font-black text-emerald-300">❤️ ${hpText}</div></div>
              <div class="p-2 rounded-xl bg-sky-500/10 border border-sky-500/30"><div class="text-[10px] text-sky-200/80">護甲</div><div class="text-base font-black text-sky-300">🛡️ ${armorVal}</div></div>
            </div>
          ` : ''}

          ${kws.length > 0 ? `<div class="flex flex-wrap gap-1.5">${kws.map(keywordBadgeHtml).join('')}</div>` : ''}

          <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-sm text-slate-100 leading-relaxed">
            ${escapeHtml(displayText)}
          </div>
          ${def.flavor ? `<p class="text-xs italic text-amber-300/80 px-1">${escapeHtml(def.flavor)}</p>` : ''}
          ${effectsHtml}
          <div class="pt-2 border-t border-slate-800 flex justify-end">
            <button type="button" data-close-modal="1" class="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-600">關閉</button>
          </div>
        </div>
      </div>
    `;
  }

  function openShopModal(tab) {
    if (tab) UI.shopTab = tab;
    const root = document.getElementById('modal-root');
    if (!root || !Shop || !Profile) return;
    const prof = Profile.load();
    const coins = (prof.wallet && prof.wallet.coins) || 0;
    const deal = Shop.getDailyDeal(prof);
    const items = Shop.SHOP_CATALOG.filter(it => UI.shopTab === 'ALL' || it.category === UI.shopTab);

    root.innerHTML = `
      <div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4" data-close-backdrop="1">
        <div class="woodblock-panel mobile-modal-box rounded-2xl max-w-4xl w-full max-h-[90dvh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-2 bg-[#141820]">
            <div>
              <h2 class="font-serif-tc text-xl font-black text-amber-300">🏯 軍需藏寶閣（外觀商店）</h2>
              <p class="text-[11px] text-slate-400">對戰勝敗、每日首勝與北伐結算皆可累積銅錢，絕不販售影響 1v1 平衡之數值道具</p>
            </div>
            <div class="flex items-center gap-2.5">
              <span class="px-3 py-1 rounded-lg bg-[#251f14] border border-amber-500/60 text-amber-200 text-sm font-black">🪙 ${coins} 銅錢</span>
              <button type="button" data-close-modal="1" class="mobile-modal-close px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold">✕</button>
            </div>
          </div>

          ${deal ? `
            <div class="px-5 py-2.5 bg-[#241a10] border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 text-xs">
                <span class="woodblock-seal">今日 8 折特惠</span>
                <span class="font-bold text-amber-200">${escapeHtml(deal.item.name)}</span>
                <span class="text-slate-400 line-through">${deal.item.price}</span>
                <span class="font-black text-amber-300">🪙 ${deal.salePrice}</span>
              </div>
              <button type="button" data-meta-shop-buy="${deal.item.id}" ${coins < deal.salePrice ? 'disabled' : ''} class="px-3 py-1 rounded-lg text-xs font-bold ${coins >= deal.salePrice ? 'woodblock-btn-primary' : 'bg-slate-800 text-slate-500'}">
                ${coins >= deal.salePrice ? `立即特惠購入 🪙 ${deal.salePrice}` : '銅錢不足'}
              </button>
            </div>
          ` : ''}

          <div class="px-4 sm:px-5 py-2 bg-[#12161e] border-b border-slate-800 flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-1.5">
            ${SHOP_TABS.map(t => `
              <button type="button" data-shop-tab="${t.id}" class="shrink-0 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold transition ${UI.shopTab === t.id ? 'woodblock-btn-primary' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'}">${t.label}</button>
            `).join('')}
          </div>

          <div class="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-[#11141a]">
            ${items.map(it => {
              const owned = Shop.isOwned(prof, it);
              const equipped = Shop.isEquipped(prof, it);
              const price = Shop.getItemPrice(prof, it);
              const isDeal = deal && deal.item.id === it.id;
              return `
                <div class="p-3.5 rounded-xl woodblock-card flex flex-col justify-between gap-3">
                  <div class="flex gap-3 items-start">
                    <div class="w-12 h-16 rounded-lg border shrink-0 flex items-center justify-center text-base font-serif-tc ${it.previewClass}">印</div>
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-bold text-sm text-amber-100 truncate">${escapeHtml(it.name)}</span>
                        <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-300">${SHOP_RARITY_LABELS[it.rarity] || it.rarity}</span>
                      </div>
                      <p class="text-[11px] text-slate-400 mt-1 leading-snug">${escapeHtml(it.desc)}</p>
                    </div>
                  </div>
                  <div>
                    ${equipped
                      ? '<div class="w-full py-1.5 text-center rounded-lg bg-emerald-950 border border-emerald-500/60 text-emerald-200 text-xs font-bold">✓ 裝備中</div>'
                      : owned
                        ? `<button type="button" data-meta-shop-equip="${it.id}" class="w-full py-1.5 rounded-lg woodblock-btn-primary text-xs">裝備外觀</button>`
                        : `<button type="button" data-meta-shop-buy="${it.id}" ${coins < price ? 'disabled' : ''} class="w-full py-1.5 rounded-lg text-xs font-bold ${coins >= price ? 'woodblock-btn-primary' : 'bg-slate-800 text-slate-500'}">${coins >= price ? `🪙 ${price}${isDeal ? '（8折）' : ''} 購買` : `🪙 ${price}（銅錢不足）`}</button>`}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 8. Screen Renderers (Lobby, DeckBuilder, Profile Gallery, Campaign)
  // ==========================================================================
  function renderLobby() {
    const renderFactionCards = (selected, targetKey) => FACTION_LIST.map(fid => {
      const f = FACTIONS[fid];
      const isSel = selected === fid;
      const deckCount = getDeckForFaction(fid).length;
      const isCustom = Boolean(customDecks[fid]);
      return `
        <button type="button" data-pick-faction="${targetKey}:${fid}"
          class="text-left p-3.5 rounded-xl border transition-all ${isSel
            ? 'bg-slate-800/95 border-amber-400 ring-2 ring-amber-400/35 shadow-lg'
            : 'bg-slate-900/75 border-slate-700/70 hover:border-slate-500'}">
          <div class="flex items-center justify-between gap-2">
            <span class="font-serif-tc font-bold text-base text-amber-100">${f.title}</span>
            <span class="text-[11px] px-2 py-0.5 rounded-full border ${f.badgeBg}">${f.name}陣營</span>
          </div>
          <p class="text-xs text-slate-400 mt-1.5 leading-relaxed">${f.desc}</p>
          <div class="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>${isCustom ? '✨ 自訂卡組' : '標準預組'} (${deckCount}張)</span>
            ${isSel ? '<span class="text-amber-300 font-semibold">✓ 已選擇</span>' : ''}
          </div>
        </button>
      `;
    }).join('');

    const curDiff = AI_DIFFICULTIES[UI.aiDifficulty] || AI_DIFFICULTIES.normal;
    const prof = (Profile && typeof Profile.load === 'function') ? Profile.load() : null;
    const walletCoins = prof && prof.wallet ? (prof.wallet.coins || 0) : 0;
    const activeSlot = UI.selectedSavedSlot !== null ? savedDeckSlots[UI.selectedSavedSlot] : null;
    const activeRec = UI.selectedRecommendedFaction && RECOMMENDED_DECKS[UI.selectedRecommendedFaction];

    return `
      <div class="flex-1 flex flex-col items-center justify-center p-4 sm:p-6">
        <div class="w-full max-w-4xl bg-[#131822]/92 ink-surface gold-border rounded-2xl shadow-2xl overflow-hidden">
          <div class="relative px-6 py-7 sm:py-9 text-center border-b border-amber-500/25 lobby-ink-hero">
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium mb-3">
              <span>完整規則 v4.0</span>
              <span>•</span>
              <span>1v1 策略卡牌對戰</span>
            </div>
            <h1 class="font-serif-tc ink-title-text text-3xl sm:text-5xl font-black tracking-wider text-amber-300">
              三國・謀定天下
            </h1>
            <p class="text-slate-300 text-sm sm:text-base mt-2 max-w-xl mx-auto">
              五格排陣相鄰護衛，糧倉調度定乾坤。蜀、魏、吳、群雙陣營合縱連橫，運籌帷幄逐鹿中原。
            </p>
            <div class="mt-4 inline-flex flex-wrap items-center justify-center gap-2 text-xs bg-slate-950/70 px-3.5 py-1.5 rounded-full border border-slate-700/80">
              <span class="text-red-300 font-bold">蜀</span>
              <span class="text-blue-300 font-bold">魏</span>
              <span class="text-emerald-300 font-bold">吳</span>
              <span class="text-purple-300 font-bold">群</span>
              <span class="text-slate-300">• 陣營精銳兵種 • 北伐征途 • 成就外觀藏館 • 糧草擴容至10</span>
            </div>
          </div>

          <div class="p-5 sm:p-6 space-y-5">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-amber-300/90 uppercase tracking-wider mb-2">對戰模式</label>
                <div class="grid grid-cols-3 gap-2">
                  <button type="button" data-set-mode="AI" class="py-2.5 px-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${UI.lobbyMode === 'AI' ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'}">🤖 單人 AI</button>
                  <button type="button" data-set-mode="HOTSEAT" class="py-2.5 px-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${UI.lobbyMode === 'HOTSEAT' ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'}">⚔️ 同屏 1v1</button>
                  <button type="button" data-set-mode="ONLINE" class="py-2.5 px-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${UI.lobbyMode === 'ONLINE' ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'}">🌐 線上好友</button>
                </div>
              </div>
              <div>
                <label class="block text-xs font-semibold text-amber-300/90 uppercase tracking-wider mb-2">先後手順序${UI.lobbyMode === 'ONLINE' ? '（由房主決定）' : ''}</label>
                <div class="grid grid-cols-3 gap-2">
                  <button type="button" data-set-first="RANDOM" class="py-2.5 px-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${UI.firstChoice === 'RANDOM' ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">🎲 隨機</button>
                  <button type="button" data-set-first="P0" class="py-2.5 px-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${UI.firstChoice === 'P0' ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${UI.lobbyMode === 'AI' ? '我方先手' : UI.lobbyMode === 'ONLINE' ? '房主先手' : '玩家一先'}</button>
                  <button type="button" data-set-first="P1" class="py-2.5 px-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${UI.firstChoice === 'P1' ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${UI.lobbyMode === 'AI' ? 'AI 先手' : UI.lobbyMode === 'ONLINE' ? '客軍先手' : '玩家二先'}</button>
                </div>
              </div>
            </div>

            ${UI.lobbyMode === 'AI' ? `
              <div class="p-3.5 rounded-xl bg-slate-900/70 border border-slate-700/80 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-semibold text-amber-300/90 uppercase tracking-wider">🧠 AI 難度等級</span>
                  <span class="text-xs text-slate-300">${curDiff.desc}</span>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  ${Object.values(AI_DIFFICULTIES).map(d => `
                    <button type="button" data-set-ai-diff="${d.id}"
                      class="py-2 px-2.5 rounded-xl border text-xs font-bold transition ${UI.aiDifficulty === d.id
                        ? 'bg-indigo-500/25 border-indigo-400 text-indigo-100 ring-1 ring-indigo-400/50'
                        : 'bg-slate-950/70 border-slate-700 text-slate-300 hover:border-slate-500'}">
                      ${d.name}
                    </button>
                  `).join('')}
                </div>
                <div class="mt-2.5 pt-2.5 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-2">
                  <button type="button" data-toggle-ai-basic="1"
                    class="flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${UI.aiBasicOnly
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 ring-1 ring-emerald-400/50'
                      : 'bg-slate-950/70 border-slate-700 text-slate-300 hover:border-emerald-400/60'}">
                    <span>${UI.aiBasicOnly ? '✅' : '⬜'}</span>
                    <span>🌱 僅使用基本版卡牌對戰（新手推薦）</span>
                  </button>
                  <span class="text-[11px] text-slate-400">${UI.aiBasicOnly ? 'AI 將只使用基本版卡組（我方未選自訂卡組時亦自動套用基本版）' : '目前為完整卡池（含基本版與擴展版）'}</span>
                </div>
              </div>
            ` : ''}

            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <div class="flex items-center justify-between mb-2">
                  <span class="text-sm font-bold text-amber-200">${UI.lobbyMode === 'HOTSEAT' ? '玩家一主陣營' : '我方出戰陣營'}</span>
                  ${activeSlot ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">已套用：${escapeHtml(activeSlot.name)}</span>` : activeRec ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">⭐ 推薦：${escapeHtml(activeRec.name)}</span>` : ''}
                </div>
                <div class="grid grid-cols-2 gap-2.5">${renderFactionCards(UI.p0Faction, 'p0')}</div>
                <div class="mt-3 p-2.5 rounded-xl bg-slate-900/75 ink-surface-soft border border-slate-800 space-y-2">
                  <div class="text-[11px] font-semibold text-amber-300/90">⭐ 官方推薦卡組（一鍵套用出戰）</div>
                  <div class="grid grid-cols-2 gap-1.5">
                    ${FACTION_LIST.map(fid => {
                      const rec = RECOMMENDED_DECKS[fid];
                      const rf = FACTIONS[fid];
                      const active = UI.selectedRecommendedFaction === fid && UI.selectedSavedSlot === null;
                      return `
                        <button type="button" data-lobby-select-rec="${fid}" class="p-2 rounded-lg border text-left transition ${active ? 'bg-amber-500/20 border-amber-400 ring-1 ring-amber-400/50' : 'bg-slate-950/75 border-slate-700 hover:border-amber-400/60'}">
                          <div class="flex items-center justify-between gap-1">
                            <span class="text-[10px] px-1.5 rounded border ${rf.badgeBg}">${rf.name}+${FACTIONS[rec.subFaction].name}</span>
                            ${active ? '<span class="text-[10px] text-amber-300 font-bold">✓</span>' : ''}
                          </div>
                          <div class="text-[11px] font-bold text-amber-100 truncate mt-1">${escapeHtml(rec.name)}</div>
                        </button>
                      `;
                    }).join('')}
                  </div>
                </div>
                <div class="mt-2.5 p-2.5 rounded-xl bg-slate-900/75 ink-surface-soft border border-slate-800 space-y-1.5">
                  <div class="text-[11px] font-semibold text-amber-300/90">💾 我的已儲存卡組（最多 ${MAX_SAVED_DECK_SLOTS} 組）</div>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    ${savedDeckSlots.map((slot, idx) => {
                      const active = UI.selectedSavedSlot === idx && slot;
                      if (!slot) {
                        return `<button type="button" data-action="open-deckbuilder-slot" data-slot-idx="${idx}" class="p-2 rounded-lg border border-dashed border-slate-700 bg-slate-950/50 hover:border-amber-400/50 text-left transition"><div class="text-[10px] text-slate-500">槽位 ${idx + 1}</div><div class="text-[11px] text-slate-400 mt-0.5">+ 前往組牌</div></button>`;
                      }
                      const sf = FACTIONS[slot.faction];
                      return `<button type="button" data-lobby-select-slot="${idx}" class="p-2 rounded-lg border text-left transition ${active ? 'bg-emerald-950/70 border-emerald-400 ring-1 ring-emerald-400/40' : 'bg-slate-950/80 border-slate-700 hover:border-amber-400/60'}"><div class="flex items-center justify-between gap-1"><span class="text-[10px] px-1 rounded border ${sf.badgeBg}">${sf.name}</span><span class="text-[10px] text-slate-400">槽${idx + 1}</span></div><div class="text-[11px] font-bold text-amber-100 truncate mt-1">${escapeHtml(slot.name)}</div></button>`;
                    }).join('')}
                  </div>
                </div>
              </div>

              ${UI.lobbyMode === 'ONLINE' ? `
                <div class="flex flex-col justify-between p-4 rounded-xl bg-slate-900/80 border border-emerald-500/35 space-y-4">
                  <div>
                    <div class="text-sm font-bold text-emerald-300 mb-1">🌐 好友房號連線（免伺服器）</div>
                    <p class="text-xs text-slate-400 leading-relaxed">先在左側選好你的出戰陣營，再選擇「建立房間」把房號或連結傳給好友，或輸入好友的房號直接加入。</p>
                  </div>
                  <div class="space-y-2.5">
                    <button type="button" data-action="online-host" class="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition">🏯 建立房間（我是房主）</button>
                    ${UI.onlineRole === 'HOST' && UI.onlineStatus === 'WAITING' ? `
                      <div class="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/50 space-y-2">
                        <div class="flex items-center justify-between">
                          <span class="text-xs text-emerald-200">房間已建立！等待好友加入…${UI.onlineBrokerName ? ` <span class="text-[10px] text-emerald-300/80">(${escapeHtml(UI.onlineBrokerName)})</span>` : ''}</span>
                          <span class="font-mono text-lg font-black tracking-widest text-amber-300">${escapeHtml(UI.onlineRoomCode)}</span>
                        </div>
                        <div class="flex gap-2">
                          <button type="button" data-action="copy-room-code" class="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-100 border border-slate-600">📋 複製房號</button>
                          <button type="button" data-action="copy-invite-link" class="flex-1 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-xs text-amber-200 border border-amber-400/50">🔗 複製邀請連結</button>
                        </div>
                      </div>
                    ` : ''}
                  </div>
                  <div class="pt-3 border-t border-slate-800 space-y-2">
                    <label class="block text-xs font-semibold text-slate-300">已有好友房號？直接加入：</label>
                    <div class="flex gap-2">
                      <input id="online-room-input" type="text" maxlength="6" inputmode="numeric" placeholder="輸入 4 位房號" value="${escapeHtml(UI.onlineInputCode)}" class="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-amber-200 font-mono text-sm tracking-widest focus:outline-none focus:border-emerald-400" />
                      <button type="button" data-action="online-join" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm">加入</button>
                    </div>
                  </div>
                  ${UI.onlineStatus === 'LOADING' || UI.onlineStatus === 'CONNECTING' ? `<div class="text-xs text-amber-300 font-medium">⏳ ${escapeHtml(UI.onlineHint || (UI.onlineStatus === 'LOADING' ? '正在載入連線模組並建立房間…' : `正在連線至房號 ${UI.onlineRoomCode}…`))}</div>` : ''}
                  ${UI.onlineError ? `<div class="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded-lg px-3 py-2">⚠️ ${escapeHtml(UI.onlineError)}</div>` : ''}
                </div>
              ` : `
                <div>
                  <div class="flex items-center justify-between mb-2">
                    <span class="text-sm font-bold text-rose-200">${UI.lobbyMode === 'AI' ? `敵軍 AI 主陣營（${curDiff.name}）` : '玩家二主陣營'}</span>
                    ${UI.lobbyMode === 'AI' ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-400/40">🎲 每次隨機合法牌組</span>` : ''}
                  </div>
                  <div class="grid grid-cols-2 gap-2.5">${renderFactionCards(UI.p1Faction, 'p1')}</div>
                </div>
              `}
            </div>

            <div class="pt-4 border-t border-slate-800 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2.5">
                <div class="flex flex-wrap items-center gap-2.5">
                  ${UI.lobbyMode === 'ONLINE' ? `
                    <span class="text-xs text-emerald-300/90 font-medium">🌐 請於右側建立或加入房間開始連線對戰</span>
                  ` : `
                    <button type="button" data-action="start-match" class="w-full sm:w-auto px-7 py-3 rounded-lg woodblock-btn-primary text-base transition">⚔️ 鳴鼓開戰</button>
                  `}
                  <button type="button" data-action="open-campaign" class="px-5 py-3 rounded-lg campaign-lobby-btn text-sm font-extrabold transition">🚩 北伐／討伐${(Campaign && Campaign.load()) ? '（續戰）' : ' v4.0'}</button>
                  <button type="button" data-action="open-shop" class="px-4 py-3 rounded-lg shop-lobby-btn text-sm font-bold transition">🏯 藏寶閣 (🪙${walletCoins})</button>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <button type="button" data-action="open-profile" class="px-3.5 py-2.5 rounded-lg profile-lobby-btn text-xs sm:text-sm font-bold transition">🏆 成就藏館${Profile ? ` (${Profile.getUnlockedCount()}/${Profile.ACHIEVEMENTS.length})` : ''}</button>
                  <button type="button" data-action="toggle-theme" class="px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-500/50 text-amber-200 text-xs sm:text-sm font-semibold transition">${UI.theme === 'dark' ? '🌙 深墨夜戰' : '☀️ 宣紙水墨'}</button>
                  <button type="button" data-action="toggle-mute" class="px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs sm:text-sm font-semibold transition">${Sound.muted ? '🔇 靜音' : '🔊 音效'}</button>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/70">
                <button type="button" data-action="open-deckbuilder" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-semibold transition">🃏 組牌工坊</button>
                <button type="button" data-action="open-compendium" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-semibold transition">📚 卡牌圖鑑</button>
                <button type="button" data-action="start-tutorial" class="px-3 py-1.5 rounded-lg bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-500/55 text-emerald-100 text-xs font-semibold transition">🧭 互動新手教學</button>
                <button type="button" data-action="open-guide" class="px-3 py-1.5 rounded-lg bg-indigo-950/90 hover:bg-indigo-900 border border-indigo-500/50 text-indigo-100 text-xs font-semibold transition">🎓 規則教學與 FAQ</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderDeckBuilder() {
    const fid = UI.dbFaction;
    const subFid = UI.dbSubFaction && UI.dbSubFaction !== fid ? UI.dbSubFaction : null;
    const counts = {};
    for (const id of UI.dbCards) counts[id] = (counts[id] || 0) + 1;
    const validation = validateDeck(fid, UI.dbCards, subFid);

    const pool = Object.values(CARD_DB)
      .filter(c => !c.token && (
        c.faction === fid ||
        c.faction === 'NEU' ||
        (subFid && c.faction === subFid && c.cost <= SUB_FACTION_MAX_COST)
      ))
      .sort((a, b) => {
        const rank = f => (f === fid ? 0 : (f === subFid ? 1 : 2));
        return rank(a.faction) - rank(b.faction) || a.cost - b.cost;
      });

    const deckSummaryItems = Object.entries(counts)
      .map(([id, cnt]) => ({ card: CARD_DB[id], cnt }))
      .filter(x => x.card)
      .sort((a, b) => a.card.cost - b.card.cost || a.card.name.localeCompare(b.card.name, 'zh-Hant'));
    const curSlotObj = savedDeckSlots[UI.dbSlotIdx];
    const displayDeckName = UI.dbDeckName || (curSlotObj ? curSlotObj.name : `${FACTIONS[fid].name}自訂 ${UI.dbSlotIdx + 1}`);

    return `
      <div class="flex-1 flex flex-col p-4 max-w-7xl w-full mx-auto gap-4">
        <div class="flex flex-wrap items-center justify-between gap-3 bg-[#151a25] gold-border rounded-xl px-4 py-3">
          <div class="flex items-center gap-3 flex-wrap">
            <button type="button" data-action="back-lobby" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm text-slate-200">← 返回大廳</button>
            <h2 class="font-serif-tc text-xl font-bold text-amber-300">組牌工坊</h2>
            <div class="flex gap-1.5">
              ${FACTION_LIST.map(f => `
                <button type="button" data-db-faction="${f}" class="px-3 py-1 rounded-lg text-xs font-bold border ${fid === f ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-slate-900 text-slate-300 border-slate-700'}">${FACTIONS[f].name}</button>
              `).join('')}
            </div>
          </div>
          <div class="flex items-center gap-2.5 flex-wrap">
            <span class="text-sm font-bold ${UI.dbCards.length === DECK_SIZE ? 'text-emerald-400' : 'text-amber-300'}">牌庫數量：${UI.dbCards.length} / ${DECK_SIZE}</span>
            <button type="button" data-action="db-load-rec" class="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-xs text-amber-200 border border-amber-400/60 font-bold">⭐ 套用推薦牌組</button>
            <button type="button" data-action="db-reset" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-600">重置為預組</button>
            <button type="button" data-action="db-clear" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-xs text-slate-200 border border-slate-600">清空</button>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 bg-[#151a25]/70 border border-slate-800 rounded-xl px-4 py-2 text-xs">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-slate-400 font-semibold">副陣營（最多 ${MAX_SUB_FACTION_CARDS} 張，限 ≤${SUB_FACTION_MAX_COST} 費）：</span>
            <button type="button" data-db-subfaction="" class="px-2.5 py-1 rounded-lg border font-bold ${!subFid ? 'bg-slate-200 text-slate-950 border-white' : 'bg-slate-900 text-slate-400 border-slate-700'}">無</button>
            ${FACTION_LIST.filter(f => f !== fid).map(f => `
              <button type="button" data-db-subfaction="${f}" class="px-2.5 py-1 rounded-lg border font-bold ${subFid === f ? 'bg-indigo-500 text-white border-indigo-300' : 'bg-slate-900 text-slate-300 border-slate-700'}">${FACTIONS[f].name}</button>
            `).join('')}
          </div>
          <span class="font-bold ${validation.subCount > MAX_SUB_FACTION_CARDS ? 'text-rose-400' : 'text-indigo-300'}">副陣營已選：${validation.subCount} / ${MAX_SUB_FACTION_CARDS}</span>
        </div>

        <div class="flex flex-col lg:flex-row gap-4 items-start pb-6">
          <div class="flex-1 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 w-full">
            ${pool.map(c => {
              const cnt = counts[c.id] || 0;
              const f = FACTIONS[c.faction];
              return `
                <div class="p-3 rounded-xl bg-[#151b26] border ${cnt > 0 ? 'border-amber-500/50' : 'border-slate-800'} flex flex-col justify-between gap-2">
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2 min-w-0">
                        <span class="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-sm shrink-0">${c.icon}</span>
                        <span class="font-bold text-slate-100 truncate">${escapeHtml(c.name)}</span>
                        <span class="text-[10px] px-1.5 py-0.5 rounded border ${f.badgeBg}">${f.name}</span>
                      </div>
                      <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold shrink-0">${c.cost} 糧</span>
                    </div>
                    <div class="flex items-center gap-2 mt-1.5 text-xs">
                      <span class="text-slate-400">${c.type === 'GENERAL' ? `⚔️${c.atk} ❤️${c.hp}${c.armor ? ` 🛡️${c.armor}` : ''}` : '📜 謀略牌'}</span>
                      <div class="flex gap-1">${c.campaignModLabel ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/25 text-amber-200 border border-amber-400/70">⚒️ ${escapeHtml(c.campaignModLabel)}</span>` : ''}${(c.keywords || []).map(keywordBadgeHtml).join('')}</div>
                    </div>
                    <p class="text-xs text-slate-300 mt-1.5 leading-snug">${escapeHtml(c.text)}</p>
                  </div>
                  <div class="flex items-center justify-between pt-2 border-t border-slate-800/80">
                    <span class="text-xs font-semibold ${cnt === MAX_COPIES ? 'text-amber-300' : 'text-slate-400'}">已攜帶：${cnt} / ${MAX_COPIES}</span>
                    <div class="flex items-center gap-1.5">
                      <button type="button" data-db-remove="${c.id}" class="w-7 h-7 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-200 font-bold disabled:opacity-30" ${cnt === 0 ? 'disabled' : ''}>−</button>
                      <button type="button" data-db-add="${c.id}" class="w-7 h-7 rounded-lg bg-slate-800 hover:bg-emerald-800/80 text-slate-200 font-bold disabled:opacity-30" ${cnt >= MAX_COPIES || UI.dbCards.length >= DECK_SIZE ? 'disabled' : ''}>+</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <aside class="w-full lg:w-80 shrink-0 lg:sticky lg:top-4 space-y-3">
            <div class="bg-[#141a26] gold-border rounded-xl p-3.5 space-y-2.5">
              <div class="flex items-center justify-between">
                <h3 class="font-serif-tc text-sm font-bold text-amber-300">💾 已儲存卡組（${MAX_SAVED_DECK_SLOTS} 槽位）</h3>
                <span class="text-[10px] text-slate-400">點擊切換／載入</span>
              </div>
              <div class="space-y-1.5">
                ${savedDeckSlots.map((slot, idx) => {
                  const isSelected = UI.dbSlotIdx === idx;
                  const sf = slot ? FACTIONS[slot.faction] : null;
                  return `
                    <div class="p-2 rounded-lg border transition flex items-center justify-between gap-2 ${isSelected ? 'bg-indigo-950/60 border-indigo-400' : 'bg-slate-900/80 border-slate-700/80'}">
                      <button type="button" data-db-select-slot="${idx}" class="flex-1 text-left min-w-0">
                        <div class="flex items-center gap-1.5">
                          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">槽 ${idx + 1}</span>
                          ${slot ? `<span class="text-[10px] px-1.5 py-0.5 rounded border ${sf.badgeBg}">${sf.name}${slot.subFaction ? '+' + FACTIONS[slot.subFaction].name : ''}</span>` : ''}
                          <span class="text-xs font-bold text-amber-100 truncate">${slot ? escapeHtml(slot.name) : '空槽位'}</span>
                        </div>
                      </button>
                      ${slot ? `<button type="button" data-db-delete-slot="${idx}" class="text-[11px] px-1.5 py-0.5 rounded bg-slate-800 hover:bg-rose-900/80 text-slate-400 hover:text-rose-200" title="刪除槽位">✕</button>` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
              <div class="pt-2 border-t border-slate-800 space-y-2">
                <input id="db-deck-name-input" type="text" maxlength="20" placeholder="輸入卡組名稱（如：蜀漢快攻）" value="${escapeHtml(displayDeckName)}"
                  class="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-amber-100 focus:outline-none focus:border-amber-400" />
                <button type="button" data-action="db-save-slot" class="w-full py-2 rounded-lg text-xs font-extrabold transition ${validation.valid ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950' : 'bg-slate-700 text-slate-400 cursor-not-allowed'}" ${validation.valid ? '' : 'disabled'}>
                  💾 儲存至槽位 ${UI.dbSlotIdx + 1}（${UI.dbCards.length}/${DECK_SIZE}）
                </button>
              </div>
            </div>

            <div class="bg-[#141a26] border border-slate-700/80 rounded-xl p-3.5 flex flex-col max-h-[58vh]">
              <div class="flex items-center justify-between pb-2 border-b border-slate-800">
                <h3 class="font-serif-tc text-sm font-bold text-amber-200">📋 目前卡組概括</h3>
                <span class="text-xs font-bold ${UI.dbCards.length === DECK_SIZE ? 'text-emerald-400' : 'text-amber-300'}">${UI.dbCards.length} / ${DECK_SIZE}</span>
              </div>
              <div class="overflow-y-auto mt-2 space-y-1 pr-1 flex-1">
                ${deckSummaryItems.length === 0
                  ? `<div class="text-xs text-slate-500 text-center py-6">尚未加入任何卡牌</div>`
                  : deckSummaryItems.map(({ card, cnt }) => {
                      const f = FACTIONS[card.faction] || FACTIONS.NEU;
                      return `
                        <button type="button" data-db-remove="${card.id}" title="點擊移出 1 張"
                          class="w-full px-2 py-1.5 rounded-lg bg-slate-900/90 hover:bg-rose-950/60 border border-slate-800 hover:border-rose-500/40 flex items-center justify-between gap-2 text-xs transition">
                          <div class="flex items-center gap-1.5 min-w-0">
                            <span class="w-5 h-5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black flex items-center justify-center shrink-0">${card.cost}</span>
                            <span class="text-slate-100 font-semibold truncate">${escapeHtml(card.name)}</span>
                          </div>
                          <div class="flex items-center gap-1.5 shrink-0">
                            <span class="text-[10px] px-1.5 py-0.5 rounded border ${f.badgeBg}">${f.name}</span>
                            ${cnt > 1 ? `<span class="text-[11px] font-extrabold text-amber-300">×${cnt}</span>` : ''}
                          </div>
                        </button>
                      `;
                    }).join('')}
              </div>
            </div>
          </aside>
        </div>
      </div>
    `;
  }

  function renderProfileGallery() {
    if (!Profile) return '<div class="p-8 text-center text-slate-300">個人檔案模組未載入</div>';
    const prof = Profile.load();
    const unlockedCount = Profile.getUnlockedCount();
    const totalCount = Profile.ACHIEVEMENTS.length;
    const winRate = prof.lifetime.totalMatches > 0
      ? Math.round((prof.lifetime.totalWins / prof.lifetime.totalMatches) * 100)
      : 0;
    const categories = ['勢力精通', '極限操作', '北伐制霸', '累積里程'];

    const achTabHtml = categories.map(cat => {
      const list = Profile.ACHIEVEMENTS.filter(a => a.category === cat);
      return `
        <div class="space-y-2.5">
          <h3 class="ach-section-title font-serif-tc text-base font-bold text-amber-300 border-b border-amber-500/25 pb-1">${cat}</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            ${list.map(a => {
              const unlocked = Boolean(prof.achievements[a.id]);
              const val = Math.min(a.target, a.getVal(prof));
              const pct = Math.round((val / a.target) * 100);
              return `
                <div class="p-3 rounded-xl border ${unlocked ? 'ach-card-unlocked bg-amber-950/35 border-amber-400/60' : 'ach-card-locked bg-slate-900/75 border-slate-700/80'}">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <div class="ach-card-title font-bold text-sm ${unlocked ? 'text-amber-200' : 'text-slate-200'}">${unlocked ? '🏅 ' : '🔒 '}${escapeHtml(a.name)}</div>
                      <div class="ach-card-desc text-xs text-slate-400 mt-0.5">${escapeHtml(a.desc)}</div>
                    </div>
                    <span class="shrink-0 text-[11px] px-2 py-0.5 rounded-full border ${unlocked ? 'ach-badge-unlocked bg-emerald-900/80 border-emerald-400/60 text-emerald-200 font-bold' : 'ach-badge-locked bg-slate-800 border-slate-600 text-slate-400'}">${unlocked ? '已達成' : `${val}/${a.target}`}</span>
                  </div>
                  <div class="ach-progress-track mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div class="h-full ${unlocked ? 'bg-amber-500' : 'bg-indigo-500'}" style="width:${pct}%"></div>
                  </div>
                  <div class="ach-reward-text mt-1.5 text-[11px] text-amber-300/90">獎勵：${escapeHtml(a.rewardLabel)}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');

    const renderCosmeticCard = ({ item, unlocked, equipped, equipAttr, previewHtml, lockText, btnCls }) => `
      <div class="p-3 rounded-xl border ${equipped ? 'cosmetic-card-equipped border-amber-400 bg-amber-950/35 ring-1 ring-amber-400/40' : 'cosmetic-card-locked border-slate-700 bg-slate-900/75'} flex gap-3 items-center">
        ${previewHtml}
        <div class="min-w-0 flex-1">
          <div class="ach-card-title font-bold text-sm text-amber-100 truncate">${escapeHtml(item.name)}</div>
          <div class="ach-card-desc text-[11px] text-slate-400 leading-snug mt-0.5">${escapeHtml(item.desc)}</div>
          <div class="mt-2">
            ${equipped
              ? '<span class="ach-equipped-label text-[11px] font-bold text-emerald-300">✓ 裝備中</span>'
              : unlocked
                ? `<button type="button" ${equipAttr}="${item.id}" class="px-2.5 py-1 rounded-lg ${btnCls}">裝備</button>`
                : `<span class="ach-lock-hint text-[10px] text-slate-500">🔒 ${escapeHtml(lockText)}</span>`}
          </div>
        </div>
      </div>
    `;

    const cosmeticsTabHtml = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="space-y-3">
          <h3 class="ach-section-title font-serif-tc text-base font-bold text-amber-300 border-b border-amber-500/25 pb-1">🎴 水墨卡背（點擊裝備）</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${Profile.CARD_BACKS.map(cb => renderCosmeticCard({
              item: cb,
              unlocked: prof.cosmetics.unlockedCardBacks.includes(cb.id),
              equipped: prof.cosmetics.equippedCardBack === cb.id,
              equipAttr: 'data-equip-cardback',
              previewHtml: `<div class="w-12 h-16 rounded-lg border shrink-0 ${cb.previewClass}"></div>`,
              lockText: cb.unlockText,
              btnCls: 'bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold'
            })).join('')}
          </div>
        </div>

        <div class="space-y-3">
          <h3 class="ach-section-title font-serif-tc text-base font-bold text-amber-300 border-b border-amber-500/25 pb-1">🖼️ 武將邊框（點擊裝備）</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${Profile.UNIT_FRAMES.map(uf => renderCosmeticCard({
              item: uf,
              unlocked: prof.cosmetics.unlockedFrames.includes(uf.id),
              equipped: prof.cosmetics.equippedFrame === uf.id,
              equipAttr: 'data-equip-frame',
              previewHtml: `<div class="w-12 h-16 rounded-lg border-2 bg-slate-800/90 shrink-0 flex items-center justify-center text-lg ${uf.previewClass}">⚔️</div>`,
              lockText: uf.unlockText,
              btnCls: 'bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold'
            })).join('')}
          </div>
        </div>

        <div class="space-y-3 lg:col-span-2">
          <h3 class="ach-section-title font-serif-tc text-base font-bold text-amber-300 border-b border-amber-500/25 pb-1">🗺️ 戰場桌布（點擊裝備・可於藏寶閣購入）</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            ${BOARD_SKIN_CATALOG.map(bs => renderCosmeticCard({
              item: bs,
              unlocked: (prof.cosmetics.unlockedBoardSkins || ['default']).includes(bs.id),
              equipped: (prof.cosmetics.equippedBoardSkin || 'default') === bs.id,
              equipAttr: 'data-equip-boardskin',
              previewHtml: `<div class="w-12 h-16 rounded-lg border shrink-0 ${bs.previewClass}"></div>`,
              lockText: '於「藏寶閣」以銅錢解鎖',
              btnCls: 'woodblock-btn-primary text-xs'
            })).join('')}
          </div>
        </div>
      </div>
    `;

    return `
      <div class="profile-gallery-root min-h-screen p-4 sm:p-6 flex justify-center">
        <div class="w-full max-w-5xl bg-[#131822]/94 ink-surface gold-border rounded-2xl shadow-2xl overflow-hidden">
          <div class="px-5 py-4 border-b border-amber-500/25 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-serif-tc text-2xl font-black text-amber-300">🏆 成就圖鑑與外觀藏館</h2>
              <p class="text-xs text-slate-400 mt-0.5">每場對戰自動累積永久戰績，解鎖限定水墨卡背與武將邊框（localStorage 本地存檔）</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button type="button" data-action="export-profile" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs text-slate-200 font-semibold">📤 匯出存檔</button>
              <button type="button" data-action="import-profile" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs text-slate-200 font-semibold">📥 匯入存檔</button>
              <button type="button" data-action="back-lobby" class="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold">← 返回大廳</button>
            </div>
          </div>

          <div class="p-5 space-y-5">
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
              <div class="ach-stat-box p-2.5 rounded-xl bg-slate-900/80 border border-slate-700/80">
                <div class="ach-card-desc text-[11px] text-slate-400">總對戰／勝率</div>
                <div class="text-base font-extrabold text-amber-200 mt-0.5">${prof.lifetime.totalMatches} 場（${winRate}%）</div>
              </div>
              <div class="ach-stat-box p-2.5 rounded-xl bg-slate-900/80 border border-slate-700/80">
                <div class="ach-card-desc text-[11px] text-slate-400">四勢力勝場</div>
                <div class="ach-card-title text-xs font-bold text-slate-200 mt-1">蜀${prof.factionWins.SHU} 魏${prof.factionWins.WEI} 吳${prof.factionWins.WU} 群${prof.factionWins.QUN}</div>
              </div>
              <div class="ach-stat-box p-2.5 rounded-xl bg-slate-900/80 border border-slate-700/80">
                <div class="ach-card-desc text-[11px] text-slate-400">單回合最高傷害</div>
                <div class="text-base font-extrabold text-rose-300 mt-0.5">${prof.lifetime.maxTurnDamageEver || 0}</div>
              </div>
              <div class="ach-stat-box p-2.5 rounded-xl bg-slate-900/80 border border-slate-700/80">
                <div class="ach-card-desc text-[11px] text-slate-400">成就進度</div>
                <div class="text-base font-extrabold text-emerald-300 mt-0.5">${unlockedCount} / ${totalCount}</div>
              </div>
              <div class="ach-stat-box p-2.5 rounded-xl bg-slate-900/80 border border-slate-700/80">
                <div class="ach-card-desc text-[11px] text-slate-400">稱號印記</div>
                <div class="text-sm font-extrabold text-amber-300 mt-0.5">${escapeHtml(prof.cosmetics.equippedTitle || '尚未解鎖')}</div>
              </div>
            </div>

            <div class="flex gap-2 border-b border-slate-800 pb-2">
              <button type="button" data-profile-tab="ACHIEVEMENTS" class="px-4 py-2 rounded-xl text-sm font-bold transition ${UI.profileTab === 'ACHIEVEMENTS' ? 'bg-amber-500 text-slate-950' : 'ach-tab-inactive bg-slate-800 text-slate-300 hover:bg-slate-700'}">🏅 成就圖鑑 (${unlockedCount}/${totalCount})</button>
              <button type="button" data-profile-tab="COSMETICS" class="px-4 py-2 rounded-xl text-sm font-bold transition ${UI.profileTab === 'COSMETICS' ? 'bg-amber-500 text-slate-950' : 'ach-tab-inactive bg-slate-800 text-slate-300 hover:bg-slate-700'}">🎨 外觀藏館</button>
            </div>

            ${UI.profileTab === 'COSMETICS' ? cosmeticsTabHtml : achTabHtml}
          </div>
        </div>
      </div>
    `;
  }

  function renderCampaignSetupScreen() {
    const packs = Campaign.STARTER_PACK_DEFS[UI.campaignSetupFaction] || [];
    const activePackId = UI.campaignSetupPackId && packs.some(p => p.id === UI.campaignSetupPackId)
      ? UI.campaignSetupPackId
      : (packs[0] ? packs[0].id : null);

    return `
      <div class="min-h-screen p-4 sm:p-6 flex justify-center">
        <div class="w-full max-w-4xl woodblock-panel rounded-2xl overflow-hidden">
          <div class="px-5 py-4 border-b border-amber-500/30 flex items-center justify-between gap-3">
            <div>
              <div class="woodblock-seal mb-1">v4.0 ROGUELIKE</div>
              <h2 class="font-serif-tc text-2xl font-black text-amber-300">🚩 北伐／討伐・出征點將台</h2>
              <p class="text-xs text-slate-400 mt-0.5">雙岔行軍抉擇・12+6 主題軍包開局・O(1) 軍印快取與行腳商補給</p>
            </div>
            <button type="button" data-action="back-lobby" class="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs text-slate-200 font-bold">← 返回大廳</button>
          </div>

          <div class="p-5 space-y-5">
            <div>
              <div class="text-xs font-bold text-amber-300 mb-2">一、選擇征戰路線</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button type="button" data-campaign-mode="CRUSADE" class="p-3.5 rounded-xl text-left transition ${UI.campaignSetupMode === 'CRUSADE' ? 'woodblock-card-active' : 'woodblock-card'}">
                  <div class="font-bold text-sm text-amber-200">⚔️ 討伐模式（5 層・標準）</div>
                  <div class="text-xs text-slate-400 mt-1">約 15–20 分鐘・內建 2 次合法「軍令重整」容錯・通關加碼 +40 銅錢</div>
                </button>
                <button type="button" data-campaign-mode="EXPEDITION" class="p-3.5 rounded-xl text-left transition ${UI.campaignSetupMode === 'EXPEDITION' ? 'woodblock-card-active' : 'woodblock-card'}">
                  <div class="font-bold text-sm text-amber-200">🔥 北伐模式（7 層・完整）</div>
                  <div class="text-xs text-slate-400 mt-1">約 25–35 分鐘・內建 1 次「軍令重整」・直面終極呂布・通關加碼 +80 銅錢</div>
                </button>
              </div>
            </div>

            <div>
              <div class="text-xs font-bold text-amber-300 mb-2">二、選擇出征勢力</div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                ${FACTION_LIST.map(fid => {
                  const f = FACTIONS[fid];
                  return `
                    <button type="button" data-campaign-faction="${fid}" class="p-3 rounded-xl text-center transition ${UI.campaignSetupFaction === fid ? 'woodblock-card-active' : 'woodblock-card'}">
                      <div class="text-lg font-serif-tc font-black text-amber-200">${f ? f.name : fid}</div>
                      <div class="text-[11px] text-slate-400 mt-0.5">18 張精簡初始軍容</div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div>
              <div class="text-xs font-bold text-amber-300 mb-2">三、開局三選一主題軍包（12 骨幹＋6 主題牌）</div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                ${packs.map(p => `
                  <button type="button" data-campaign-pack="${p.id}" class="p-3 rounded-xl text-left transition ${activePackId === p.id ? 'woodblock-card-active' : 'woodblock-card'}">
                    <div class="font-bold text-sm text-amber-100">${escapeHtml(p.name)}</div>
                    <div class="text-xs text-slate-400 mt-1 leading-snug">${escapeHtml(p.desc)}</div>
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="pt-3 border-t border-slate-700/70 flex justify-end">
              <button type="button" data-action="campaign-start-run" class="px-7 py-3 rounded-xl woodblock-btn-primary text-sm">🚩 誓師出征</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderCampaignRunBody(run, route, nextBoss) {
    if (run.phase === 'FINISHED' && run.result) {
      const res = run.result;
      return `
        <div class="p-5 woodblock-card rounded-xl text-center space-y-4">
          <div class="text-3xl">${res.victory ? '🏆' : '📜'}</div>
          <h3 class="font-serif-tc text-2xl font-black text-amber-300">${escapeHtml(res.reason)}</h3>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div class="p-2.5 rounded-lg campaign-inset-box">
              <div class="text-[11px] text-slate-400">通關層數</div>
              <div class="text-lg font-extrabold text-amber-200">${res.clearedStages} / ${route.length}</div>
            </div>
            <div class="p-2.5 rounded-lg campaign-inset-box">
              <div class="text-[11px] text-slate-400">層數遞增銅錢</div>
              <div class="text-lg font-extrabold text-amber-200">+${res.stageCoins}</div>
            </div>
            <div class="p-2.5 rounded-lg campaign-inset-box">
              <div class="text-[11px] text-slate-400">通關＋餘資折算</div>
              <div class="text-lg font-extrabold text-emerald-300">+${res.clearBonus + res.leftoverBonus}</div>
            </div>
            <div class="p-2.5 rounded-lg campaign-chip">
              <div class="text-[11px] text-amber-300">總計獲得銅錢</div>
              <div class="text-lg font-extrabold text-amber-300">🪙 ${res.totalCoins}</div>
            </div>
          </div>
          <div class="flex justify-center gap-3 pt-2">
            <button type="button" data-action="campaign-abandon" class="px-6 py-2.5 rounded-xl woodblock-btn-primary text-sm">再啟新征程</button>
            <button type="button" data-action="back-lobby" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-sm font-bold">返回大廳</button>
          </div>
        </div>
      `;
    }

    if (run.phase === 'REWARD') {
      return `
        <div class="space-y-3">
          <h3 class="font-serif-tc text-lg font-bold text-amber-300">🎁 戰後軍功：三選一強化鍛造卡</h3>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            ${(run.pendingRewards || []).map((item, idx) => {
              const card = CARD_DB[item.cardId];
              return `
                <button type="button" data-campaign-reward="${idx}" class="p-3.5 rounded-xl woodblock-card hover:border-amber-400 text-left transition space-y-1.5">
                  <div class="flex items-center justify-between">
                    <span class="font-bold text-sm text-amber-100">${card ? `${card.icon || ''} ${escapeHtml(card.name)}` : escapeHtml(item.cardId)}</span>
                    <span class="text-xs px-2 py-0.5 rounded campaign-chip font-bold">${card ? card.cost : '?'} 費</span>
                  </div>
                  <div class="woodblock-seal">鍛造：${escapeHtml(item.modLabel)}</div>
                  <div class="text-xs text-amber-200/90">${escapeHtml(item.modDesc)}</div>
                  <div class="text-[11px] text-slate-400 leading-snug">${card ? escapeHtml(card.text) : ''}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="flex justify-end">
            <button type="button" data-campaign-reward="-1" class="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs text-slate-200 font-bold">跳過選卡（回復 8 點國力）</button>
          </div>
        </div>
      `;
    }

    if (run.phase === 'FORK') {
      return `
        <div class="space-y-3">
          <h3 class="font-serif-tc text-lg font-bold text-amber-300">🧭 雙岔行軍抉擇（請擇一前進）</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            ${(run.pendingForks || []).map(f => `
              <button type="button" data-campaign-fork="${f.id}" class="p-4 rounded-xl woodblock-card hover:border-amber-400 text-left transition space-y-2">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-base text-amber-200">${escapeHtml(f.title)}</span>
                  <span class="woodblock-seal">${escapeHtml(f.tag)}</span>
                </div>
                <p class="text-xs text-slate-300 leading-relaxed">${escapeHtml(f.desc)}</p>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    if (run.phase === 'SHOP' && run.shop) {
      const rmCost = Campaign.getRemoveCardCost(run);
      const rfCost = Campaign.getShopRefreshCost(run);
      const canRemove = !run.shop.removedThisVisit && run.deck.length > Campaign.MIN_DECK_SIZE_FOR_REMOVAL && run.gold >= rmCost;
      return `
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-serif-tc text-lg font-bold text-amber-300">🏮 軍需行腳商隊（軍資：🪙 ${run.gold}）</h3>
            <button type="button" data-action="campaign-leave-shop" class="px-4 py-1.5 rounded-lg woodblock-btn-primary text-xs">離開商隊 → 前往備戰</button>
          </div>

          <div>
            <div class="text-xs font-bold text-slate-300 mb-2">募兵與謀略貨架</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              ${[...run.shop.generals, ...run.shop.tactics].map(item => {
                const c = CARD_DB[item.cardId];
                return `
                  <div class="p-3 rounded-xl woodblock-card flex flex-col justify-between gap-2">
                    <div>
                      <div class="flex items-center justify-between gap-1">
                        <span class="font-bold text-sm text-amber-100">${c ? `${c.icon || ''} ${escapeHtml(c.name)}` : escapeHtml(item.cardId)}</span>
                        ${item.discounted ? '<span class="woodblock-seal">急售5折</span>' : ''}
                      </div>
                      <div class="text-[11px] text-slate-400 mt-1">${c ? escapeHtml(c.text) : ''}</div>
                    </div>
                    <button type="button" data-shop-buy-card="${item.uid}" ${item.sold || run.gold < item.price ? 'disabled' : ''} class="w-full py-1.5 rounded-lg text-xs font-bold ${item.sold ? 'bg-slate-800 text-slate-500' : run.gold >= item.price ? 'woodblock-btn-primary' : 'bg-slate-800 text-slate-500'}">
                      ${item.sold ? '已售罄' : `🪙 ${item.price} 招募`}
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div>
            <div class="text-xs font-bold text-slate-300 mb-2">軍印專櫃（最多持有 5 枚）</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${(run.shop.relics || []).map(item => {
                const r = Campaign.RELICS.find(x => x.id === item.relicId);
                return `
                  <div class="p-3 rounded-xl woodblock-card flex items-center justify-between gap-3">
                    <div>
                      <div class="font-bold text-sm text-amber-200">🏺 ${r ? escapeHtml(r.name) : escapeHtml(item.relicId)}</div>
                      <div class="text-[11px] text-slate-400 mt-0.5">${r ? escapeHtml(r.desc) : ''}</div>
                    </div>
                    <button type="button" data-shop-buy-relic="${item.relicId}" ${item.sold || run.gold < item.price || run.relics.length >= Campaign.MAX_RELICS ? 'disabled' : ''} class="shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold ${item.sold ? 'bg-slate-800 text-slate-500' : run.gold >= item.price ? 'woodblock-btn-primary' : 'bg-slate-800 text-slate-500'}">
                      ${item.sold ? '已購' : `🪙 ${item.price}`}
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-700/70">
            <button type="button" data-action="campaign-shop-heal" ${run.shop.healedThisVisit || run.hp >= run.maxHp || run.gold < 30 ? 'disabled' : ''} class="p-2.5 rounded-xl woodblock-card text-xs font-bold text-emerald-300 disabled:opacity-45">
              🩺 軍糧醫官（回 45% 血・🪙 30）
            </button>
            <button type="button" data-action="campaign-shop-refresh" ${run.gold < rfCost ? 'disabled' : ''} class="p-2.5 rounded-xl woodblock-card text-xs font-bold text-amber-200 disabled:opacity-45">
              🔄 更替貨單（🪙 ${rfCost}）
            </button>
            <button type="button" data-action="campaign-shop-toggle-remove" ${!canRemove ? 'disabled' : ''} class="p-2.5 rounded-xl woodblock-card text-xs font-bold text-rose-300 disabled:opacity-45">
              ✂️ 整軍裁員（🪙 ${rmCost}・下限 ${Campaign.MIN_DECK_SIZE_FOR_REMOVAL} 張）
            </button>
          </div>

          ${UI.campaignRemovingCard ? `
            <div class="p-3 rounded-xl campaign-inset-box border-rose-500/60 space-y-2">
              <div class="text-xs font-bold text-rose-300">點擊欲移除的牌（目前 ${run.deck.length} 張，最低保留 ${Campaign.MIN_DECK_SIZE_FOR_REMOVAL} 張）：</div>
              <div class="flex flex-wrap gap-1.5">
                ${run.deck.map((entry, idx) => {
                  const c = CARD_DB[entry.cardId];
                  return `<button type="button" data-shop-remove-idx="${idx}" class="px-2 py-1 rounded bg-slate-800 hover:bg-rose-900 border border-slate-600 text-xs text-slate-200">${c ? `${escapeHtml(c.name)}(${c.cost})` : escapeHtml(entry.cardId)}</button>`;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }

    return `
      <div class="space-y-4">
        ${run.lastNotice ? `<div class="p-2.5 rounded-lg campaign-chip text-xs font-semibold">📣 ${escapeHtml(run.lastNotice)}</div>` : ''}
        ${nextBoss ? `
          <div class="p-4 rounded-xl woodblock-card-active space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="woodblock-seal">下一關軍情預覽・第 ${run.stageIdx + 1}/${route.length} 層</span>
                <h3 class="font-serif-tc text-xl font-black text-amber-200 mt-1">${escapeHtml(nextBoss.name)}</h3>
              </div>
              <div class="text-right text-xs text-slate-300">
                <div>主題：<b>${escapeHtml(nextBoss.theme)}</b></div>
                <div>國力：<b>${nextBoss.hp + (run.eliteBoostNext ? 4 : 0)}</b>・AI：<b>${escapeHtml(nextBoss.aiDifficulty.toUpperCase())}</b></div>
              </div>
            </div>
            <div class="p-2.5 rounded-lg campaign-inset-box text-xs">
              <b>Boss 天命【${escapeHtml(nextBoss.passiveName)}】：</b>${escapeHtml(nextBoss.passiveDesc)}
            </div>
            <div class="pt-2 flex justify-end">
              <button type="button" data-action="campaign-enter-battle" class="px-7 py-2.5 rounded-xl woodblock-btn-primary text-sm">⚔️ 鳴鼓進軍（開戰）</button>
            </div>
          </div>
        ` : ''}

        <div class="flex overflow-x-auto no-scrollbar pb-1 sm:grid sm:grid-cols-7 gap-2">
          ${route.map((st, idx) => {
            const status = idx < run.stageIdx ? '已破' : idx === run.stageIdx ? '當前' : '待戰';
            const cls = idx === run.stageIdx ? 'woodblock-card-active' : 'woodblock-card opacity-75';
            return `
              <div class="min-w-[92px] sm:min-w-0 shrink-0 p-2 rounded-lg text-center ${cls}">
                <div class="text-[10px] text-slate-400">第 ${idx + 1} 層・${status}</div>
                <div class="text-xs font-bold text-amber-200 truncate mt-0.5">${escapeHtml(st.name.split('・').pop())}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderCampaignScreen() {
    if (!Campaign) return '<div class="p-8 text-center text-slate-300">北伐模組尚未載入</div>';
    const run = UI.campaignRun;
    if (!run) return renderCampaignSetupScreen();

    const route = Campaign.getStageRoute(run.mode);
    const nextBoss = Campaign.getNextBossPreview(run);
    const relicHtml = run.relics.length
      ? run.relics.map(rid => {
          const r = Campaign.RELICS.find(x => x.id === rid);
          return r ? `<span class="px-2 py-1 rounded campaign-chip text-xs font-bold" title="${escapeHtml(r.desc)}">🏺 ${escapeHtml(r.name)}</span>` : '';
        }).join('')
      : '<span class="text-xs text-slate-500">尚未獲得軍印（上限 5 枚）</span>';

    return `
      <div class="min-h-screen p-4 sm:p-6 flex justify-center">
        <div class="w-full max-w-5xl woodblock-panel rounded-2xl overflow-hidden">
          <div class="px-5 py-4 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-serif-tc text-xl sm:text-2xl font-black text-amber-300">🚩 ${run.mode === 'CRUSADE' ? '討伐模式（5 層）' : '北伐模式（7 層）'}</h2>
              <div class="flex flex-wrap items-center gap-3 text-xs text-slate-300 mt-1">
                <span>❤️ 國力 <b>${run.hp}/${run.maxHp}</b></span>
                <span>🪙 軍資 <b>${run.gold}</b></span>
                <span>🃏 牌組 <b>${run.deck.length} 張</b></span>
                <span>🛡️ 軍令重整 <b>${run.retryCharges} 次</b></span>
              </div>
            </div>
            <div class="flex gap-2">
              <button type="button" data-action="campaign-abandon" class="px-3 py-1.5 rounded-lg bg-rose-950 hover:bg-rose-900 border border-rose-500/50 text-xs text-rose-200 font-bold">撤軍重置</button>
              <button type="button" data-action="back-lobby" class="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs text-slate-200 font-bold">暫存回大廳</button>
            </div>
          </div>

          <div class="px-5 py-2.5 border-b border-slate-800 flex flex-wrap items-center gap-2">
            <span class="text-xs font-bold text-slate-400">已攜帶軍印：</span>
            ${relicHtml}
          </div>

          <div class="p-5">${renderCampaignRunBody(run, route, nextBoss)}</div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 9. Battle View & In-Game Overlays (Board, PlayerBar, Hand, Prompts, VFX)
  // ==========================================================================
  function renderBoardUnit(u, ownerIdx, slotIdx, isOpponentSide) {
    const G = UI.G;
    const viewIdx = getViewingPlayerIdx();
    const isMyTurn = isLocalPlayersMainTurn(G, viewIdx);
    const f = FACTIONS[u.faction] || FACTIONS.NEU;
    const atkVal = getUnitAtk(u, G);
    const maxAtks = getUnitMaxAttacks(u);
    const ready = !isOpponentSide && isMyTurn && canUnitAttack(u, G);
    const isSelectedAttacker = !isOpponentSide && UI.selectedAttackerSlot === slotIdx;

    let isValidTarget = false;
    if (isMyTurn) {
      if (UI.selectedAttackerSlot !== null && isOpponentSide) {
        const valid = getValidAttackTargets(G, viewIdx, UI.selectedAttackerSlot);
        isValidTarget = valid.slots.includes(slotIdx);
      } else if (UI.selectedHandUid !== null) {
        const card = G.players[viewIdx].hand.find(c => c.uid === UI.selectedHandUid);
        if (card && card.type === 'TACTIC') {
          isValidTarget = isUnitValidTacticTarget(G, viewIdx, card, ownerIdx, slotIdx);
        }
      }
    }

    const hasGuard = unitHasGuard(u);
    const silencedNow = isUnitSilenced(u);
    const anims = G.animEvents || [];
    const didAttack = anims.some(a => a.kind === 'attack' && a.attackerOwner === ownerIdx && a.attackerSlot === slotIdx);
    const hitEvt = anims.find(a => a.kind === 'attack' && a.targetType === 'UNIT' && a.targetOwner === ownerIdx && a.targetSlot === slotIdx);
    const didKillBonus = anims.some(a => a.kind === 'kill_bonus' && a.owner === ownerIdx && a.slot === slotIdx);
    const tacticHit = anims.some(a => a.kind === 'tactic' && (
      (a.card.target === 'enemy_general' && a.owner !== ownerIdx && a.targetSlot === slotIdx) ||
      (a.card.target === 'ally_general' && a.owner === ownerIdx && a.targetSlot === slotIdx) ||
      (a.card.target === 'enemy_adjacent_pair' && a.owner !== ownerIdx && (a.targetSlot === slotIdx || a.targetSlot + 1 === slotIdx))
    ));
    const fxBurn = anims.some(a => a.kind === 'fx' && a.fxType === 'burn' && a.owner === ownerIdx && a.slot === slotIdx);
    const fxShieldBreak = anims.some(a => a.kind === 'fx' && (a.fxType === 'shield_break' || a.fxType === 'pierce') && a.owner === ownerIdx && a.slot === slotIdx);
    const fxHeal = anims.some(a => a.kind === 'fx' && (a.fxType === 'heal' || a.fxType === 'buff') && a.owner === ownerIdx && a.slot === slotIdx);
    const isBurning = u.effects.some(e => e.type === 'burn');
    const isPoisoned = u.effects.some(e => e.type === 'poison');

    const animClasses = [
      didAttack ? (isOpponentSide ? 'anim-lunge-down' : 'anim-lunge-up') : '',
      hitEvt ? 'anim-hit-shake' : '',
      didKillBonus ? 'anim-kill-pulse' : '',
      tacticHit ? 'anim-tactic-target' : '',
      fxBurn ? 'anim-burn-burst' : '',
      fxShieldBreak ? 'anim-shield-break' : '',
      fxHeal ? 'anim-heal-glow' : '',
      isBurning ? 'burn-aura-card' : '',
      isPoisoned ? 'poison-aura-card' : ''
    ].filter(Boolean).join(' ');

    const canActive = isMyTurn && !isOpponentSide && canUseActiveSkill(G, ownerIdx, slotIdx);
    const stateClasses = isSelectedAttacker
      ? 'ring-2 ring-amber-400 shadow-lg scale-[1.02]'
      : isValidTarget
      ? 'target-valid'
      : ready
      ? 'attack-ready cursor-pointer'
      : hasGuard
      ? 'border-indigo-400/75 shadow-[0_0_14px_rgba(99,102,241,0.3)]'
      : 'border-slate-700/90';

    const effectsHtml = u.effects.map(e => {
      const cls = e.type === 'burn'
        ? 'bg-orange-950/90 text-orange-300 border-orange-500/50'
        : (e.val < 0 || e.type === 'temp_silence' || e.type === 'no_active')
        ? 'bg-indigo-950/90 text-indigo-300 border-indigo-500/50'
        : 'bg-emerald-950/90 text-emerald-300 border-emerald-500/50';
      return `<span class="px-1 py-0.5 rounded text-[9px] border ${cls}">${escapeHtml(e.label)} ${e.turns || Math.ceil((e.halfTurns || 1) / 2)}t</span>`;
    }).join('');

    return `
      <div data-unit-click="${ownerIdx}:${slotIdx}"
        class="ink-card-unit relative w-full h-full min-h-[112px] sm:min-h-[122px] unit-card-frame rounded-xl bg-[#181d26] border p-2.5 flex flex-col justify-between transition select-none ${stateClasses} ${animClasses} ${u.isPrep ? 'opacity-85' : ''}">
        <div class="flex items-start justify-between gap-1">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-base leading-none">${u.icon}</span>
            <span class="unit-name-text font-serif-tc font-bold text-xs sm:text-sm text-amber-50 truncate">${escapeHtml(u.name)}</span>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" data-inspect-unit="${ownerIdx}:${slotIdx}" title="查看完整說明" class="unit-info-btn w-5 h-5 rounded-full bg-slate-800/90 hover:bg-amber-500 hover:text-slate-950 text-amber-200 text-[10px] font-bold flex items-center justify-center border border-amber-500/40">ⓘ</button>
            <span class="unit-faction-pill text-[10px] px-1.5 py-0.5 rounded border ${f.badgeBg}">${f.name}</span>
          </div>
        </div>

        <div class="flex flex-wrap gap-1 my-1">
          ${u.isPrep ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-slate-700/80 text-slate-300">💤 整備中</span>` : ''}
          ${!u.isPrep && u.attacksUsed < maxAtks && !isOpponentSide ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">可攻擊${maxAtks > 1 ? ` (${maxAtks - u.attacksUsed}/${maxAtks})` : ''}</span>` : ''}
          ${!u.isPrep && u.attacksUsed >= maxAtks ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-400">已行動</span>` : ''}
          ${silencedNow ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-600">🔇已沉默</span>` : ''}
          ${u.frozenNextTurn ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-950 text-sky-300 border border-sky-500/50">🕊️緩兵</span>` : ''}
          ${canActive ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/25 text-amber-200 border border-amber-400/60">✨主動</span>` : ''}
          ${u.id === 'wei_simayi' && !silencedNow && !(u.activeUsesTotal > 0) ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-950/90 text-purple-200 border border-purple-400/60">🐺權謀 ${u.quanmou || 0}/3</span>` : ''}
          ${u.keywords.map(keywordBadgeHtml).join('')}
          ${effectsHtml}
        </div>

        <div class="unit-stats-row flex items-center justify-between pt-1.5 mt-1 border-t border-slate-700/70 text-xs font-extrabold">
          <span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">⚔️ ${atkVal}</span>
          <div class="flex items-center gap-1.5">
            ${u.armor > 0 ? `<span class="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">🛡️ ${u.armor}</span>` : ''}
            <span class="px-1.5 py-0.5 rounded ${u.hp < u.maxHp ? 'bg-rose-500/25 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'}">❤️ ${u.hp}/${u.maxHp}</span>
          </div>
        </div>

        ${hasGuard ? `<div class="absolute -top-2.5 left-2 px-1.5 py-0.5 rounded-full bg-indigo-500 text-white text-[9px] font-black shadow">🛡️護衛</div>` : ''}
        ${isBurning ? `<svg class="flame-overlay absolute bottom-0 left-0 w-full h-8 opacity-80" viewBox="0 0 120 32" preserveAspectRatio="none"><defs><linearGradient id="fg-${u.uid}" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#dc2626" stop-opacity="0.85"/><stop offset="60%" stop-color="#f97316" stop-opacity="0.55"/><stop offset="100%" stop-color="#fde047" stop-opacity="0"/></linearGradient></defs><path d="M0,32 Q12,10 24,26 Q38,4 52,24 Q68,2 82,25 Q96,8 108,24 Q115,14 120,32 Z" fill="url(#fg-${u.uid})"/></svg>` : ''}
        ${isPoisoned ? `<div class="poison-overlay absolute bottom-1 right-2 text-xs">🫧☠️</div>` : ''}
        ${hitEvt ? `<svg class="slash-fx-overlay absolute inset-0 w-full h-full z-20" viewBox="0 0 100 100"><path d="${hitEvt.slashDir === 2 ? 'M85,15 Q50,48 15,85' : 'M15,15 Q50,48 85,85'}" stroke="${hitEvt.pierce ? '#fbbf24' : '#f43f5e'}" stroke-width="7" stroke-linecap="round" fill="none"/><path d="${hitEvt.slashDir === 2 ? 'M85,15 Q50,48 15,85' : 'M15,15 Q50,48 85,85'}" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" fill="none"/></svg>` : ''}
      </div>
    `;
  }

  function renderBoardRow(ownerIdx, isOpponentSide) {
    const G = UI.G;
    const viewIdx = getViewingPlayerIdx();
    const isMyTurn = isLocalPlayersMainTurn(G, viewIdx);
    const selectedCard = isMyTurn && UI.selectedHandUid !== null
      ? G.players[viewIdx].hand.find(c => c.uid === UI.selectedHandUid)
      : null;
    const isDeployingGeneral = Boolean(!isOpponentSide && selectedCard && selectedCard.type === 'GENERAL');

    return `
      <div class="board-row-scroll no-scrollbar w-full">
        <div class="board-grid-5 grid grid-cols-5 gap-1.5 sm:gap-2.5 w-full">
          ${Array.from({ length: BOARD_SIZE }, (_, slotIdx) => {
            const u = G.players[ownerIdx].board[slotIdx];
            const slotKey = `unit-${ownerIdx}-${slotIdx}`;
            const vfx = G.vfxEvents.filter(v => v.targetKey === slotKey);
            const vfxHtml = vfx.map(v => `<div class="float-dmg text-sm sm:text-base ${v.colorClass}">${escapeHtml(v.text)}</div>`).join('');
            const deathEvt = (G.animEvents || []).find(a => a.kind === 'death' && a.owner === ownerIdx && a.slot === slotIdx);
            const deathGhostHtml = deathEvt ? `
              <div class="anim-death-ghost absolute inset-0 z-20 rounded-xl bg-rose-950/85 border-2 border-rose-500/80 flex flex-col items-center justify-center p-2">
                <span class="text-2xl">${deathEvt.icon}</span>
                <span class="font-serif-tc text-xs font-extrabold text-rose-200 mt-0.5">${escapeHtml(deathEvt.name)}</span>
                <span class="text-[11px] font-black text-rose-400 mt-0.5">💀 陣亡</span>
              </div>
            ` : '';

            if (u) {
              const guarded = isProtectedByAdjacentGuard(G.players[ownerIdx].board, slotIdx);
              const guardRing = guarded ? `<span class="absolute -top-2 right-1 z-10 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-indigo-900/95 text-indigo-200 border border-indigo-400/60 shadow">受護衛</span>` : '';
              return `<div class="relative">${guardRing}${renderBoardUnit(u, ownerIdx, slotIdx, isOpponentSide)}${vfxHtml}</div>`;
            }
            return `
              <div data-empty-slot="${ownerIdx}:${slotIdx}"
                class="empty-slot-mobile relative min-h-[120px] sm:min-h-[136px] rounded-xl border border-dashed border-slate-700/70 bg-slate-900/40 flex flex-col items-center justify-center p-1.5 text-center transition ${isDeployingGeneral ? 'slot-deployable' : ''}">
                <span class="slot-label-text text-[10px] sm:text-[11px] font-semibold text-slate-500">${SLOT_NAMES[slotIdx]}</span>
                ${isDeployingGeneral ? `<span class="mt-2 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold">點擊上陣</span>` : ''}
                ${deathGhostHtml}
                ${vfxHtml}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function findBattleCommsItem(itemId) {
    if (!BATTLE_COMMS || !Array.isArray(BATTLE_COMMS.ITEMS)) return null;
    return BATTLE_COMMS.ITEMS.find(x => x.id === itemId) || null;
  }

  function renderCommsBubbleHtml(pIdx) {
    const b = UI.comms && UI.comms.bubbles ? UI.comms.bubbles[pIdx] : null;
    if (!b || b.expiresAt <= Date.now()) return '';
    const isOpp = UI.G && pIdx !== getViewingPlayerIdx();
    const tailCls = isOpp ? 'comms-tail-top' : 'comms-tail-bottom';
    const toneCls = `comms-tone-${b.tone || 'neutral'}`;
    if (b.kind === 'emoji') {
      return `
        <div class="comms-bubble ${tailCls} ${toneCls}">
          <div class="flex items-center gap-2">
            <span class="text-2xl sm:text-3xl leading-none">${escapeHtml(b.emoji)}</span>
            <span class="text-xs font-extrabold tracking-wide">${escapeHtml(b.label || b.text)}</span>
          </div>
        </div>
      `;
    }
    return `
      <div class="comms-bubble ${tailCls} ${toneCls}">
        <div class="flex items-start gap-1.5">
          ${b.emoji ? `<span class="text-base leading-snug shrink-0">${escapeHtml(b.emoji)}</span>` : ''}
          <span class="text-xs sm:text-[13px] font-bold leading-snug">${escapeHtml(b.text)}</span>
        </div>
      </div>
    `;
  }

  function spawnFloatingEmoji(pIdx, emoji) {
    if (!emoji || typeof document === 'undefined') return;
    const anchor = document.getElementById(`comms-bubble-slot-${pIdx}`) || document.querySelector(`[data-hero-click="${pIdx}"]`);
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'comms-float-emoji';
    el.textContent = emoji;
    const left = Math.min(window.innerWidth - 52, Math.max(16, rect.left + 28));
    const top = Math.min(window.innerHeight - 60, Math.max(16, rect.top + 8));
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    document.body.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 1900);
  }

  function showBattleBubble(pIdx, item, opts = {}) {
    if (!item || !UI.comms) return;
    const dur = (BATTLE_COMMS && BATTLE_COMMS.BUBBLE_DURATION_MS) || 4200;
    UI.comms.bubbles[pIdx] = {
      id: item.id || 'ai',
      kind: item.kind || 'text',
      emoji: item.emoji || '',
      label: item.label || '',
      text: item.text || '',
      tone: item.tone || 'neutral',
      expiresAt: Date.now() + dur
    };
    if (UI.comms.bubbleTimers[pIdx]) {
      clearTimeout(UI.comms.bubbleTimers[pIdx]);
      UI.comms.bubbleTimers[pIdx] = null;
    }

    const slotEl = document.getElementById(`comms-bubble-slot-${pIdx}`);
    if (slotEl) {
      slotEl.innerHTML = renderCommsBubbleHtml(pIdx);
    }
    if (item.emoji) spawnFloatingEmoji(pIdx, item.emoji);
    if (!opts.silent && Sound && typeof Sound.playEmote === 'function') {
      Sound.playEmote(['taunt', 'laugh', 'fire'].includes(item.tone));
    }

    UI.comms.bubbleTimers[pIdx] = setTimeout(() => {
      UI.comms.bubbleTimers[pIdx] = null;
      UI.comms.bubbles[pIdx] = null;
      const curSlot = document.getElementById(`comms-bubble-slot-${pIdx}`);
      if (curSlot) curSlot.innerHTML = '';
    }, dur);
  }

  function pickAiReply(poolKey) {
    const pools = BATTLE_COMMS && BATTLE_COMMS.AI_REPLIES;
    const list = pools && pools[poolKey];
    if (!Array.isArray(list) || list.length === 0) return null;
    const candidates = list.length > 1
      ? list.filter(x => x.text !== UI.comms.lastAiText)
      : list;
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || list[0];
    UI.comms.lastAiText = pick.text;
    UI.comms.lastAiSpokeAt = Date.now();
    return pick;
  }

  function scheduleAiEmoteReply(playerItem) {
    if (!UI.G || UI.G.isTutorial || UI.comms.mutedOpponent) return;
    if (UI.G.mode !== 'AI' && UI.G.mode !== 'CAMPAIGN') return;
    const now = Date.now();
    const minReplyGap = (BATTLE_COMMS && BATTLE_COMMS.AI_REPLY_COOLDOWN_MS) || 2200;
    if (now - UI.comms.lastAiSpokeAt < minReplyGap) return;
    if (Math.random() > 0.85) return;

    let poolKey = 'ON_PLAYER_TAUNT';
    if (playerItem.tone === 'gg' || playerItem.tone === 'neutral') poolKey = 'ON_PLAYER_POLITE';
    else if (playerItem.tone === 'shock' || playerItem.tone === 'sweat') poolKey = 'ON_PLAYER_SHOCK';

    const capturedG = UI.G;
    if (UI.comms.aiReplyTimer) clearTimeout(UI.comms.aiReplyTimer);
    UI.comms.aiReplyTimer = setTimeout(() => {
      UI.comms.aiReplyTimer = null;
      if (UI.screen !== 'GAME' || UI.G !== capturedG || UI.comms.mutedOpponent) return;
      const reply = pickAiReply(poolKey);
      if (reply) showBattleBubble(1, { id: 'ai_reply', kind: 'text', ...reply });
    }, 900 + Math.floor(Math.random() * 800));
  }

  function captureBanterSnapshot(G) {
    if (!G || !G.players || !G.players[0] || !G.players[1]) return null;
    return {
      phase: G.phase,
      p0Hp: G.players[0].hp,
      p1Hp: G.players[1].hp,
      p0Dead: G.players[0].graveyard.filter(c => getDiscardCategory(c) === 'DEAD').length
    };
  }

  function maybeTriggerAiBattleBanter(prev, G, isAiAction, hadTactic) {
    if (!prev || !G || G.isTutorial || UI.comms.mutedOpponent) return;
    if (G.mode !== 'AI' && G.mode !== 'CAMPAIGN') return;

    if (prev.phase !== 'GAMEOVER' && G.phase === 'GAMEOVER') {
      const poolKey = G.winner === 1 ? 'ON_GAMEOVER_AI_WIN' : 'ON_GAMEOVER_AI_LOSE';
      const capturedG = G;
      if (UI.comms.aiReplyTimer) clearTimeout(UI.comms.aiReplyTimer);
      UI.comms.aiReplyTimer = setTimeout(() => {
        UI.comms.aiReplyTimer = null;
        if (UI.screen !== 'GAME' || UI.G !== capturedG || UI.comms.mutedOpponent) return;
        const reply = pickAiReply(poolKey);
        if (reply) showBattleBubble(1, { id: 'ai_end', kind: 'text', ...reply });
      }, 450);
      return;
    }

    const now = Date.now();
    const autoCd = (BATTLE_COMMS && BATTLE_COMMS.AI_AUTONOMOUS_COOLDOWN_MS) || 6500;
    if (now - UI.comms.lastAiSpokeAt < autoCd) return;

    let poolKey = null;
    if (isAiAction) {
      const curP0Dead = G.players[0].graveyard.filter(c => getDiscardCategory(c) === 'DEAD').length;
      const p0Dmg = prev.p0Hp - G.players[0].hp;
      if (curP0Dead > prev.p0Dead && Math.random() < 0.6) {
        poolKey = 'ON_AI_KILL';
      } else if ((p0Dmg >= 4 || (prev.p0Hp > 12 && G.players[0].hp <= 12)) && Math.random() < 0.65) {
        poolKey = 'ON_AI_BIG_HIT';
      } else if (hadTactic && Math.random() < 0.35) {
        poolKey = 'ON_AI_TACTIC';
      }
    } else {
      const p1Dmg = prev.p1Hp - G.players[1].hp;
      if (((prev.p1Hp > 12 && G.players[1].hp <= 12) || p1Dmg >= 5) && Math.random() < 0.65) {
        poolKey = 'ON_AI_LOW_HP';
      }
    }

    if (poolKey) {
      const reply = pickAiReply(poolKey);
      if (reply) showBattleBubble(1, { id: 'ai_auto', kind: 'text', ...reply });
    }
  }

  function sendBattleComms(itemId) {
    if (!UI.G) return;
    const item = findBattleCommsItem(itemId);
    if (!item) return;

    const cdMs = (BATTLE_COMMS && BATTLE_COMMS.COOLDOWN_MS) || 2500;
    const elapsed = Date.now() - UI.comms.lastSentAt;
    if (elapsed < cdMs) {
      if (Sound && typeof Sound.playError === 'function') Sound.playError();
      const remSec = ((cdMs - elapsed) / 1000).toFixed(1);
      showToast(`發言冷卻中，請稍候 ${remSec} 秒～`, 'gold');
      return;
    }

    UI.comms.lastSentAt = Date.now();
    UI.comms.panelOpen = false;
    const popEl = document.getElementById('battle-comms-popover');
    if (popEl && popEl.parentNode) popEl.parentNode.removeChild(popEl);
    const toggleBtn = document.querySelector('[data-action="toggle-comms-panel"]');
    if (toggleBtn) {
      toggleBtn.classList.remove('bg-amber-500/25', 'border-amber-400', 'text-amber-200');
      toggleBtn.classList.add('bg-slate-800/90', 'border-slate-600', 'text-slate-100');
    }

    const senderIdx = getViewingPlayerIdx();
    showBattleBubble(senderIdx, item);

    if (UI.G.mode === 'ONLINE') {
      if (UI.onlineRole === 'HOST') {
        sendOnlineMessage('h2c', {
          type: 'EMOTE',
          hostId: UI.onlineSessionId,
          guestId: UI.onlineGuestId,
          senderIdx: 0,
          itemId: item.id,
          ts: Date.now()
        });
      } else if (UI.onlineRole === 'GUEST') {
        sendOnlineMessage('c2h', {
          type: 'EMOTE',
          guestId: UI.onlineSessionId,
          senderIdx: 1,
          itemId: item.id,
          ts: Date.now()
        });
      }
    } else if ((UI.G.mode === 'AI' || UI.G.mode === 'CAMPAIGN') && !UI.G.isTutorial && senderIdx === 0) {
      scheduleAiEmoteReply(item);
    }
  }

  function renderCommsPopover() {
    if (!UI.comms || !UI.comms.panelOpen || !UI.G || !BATTLE_COMMS) return '';
    const activeTab = UI.comms.activeTab || 'ROAST_CLASSIC';
    const tabsHtml = BATTLE_COMMS.TABS.map(t => {
      const isAct = t.id === activeTab;
      return `
        <button type="button" data-comms-tab="${t.id}"
          class="px-2 py-1.5 rounded-lg text-[11px] font-bold border transition whitespace-nowrap ${isAct
            ? 'bg-amber-500/25 border-amber-400 text-amber-200'
            : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'}">
          ${t.label}
        </button>
      `;
    }).join('');

    const cdMs = BATTLE_COMMS.COOLDOWN_MS || 2500;
    const remMs = Math.max(0, cdMs - (Date.now() - UI.comms.lastSentAt));
    const items = BATTLE_COMMS.ITEMS.filter(x => x.tab === activeTab);
    const bodyHtml = activeTab === 'EMOJI'
      ? `<div class="grid grid-cols-4 gap-2">
          ${items.map(it => `
            <button type="button" data-send-comms="${it.id}"
              class="comms-item-btn flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-slate-800/85 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-400/70 transition">
              <span class="text-2xl leading-none">${escapeHtml(it.emoji)}</span>
              <span class="text-[10px] font-semibold text-slate-300 truncate max-w-full">${escapeHtml(it.label)}</span>
            </button>
          `).join('')}
        </div>`
      : `<div class="space-y-1.5">
          ${items.map(it => `
            <button type="button" data-send-comms="${it.id}"
              class="comms-item-btn w-full text-left px-3 py-2 rounded-xl bg-slate-800/85 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-400/70 transition flex items-center gap-2">
              <span class="text-base shrink-0">${escapeHtml(it.emoji)}</span>
              <span class="text-xs font-medium text-slate-100 leading-snug">${escapeHtml(it.text)}</span>
            </button>
          `).join('')}
        </div>`;

    return `
      <div id="battle-comms-popover" class="comms-popover bg-[#141923]/95 gold-border rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div class="px-3.5 py-2.5 border-b border-amber-500/25 bg-[#1b2230] flex items-center justify-between gap-2">
          <span class="font-serif-tc text-sm font-bold text-amber-300">💬 戰場互動與嘴砲</span>
          <div class="flex items-center gap-1.5">
            <button type="button" data-action="toggle-mute-opp"
              class="px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${UI.comms.mutedOpponent
                ? 'bg-rose-950/90 border-rose-500/60 text-rose-200'
                : 'bg-slate-800 border-slate-600 text-slate-300 hover:text-white'}">
              ${UI.comms.mutedOpponent ? '🔇 已靜音對手' : '🔔 靜音對手'}
            </button>
            <button type="button" data-action="close-comms-panel" class="text-slate-400 hover:text-white px-1.5 py-0.5 text-xs">✕</button>
          </div>
        </div>
        <div class="px-2.5 py-2 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          ${tabsHtml}
        </div>
        ${remMs > 0 ? `<div class="px-3 py-1 bg-amber-950/60 border-b border-amber-500/30 text-[11px] text-amber-200 font-semibold">⏳ 發言冷卻中（約 ${(remMs / 1000).toFixed(1)} 秒）</div>` : ''}
        <div class="p-2.5 overflow-y-auto flex-1">${bodyHtml}</div>
      </div>
    `;
  }

  function renderPlayerBar(pIdx, isOpponent) {
    const G = UI.G;
    const p = G.players[pIdx];
    const f = FACTIONS[p.faction] || FACTIONS.NEU;
    const viewIdx = getViewingPlayerIdx();
    const isMyTurn = isLocalPlayersMainTurn(G, viewIdx);

    let canHitThisHero = false;
    if (isOpponent && isMyTurn && UI.selectedAttackerSlot !== null) {
      canHitThisHero = getValidAttackTargets(G, viewIdx, UI.selectedAttackerSlot).canHitHero;
    }

    const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
    const hpBarColor = hpPct > 40 ? 'bg-emerald-700' : 'bg-rose-600';
    const vfx = G.vfxEvents.filter(v => v.targetKey === `hero-${pIdx}`);
    const vfxHtml = vfx.map(v => `<div class="float-dmg text-base ${v.colorClass}">${escapeHtml(v.text)}</div>`).join('');
    const reserveCap = p.board.some(u => u && u.id === 'shu_liyan' && !isUnitSilenced(u))
      ? MAX_RESERVE_FOOD + 1
      : MAX_RESERVE_FOOD;
    const equippedCardBackCls = (Profile && Profile.getEquippedCardBack && Profile.getEquippedCardBack().previewClass) || 'cb-preview-default';
    const handLimit = getHandLimit(p.hp);
    const topDiscard = p.graveyard.length > 0 ? p.graveyard[p.graveyard.length - 1] : null;
    const topDiscardCat = topDiscard ? getDiscardCategory(topDiscard) : null;
    const topDiscardMeta = topDiscardCat ? getDiscardBadgeMeta(topDiscardCat) : null;
    const topDiscardFaction = topDiscard ? (FACTIONS[topDiscard.faction] || FACTIONS.NEU) : null;
    const stackLayerCls = p.graveyard.length === 0
      ? 'is-empty'
      : p.graveyard.length >= 5
        ? 'has-deep-layers'
        : p.graveyard.length >= 2
          ? 'has-layers'
          : '';

    return `
      <div data-hero-click="${pIdx}"
        class="mobile-player-bar relative flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#141a26]/95 border ${canHitThisHero ? 'target-valid border-red-400' : G.activePlayer === pIdx ? 'border-amber-400/70 shadow-md' : 'border-slate-800'} transition">
        ${vfxHtml}
        <div id="comms-bubble-slot-${pIdx}" class="comms-bubble-anchor ${isOpponent ? 'comms-anchor-opp' : 'comms-anchor-me'}">${renderCommsBubbleHtml(pIdx)}</div>
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl flex items-center justify-center font-serif-tc font-black text-lg border ${f.badgeBg}">${f.name}</div>
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-bold text-sm sm:text-base text-slate-100">${escapeHtml(p.name)}</span>
              <span class="text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">${pIdx === G.firstPlayer ? '先手' : '後手'}</span>
              ${isOpponent ? `<button type="button" data-action="toggle-mute-opp" class="px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition ${UI.comms && UI.comms.mutedOpponent ? 'bg-rose-950/85 border-rose-500/60 text-rose-300' : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-amber-400/50'}" title="${UI.comms && UI.comms.mutedOpponent ? '已靜音對手表情與嘴砲（點擊解除）' : '靜音對手的表情與嘴砲'}">${UI.comms && UI.comms.mutedOpponent ? '🔇 已靜音' : '💬'}</button>` : ''}
              ${G.activePlayer === pIdx && G.phase === 'MAIN' ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold">行動中</span>` : ''}
              ${canHitThisHero ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-red-500 text-white font-bold">⚔️ 點擊直擊國力!</span>` : ''}
            </div>
            <div class="flex items-center gap-2 mt-1">
              <div class="w-28 sm:w-40 h-2.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
                <div class="h-full transition-all duration-300 ${hpBarColor}" style="width:${hpPct}%"></div>
              </div>
              <span class="mobile-hp-text text-xs font-extrabold ${p.hp <= 10 ? 'text-rose-400' : 'text-emerald-300'}">國力 ${p.hp}/${p.maxHp}</span>
              ${p.defenseLinePending
                ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/25 text-amber-200 border border-amber-400/60 font-bold">🛡️下回防線+1牌+1糧</span>`
                : p.defenseLineTriggered
                  ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-800/80 text-slate-400 border border-slate-700">🛡️防線已觸發</span>`
                  : `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-950/70 text-sky-300 border border-sky-500/40" title="國力首次跌至≤20，下回合額外抽1牌+1臨時糧">🛡️防線≤20</span>`}
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 sm:gap-3 text-xs">
          <div class="mobile-resource-pill px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-200 font-bold">
            🌾 糧草 ${p.food}/${p.maxFood}${(p.foodCap && p.foodCap > MAX_FOOD_CAP) ? ` <span class="text-amber-300 text-[10px]">(上限${p.foodCap})</span>` : ''}${p.tempFood > 0 ? ` <span class="text-yellow-300">(+${p.tempFood}臨)</span>` : ''}
          </div>
          <div class="px-2.5 py-1.5 rounded-lg bg-orange-500/15 border border-orange-500/35 text-orange-200 font-bold" title="糧倉：回合結束自動儲存未用完的普通糧草（上限 3），僅可用於謀略牌與主動技">
            🏯 糧倉 ${p.reserveFood || 0}/${reserveCap}
          </div>
          <div class="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-slate-900/90 border ${isOpponent ? 'border-rose-500/40' : 'border-amber-500/35'} text-slate-200" title="${isOpponent ? '敵方牌庫與剩餘張數' : '我方已裝備卡背與剩餘牌庫張數'}">
            <span class="${isOpponent ? 'enemy-card-back' : `ink-card-back ${equippedCardBackCls}`} battle-deck-stack"></span>
            <div class="leading-tight">
              <div class="text-[10px] ${isOpponent ? 'text-rose-300/90' : 'text-amber-300/80'}">牌庫</div>
              <div class="text-sm font-black">${p.deck.length}</div>
            </div>
          </div>
          ${isOpponent && p.hand.length > 0 ? `
            <div class="flex items-center gap-1 px-1.5 py-0.5" title="敵方手牌（${p.hand.length}張）">
              ${Array.from({ length: Math.min(5, p.hand.length) }).map(() => `<span class="enemy-card-back opp-hand-cardback inline-block shrink-0"></span>`).join('')}
              ${p.hand.length > 5 ? `<span class="text-[10px] font-bold text-rose-300 ml-0.5">+${p.hand.length - 5}</span>` : ''}
            </div>
          ` : ''}
          <div class="px-2.5 py-1.5 rounded-lg border ${p.hand.length > handLimit ? 'bg-rose-950/90 border-rose-500 text-rose-200' : 'bg-slate-800/90 border-slate-700 text-slate-200'}" title="手牌上限隨國力遞減：21-30國力=8張、11-20=6張、1-10=4張">
            🃏 手牌 <b>${p.hand.length}</b>/${handLimit}
          </div>
          <button type="button" data-open-graveyard="${pIdx}"
            class="group flex items-center gap-2 px-2.5 py-1 rounded-xl bg-slate-900/90 hover:bg-slate-800 border ${topDiscard ? 'border-amber-500/40 hover:border-amber-400/75' : 'border-slate-700/80 hover:border-slate-500'} text-slate-200 transition text-left"
            title="${topDiscard ? `點擊檢視${p.name}的棄牌堆（最新：${topDiscard.name}・${topDiscard.discardReason || topDiscardMeta.defaultLabel}）` : `點擊檢視${p.name}的棄牌堆（目前為空）`}">
            <span class="battle-discard-stack ${stackLayerCls} ${topDiscardFaction ? topDiscardFaction.ring : ''}">
              ${topDiscard ? `
                <span class="text-base leading-none">${topDiscard.icon || '🃏'}</span>
                <span class="discard-dot ${topDiscardMeta.dotCls}"></span>
              ` : `<span class="text-[11px] text-slate-500">🪦</span>`}
            </span>
            <div class="leading-tight max-w-[84px]">
              <div class="text-[10px] text-slate-400">棄牌堆 <b class="text-amber-300">${p.graveyard.length}</b></div>
              <div class="text-[11px] font-bold truncate ${topDiscard ? 'text-slate-100 group-hover:text-amber-200' : 'text-slate-500'}">${topDiscard ? escapeHtml(topDiscard.name) : '尚無棄牌'}</div>
            </div>
          </button>
        </div>
      </div>
    `;
  }

  function renderHand(viewIdx) {
    const G = UI.G;
    const p = G.players[viewIdx];
    const isMyTurn = isLocalPlayersMainTurn(G, viewIdx);

    if (p.hand.length === 0) {
      return `<div class="text-center text-xs text-slate-500 py-6">手牌已空</div>`;
    }

    return `
      <div class="mobile-hand-strip no-scrollbar flex gap-2 overflow-x-auto pb-2 pt-3 px-1 items-stretch">
        ${p.hand.map(c => {
          const playable = isMyTurn && canPlayCard(G, viewIdx, c);
          const selected = UI.selectedHandUid === c.uid;
          const f = FACTIONS[c.faction] || FACTIONS.NEU;
          const effCost = getEffectiveCardCostUI(G, viewIdx, c);
          const affordable = getTotalFood(p, c.type) >= effCost;
          const discounted = effCost < c.cost;
          const costBadgeCls = !affordable
            ? 'bg-slate-700 text-rose-300'
            : discounted
              ? 'bg-emerald-400 text-slate-950'
              : 'bg-amber-400 text-slate-950';

          return `
            <div data-hand-card="${c.uid}" role="button" tabindex="0"
              class="hand-card ink-card-hand ${c.type === 'GENERAL' ? 'card-type-general' : 'card-type-tactic'} text-left w-[128px] sm:w-[140px] shrink-0 rounded-xl p-2.5 border flex flex-col justify-between ${selected
                ? 'selected border-amber-400'
                : playable
                ? 'border-amber-500/60 shadow-md cursor-pointer'
                : 'border-slate-700/80 opacity-80 cursor-pointer'}">
              <div>
                <div class="flex items-center justify-between gap-1">
                  <span class="px-1.5 py-0.5 rounded-full text-[11px] font-black ${costBadgeCls}" ${discounted ? `title="原費用 ${c.cost}，已減免至 ${effCost}"` : ''}>${effCost}</span>
                  <div class="flex items-center gap-1">
                    <span class="px-1.5 py-0.5 rounded text-[10px] font-extrabold ${c.type === 'GENERAL' ? 'badge-type-general' : 'badge-type-tactic'}">${c.type === 'GENERAL' ? '⚔️武將' : '📜謀略'}</span>
                    <button type="button" data-inspect-hand="${c.uid}" title="點擊查看完整說明" class="hand-info-btn w-5 h-5 rounded-full bg-slate-800/90 hover:bg-amber-500 hover:text-slate-950 text-amber-200 text-[10px] font-bold flex items-center justify-center border border-amber-500/40">ⓘ</button>
                    <span class="text-[10px] px-1.5 py-0.5 rounded border ${f.badgeBg}">${f.name}</span>
                  </div>
                </div>
                <div class="flex items-center gap-1.5 mt-1.5">
                  <span class="text-lg">${c.icon}</span>
                  <span class="font-serif-tc font-bold text-sm text-amber-50 truncate">${escapeHtml(c.name)}</span>
                </div>
                <div class="flex flex-wrap gap-1 mt-1.5">
                  <span class="text-[10px] px-1 rounded bg-slate-800/80 text-slate-300">${c.type === 'GENERAL' ? '武將' : '謀略'}</span>
                  ${c.keywords.map(keywordBadgeHtml).join('')}
                </div>
              </div>
              <div class="hand-stats-row mt-2.5 pt-1.5 border-t border-slate-700/70 flex items-center justify-between text-xs font-extrabold">
                ${c.type === 'GENERAL'
                  ? `<span class="text-amber-300">⚔️${c.baseAtk}</span><span class="text-sky-300">${c.baseArmor ? `🛡️${c.baseArmor}` : ''}</span><span class="text-emerald-300">❤️${c.baseHp}</span>`
                  : `<span class="text-amber-200/90 text-[11px] font-semibold">${TACTIC_TARGET_LABELS[c.target] || '指定友將'}</span>`}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderMulliganOverlay() {
    const G = UI.G;
    const actor = G.mulliganActor;
    const p = G.players[actor];
    if (G.mode === 'ONLINE' && actor !== getViewingPlayerIdx()) {
      return `
        <div class="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
          <div class="bg-[#141923] gold-border rounded-2xl max-w-md w-full p-6 text-center shadow-2xl">
            <div class="text-3xl mb-2">⏳</div>
            <h2 class="font-serif-tc text-xl font-bold text-amber-300">等待對手完成起手調度…</h2>
            <p class="text-xs text-slate-300 mt-2">目前由 ${escapeHtml(p.name)} 選擇初始手牌，請稍候片刻。</p>
          </div>
        </div>
      `;
    }
    if (p.isAI) {
      return `
        <div class="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
          <div class="bg-[#151b26] gold-border rounded-2xl p-6 text-center max-w-sm w-full">
            <div class="text-3xl mb-2">🤖</div>
            <h2 class="font-serif-tc text-xl font-bold text-amber-300">${escapeHtml(p.name)} 正在進行起手調度…</h2>
            <p class="text-xs text-slate-400 mt-2">請稍候片刻</p>
          </div>
        </div>
      `;
    }

    return `
      <div class="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-4">
        <div class="bg-[#141a26] gold-border rounded-2xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl">
          <div class="flex items-center justify-between flex-wrap gap-2 mb-3">
            <div>
              <h2 class="font-serif-tc text-2xl font-bold text-amber-300">起手調度（Mulligan）— ${escapeHtml(p.name)}</h2>
              <p class="text-xs sm:text-sm text-slate-300 mt-0.5">
                你是<b>${actor === G.firstPlayer ? '先手（3 張手牌，第 1 回合不抽牌）' : '後手（4 張手牌，第 1 回合獲得《急行軍》）'}</b>。點擊任意手牌標記換牌，確認後洗回牌庫並重抽相同張數。
              </p>
            </div>
            <span class="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-bold">已選換牌：${UI.mulliganSelected.size} 張</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
            ${p.hand.map(c => {
              const isSel = UI.mulliganSelected.has(c.uid);
              const f = FACTIONS[c.faction] || FACTIONS.NEU;
              return `
                <button type="button" data-mulligan-toggle="${c.uid}"
                  class="relative text-left p-3 rounded-xl border transition flex flex-col justify-between min-h-[155px] ${isSel
                    ? 'bg-rose-950/50 border-rose-400 ring-2 ring-rose-400/40'
                    : 'bg-[#1b2232] border-slate-700 hover:border-amber-400/60'}">
                  <div>
                    <div class="flex items-center justify-between">
                      <span class="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black">${c.cost} 糧</span>
                      <span class="text-[10px] px-1.5 py-0.5 rounded border ${f.badgeBg}">${f.name}</span>
                    </div>
                    <div class="font-serif-tc font-bold text-base text-amber-50 mt-2">${c.icon} ${escapeHtml(c.name)}</div>
                    <p class="text-[11px] text-slate-300 mt-1.5 leading-snug">${escapeHtml(c.text)}</p>
                  </div>
                  <div class="mt-2 pt-1.5 border-t border-slate-700/70 flex justify-between text-xs font-bold">
                    ${c.type === 'GENERAL' ? `<span class="text-amber-300">⚔️${c.baseAtk}</span><span class="text-emerald-300">❤️${c.baseHp}${c.baseArmor ? ` 🛡️${c.baseArmor}` : ''}</span>` : `<span class="text-slate-400">謀略牌</span>`}
                  </div>
                  ${isSel ? `<div class="absolute inset-0 rounded-xl bg-rose-900/30 flex items-center justify-center"><span class="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-extrabold shadow-lg">🔄 更換此牌</span></div>` : ''}
                </button>
              `;
            }).join('')}
          </div>
          <div class="flex justify-end gap-3">
            <button type="button" data-action="confirm-mulligan" class="px-6 py-2.5 rounded-xl woodblock-btn-primary text-slate-950 font-extrabold text-sm shadow-lg">確認調度並繼續</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderHotseatCurtain() {
    const p = UI.G.players[UI.hotseatPrivacyFor];
    return `
      <div class="fixed inset-0 z-50 bg-[#0b0e14]/95 flex items-center justify-center p-4">
        <div class="bg-[#151b26] gold-border rounded-2xl p-7 text-center max-w-md w-full shadow-2xl">
          <div class="text-4xl mb-3">🛡️</div>
          <h2 class="font-serif-tc text-2xl font-bold text-amber-300">請交給 ${escapeHtml(p.name)}</h2>
          <p class="text-sm text-slate-300 mt-2">陣營：${FACTIONS[p.faction].title}。確認對手已避開螢幕後，點擊下方按鈕繼續。</p>
          <button type="button" data-action="dismiss-curtain" class="mt-5 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm">我已就位，顯示手牌</button>
        </div>
      </div>
    `;
  }

  function renderPendingPromptOverlay() {
    const G = UI.G;
    if (!G || !G.pendingPrompt) return '';
    const pr = G.pendingPrompt;
    const viewIdx = getViewingPlayerIdx();

    if (pr.owner !== viewIdx) {
      return `
        <div class="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4">
          <div class="bg-[#141923] gold-border rounded-2xl max-w-sm w-full p-5 text-center shadow-2xl">
            <div class="text-2xl mb-2">⏳</div>
            <h3 class="font-serif-tc text-lg font-bold text-amber-300">等待對手做出決策…</h3>
            <p class="text-xs text-slate-300 mt-1">對手正在結算技能或整理手牌。</p>
          </div>
        </div>
      `;
    }

    const p = G.players[viewIdx];
    const enemy = G.players[1 - viewIdx];

    if (pr.kind === 'JIAXU_LUANWU') {
      return `
        <div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div class="bg-[#141923] gold-border rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col p-5 shadow-2xl gap-4 overflow-hidden">
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">${pr.sourceIcon || '☠️'}</span>
              <div>
                <h3 class="font-serif-tc text-xl font-bold text-purple-300">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
                <p class="text-xs text-slate-300 mt-0.5">${escapeHtml(pr.desc)}</p>
              </div>
            </div>
            <div class="space-y-2 overflow-y-auto py-1">
              <div class="text-xs font-bold text-amber-200">選項一：點選棄置 1 張手牌（免受全體傷害）</div>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                ${p.hand.map(c => renderPromptCardTile(c, {
                  dataAttr: 'data-luanwu-discard',
                  dataVal: c.uid,
                  borderClass: 'border-slate-700 hover:bg-rose-950/60 hover:border-rose-400'
                })).join('')}
              </div>
            </div>
            <div class="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
              <span class="text-xs text-slate-400">或保留手牌，承受己方全體 1 傷與 -1 攻（1大回合）</span>
              <button type="button" data-action="luanwu-take-aoe" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold shrink-0">💥 承受全體 1 傷與 -1 攻</button>
            </div>
          </div>
        </div>
      `;
    }

    if (pr.kind === 'REVEAL_ENEMY_HAND') {
      const cards = pr.cards || [];
      return `
        <div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div class="bg-[#141923] gold-border rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col p-5 shadow-2xl gap-4 overflow-hidden">
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">${pr.sourceIcon || '🐺'}</span>
              <div>
                <h3 class="font-serif-tc text-xl font-bold text-amber-300">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
                <p class="text-xs text-slate-300 mt-0.5">${escapeHtml(pr.desc)}</p>
              </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 overflow-y-auto py-1">
              ${cards.map(c => renderPromptCardTile(c, {
                interactive: false,
                subNote: c.type === 'GENERAL' ? `武將 ⚔️${c.baseAtk} ❤️${c.baseHp}` : '📜 謀略牌'
              })).join('')}
            </div>
            <div class="flex justify-end pt-2 border-t border-slate-800">
              <button type="button" data-action="prompt-reveal-ok" class="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold">確認關閉</button>
            </div>
          </div>
        </div>
      `;
    }

    if (pr.kind === 'PICK_ENEMY_HAND') {
      const cards = pr.cards || [];
      return `
        <div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div class="bg-[#141923] gold-border rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col p-5 shadow-2xl gap-4 overflow-hidden">
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">${pr.sourceIcon || '🎯'}</span>
              <div>
                <h3 class="font-serif-tc text-xl font-bold text-amber-300">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
                <p class="text-xs text-slate-300 mt-0.5">${escapeHtml(pr.desc)}</p>
              </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 overflow-y-auto py-1">
              ${cards.map(c => renderPromptCardTile(c, {
                dataAttr: 'data-prompt-enemy-card',
                dataVal: c.uid,
                subNote: c.type === 'TACTIC' ? '謀略：下回費 +1' : '武將：下回 -1/-1',
                borderClass: 'border-amber-500/40 hover:bg-rose-950/60 hover:border-rose-400'
              })).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (pr.kind === 'CHOICE') {
      const gridColsCls = pr.options.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';
      return `
        <div class="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div class="bg-[#141923] gold-border rounded-2xl max-w-xl w-full p-5 shadow-2xl space-y-4">
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">${pr.sourceIcon || '✨'}</span>
              <div>
                <h3 class="font-serif-tc text-xl font-bold text-amber-300">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
                <p class="text-xs text-slate-300">${escapeHtml(pr.desc || '請選擇一項效果立即發動：')}</p>
              </div>
            </div>
            <div class="grid grid-cols-1 ${gridColsCls} gap-3">
              ${pr.options.map(opt => `
                <button type="button" data-prompt-choice="${escapeHtml(opt.id)}" class="text-left p-4 rounded-xl bg-[#1b2335] hover:bg-[#24304a] border border-amber-500/40 hover:border-amber-400 transition shadow-lg">
                  <div class="font-bold text-sm text-amber-200">${escapeHtml(opt.label)}</div>
                  ${opt.desc ? `<p class="text-xs text-slate-300 mt-1.5 leading-relaxed">${escapeHtml(opt.desc)}</p>` : ''}
                </button>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (pr.kind === 'TARGET_ALLY') {
      const excludeSlot = pr.context && typeof pr.context.excludeSlot === 'number' ? pr.context.excludeSlot : -1;
      const injuredOnly = Boolean(pr.context && pr.context.injuredOnly);
      const allies = p.board
        .map((u, s) => ({ u, s }))
        .filter(x => x.u !== null && x.s !== excludeSlot && (!injuredOnly || x.u.hp < x.u.maxHp));

      return `
        <div class="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div class="bg-[#141923] gold-border rounded-2xl max-w-2xl w-full p-5 shadow-2xl space-y-4">
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">${pr.sourceIcon || '✨'}</span>
              <div>
                <h3 class="font-serif-tc text-xl font-bold text-amber-300">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
                <p class="text-xs text-slate-300">${escapeHtml(pr.desc)}</p>
              </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
              ${allies.map(({ u, s }) => `
                <button type="button" data-prompt-target="${s}" class="text-left p-3 rounded-xl bg-[#1b2335] hover:bg-emerald-950/60 border border-emerald-500/40 hover:border-emerald-400 transition">
                  <div class="text-[10px] text-slate-400 mb-1">${SLOT_NAMES[s]}</div>
                  <div class="font-serif-tc font-bold text-sm text-amber-50">${u.icon} ${escapeHtml(u.name)}</div>
                  <div class="flex gap-2 mt-1.5 text-xs font-extrabold">
                    <span class="text-amber-300">⚔️${getUnitAtk(u, G)}</span>
                    <span class="text-emerald-300">❤️${u.hp}/${u.maxHp}</span>
                    ${u.armor ? `<span class="text-sky-300">🛡️${u.armor}</span>` : ''}
                  </div>
                  <p class="text-[10px] text-slate-300 mt-1 line-clamp-2">${escapeHtml(u.text)}</p>
                </button>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (pr.kind === 'GUYONG_DISCARD' || pr.kind === 'ZHANGZHAO_DISCARD') {
      const ctxType = pr.context && pr.context.type;
      let promptHint = '登場效果：可選擇 1 張手牌洗回牌庫並重抽 1 張牌（觸發固政回血存糧），或點擊跳過。';
      let tacticSubNote = '謀略';
      let cancelLabel = '跳過不棄';

      if (pr.kind === 'GUYONG_DISCARD') {
        cancelLabel = '取消';
        if (ctxType === 'SUNSHANGXIANG_JIEYIN') {
          promptHint = '選擇 1 張手牌洗回牌庫（消耗 1 糧）：接著選擇一名受傷友將，與孫尚香各回復 2 血並本回合 +1 攻（蜀將額外抽 1 牌）。';
          tacticSubNote = '謀略（洗回牌庫）';
        } else if (ctxType === 'LUSU_DIMENG') {
          promptHint = '選擇 1 張手牌洗回牌庫（消耗 1 糧）：抽 1 張牌並迫使敵方隨機棄置 1 張手牌；若洗回謀略牌，額外削敵 1 點糧倉。';
          tacticSubNote = '謀略（額外削敵1糧倉）';
        } else {
          promptHint = '選擇 1 張手牌洗回牌庫（消耗 1 糧）：往糧倉存入 1 點糧草並抽 1 張牌；若選擇謀略牌，改為抽 2 張牌。';
          tacticSubNote = '謀略（洗回抽2）';
        }
      }

      return `
        <div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div class="bg-[#141923] gold-border rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col p-5 shadow-2xl gap-4 overflow-hidden">
            <div>
              <h3 class="font-serif-tc text-xl font-bold text-amber-300">${pr.sourceIcon || '📜'} ${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
              <p class="text-xs text-slate-300 mt-1">${escapeHtml(promptHint)}</p>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 overflow-y-auto py-1">
              ${p.hand.map(c => renderPromptCardTile(c, {
                dataAttr: 'data-prompt-single-card',
                dataVal: c.uid,
                subNote: c.type === 'TACTIC' ? tacticSubNote : '武將',
                borderClass: 'border-slate-700 hover:border-amber-400 hover:bg-amber-950/30'
              })).join('')}
            </div>
            <div class="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button type="button" data-action="prompt-cancel" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">${cancelLabel}</button>
            </div>
          </div>
        </div>
      `;
    }

    if (pr.kind === 'TARGET_ENEMY') {
      const validSlots = pr.context && Array.isArray(pr.context.validSlots) ? pr.context.validSlots : null;
      const enemies = enemy.board
        .map((u, s) => ({ u, s }))
        .filter(x => x.u !== null && (!validSlots || validSlots.includes(x.s)));

      return `
        <div class="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div class="bg-[#141923] gold-border rounded-2xl max-w-2xl w-full p-5 shadow-2xl space-y-4">
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">${pr.sourceIcon || '🎯'}</span>
              <div>
                <h3 class="font-serif-tc text-xl font-bold text-amber-300">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
                <p class="text-xs text-slate-300">${escapeHtml(pr.desc)}</p>
              </div>
            </div>
            ${enemies.length === 0 ? `
              <div class="p-4 rounded-xl bg-slate-900/80 border border-slate-700 text-center text-xs text-slate-300">
                敵方場上目前沒有任何可指定的合法武將目標。
              </div>
              <div class="flex justify-end">
                <button type="button" data-action="prompt-cancel-target" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold">關閉返回</button>
              </div>
            ` : `
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                ${enemies.map(({ u, s }) => `
                  <button type="button" data-prompt-target="${s}" class="text-left p-3 rounded-xl bg-[#1b2335] hover:bg-rose-950/60 border border-rose-500/40 hover:border-rose-400 transition">
                    <div class="text-[10px] text-slate-400 mb-1">${SLOT_NAMES[s]}</div>
                    <div class="font-serif-tc font-bold text-sm text-amber-50">${u.icon} ${escapeHtml(u.name)}</div>
                    <div class="flex gap-2 mt-1.5 text-xs font-extrabold">
                      <span class="text-amber-300">⚔️${getUnitAtk(u, G)}</span>
                      <span class="text-emerald-300">❤️${u.hp}/${u.maxHp}</span>
                      ${u.armor ? `<span class="text-sky-300">🛡️${u.armor}</span>` : ''}
                    </div>
                    <p class="text-[10px] text-slate-300 mt-1 line-clamp-2">${escapeHtml(u.text)}</p>
                  </button>
                `).join('')}
              </div>
              ${pr.context && pr.context.cost ? `
                <div class="flex justify-end pt-2 border-t border-slate-800">
                  <button type="button" data-action="prompt-cancel-target" class="px-4 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-semibold">取消發動</button>
                </div>
              ` : ''}
            `}
          </div>
        </div>
      `;
    }

    if (pr.kind === 'ZHIHENG' || pr.kind === 'DISCARD') {
      const isZhiheng = pr.kind === 'ZHIHENG';
      const selCount = UI.promptSelected.size;
      const canConfirm = isZhiheng
        ? (selCount >= 1 && selCount <= pr.maxDiscard && getTotalFood(p, 'TACTIC') >= 0)
        : (selCount === pr.count);
      return `
        <div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div class="bg-[#141923] gold-border rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col p-5 shadow-2xl gap-4 overflow-hidden">
            <div>
              <h3 class="font-serif-tc text-xl font-bold text-amber-300">
                ${isZhiheng ? `👑 孫權・【制衡】（已選 ${selCount} / ${pr.maxDiscard} 張）` : `🃏 手牌超過上限（需棄置 ${pr.count} 張，已選 ${selCount} 張）`}
              </h3>
              <p class="text-xs text-slate-300 mt-1">
                ${isZhiheng ? `選擇 1～${pr.maxDiscard} 張手牌洗回牌庫並重抽等量新牌（0 糧免費；選擇 ≥ 2 張額外多抽 1 牌並存入 1 點糧倉）。` : escapeHtml(pr.reason)}
              </p>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 overflow-y-auto py-1">
              ${p.hand.map(c => renderPromptCardTile(c, {
                dataAttr: 'data-prompt-card',
                dataVal: c.uid,
                isSelected: UI.promptSelected.has(c.uid),
                selectedLabel: isZhiheng ? '✓ 選擇制衡' : '✓ 選擇棄置'
              })).join('')}
            </div>
            <div class="flex justify-end gap-2 pt-2 border-t border-slate-800">
              ${isZhiheng ? `<button type="button" data-action="prompt-cancel" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">取消</button>` : ''}
              <button type="button" data-action="prompt-confirm" class="px-5 py-2 rounded-xl text-xs font-extrabold ${canConfirm ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-slate-700 text-slate-400 cursor-not-allowed'}" ${canConfirm ? '' : 'disabled'}>
                ${isZhiheng ? '確認制衡（免費）' : '確認棄置並結束回合'}
              </button>
            </div>
          </div>
        </div>
      `;
    }
    return '';
  }

  function renderGameOverOverlay() {
    const G = UI.G;
    if (G && G.isTutorial) {
      if (Tutorial) Tutorial.markCompleted();
      return `
        <div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div class="bg-[#141923] gold-border rounded-2xl max-w-lg w-full p-6 text-center shadow-2xl">
            <div class="text-4xl mb-2">🎓</div>
            <h2 class="font-serif-tc text-2xl sm:text-3xl font-black text-amber-300">互動新手教學通關！</h2>
            <p class="text-slate-300 text-sm mt-2 leading-relaxed">
              你已親手完成排陣護衛、屯糧入倉、武將交換、突襲進攻、糧倉施計與直擊國力！往後進入遊戲將不再自動彈出教學。
            </p>
            <div class="mt-4 p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-left text-xs text-slate-300 space-y-1.5 leading-relaxed">
              <div>✅ <b>下一步建議：</b>在大廳挑選「蜀、魏、吳、群」任一勢力，先從「初級・新兵」AI 展開首場正式 1v1 對戰。</div>
              <div>✅ <b>進階提示：</b>國力首次跌至 ≤ 20 會觸發「國力防線補償」（下回 +1 抽牌、+1 臨時糧草），記得靈活反擊！</div>
            </div>
            <div class="mt-5 flex flex-wrap justify-center gap-3">
              <button type="button" data-action="back-lobby" class="px-6 py-2.5 rounded-xl woodblock-btn-primary text-slate-950 font-extrabold text-sm shadow-lg gold-glow transition">
                ⚔️ 進入大廳開始正式對戰
              </button>
              <button type="button" data-action="start-tutorial" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-semibold text-sm transition">
                🔄 重玩一次教學
              </button>
            </div>
          </div>
        </div>
      `;
    }

    const title = G.winner === 'DRAW' ? '雙方平局！' : `${escapeHtml(G.players[G.winner].name)} 獲勝！`;
    const hl = (Stats && typeof Stats.computeHighlights === 'function') ? Stats.computeHighlights(G) : null;
    const highlightHtml = hl ? `
      <div class="recap-grid">
        <div class="recap-card">
          <div class="recap-label">🏆 ${escapeHtml(hl.mvpLabel)}</div>
          <div class="recap-value text-amber-300">${hl.mvp.icon} ${escapeHtml(hl.mvp.name)}</div>
          <div class="recap-sub">${escapeHtml(hl.mvp.title)}・${escapeHtml(hl.mvp.summary)}</div>
        </div>
        <div class="recap-card">
          <div class="recap-label">🔥 最高單回合傷害</div>
          <div class="recap-value text-orange-300">${hl.maxTurnDamage.value} 傷</div>
          <div class="recap-sub">${hl.maxTurnDamage.turn ? `第 ${hl.maxTurnDamage.turn} 回合爆發` : '尚無爆發紀錄'}</div>
        </div>
        <div class="recap-card">
          <div class="recap-label">⚡ 逆轉次數</div>
          <div class="recap-value text-emerald-300">
            ${hl.comebacks.count} 次${hl.comebacks.isDefenseLineComeback ? '<span class="recap-seal">背水逆轉</span>' : ''}
          </div>
          <div class="recap-sub">最低國力 ${hl.comebacks.minHp}・共 ${hl.turns} 回合</div>
        </div>
      </div>
    ` : '';

    return `
      <div class="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
        <div class="bg-[#151b26] gold-border rounded-2xl p-6 sm:p-7 text-center max-w-2xl w-full shadow-2xl gold-glow">
          <div class="text-4xl mb-2">🏆</div>
          <h2 class="font-serif-tc text-3xl font-black text-amber-300">${title}</h2>
          <p class="text-sm text-slate-200 mt-2 leading-relaxed">${escapeHtml(G.winReason)}</p>
          ${highlightHtml}
          ${(G._newAchievements && G._newAchievements.length > 0) ? `
            <div class="mt-3 p-3 rounded-xl bg-amber-950/60 border border-amber-400/60 text-left">
              <div class="text-xs font-extrabold text-amber-300 mb-1.5">🏅 本局新解鎖成就（已自動存入外觀藏館）</div>
              <div class="flex flex-wrap gap-2">
                ${G._newAchievements.map(a => `<span class="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-amber-400/50 text-xs text-amber-100"><b>${escapeHtml(a.name)}</b>・${escapeHtml(a.rewardLabel)}</span>`).join('')}
              </div>
            </div>
          ` : ''}
          <div class="grid grid-cols-2 gap-3 mt-3 text-xs bg-slate-900/80 p-3 rounded-xl border border-slate-800">
            <div>
              <div class="text-slate-400">${escapeHtml(G.players[0].name)}</div>
              <div class="font-bold text-base text-emerald-300 mt-0.5">國力 ${Math.max(0, G.players[0].hp)}</div>
            </div>
            <div>
              <div class="text-slate-400">${escapeHtml(G.players[1].name)}</div>
              <div class="font-bold text-base text-rose-300 mt-0.5">國力 ${Math.max(0, G.players[1].hp)}</div>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-center gap-3 mt-5">
            <button type="button" data-action="rematch" class="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm">⚔️ 再戰一局</button>
            ${hl ? `<button type="button" data-action="copy-highlight" class="px-4 py-2.5 rounded-xl bg-indigo-900/80 hover:bg-indigo-800 text-amber-100 font-semibold text-sm border border-amber-500/40">📋 複製戰報高光</button>` : ''}
            ${G.mode === 'CAMPAIGN' ? `<button type="button" data-action="campaign-resolve-gameover" class="px-6 py-2.5 rounded-xl woodblock-btn-primary text-sm">🚩 結算本關戰功並繼續北伐</button>` : ''}
            <button type="button" data-action="back-lobby" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-600">返回主選單</button>
          </div>
        </div>
      </div>
    `;
  }

  function getActionHintText() {
    const G = UI.G;
    const viewIdx = getViewingPlayerIdx();
    if (G.phase !== 'MAIN') return '';
    if (G.players[G.activePlayer].isAI) return '🤖 敵軍 AI 正在思考並執行行動…';
    if (G.activePlayer !== viewIdx) return '⏳ 對手回合進行中，請等待對手行動…';

    if (UI.selectedHandUid !== null) {
      const card = G.players[viewIdx].hand.find(c => c.uid === UI.selectedHandUid);
      if (card) {
        if (card.type === 'GENERAL') return `已選武將【${card.name}】— 請點擊己方空置的上陣位部署（點擊取消可撤回）`;
        if (card.target === 'enemy_general') return `已選謀略【${card.name}】— 請點擊一名合法敵方存活武將（無視護衛，不可指帷幕）`;
        if (card.target === 'enemy_adjacent_pair') return `已選謀略【${card.name}】— 請點擊一對相鄰非帷幕敵方武將中的任一位`;
        if (card.target === 'ally_general') return `已選謀略【${card.name}】— 請點擊一名合法友方存活武將`;
        return `已選謀略【${card.name}】— 再次點擊此牌或按「確認施放」立即生效`;
      }
    }

    if (UI.selectedAttackerSlot !== null) {
      const u = G.players[viewIdx].board[UI.selectedAttackerSlot];
      if (!u) return '主要階段：點擊手牌部署武將或施放謀略，或點擊綠框武將發動攻擊。';
      const valid = getValidAttackTargets(G, viewIdx, UI.selectedAttackerSlot);
      if (valid.canHitHero) return `⚔️【${u.name}】準備出擊 — 敵方前排空虛，請點擊上方敵方國力條直接攻擊！`;
      if (G.players[1 - viewIdx].board.some(eu => unitHasGuard(eu)) && !unitHasSnipe(u)) {
        return `⚔️【${u.name}】準備出擊 — 🛡️ 敵方護衛武將正在保護相鄰友軍，請選擇合法攻擊目標！`;
      }
      return `⚔️【${u.name}】準備出擊 — 請點擊任意敵方存活武將發動攻擊！`;
    }

    return '主要階段：點擊手牌部署武將或施放謀略，或點擊綠框武將發動攻擊。';
  }

  function renderPlayedHistoryAside(G, viewIdx, oppIdx) {
    const renderHistList = (list, emptyText) => {
      if (!list || list.length === 0) return `<div class="text-[11px] text-slate-500 py-2 text-center">${emptyText}</div>`;
      return list.slice().reverse().map(item => {
        const rf = FACTIONS[item.faction] || FACTIONS.NEU;
        return `
          <button type="button" data-inspect-card-id="${item.id}" class="w-full text-left px-2 py-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-800 border border-slate-800 hover:border-amber-400/50 flex items-center justify-between gap-1.5 transition">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="text-[10px] px-1 rounded bg-slate-800 text-slate-400 shrink-0">R${item.round}</span>
              <span class="text-xs shrink-0">${item.icon || '🃏'}</span>
              <span class="text-xs font-bold text-amber-100 truncate">${escapeHtml(item.name)}</span>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <span class="text-[10px] px-1 rounded border ${rf.badgeBg}">${rf.name}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">${item.cost}</span>
            </div>
          </button>
        `;
      }).join('');
    };

    const oppHist = G.players[oppIdx].playedHistory || [];
    const myHist = G.players[viewIdx].playedHistory || [];
    return `
      <aside class="w-full lg:w-64 xl:w-72 shrink-0 bg-[#121722]/92 ink-surface gold-border rounded-xl flex flex-col max-h-[380px] lg:max-h-[calc(100vh-88px)]">
        <div class="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
          <span class="font-bold text-xs text-amber-300">🗂️ 雙方已打出卡牌</span>
          <button type="button" data-action="toggle-played-col" class="text-slate-400 hover:text-white text-xs">收起 ✕</button>
        </div>
        <div class="flex-1 overflow-y-auto p-2.5 space-y-3">
          <div>
            <div class="text-[11px] font-bold text-rose-300 mb-1.5 flex items-center justify-between">
              <span>敵方（${escapeHtml(G.players[oppIdx].name)}）</span>
              <span class="text-[10px] text-slate-400">共 ${oppHist.length} 張</span>
            </div>
            <div class="space-y-1">${renderHistList(oppHist, '尚未打出卡牌')}</div>
          </div>
          <div class="pt-2 border-t border-slate-800">
            <div class="text-[11px] font-bold text-emerald-300 mb-1.5 flex items-center justify-between">
              <span>我方（${escapeHtml(G.players[viewIdx].name)}）</span>
              <span class="text-[10px] text-slate-400">共 ${myHist.length} 張</span>
            </div>
            <div class="space-y-1">${renderHistList(myHist, '尚未打出卡牌')}</div>
          </div>
        </div>
      </aside>
    `;
  }

  function renderGame() {
    const G = UI.G;
    const viewIdx = getViewingPlayerIdx();
    const oppIdx = 1 - viewIdx;
    const roundNum = Math.max(1, Math.ceil(G.turnNumber / 2));
    const isMyTurn = isLocalPlayersMainTurn(G, viewIdx);
    const selectedCard = isMyTurn && UI.selectedHandUid !== null
      ? G.players[viewIdx].hand.find(c => c.uid === UI.selectedHandUid)
      : null;
    const diffCfg = AI_DIFFICULTIES[getAIDifficulty(G, 1)] || AI_DIFFICULTIES.normal;

    return `
      <div class="flex-1 flex flex-col w-full">
        <header class="ink-header px-3 sm:px-4 py-2 bg-[#0d111a]/92 border-b border-amber-500/25 flex flex-wrap items-center justify-between gap-2 sticky top-0 z-30">
          <div class="flex items-center gap-2 sm:gap-3">
            <span class="font-serif-tc font-bold text-base sm:text-lg text-amber-300">三國·謀定天下</span>
            <span class="px-2 py-0.5 rounded bg-slate-800 text-xs text-slate-200 font-semibold">第 ${roundNum} 大回合</span>
            ${G.mode === 'AI' ? `<span class="px-2 py-0.5 rounded bg-indigo-950/90 text-indigo-200 border border-indigo-500/40 text-xs font-bold">🧠 ${diffCfg.name}</span>` : ''}
            ${G.mode === 'ONLINE' ? `<span class="px-2 py-0.5 rounded bg-emerald-950/90 text-emerald-300 border border-emerald-500/40 text-xs font-bold">🌐 房號 ${escapeHtml(UI.onlineRoomCode)}（${UI.onlineRole === 'HOST' ? '房主' : '客軍'}）</span>${UI.onlineReconnecting ? `<span class="px-2 py-0.5 rounded bg-amber-950/90 text-amber-300 border border-amber-400/60 text-xs font-bold">🔄 自動重連中…</span>` : ''}` : ''}
            <span class="hidden md:inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-slate-300">
              v4.0 • 糧草上限 ${MAX_FOOD_CAP}→10 + 糧倉 ${MAX_RESERVE_FOOD} • 防線≤20
            </span>
          </div>
          <div class="mobile-header-tools no-scrollbar flex items-center gap-1.5 sm:gap-2">
            <button type="button" data-action="open-guide" class="px-2.5 py-1 rounded-lg bg-indigo-950/80 hover:bg-indigo-900 text-xs text-indigo-100 border border-indigo-500/50">🎓 教學/FAQ</button>
            <button type="button" data-action="toggle-played-col" class="px-2.5 py-1 rounded-lg ${UI.showPlayedCol ? 'bg-amber-500/20 border-amber-400/60 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-200'} hover:bg-slate-700 text-xs border">🗂️ 出牌紀錄</button>
            <button type="button" data-action="toggle-theme" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-200 border border-amber-500/40">${UI.theme === 'dark' ? '🌙 深墨' : '☀️ 宣紙'}</button>
            <button type="button" data-action="toggle-log" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700">📜 戰報 (${G.log.length})</button>
            <button type="button" data-action="open-compendium" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700">📚 圖鑑</button>
            <button type="button" data-action="open-rules" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700">📖 規則</button>
            <button type="button" data-action="toggle-mute" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700">${Sound.muted ? '🔇' : '🔊'}</button>
            <button type="button" data-action="back-lobby" class="px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-xs text-rose-200 border border-rose-700/60">退出</button>
          </div>
        </header>

        <div class="flex-1 flex flex-col lg:flex-row gap-3 p-2.5 sm:p-4">
          <div class="flex-1 flex flex-col gap-2.5 min-w-0 battle-ink-bg p-2 sm:p-3 border border-amber-500/20 shadow-xl">
            ${(G.isTutorial && Tutorial) ? Tutorial.renderCoachBanner(Tutorial.getCurrentStep(G, UI)) : ''}
            ${renderPlayerBar(oppIdx, true)}
            ${renderBoardRow(oppIdx, true)}

            <div class="mobile-action-bar px-3.5 py-2 rounded-xl bg-[#181f2e]/90 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2">
              <span class="action-hint-text text-xs sm:text-sm text-amber-100 font-medium">${escapeHtml(getActionHintText())}</span>
              <div class="flex items-center gap-2 ml-auto">
                ${selectedCard && selectedCard.type === 'TACTIC' && selectedCard.target === 'none' ? `
                  <button type="button" data-action="cast-selected-tactic" class="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold">✨ 確認施放【${escapeHtml(selectedCard.name)}】</button>
                ` : ''}
                ${isMyTurn && UI.selectedAttackerSlot !== null && canUseActiveSkill(G, viewIdx, UI.selectedAttackerSlot) ? (() => {
                  const su = G.players[viewIdx].board[UI.selectedAttackerSlot];
                  const usesNote = su.activeSkill.maxUses ? ` 剩${su.activeSkill.maxUses - (su.activeUsesTotal || 0)}次` : '';
                  return `
                    <button type="button" data-action="trigger-active-skill" class="px-3.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-extrabold shadow">
                      ✨ 發動【${escapeHtml(su.activeSkill.name)}】${su.activeSkill.cost > 0 ? `(${su.activeSkill.cost}糧${usesNote})` : `(免費${usesNote})`}
                    </button>
                  `;
                })() : ''}
                ${(UI.selectedHandUid !== null || UI.selectedAttackerSlot !== null) ? `
                  <button type="button" data-action="inspect-selected" class="px-3 py-1.5 rounded-lg bg-sky-900/80 hover:bg-sky-800 text-sky-100 border border-sky-500/40 text-xs font-semibold">📖 查看完整說明</button>
                  <button type="button" data-action="cancel-selection" class="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-semibold">取消選擇</button>
                ` : ''}
                <button type="button" data-action="toggle-comms-panel"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold border transition ${UI.comms && UI.comms.panelOpen
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-slate-800/90 hover:bg-slate-700 border-slate-600 text-slate-100'}"
                  title="發送表情或三國嘴砲短句">💬 互動</button>
                <button type="button" data-action="end-turn"
                  class="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition ${isMyTurn
                    ? 'woodblock-btn-primary text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'}"
                  ${isMyTurn ? '' : 'disabled'}>結束回合 ⏭</button>
              </div>
            </div>

            ${renderBoardRow(viewIdx, false)}
            ${renderPlayerBar(viewIdx, false)}

            <div class="bg-[#111622]/90 border border-slate-800 rounded-xl px-2.5 py-1.5">
              ${renderHand(viewIdx)}
            </div>
          </div>

          ${UI.showPlayedCol ? renderPlayedHistoryAside(G, viewIdx, oppIdx) : ''}

          ${UI.showLogDrawer ? `
            <aside class="w-full lg:w-72 shrink-0 bg-[#121722]/95 gold-border rounded-xl flex flex-col max-h-[360px] lg:max-h-[calc(100vh-88px)]">
              <div class="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between">
                <span class="font-bold text-xs text-amber-300">📜 戰報記錄</span>
                <button type="button" data-action="toggle-log" class="text-slate-400 hover:text-white text-xs">收起 ✕</button>
              </div>
              <div class="p-3 overflow-y-auto space-y-1.5 text-xs text-slate-300 flex-1" id="battle-log-list">
                ${G.log.slice().reverse().map(line => `<div class="pb-1.5 border-b border-slate-800/70 leading-relaxed">${escapeHtml(line)}</div>`).join('')}
              </div>
            </aside>
          ` : ''}
        </div>
      </div>

      ${UI.hotseatPrivacyFor !== null ? renderHotseatCurtain() : ''}
      ${UI.hotseatPrivacyFor === null && G.phase === 'MULLIGAN' ? renderMulliganOverlay() : ''}
      ${G.pendingPrompt ? renderPendingPromptOverlay() : ''}
      ${G.phase === 'GAMEOVER' ? renderGameOverOverlay() : ''}
      ${UI.comms && UI.comms.panelOpen ? renderCommsPopover() : ''}
    `;
  }

  function dispatchVfxFromState(G) {
    if (!VFX || !G) return;
    const anims = G.animEvents || [];
    const vfxs = G.vfxEvents || [];
    const getUnitEl = (o, s) => document.querySelector(`[data-unit-click="${o}:${s}"]`);
    const getHeroEl = (o) => document.querySelector(`[data-hero-click="${o}"]`);

    if (vfxs.some(v => v.text && v.text.includes('觸發國力防線'))) {
      VFX.triggerDefenseLine();
    }
    anims.filter(a => a.kind === 'deploy').forEach(a => {
      VFX.triggerDeploy(getUnitEl(a.owner, a.slot));
    });
    anims.filter(a => a.kind === 'attack').forEach(a => {
      const targetEl = a.targetType === 'HERO'
        ? getHeroEl(a.targetOwner)
        : getUnitEl(a.targetOwner, a.targetSlot);
      VFX.playSlashSpark(targetEl, { heavy: Boolean(a.pierce) || a.targetType === 'HERO' });
      VFX.shakeBoard(a.targetType === 'HERO' ? 'heavy' : 'normal');
    });
    const burnTargets = anims
      .filter(a => a.kind === 'fx' && a.fxType === 'burn')
      .map(a => getUnitEl(a.owner, a.slot))
      .filter(Boolean);

    anims.filter(a => a.kind === 'skill').forEach(a => {
      const enemyIdx = 1 - a.owner;
      const casterSlot = G.players[a.owner].board.findIndex(u => u && u.name === a.unitName);
      const casterEl = casterSlot !== -1 ? getUnitEl(a.owner, casterSlot) : getHeroEl(a.owner);
      if (a.fxType === 'burn' || ['英姿', '火計', '連營', '度勢'].includes(a.skillName)) {
        const targets = burnTargets.length ? burnTargets : [getHeroEl(enemyIdx)];
        VFX.playFireStream(casterEl, targets, { staggerMs: 80 });
        VFX.showCallout(`${a.unitName}・${a.skillName}！`, { tone: 'fire' });
      } else if (a.skillName === '亂武') {
        const enemyEls = Array.from(document.querySelectorAll(`[data-unit-click^="${enemyIdx}:"]`));
        VFX.triggerLuanwuPulse(enemyEls);
      } else if (a.skillName === '完殺') {
        VFX.playInkSplash(getHeroEl(enemyIdx), { mode: 'dispel' });
      }
    });
  }

  // ==========================================================================
  // 10. Root Render Cycle
  // ==========================================================================
  const SCREEN_RENDERERS = {
    LOBBY: renderLobby,
    DECKBUILDER: renderDeckBuilder,
    PROFILE: renderProfileGallery,
    CAMPAIGN: renderCampaignScreen
  };

  function render() {
    ensureFxStyles();
    if (document.body) {
      document.body.classList.toggle('theme-dark', UI.theme !== 'light');
      document.body.classList.toggle('theme-light', UI.theme === 'light');
    }
    const app = document.getElementById('app');
    if (!app) return;
    if (Profile) Profile.applyCosmeticsToDOM();

    if (SCREEN_RENDERERS[UI.screen]) {
      app.innerHTML = SCREEN_RENDERERS[UI.screen]();
      return;
    }

    if (UI.screen === 'GAME' && UI.G) {
      const tacticEvts = UI.G.animEvents ? UI.G.animEvents.filter(a => a.kind === 'tactic') : [];
      const skillEvts = UI.G.animEvents ? UI.G.animEvents.filter(a => a.kind === 'skill') : [];
      app.innerHTML = renderGame();
      dispatchVfxFromState(UI.G);
      if (UI.G.isTutorial && Tutorial) Tutorial.applySpotlight(Tutorial.getCurrentStep(UI.G, UI));
      if (tacticEvts.length > 0) showTacticShowcase(tacticEvts[tacticEvts.length - 1]);
      if (skillEvts.length > 0) showSkillShowcase(skillEvts[skillEvts.length - 1]);
      if (UI.G.vfxEvents && UI.G.vfxEvents.length > 0) UI.G.vfxEvents = [];
      if (UI.G.animEvents && UI.G.animEvents.length > 0) UI.G.animEvents = [];

      // Safety wakeup if AI owns current decision and no timer is scheduled
      if (!UI.aiTimer) {
        const g = UI.G;
        const aiNeedsMulligan = g.phase === 'MULLIGAN' && g.players[g.mulliganActor] && g.players[g.mulliganActor].isAI;
        const aiNeedsMain = g.phase === 'MAIN' && g.players[g.activePlayer] && g.players[g.activePlayer].isAI && !(g.pendingPrompt && !g.players[g.pendingPrompt.owner].isAI);
        if (aiNeedsMulligan || aiNeedsMain) {
          scheduleAITurnIfNeeded();
        }
      }
    }
  }

  // ==========================================================================
  // 11. Declarative Event Delegation & Interaction Routing
  // ==========================================================================
  function saveCurrentDeckToSlot() {
    const check = validateDeck(UI.dbFaction, UI.dbCards, UI.dbSubFaction);
    if (!check.valid) {
      showToast(check.errors[0], 'error');
      return;
    }
    const nameInp = document.getElementById('db-deck-name-input');
    const deckName = ((nameInp && nameInp.value.trim()) || UI.dbDeckName.trim() || `${FACTIONS[UI.dbFaction].name}自訂 ${UI.dbSlotIdx + 1}`).slice(0, 20);
    UI.dbDeckName = deckName;
    saveDeckToSlot(UI.dbSlotIdx, deckName, UI.dbFaction, UI.dbCards, UI.dbSubFaction);
    UI.selectedSavedSlot = UI.dbSlotIdx;
    UI.p0Faction = UI.dbFaction;
    showToast(`已儲存【${deckName}】至槽位 ${UI.dbSlotIdx + 1} 並設為出戰卡組！`, 'success');
    render();
  }

  const ACTION_HANDLERS = {
    'start-tutorial': () => startInteractiveTutorial(),
    'dismiss-tutorial-welcome': () => {
      if (Tutorial) Tutorial.markCompleted();
      closeModal();
      showToast('已標記為老手，往後不再自動彈出教學（隨時可於大廳點擊重溫）', 'gold');
    },
    'skip-tutorial': () => {
      if (Tutorial) Tutorial.markCompleted();
      clearAiTimer();
      UI.G = null;
      resetMatchSelections(null);
      UI.screen = 'LOBBY';
      render();
      showToast('已跳過教學，隨時可於大廳點擊「🧭 互動新手教學」體驗', 'gold');
    },
    'open-guide': () => openGuideFaqModal(),
    'open-rules': () => openGuideFaqModal('TUTORIAL'),
    'open-compendium': () => openCompendiumModal(),
    'open-shop': () => openShopModal(),
    'open-profile': () => {
      UI.screen = 'PROFILE';
      render();
    },
    'toggle-mute': () => {
      Sound.muted = !Sound.muted;
      render();
    },
    'toggle-theme': () => {
      UI.theme = UI.theme === 'dark' ? 'light' : 'dark';
      safeStorageSet(THEME_STORAGE_KEY, UI.theme);
      render();
    },
    'toggle-played-col': () => {
      UI.showPlayedCol = !UI.showPlayedCol;
      render();
    },
    'toggle-log': () => {
      UI.showLogDrawer = !UI.showLogDrawer;
      render();
    },
    'toggle-comms-panel': () => {
      if (!UI.G) return;
      UI.comms.panelOpen = !UI.comms.panelOpen;
      if (UI.comms.panelOpen) {
        if (UI.comms.cooldownTimer) {
          clearTimeout(UI.comms.cooldownTimer);
          UI.comms.cooldownTimer = null;
        }
        const cdMs = (BATTLE_COMMS && BATTLE_COMMS.COOLDOWN_MS) || 2500;
        const rem = cdMs - (Date.now() - UI.comms.lastSentAt);
        if (rem > 0) {
          UI.comms.cooldownTimer = setTimeout(() => {
            UI.comms.cooldownTimer = null;
            if (UI.comms.panelOpen && UI.G) render();
          }, rem + 40);
        }
      }
      render();
    },
    'close-comms-panel': () => {
      UI.comms.panelOpen = false;
      render();
    },
    'toggle-mute-opp': () => {
      UI.comms.mutedOpponent = !UI.comms.mutedOpponent;
      if (UI.comms.mutedOpponent && UI.G) {
        const oppIdx = 1 - getViewingPlayerIdx();
        UI.comms.bubbles[oppIdx] = null;
        if (UI.comms.bubbleTimers[oppIdx]) {
          clearTimeout(UI.comms.bubbleTimers[oppIdx]);
          UI.comms.bubbleTimers[oppIdx] = null;
        }
        if (UI.comms.aiReplyTimer) {
          clearTimeout(UI.comms.aiReplyTimer);
          UI.comms.aiReplyTimer = null;
        }
      }
      showToast(UI.comms.mutedOpponent ? '🔇 已靜音對手的表情與嘴砲' : '🔔 已解除靜音對手', 'gold');
      render();
    },
    'inspect-selected': () => {
      if (!UI.G) return;
      const vIdx = getViewingPlayerIdx();
      if (UI.selectedHandUid !== null) {
        const c = UI.G.players[vIdx] && UI.G.players[vIdx].hand.find(x => x.uid === UI.selectedHandUid);
        if (c) openCardDetailModal(c, '手牌');
      } else if (UI.selectedAttackerSlot !== null) {
        const u = UI.G.players[vIdx] && UI.G.players[vIdx].board[UI.selectedAttackerSlot];
        if (u) openCardDetailModal(u, UI.G.players[vIdx].name);
      }
    },
    'cancel-selection': () => {
      UI.selectedHandUid = null;
      UI.selectedAttackerSlot = null;
      render();
    },
    'dismiss-curtain': () => {
      UI.hotseatPrivacyFor = null;
      render();
    },
    'open-deckbuilder': () => {
      UI.dbFaction = UI.p0Faction;
      UI.dbCards = getDeckForFaction(UI.dbFaction);
      UI.dbSubFaction = validateDeck(UI.dbFaction, UI.dbCards).subFaction;
      UI.screen = 'DECKBUILDER';
      render();
    },
    'open-deckbuilder-slot': (btn) => {
      const idx = Number(btn.getAttribute('data-slot-idx')) || 0;
      UI.dbSlotIdx = idx;
      UI.dbFaction = UI.p0Faction;
      UI.dbCards = getDeckForFaction(UI.dbFaction);
      UI.dbSubFaction = validateDeck(UI.dbFaction, UI.dbCards).subFaction;
      UI.dbDeckName = `${FACTIONS[UI.dbFaction].name}自訂 ${idx + 1}`;
      UI.screen = 'DECKBUILDER';
      render();
    },
    'db-load-rec': () => {
      const rec = RECOMMENDED_DECKS[UI.dbFaction];
      if (!rec) return;
      UI.dbCards = rec.cards.slice();
      UI.dbSubFaction = rec.subFaction || null;
      UI.dbDeckName = rec.name;
      showToast(`已載入推薦牌組：${rec.name}`, 'success');
      render();
    },
    'db-reset': () => {
      UI.dbCards = STARTER_DECKS[UI.dbFaction].slice();
      UI.dbSubFaction = null;
      showToast('已重置為該陣營標準 30 張預組卡組');
      render();
    },
    'db-clear': () => {
      UI.dbCards = [];
      showToast('已清空目前編輯中的卡組');
      render();
    },
    'db-save-slot': saveCurrentDeckToSlot,
    'db-save': saveCurrentDeckToSlot,
    'online-host': () => hostOnlineRoom(),
    'online-join': () => {
      const inp = document.getElementById('online-room-input');
      joinOnlineRoom(inp ? inp.value : UI.onlineInputCode);
    },
    'copy-room-code': () => copyToClipboard(UI.onlineRoomCode, `已複製房號：${UI.onlineRoomCode}`),
    'copy-invite-link': () => {
      const bParam = UI.onlineBrokerId ? `&b=${UI.onlineBrokerId}` : '';
      const url = `${location.origin}${location.pathname}?room=${UI.onlineRoomCode}${bParam}`;
      copyToClipboard(url, '已複製好友邀請連結！直接傳給好友即可加入');
    },
    'start-match': () => startNewMatch(),
    'copy-highlight': () => {
      if (UI.G && Stats && typeof Stats.computeHighlights === 'function') {
        copyToClipboard(Stats.computeHighlights(UI.G).shareText, '📋 已複製本局戰報高光！');
      }
    },
    'rematch': () => {
      if (UI.G && UI.G.mode === 'ONLINE') {
        if (UI.onlineRole === 'HOST') startOnlineHostMatch();
        else if (sendOnlineMessage('c2h', { type: 'REMATCH_REQ', guestId: UI.onlineSessionId })) {
          showToast('已向房主發送再戰請求…');
        } else {
          showToast('連線已中斷，無法發送再戰請求', 'error');
        }
        return;
      }
      startNewMatch();
    },
    'open-campaign': () => {
      if (!Campaign) return;
      UI.campaignRun = Campaign.load();
      UI.campaignRemovingCard = false;
      UI.screen = 'CAMPAIGN';
      render();
    },
    'campaign-start-run': () => {
      if (!Campaign) return;
      const packs = Campaign.STARTER_PACK_DEFS[UI.campaignSetupFaction] || [];
      const packId = UI.campaignSetupPackId && packs.some(p => p.id === UI.campaignSetupPackId)
        ? UI.campaignSetupPackId
        : (packs[0] ? packs[0].id : null);
      UI.campaignRun = Campaign.startNewRun({
        mode: UI.campaignSetupMode,
        faction: UI.campaignSetupFaction,
        packId
      });
      render();
    },
    'campaign-enter-battle': () => {
      if (!Campaign || !UI.campaignRun) return;
      const cfg = Campaign.enterBattle(UI.campaignRun);
      if (!cfg) return;
      clearAiTimer();
      closeModal();
      resetMatchSelections(null);
      UI.G = createGameState(cfg);
      UI.screen = 'GAME';
      Sound.playTurn();
      render();
      scheduleAITurnIfNeeded();
    },
    'campaign-resolve-gameover': () => {
      if (!Campaign || !UI.campaignRun || !UI.G) return;
      Campaign.resolveBattleResult(UI.campaignRun, UI.G.winner === 0, UI.G);
      UI.screen = 'CAMPAIGN';
      render();
    },
    'campaign-abandon': () => {
      if (!Campaign) return;
      Campaign.clear();
      UI.campaignRun = null;
      UI.campaignRemovingCard = false;
      render();
    },
    'campaign-leave-shop': () => {
      if (!Campaign || !UI.campaignRun) return;
      Campaign.leaveShop(UI.campaignRun);
      UI.campaignRemovingCard = false;
      render();
    },
    'campaign-shop-heal': () => {
      if (!Campaign || !UI.campaignRun) return;
      const r = Campaign.useShopHeal(UI.campaignRun);
      showToast(r.ok ? '已由軍糧醫官調治回血！' : r.msg, r.ok ? 'success' : 'error');
      render();
    },
    'campaign-shop-refresh': () => {
      if (!Campaign || !UI.campaignRun) return;
      const r = Campaign.refreshShop(UI.campaignRun);
      showToast(r.ok ? '已更替商隊貨單！' : r.msg, r.ok ? 'success' : 'error');
      render();
    },
    'campaign-shop-toggle-remove': () => {
      UI.campaignRemovingCard = !UI.campaignRemovingCard;
      render();
    },
    'export-profile': () => {
      if (!Profile) return;
      copyToClipboard(Profile.exportSaveCode(), '存檔代碼已複製至剪貼簿！', true);
    },
    'import-profile': () => {
      if (!Profile) return;
      const code = global.prompt('請貼上先前匯出的存檔代碼：');
      if (!code) return;
      const res = Profile.importSaveCode(code);
      if (res.ok) {
        showToast('存檔匯入成功！', 'success');
        render();
      } else {
        showToast(res.error || '匯入失敗', 'error');
      }
    },
    'back-lobby': () => {
      clearAiTimer();
      resetBattleComms(true);
      if (UI.G && UI.G.mode === 'ONLINE') cleanupOnlineSession(true);
      UI.screen = 'LOBBY';
      UI.G = null;
      render();
    },
    'prompt-cancel-target': () => {
      if (!UI.G || !UI.G.pendingPrompt || UI.G.pendingPrompt.kind !== 'TARGET_ENEMY') return;
      dispatchGameAction('RESOLVE_PROMPT', { response: { cancel: true } }, G =>
        resolvePendingPrompt(G, G.pendingPrompt.owner, { cancel: true })
      );
    },
    'luanwu-take-aoe': () => {
      if (!UI.G || !UI.G.pendingPrompt || UI.G.pendingPrompt.kind !== 'JIAXU_LUANWU') return;
      dispatchGameAction('RESOLVE_PROMPT', { response: { mode: 'AOE' } }, G =>
        resolvePendingPrompt(G, G.pendingPrompt.owner, { mode: 'AOE' })
      );
    },
    'prompt-reveal-ok': () => {
      if (!UI.G || !UI.G.pendingPrompt) return;
      dispatchGameAction('RESOLVE_PROMPT', { response: {} }, G =>
        resolvePendingPrompt(G, getViewingPlayerIdx(), {})
      );
    },
    'prompt-cancel': () => {
      if (!UI.G || !UI.G.pendingPrompt) return;
      UI.promptSelected = new Set();
      const isSingle = UI.G.pendingPrompt.kind === 'GUYONG_DISCARD' || UI.G.pendingPrompt.kind === 'ZHANGZHAO_DISCARD';
      const resp = isSingle ? { cardUid: null } : { selectedUids: [] };
      dispatchGameAction('RESOLVE_PROMPT', { response: resp }, G =>
        resolvePendingPrompt(G, getViewingPlayerIdx(), resp)
      );
    },
    'prompt-confirm': () => {
      if (!UI.G || !UI.G.pendingPrompt) return;
      const selectedUids = Array.from(UI.promptSelected);
      UI.promptSelected = new Set();
      dispatchGameAction('RESOLVE_PROMPT', { response: { selectedUids } }, G =>
        resolvePendingPrompt(G, getViewingPlayerIdx(), { selectedUids })
      );
    },
    'trigger-active-skill': () => {
      if (!UI.G || UI.selectedAttackerSlot === null) return;
      const slotIdx = UI.selectedAttackerSlot;
      UI.selectedAttackerSlot = null;
      UI.promptSelected = new Set();
      dispatchGameAction('ACTIVATE_SKILL', { slotIdx }, G =>
        activateUnitSkill(G, getViewingPlayerIdx(), slotIdx)
      );
    },
    'confirm-mulligan': () => {
      if (!UI.G) return;
      const selected = Array.from(UI.mulliganSelected);
      UI.mulliganSelected = new Set();
      dispatchGameAction('MULLIGAN', { selectedUids: selected }, G => {
        performMulligan(G, G.mulliganActor, selected);
        if (G.mode === 'HOTSEAT') {
          UI.hotseatPrivacyFor = G.phase === 'MULLIGAN' ? G.mulliganActor : G.activePlayer;
        }
        return true;
      });
    },
    'cast-selected-tactic': () => {
      if (!UI.G || UI.selectedHandUid === null) return;
      const uid = UI.selectedHandUid;
      UI.selectedHandUid = null;
      dispatchGameAction('PLAY_TACTIC', { cardUid: uid, targetSlot: null }, G =>
        playTactic(G, getViewingPlayerIdx(), uid, null)
      );
    },
    'end-turn': () => {
      if (!UI.G) return;
      const viewIdx = getViewingPlayerIdx();
      if (UI.G.isTutorial && Tutorial) {
        const chk = Tutorial.checkActionAllowed(UI.G, UI, 'END_TURN');
        if (!chk.ok) {
          Sound.playError();
          showToast(chk.hint, 'gold');
          return;
        }
      }
      if (!isLocalPlayersMainTurn(UI.G, viewIdx)) return;
      UI.selectedHandUid = null;
      UI.selectedAttackerSlot = null;
      dispatchGameAction('END_TURN', {}, G => {
        endTurn(G);
        if (G.mode === 'HOTSEAT' && G.phase === 'MAIN') {
          UI.hotseatPrivacyFor = G.activePlayer;
        }
        return true;
      });
    }
  };

  // Ordered data-attribute delegation table (checked before [data-action] & board click)
  const DATA_ATTR_HANDLERS = [
    ['data-shop-tab', (el, val) => openShopModal(val)],
    ['data-meta-shop-buy', (_el, val) => {
      if (!Shop) return;
      const r = Shop.buyItem(val);
      showToast(r.ok ? `已購入【${r.item.name}】！` : r.msg, r.ok ? 'success' : 'error');
      openShopModal();
      render();
    }],
    ['data-meta-shop-equip', (_el, val) => {
      if (!Shop) return;
      const r = Shop.equipItem(val);
      showToast(r.ok ? `已裝備【${r.item.name}】！` : r.msg, r.ok ? 'success' : 'error');
      openShopModal();
      render();
    }],
    ['data-campaign-mode', (_el, val) => { UI.campaignSetupMode = val; render(); }],
    ['data-campaign-faction', (_el, val) => { UI.campaignSetupFaction = val; UI.campaignSetupPackId = null; render(); }],
    ['data-campaign-pack', (_el, val) => { UI.campaignSetupPackId = val; render(); }],
    ['data-campaign-reward', (_el, val) => {
      if (Campaign && UI.campaignRun) { Campaign.pickRewardCard(UI.campaignRun, Number(val)); render(); }
    }],
    ['data-campaign-fork', (_el, val) => {
      if (Campaign && UI.campaignRun) { Campaign.pickForkChoice(UI.campaignRun, val); render(); }
    }],
    ['data-shop-buy-card', (_el, val) => {
      if (!Campaign || !UI.campaignRun) return;
      const r = Campaign.buyShopCard(UI.campaignRun, val);
      showToast(r.ok ? '招募成功！已加入北伐牌組' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-shop-buy-relic', (_el, val) => {
      if (!Campaign || !UI.campaignRun) return;
      const r = Campaign.buyShopRelic(UI.campaignRun, val);
      showToast(r.ok ? '軍印已納入囊中！' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-shop-remove-idx', (_el, val) => {
      if (!Campaign || !UI.campaignRun) return;
      const r = Campaign.useShopRemoveCard(UI.campaignRun, Number(val));
      if (r.ok) UI.campaignRemovingCard = false;
      showToast(r.ok ? '已裁撤該張卡牌！' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-profile-tab', (_el, val) => { UI.profileTab = val || 'ACHIEVEMENTS'; render(); }],
    ['data-equip-cardback', (_el, val) => {
      if (Profile && Profile.equipCardBack(val)) { showToast('已更換水墨卡背！', 'success'); render(); }
    }],
    ['data-equip-boardskin', (_el, val) => {
      if (Profile && Profile.equipBoardSkin && Profile.equipBoardSkin(val)) { showToast('已更換戰場桌布！', 'success'); render(); }
    }],
    ['data-equip-frame', (_el, val) => {
      if (Profile && Profile.equipFrame(val)) { showToast('已更換武將邊框！', 'success'); render(); }
    }],
    ['data-guide-tab', (_el, val) => openGuideFaqModal(val)],
    ['data-graveyard-filter', (_el, val) => {
      if (UI.graveyardModalOwner !== null) openGraveyardModal(UI.graveyardModalOwner, val);
    }],
    ['data-comms-tab', (_el, val) => {
      UI.comms.activeTab = val || 'ROAST_CLASSIC';
      render();
    }],
    ['data-send-comms', (_el, val) => {
      sendBattleComms(val);
    }],
    ['data-set-ai-diff', (_el, val) => { UI.aiDifficulty = val; setAIDifficulty(val); render(); }],
    ['data-prompt-enemy-card', (_el, val) => {
      if (!UI.G || !UI.G.pendingPrompt) return;
      const cardUid = Number(val);
      dispatchGameAction('RESOLVE_PROMPT', { response: { cardUid } }, G =>
        resolvePendingPrompt(G, getViewingPlayerIdx(), { cardUid })
      );
    }],
    ['data-prompt-choice', (_el, choiceId) => {
      if (!UI.G || !UI.G.pendingPrompt) return;
      dispatchGameAction('RESOLVE_PROMPT', { response: { choiceId } }, G =>
        resolvePendingPrompt(G, getViewingPlayerIdx(), { choiceId })
      );
    }],
    ['data-inspect-unit', (_el, val, e) => {
      if (!UI.G) return;
      e.stopPropagation();
      const [oIdx, sIdx] = val.split(':').map(Number);
      const u = UI.G.players[oIdx] && UI.G.players[oIdx].board[sIdx];
      if (u) openCardDetailModal(u, UI.G.players[oIdx].name);
    }],
    ['data-inspect-hand', (_el, val, e) => {
      if (!UI.G) return;
      e.stopPropagation();
      const uid = Number(val);
      const viewIdx = getViewingPlayerIdx();
      const c = UI.G.players[viewIdx] && UI.G.players[viewIdx].hand.find(x => x.uid === uid);
      if (c) openCardDetailModal(c, '手牌');
    }],
    ['data-inspect-card-id', (_el, cid) => {
      if (CARD_DB[cid]) openCardDetailModal(CARD_DB[cid], '已打出紀錄');
    }],
    ['data-luanwu-discard', (_el, val) => {
      if (!UI.G || !UI.G.pendingPrompt || UI.G.pendingPrompt.kind !== 'JIAXU_LUANWU') return;
      const cardUid = Number(val);
      dispatchGameAction('RESOLVE_PROMPT', { response: { mode: 'DISCARD', cardUid } }, G =>
        resolvePendingPrompt(G, G.pendingPrompt.owner, { mode: 'DISCARD', cardUid })
      );
    }],
    ['data-lobby-select-rec', (_el, fid) => {
      if (!RECOMMENDED_DECKS[fid]) return;
      if (UI.selectedRecommendedFaction === fid && UI.selectedSavedSlot === null) {
        UI.selectedRecommendedFaction = null;
      } else {
        UI.selectedRecommendedFaction = fid;
        UI.selectedSavedSlot = null;
        UI.p0Faction = fid;
        showToast(`已選用推薦牌組：${RECOMMENDED_DECKS[fid].name}`, 'success');
      }
      render();
    }],
    ['data-prompt-single-card', (_el, val) => {
      if (!UI.G || !UI.G.pendingPrompt) return;
      const cardUid = Number(val);
      dispatchGameAction('RESOLVE_PROMPT', { response: { cardUid } }, G =>
        resolvePendingPrompt(G, getViewingPlayerIdx(), { cardUid })
      );
    }],
    ['data-prompt-target', (_el, val) => {
      if (!UI.G || !UI.G.pendingPrompt) return;
      const slot = Number(val);
      dispatchGameAction('RESOLVE_PROMPT', { response: { slot } }, G =>
        resolvePendingPrompt(G, getViewingPlayerIdx(), { slot })
      );
    }],
    ['data-prompt-card', (_el, val) => {
      if (!UI.G || !UI.G.pendingPrompt) return;
      const uid = Number(val);
      const maxPick = UI.G.pendingPrompt.kind === 'ZHIHENG' ? UI.G.pendingPrompt.maxDiscard : UI.G.pendingPrompt.count;
      if (UI.promptSelected.has(uid)) UI.promptSelected.delete(uid);
      else if (UI.promptSelected.size < maxPick) UI.promptSelected.add(uid);
      render();
    }],
    ['data-comp-faction', (_el, val) => { UI.compFaction = val; openCompendiumModal(); }],
    ['data-comp-type', (_el, val) => { UI.compType = val; openCompendiumModal(); }],
    ['data-comp-set', (_el, val) => { UI.compSet = val; openCompendiumModal(); }],
    ['data-toggle-ai-basic', () => { UI.aiBasicOnly = !UI.aiBasicOnly; render(); }],
    ['data-set-mode', (_el, val) => { UI.lobbyMode = val; render(); }],
    ['data-set-first', (_el, val) => { UI.firstChoice = val; render(); }],
    ['data-lobby-select-slot', (_el, val) => {
      const idx = Number(val);
      const slot = savedDeckSlots[idx];
      if (!slot) return;
      if (UI.selectedSavedSlot === idx) {
        UI.selectedSavedSlot = null;
      } else {
        UI.selectedSavedSlot = idx;
        UI.selectedRecommendedFaction = null;
        UI.p0Faction = slot.faction;
      }
      render();
    }],
    ['data-db-select-slot', (_el, val) => {
      const idx = Number(val);
      UI.dbSlotIdx = idx;
      const slot = savedDeckSlots[idx];
      if (slot) {
        UI.dbFaction = slot.faction;
        UI.dbSubFaction = slot.subFaction || null;
        UI.dbCards = slot.cards.slice();
        UI.dbDeckName = slot.name;
      } else {
        UI.dbDeckName = `${FACTIONS[UI.dbFaction].name}自訂 ${idx + 1}`;
      }
      render();
    }],
    ['data-db-delete-slot', (_el, val) => {
      const idx = Number(val);
      deleteDeckSlot(idx);
      if (UI.selectedSavedSlot === idx) UI.selectedSavedSlot = null;
      showToast(`已刪除槽位 ${idx + 1} 的儲存卡組`);
      render();
    }],
    ['data-pick-faction', (_el, val) => {
      const [who, fid] = val.split(':');
      if (who === 'p0') {
        UI.p0Faction = fid;
        if (UI.selectedRecommendedFaction && UI.selectedRecommendedFaction !== fid) UI.selectedRecommendedFaction = null;
        if (UI.selectedSavedSlot !== null && savedDeckSlots[UI.selectedSavedSlot] && savedDeckSlots[UI.selectedSavedSlot].faction !== fid) {
          UI.selectedSavedSlot = null;
        }
      } else {
        UI.p1Faction = fid;
      }
      render();
    }],
    ['data-db-faction', (_el, val) => {
      UI.dbFaction = val;
      UI.dbCards = getDeckForFaction(UI.dbFaction);
      UI.dbSubFaction = validateDeck(UI.dbFaction, UI.dbCards).subFaction;
      render();
    }],
    ['data-db-subfaction', (_el, val) => {
      const nextSub = val || null;
      UI.dbSubFaction = nextSub;
      UI.dbCards = UI.dbCards.filter(id => {
        const c = CARD_DB[id];
        return c && (c.faction === UI.dbFaction || c.faction === 'NEU' || (nextSub && c.faction === nextSub && c.cost <= SUB_FACTION_MAX_COST));
      });
      render();
    }],
    ['data-db-add', (_el, id) => {
      const cnt = UI.dbCards.filter(x => x === id).length;
      if (cnt < MAX_COPIES && UI.dbCards.length < DECK_SIZE) {
        UI.dbCards.push(id);
        render();
      }
    }],
    ['data-db-remove', (_el, id) => {
      const idx = UI.dbCards.indexOf(id);
      if (idx !== -1) {
        UI.dbCards.splice(idx, 1);
        render();
      }
    }],
    ['data-mulligan-toggle', (_el, val) => {
      const uid = Number(val);
      if (UI.mulliganSelected.has(uid)) UI.mulliganSelected.delete(uid);
      else UI.mulliganSelected.add(uid);
      render();
    }]
  ];

  function checkTutorialGuard(G, actionType, payload) {
    if (!G || !G.isTutorial || !Tutorial) return true;
    const chk = Tutorial.checkActionAllowed(G, UI, actionType, payload);
    if (!chk.ok) {
      Sound.playError();
      showToast(chk.hint, 'gold');
      return false;
    }
    return true;
  }

  function handleHandCardInteract(G, viewIdx, uid) {
    if (!checkTutorialGuard(G, 'HAND_CARD', { uid })) return;
    const card = G.players[viewIdx].hand.find(c => c.uid === uid);
    if (!card) return;

    if (!canPlayCard(G, viewIdx, card)) {
      Sound.playError();
      const effCost = getEffectiveCardCostUI(G, viewIdx, card);
      const availFood = getTotalFood(G.players[viewIdx], card.type);
      if (availFood < effCost) {
        showToast(`糧草不足（需要 ${effCost}，目前 ${availFood}）`, 'error');
      } else if (card.type === 'GENERAL') {
        showToast('己方 5 個上陣位已滿，無法部署新武將', 'error');
      } else {
        showToast('目前場上無符合條件的合法目標', 'error');
      }
      return;
    }

    if (UI.selectedHandUid === uid && card.type === 'TACTIC' && card.target === 'none') {
      UI.selectedHandUid = null;
      dispatchGameAction('PLAY_TACTIC', { cardUid: uid, targetSlot: null }, state =>
        playTactic(state, viewIdx, uid, null)
      );
      return;
    }

    UI.selectedAttackerSlot = null;
    UI.selectedHandUid = UI.selectedHandUid === uid ? null : uid;
    render();
  }

  function handleMainPhaseBoardClick(e) {
    if (!UI.G || UI.G.phase !== 'MAIN') return;
    const G = UI.G;
    const viewIdx = getViewingPlayerIdx();
    if (!isLocalPlayersMainTurn(G, viewIdx)) return;

    const handEl = e.target.closest('[data-hand-card]');
    if (handEl) {
      handleHandCardInteract(G, viewIdx, Number(handEl.getAttribute('data-hand-card')));
      return;
    }

    const emptyEl = e.target.closest('[data-empty-slot]');
    if (emptyEl && UI.selectedHandUid !== null) {
      const [owner, slot] = emptyEl.getAttribute('data-empty-slot').split(':').map(Number);
      if (!checkTutorialGuard(G, 'DEPLOY_SLOT', { slot })) return;
      if (owner === viewIdx) {
        const card = G.players[viewIdx].hand.find(c => c.uid === UI.selectedHandUid);
        if (card && card.type === 'GENERAL') {
          const cardUid = card.uid;
          UI.selectedHandUid = null;
          dispatchGameAction('PLAY_GENERAL', { cardUid, slotIdx: slot }, state =>
            playGeneral(state, viewIdx, cardUid, slot)
          );
        }
      }
      return;
    }

    const unitEl = e.target.closest('[data-unit-click]');
    if (unitEl) {
      const [owner, slot] = unitEl.getAttribute('data-unit-click').split(':').map(Number);

      // 1) Casting a targeted tactic on a unit
      if (UI.selectedHandUid !== null) {
        const card = G.players[viewIdx].hand.find(c => c.uid === UI.selectedHandUid);
        if (card && card.type === 'TACTIC') {
          const resolvedTarget = resolveTacticTargetSlot(G, viewIdx, card, owner, slot);
          if (resolvedTarget !== null) {
            if (!checkTutorialGuard(G, 'CAST_ON_ALLY', { owner, slot: resolvedTarget })) return;
            const cardUid = card.uid;
            UI.selectedHandUid = null;
            dispatchGameAction('PLAY_TACTIC', { cardUid, targetSlot: resolvedTarget }, state =>
              playTactic(state, viewIdx, cardUid, resolvedTarget)
            );
            return;
          }
          const clickedUnit = G.players[owner] && G.players[owner].board[slot];
          if (clickedUnit && unitHasShroudUI(clickedUnit)) {
            Sound.playError();
            showToast('🔮【帷幕】武將無法成為單體／相鄰指向謀略的目標！', 'error');
            return;
          }
        }
      }

      // 2) Attacking an enemy unit with a selected attacker
      if (UI.selectedAttackerSlot !== null && owner !== viewIdx) {
        const valid = getValidAttackTargets(G, viewIdx, UI.selectedAttackerSlot);
        if (valid.slots.includes(slot)) {
          if (!checkTutorialGuard(G, 'ATTACK_UNIT', { owner, slot })) return;
          const atkSlot = UI.selectedAttackerSlot;
          UI.selectedAttackerSlot = null;
          dispatchGameAction('ATTACK', { attackerSlot: atkSlot, targetType: 'UNIT', targetSlot: slot }, state =>
            executeAttack(state, viewIdx, atkSlot, 'UNIT', slot)
          );
          return;
        }
        if (isProtectedByAdjacentGuard(G.players[1 - viewIdx].board, slot)) {
          Sound.playError();
          showToast('🛡️ 相鄰護衛原則：該敵方武將正受到相鄰「護衛」武將保護，無法直接普通攻擊！', 'error');
          return;
        }
      }

      // 3) Inspecting an enemy unit when nothing is selected
      if (owner !== viewIdx && UI.selectedAttackerSlot === null && UI.selectedHandUid === null) {
        const eu = G.players[owner] && G.players[owner].board[slot];
        if (eu) openCardDetailModal(eu, G.players[owner].name);
        return;
      }

      // 4) Selecting / toggling an allied unit
      if (owner === viewIdx) {
        const u = G.players[viewIdx].board[slot];
        if (!checkTutorialGuard(G, 'SELECT_UNIT', { owner, slot })) return;
        if (canUnitAttack(u, G) || canUseActiveSkill(G, viewIdx, slot)) {
          UI.selectedHandUid = null;
          UI.selectedAttackerSlot = UI.selectedAttackerSlot === slot ? null : slot;
          render();
        } else if (u && u.isPrep) {
          Sound.playError();
          showToast(`【${u.name}】正處於整備狀態，下個己方回合方可攻擊`, 'error');
        } else if (u) {
          Sound.playError();
          showToast(`【${u.name}】本回合攻擊次數已用盡`, 'error');
        }
      }
      return;
    }

    const heroEl = e.target.closest('[data-hero-click]');
    if (heroEl && UI.selectedAttackerSlot !== null) {
      const targetOwner = Number(heroEl.getAttribute('data-hero-click'));
      if (targetOwner !== viewIdx) {
        const valid = getValidAttackTargets(G, viewIdx, UI.selectedAttackerSlot);
        if (valid.canHitHero) {
          if (!checkTutorialGuard(G, 'ATTACK_HERO', { owner: targetOwner })) return;
          const atkSlot = UI.selectedAttackerSlot;
          UI.selectedAttackerSlot = null;
          dispatchGameAction('ATTACK', { attackerSlot: atkSlot, targetType: 'HERO', targetSlot: null }, state =>
            executeAttack(state, viewIdx, atkSlot, 'HERO')
          );
        } else {
          Sound.playError();
          showToast('無法直接攻擊敵方國力（敵方前排仍有武將，或鄧艾於登場回合無法直擊國力）！', 'error');
        }
      }
    }
  }

  document.addEventListener('click', (e) => {
    if (UI.comms && UI.comms.panelOpen) {
      const inPopover = e.target.closest('#battle-comms-popover');
      const inToggleBtn = e.target.closest('[data-action="toggle-comms-panel"]');
      if (!inPopover && !inToggleBtn) {
        UI.comms.panelOpen = false;
        const popEl = document.getElementById('battle-comms-popover');
        if (popEl && popEl.parentNode) popEl.parentNode.removeChild(popEl);
        const toggleBtn = document.querySelector('[data-action="toggle-comms-panel"]');
        if (toggleBtn) {
          toggleBtn.classList.remove('bg-amber-500/25', 'border-amber-400', 'text-amber-200');
          toggleBtn.classList.add('bg-slate-800/90', 'border-slate-600', 'text-slate-100');
        }
      }
    }

    if (e.target.hasAttribute('data-close-backdrop') || e.target.closest('[data-close-modal]')) {
      closeModal();
      return;
    }

    for (let i = 0; i < DATA_ATTR_HANDLERS.length; i++) {
      const [attr, fn] = DATA_ATTR_HANDLERS[i];
      const matched = e.target.closest(`[${attr}]`);
      if (matched) {
        fn(matched, matched.getAttribute(attr), e);
        return;
      }
    }

    // Graveyard button sits inside [data-hero-click]; only intercept when not aiming an attacker
    const graveBtn = e.target.closest('[data-open-graveyard]');
    if (graveBtn && UI.G && UI.selectedAttackerSlot === null) {
      openGraveyardModal(Number(graveBtn.getAttribute('data-open-graveyard')));
      return;
    }

    const actBtn = e.target.closest('[data-action]');
    if (actBtn) {
      const action = actBtn.getAttribute('data-action');
      const handler = ACTION_HANDLERS[action];
      if (handler) {
        handler(actBtn, e);
        return;
      }
    }

    handleMainPhaseBoardClick(e);
  });

  // Preserve controlled text inputs across background re-renders
  document.addEventListener('input', (e) => {
    if (e.target.id === 'online-room-input') {
      UI.onlineInputCode = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
    } else if (e.target.id === 'db-deck-name-input') {
      UI.dbDeckName = e.target.value;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      if (UI.comms && UI.comms.panelOpen) {
        UI.comms.panelOpen = false;
        render();
        return;
      }
      if (UI.selectedHandUid !== null || UI.selectedAttackerSlot !== null) {
        UI.selectedHandUid = null;
        UI.selectedAttackerSlot = null;
        render();
      }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.hasAttribute && e.target.hasAttribute('data-hand-card')) {
      if (!UI.G || UI.G.phase !== 'MAIN') return;
      const viewIdx = getViewingPlayerIdx();
      if (!isLocalPlayersMainTurn(UI.G, viewIdx)) return;
      e.preventDefault();
      handleHandCardInteract(UI.G, viewIdx, Number(e.target.getAttribute('data-hand-card')));
    }
  });

  // ==========================================================================
  // 12. Bootstrapping & Lifecycle Listeners
  // ==========================================================================
  try {
    const params = new URLSearchParams(location.search);
    const room = params.get('room');
    if (room) {
      UI.lobbyMode = 'ONLINE';
      UI.onlineInputCode = room.replace(/[^0-9]/g, '').slice(0, 6);
      const b = (params.get('b') || '').toUpperCase();
      if (['E', 'C', 'H'].includes(b)) UI.onlinePreferredBroker = b;
    }
  } catch (_) {}

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') handleOnlineResume();
    });
  }
  if (typeof global.addEventListener === 'function') {
    global.addEventListener('online', handleOnlineResume);
    global.addEventListener('beforeunload', () => {
      if (UI.onlineClient && UI.onlineClient.connected) cleanupOnlineSession(true);
    });
  }

  render();
  if (Tutorial && Tutorial.shouldAutoSpawn()) {
    openTutorialWelcomeModal();
  }
})(window);
