(function (global) {
  'use strict';

  // ==========================================================================
  // 1. Imports & Static Metadata
  // ==========================================================================
  const {
    FACTIONS, FACTION_LIST, BOARD_SIZE, SLOT_NAMES,
    MAX_FOOD_CAP, MAX_RESERVE_FOOD, MAX_SUB_FACTION_CARDS, SUB_FACTION_MAX_COST,
    DECK_SIZE, MAX_COPIES, EXPEDITION_MIN_DECK_SIZE, RARITY_META,
    DEFENSE_LINE_1V1, DEFENSE_LINE_CAMPAIGN, getHandLimit, DISCARD_CATEGORIES, BATTLE_COMMS,
    CARD_DB, getCardsForMode, buildBasicDeckForFaction, STARTER_DECKS, RECOMMENDED_DECKS,
    buildRandomLegalDeck, customDecks, MAX_SAVED_DECK_SLOTS, savedDeckSlots,
    saveDeckToSlot, deleteDeckSlot, validateDeck, getDeckForFaction,
    Sound, Stats, VFX, Profile, AchievementManager, Tutorial, Campaign, PostStage, ExpeditionStages, ExpeditionCards, OvertimeRegistry, Shop, Api,
    isUnitSilenced, getUnitAtk, getUnitMaxAttacks, unitHasGuard, unitHasSnipe,
    isProtectedByAdjacentGuard, canUnitAttack, canUseActiveSkill, createGameState, getEffectiveCardCost,
    getTotalFood, performMulligan, getValidAttackTargets, getValidTacticTargets,
    canPlayCard, playGeneral, playTactic, activateUnitSkill,
    resolvePendingPrompt, executeAttack, endTurn, forceTimeoutTurnEnd,
    AI_DIFFICULTIES, setAIDifficulty, getAIDifficulty,
    aiChooseMulligan, runAIStep
  } = global.Sanguo;

  const THEME_STORAGE_KEY = 'sanguo_theme_v34';
  const SETTINGS_STORAGE_KEY = 'zsb_settings_v1';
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
    COMBO: { label: '連擊', cls: 'kw-accent' },
    KILL: { label: '斬殺', cls: 'kw-offense' },
    ARMOR: { label: '護甲', cls: 'kw-guard' },
    GUARD: { label: '護衛', cls: 'kw-guard' },
    PIERCE: { label: '破甲', cls: 'kw-offense' },
    SHROUD: { label: '帷幕', cls: '' },
    RUSH: { label: '突襲', cls: 'kw-rush' },
    DEATHRATTLE: { label: '遺計', cls: '' },
    SNIPE: { label: '狙擊', cls: 'kw-accent' },
    DEFLECT: { label: '卸力', cls: 'kw-guard' }
  };

  const TACTIC_TARGET_LABELS = {
    none: '點擊施放',
    enemy_general: '指定敵將',
    enemy_adjacent_pair: '指定相鄰敵將',
    ally_general: '指定友將',
    ally_slot: '指定己方格位'
  };

  const PATCH_NOTES = [
    {
      version: 'v4.6',
      date: '2026-12-11',
      title: '北伐節奏調校・Boss 鎖血與反撲機制・水墨印譜升級',
      highlights: [
        '雙階段 Boss（司馬懿／曹叡／孫權／武侯鏡像）實裝強制鎖血（Phase-Gate Clamp），打穿閾值立即鎖血並免疫當回合後續國力傷；第 1/2/4/6 關新增逆風閥門【急調親衛】',
        '敵方「空場應急變招」：意圖關空場且我軍 ≥3 名時觸發【全軍反撲】（冷卻 2 回）；第 4/6 關曹真／郭淮人數落後獲 +2 糧與 +1 出牌補償',
        '新增第 6～10 關重甲與坐陣 Boss 反制詞綴【卸力】（>5 傷超出減半）與意圖【震懾】（下回合最高攻減半）；路線 B 第 8 關新增「登場護甲 -2」',
        '《青龍破軍偃月》調整為 +3/+2 與 50% 進位濺射＋溢出打臉；新增 75 軍資陣地【拒馬防線】；升級《武侯印譜》宣紙木刻蓋章彈窗佇列與 SFX'
      ]
    },
    {
      version: 'v4.5',
      date: '2026-12-09',
      title: '北伐終章雲端結算・《武侯印譜》隱藏成就系統',
      highlights: [
        '補齊北伐第 8～10 關加時終章伺服器端結算：雙倍銅錢、稱號【武侯再世】與【克復中原】、洛陽／江東／七星三印與傳說起始印璽全面雲端同步',
        '新增《武侯印譜》三層可見度成就系統（公開／密卷提示／真・隱藏 8 大成就），支援防劇透圖鑑與非阻塞水墨蓋章彈窗',
        '外觀藏館新增「稱號印記」裝備與「硃砂印章」陳列頁籤，可自由配戴所有解鎖稱號'
      ]
    },
    {
      version: 'v4.4',
      date: '2026-12-09',
      title: '1v1 新節奏・回合倒數計時與 8 位新名將',
      highlights: [
        '無帳號進度保留：自動建立雲端訪客帳號，並支援於註冊／登入訪客時安全匯入離線本機銅錢、成就與戰績',
        '同屏／連線計時制：1v1 雙人與好友連線對戰啟用「每回合 20 秒＋全場 1 分鐘備用時間」倒數鐘，超時自動結束回合',
        '新手教學自動引導：首次造訪之新玩家進入大廳將自動彈出新手導覽；標準 1v1 改為 25 國力（防線補償 15，北伐維持 30 / 20）',
        '武將平衡與擴充：微調關羽・馬超・孟獲・姜維；新增曹彰・程昱・祝融・糜竺・諸葛恪・孫堅・蒯良・陳登 8 位名將，並重製北伐第五關郝昭循環'
      ]
    },
    {
      version: 'v4.3',
      date: '2026-12-08',
      title: '北伐 1～10 關平衡重製・圖鑑分頁與更新日誌',
      highlights: [
        '北伐 1～10 關全面重製：實裝敵方雙軌手牌制、三大 Boss 坐陣模型（獨立擊退／本體直連／破陣反噬）與共通抗性',
        '加時終章 A/B/C 三線翻新：孫權、關羽幻影、曹操幻影、武侯鏡像全新意圖循環與七星燈倒數機制',
        '全卡牌圖鑑新增「北伐限定」專屬分頁與徽章標示，並排除敵方小兵保持版面清爽',
        '6 張北伐寶物全面改為本場消耗，《絕境死士》全程保底、Boss 關卡固定決戰優化'
      ]
    },
    {
      version: 'v4.2',
      date: '2026-12-08',
      title: '金石水墨標題大廳・PixelFX 與北伐終章',
      highlights: [
        '《紙上兵鋒》金石水墨標題大廳全面翻新與全新 Web Audio 音效系統',
        '整合 PixelFX 逐幀光柵化戰鬥特效（斬擊、破甲、灼燒、中毒、護盾與回復）',
        '北伐加時終章三線架構、軍令狀與背水軍議上線'
      ]
    },
    {
      version: 'v4.1',
      date: '2026-12-05',
      title: '權威伺服器經濟・藏寶閣與互動表情',
      highlights: [
        '新增 Node.js 伺服器權威後端、雲端帳號與不可篡改銅錢帳本（SQLite / Turso libSQL）',
        '軍需藏寶閣外觀商店、每日軍餉與對戰快捷表情互動（BATTLE_COMMS）'
      ]
    }
  ];

  function isExpeditionOnlyCard(c) {
    return Boolean(c && Array.isArray(c.modes) && c.modes.includes('expedition') && !c.modes.includes('1v1'));
  }

  function openPatchNotesModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `
      <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-3 sm:p-4" data-close-backdrop="1">
        <div class="ui-modal-box war-corners max-w-2xl w-full mobile-modal-box max-h-[85vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b ui-divider flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              ${uiIcon('scroll', 'ui-ico ui-text-accent')}
              <h2 class="font-serif-tc text-lg font-semibold ui-text-primary">版本更新日誌</h2>
              <span class="seal-stamp seal-accent num">${escapeHtml(PATCH_NOTES[0].version)}</span>
            </div>
            <button type="button" data-close-modal="1" class="mobile-modal-close ui-btn ui-btn-sm ui-btn-ghost" aria-label="關閉">${uiIcon('x')}</button>
          </div>
          <div class="p-4 sm:p-5 overflow-y-auto space-y-4">
            ${PATCH_NOTES.map((note, idx) => `
              <section class="ui-panel p-4 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class="seal-stamp ${idx === 0 ? 'seal-danger' : 'seal-accent'} num">${escapeHtml(note.version)}</span>
                    <h3 class="font-serif-tc font-bold text-sm sm:text-base ui-text-primary">${escapeHtml(note.title)}</h3>
                  </div>
                  <span class="text-xs ui-text-muted num">${escapeHtml(note.date)}</span>
                </div>
                <ul class="list-disc pl-5 space-y-1 text-xs sm:text-sm ui-text-secondary leading-relaxed">
                  ${note.highlights.map(item => `<li>${escapeHtml(item)}</li>`).join('')}
                </ul>
              </section>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function getRarityMeta(cardOrId) {
    const def = typeof cardOrId === 'string'
      ? CARD_DB[cardOrId]
      : (cardOrId && (CARD_DB[cardOrId.cardId || cardOrId.id] || cardOrId));
    const r = (def && def.rarity) || 'N';
    return (RARITY_META && RARITY_META[r]) || { id: r, label: '凡', frameClass: 'rarity-N', badgeClass: 'rarity-badge-N', refineCost: 30 };
  }

  function renderRarityBadge(cardOrId) {
    const m = getRarityMeta(cardOrId);
    return `<span class="rarity-badge ${m.badgeClass}" title="${escapeHtml(m.title || m.label)}">${escapeHtml(m.label)}</span>`;
  }

  const SHOP_TABS = [
    { id: 'ALL', label: '全部商品' },
    { id: 'CARD_BACK', label: '水墨卡背' },
    { id: 'UNIT_FRAME', label: '武將邊框' },
    { id: 'BOARD_SKIN', label: '戰場桌布' },
    { id: 'TITLE', label: '稱號印記' }
  ];

  const SHOP_RARITY_LABELS = {
    COMMON: '普通',
    RARE: '稀有',
    EPIC: '史詩',
    LEGENDARY: '典藏'
  };

  const BOARD_SKIN_CATALOG = [
    { id: 'default', name: '預設水墨戰場', desc: '經典深墨／宣紙水墨戰場底圖', previewClass: 'shop-prev-default' },
    { id: 'bamboo_desk', name: '隆中竹簡案几', desc: '沉靜松煙青竹雕版戰場桌面', previewClass: 'shop-prev-board-bamboo' },
    { id: 'redcliff_night', name: '赤壁夜火江面', desc: '赤壁水波硃砂暗紅戰場桌面', previewClass: 'shop-prev-board-redcliff' },
    { id: 'luoyang_palace', name: '洛陽皇城金殿', desc: '典藏暗金回紋宮殿案台', previewClass: 'shop-prev-board-luoyang' }
  ];

  // Unified 16x16 stroke-1.5 SVG icon library (Lucide-aligned)
  const UI_ICON_PATHS = {
    swords: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" y1="14" x2="9" y2="18"/><line x1="7" y1="17" x2="4" y2="20"/><line x1="3" y1="19" x2="5" y2="21"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    wheat: '<path d="M2 22 16 8"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z"/>',
    warehouse: '<path d="M3 21h18"/><path d="M5 21V9l7-4 7 4v12"/><path d="M9 21v-6h6v6"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    archive: '<rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    scroll: '<path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    skip: '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    mute: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
    store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    snowflake: '<line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/>',
    skull: '<circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="M8 20v2h8v-2"/><path d="m12.5 17-.5-1-.5 1h1z"/><path d="M16 20a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    wind: '<path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    cards: '<rect x="3" y="4" width="14" height="18" rx="2"/><path d="M17 7h2a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    accessibility: '<circle cx="12" cy="5" r="2"/><path d="M5 9h14"/><path d="M12 9v6"/><path d="m9 21 3-6 3 6"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'
  };

  function uiIcon(name, cls = 'ui-ico') {
    const body = UI_ICON_PATHS[name] || UI_ICON_PATHS.info;
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  // Classical seal glyph for every general/tactic card (replaces system emojis)
  function renderCardSeal(cardOrUnit, size = 'sm') {
    if (!cardOrUnit) return '';
    const f = FACTIONS[cardOrUnit.faction] || FACTIONS.NEU;
    const isTactic = cardOrUnit.type === 'TACTIC';
    const rawName = (cardOrUnit.name || '').trim();
    const glyph = isTactic ? '計' : (rawName ? rawName.charAt(0) : '將');
    const sizeCls = size === 'lg' ? 'card-seal-lg' : '';
    return `<span class="card-seal ${sizeCls} ${f.badgeBg}">${escapeHtml(glyph)}</span>`;
  }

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

  function loadStoredSettings() {
    const fallback = {
      animSpeed: 'normal',
      screenShake: true,
      highContrast: false,
      fontScale: '100',
      colorblindMode: false,
      showShortcuts: true
    };
    try {
      const raw = safeStorageGet(SETTINGS_STORAGE_KEY, null);
      if (!raw) return fallback;
      const p = JSON.parse(raw);
      return {
        animSpeed: ['normal', 'fast', 'reduced'].includes(p.animSpeed) ? p.animSpeed : 'normal',
        screenShake: p.screenShake !== false,
        highContrast: Boolean(p.highContrast),
        fontScale: ['100', '115', '130'].includes(String(p.fontScale)) ? String(p.fontScale) : '100',
        colorblindMode: Boolean(p.colorblindMode),
        showShortcuts: p.showShortcuts !== false
      };
    } catch (_) {
      return fallback;
    }
  }

  function saveStoredSettings(s) {
    try {
      safeStorageSet(SETTINGS_STORAGE_KEY, JSON.stringify(s));
    } catch (_) {}
  }

  const UI = {
    screen: 'LOBBY',
    lobbyMode: 'AI',
    aiDifficulty: 'normal',
    p0Faction: 'SHU',
    p1Faction: 'WEI',
    firstChoice: 'RANDOM',
    G: null,
    isPaused: false,
    pauseConfirmAction: null,
    settingsTab: 'AUDIO_VISUAL',
    settings: loadStoredSettings(),
    selectedHandUid: null,
    selectedAttackerSlot: null,
    mulliganSelected: new Set(),
    promptSelected: new Set(),
    hotseatPrivacyFor: null,
    theme: safeStorageGet(THEME_STORAGE_KEY, 'dark'),
    showLogDrawer: false,
    showPlayedCol: (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true),
    aiTimer: null,
    turnClockTimer: null,
    onlineClockOffsetMs: 0,
    _tutorialAutoChecked: false,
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
    dbFilterType: 'ALL',
    dbFilterCost: 'ALL',
    compFaction: 'ALL',
    compType: 'ALL',
    compSet: 'ALL',
    aiBasicOnly: false,
    guideTab: 'TUTORIAL',
    profileTab: 'ACHIEVEMENTS',
    shopTab: 'ALL',
    shopBusy: false,
    bonusBusy: false,
    oneTimeBonusBusy: false,
    accountTab: 'LOGIN',
    accountBusy: false,
    accountError: '',
    accountLedger: null,
    accountLedgerLoading: false,
    campaignRun: null,
    campaignSetupMode: 'EXPEDITION',
    campaignSetupFaction: 'SHU',
    campaignSetupPackId: null,
    campaignSetupStarterSeal: 'relic_yushan',
    campaignSetupRoute: null,
    campaignRemovingCard: false,
    campaignCampTab: 'FORTIFY',
    campaignFortifySlot: 0,
    campaignRefineTarget: null,
    campaignImprintFrom: null,
    campaignImprintMod: null,
    campaignRoutePick: 'STEADY',
    campaignDecreePick: null,
    campaignCouncilChoice: null,
    campaignEventPickOption: null,
    intentTooltipOpen: false,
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
    if (u.id === 'qun_chendeng' && (u.slot === 0 || u.slot === BOARD_SIZE - 1)) return true;
    return (Array.isArray(u.keywords) && u.keywords.includes('SHROUD')) ||
      Boolean(u.liruBondedShroud) ||
      (Array.isArray(u.effects) && u.effects.some(e => e.type === 'shroud_buff'));
  }

  function getEffectiveCardCostUI(G, pIdx, card) {
    if (!card) return 0;
    if (typeof getEffectiveCardCost === 'function' && G && G.players && G.players[pIdx]) {
      return getEffectiveCardCost(G, pIdx, card, null);
    }
    return card.cost;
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
    if (card.target === 'ally_slot' && clickedOwner === viewIdx) {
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
    const toneCls = tone === 'error'
      ? 'border-[var(--sem-neg-border)] text-[var(--sem-neg)]'
      : tone === 'success'
      ? 'border-[var(--sem-pos-border)] text-[var(--sem-pos)]'
      : 'border-[var(--accent-border)] text-[var(--text-primary)]';
    el.className = `px-4 py-2 rounded-lg bg-[var(--bg-card)] border text-sm font-medium shadow-lg transition-[opacity,transform] duration-200 ${toneCls}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      setTimeout(() => el.remove(), 220);
    }, 2200);
  }

  function ensureFxStyles() {
    // Combat VFX & banner styles are consolidated in css/vfx.css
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
    const cls = `tactic-showcase-card w-[290px] sm:w-[340px] ui-modal-box war-corners p-4 ${isMine ? 'border-[var(--accent)]' : 'border-[var(--sem-neg)]'}`;
    const html = `
      <div class="flex items-center justify-between gap-2 mb-2.5">
        <span class="seal-stamp ${isMine ? 'seal-accent' : 'seal-danger'}">
          ${isMine ? '我方施放謀略' : '敵軍施放謀略'}・${escapeHtml(evt.ownerName)}
        </span>
        <span class="cost-medallion">${c.cost} 糧</span>
      </div>
      <div class="flex items-start gap-3">
        ${renderCardSeal(c, 'lg')}
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="font-serif-tc text-base font-bold ui-text-primary truncate">${escapeHtml(c.name)}</span>
            <span class="seal-stamp ${f.badgeBg}">${f.name}</span>
          </div>
          <p class="text-xs ui-text-secondary mt-1 leading-relaxed">${escapeHtml(c.text)}</p>
          ${c.flavor ? `<p class="text-[11px] ui-text-muted mt-1 font-serif-tc">${escapeHtml(c.flavor)}</p>` : ''}
        </div>
      </div>
    `;
    mountShowcaseBanner('tactic-banner-root', cls, html, 1450);
  }

  function showSkillShowcase(evt) {
    const isMine = evt.owner === getViewingPlayerIdx();
    const f = FACTIONS[evt.faction] || FACTIONS.NEU;
    const cls = `skill-showcase-banner war-corners flex items-center gap-3 px-4 py-2.5 ui-modal-box max-w-[92vw] ${isMine ? 'border-[var(--accent-border)]' : 'border-[var(--sem-neg-border)]'}`;
    const glyph = (evt.unitName || '技').charAt(0);
    const html = `
      <span class="card-seal ${f.badgeBg}">${escapeHtml(glyph)}</span>
      <div class="min-w-0">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="font-serif-tc font-bold text-sm ui-text-primary">${escapeHtml(evt.unitName)}・${escapeHtml(evt.skillName)}</span>
          <span class="seal-stamp ${f.badgeBg}">${f.name}</span>
        </div>
        <div class="text-xs ui-text-secondary mt-0.5">${escapeHtml(evt.desc)}</div>
      </div>
    `;
    mountShowcaseBanner('skill-banner-root', cls, html, 1400);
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
    clearTurnClockTimer();
    UI.onlineClockOffsetMs = 0;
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
        showToast('網路波動，正在嘗試自動重連…', 'gold');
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
        if (wasReconnecting) showToast('連線已恢復，正在同步戰局…', 'success');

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
    clone.hostNow = Date.now();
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
    if (Api && typeof Api.isAuthenticated === 'function' && Api.isAuthenticated()) {
      const matchRef = UI.G;
      Api.startMatch({
        mode: 'ONLINE',
        p0Faction: matchRef.players[0].faction,
        p1Faction: matchRef.players[1].faction
      }).then(res => {
        if (res && res.ok && res.matchId) matchRef._serverMatchId = res.matchId;
      }).catch(() => {});
    }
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
      const incoming = msg.state;
      UI.onlineClockOffsetMs = incoming.hostNow ? (Date.now() - incoming.hostNow) : 0;
      delete incoming.hostNow;
      UI.G = incoming;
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
    if (UI.isPaused && G.mode !== 'ONLINE') return;
    if (UI.devAiPaused && G.mode !== 'ONLINE') return;

    if (G.phase === 'MULLIGAN' && G.players[G.mulliganActor] && G.players[G.mulliganActor].isAI) {
      UI.aiTimer = setTimeout(() => {
        if (!UI.G || UI.G !== G || G.phase !== 'MULLIGAN') return;
        if (UI.isPaused && G.mode !== 'ONLINE') return;
        const swaps = aiChooseMulligan(G, G.mulliganActor);
        performMulligan(G, G.mulliganActor, swaps);
        render();
        scheduleAITurnIfNeeded();
      }, 550);
      return;
    }

    if (G.phase === 'MAIN' && G.players[G.activePlayer] && G.players[G.activePlayer].isAI) {
      if (G.pendingPrompt && !G.players[G.pendingPrompt.owner].isAI) return;

      const vfxWait = (VFX && typeof VFX.getLockRemainingMs === 'function') ? VFX.getLockRemainingMs() : 0;
      const delay = Math.max(UI._nextAiDelay || 620, vfxWait > 0 ? vfxWait + 140 : 0);
      UI._nextAiDelay = 620;
      if (UI._aiTurnTracker !== G.turnNumber) {
        UI._aiTurnTracker = G.turnNumber;
        UI._aiStepsThisTurn = 0;
      }
      UI.aiTimer = setTimeout(() => {
        UI.aiTimer = null;
        if (!UI.G || UI.G !== G || G.phase !== 'MAIN' || !G.players[G.activePlayer].isAI) return;
        if (UI.isPaused && G.mode !== 'ONLINE') return;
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
    UI.isPaused = false;
    UI.pauseConfirmAction = null;
    resetMatchSelections(null);
    UI.G = Tutorial.createTutorialGameState();
    UI.screen = 'GAME';
    Sound.playTurn();
    render();
  }

  function startNewMatch() {
    clearAiTimer();
    closeModal();
    UI.isPaused = false;
    UI.pauseConfirmAction = null;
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
    if (Api && typeof Api.isAuthenticated === 'function' && Api.isAuthenticated()) {
      const matchRef = UI.G;
      Api.startMatch({
        mode: UI.lobbyMode,
        p0Faction: matchRef.players[0].faction,
        p1Faction: matchRef.players[1].faction
      }).then(res => {
        if (res && res.ok && res.matchId) matchRef._serverMatchId = res.matchId;
      }).catch(() => {});
    }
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
    return `<span class="kw-badge ${meta.cls}">${meta.label}</span>`;
  }

  function renderPromptCardTile(c, { dataAttr, dataVal, isSelected = false, selectedLabel = '', subNote = '', borderClass = '', interactive = true }) {
    const f = FACTIONS[c.faction] || FACTIONS.NEU;
    const activeCls = isSelected
      ? 'border-[var(--sem-neg)] bg-[var(--sem-neg-soft)]'
      : `hover:border-[var(--accent-border)] ${borderClass}`;
    const inner = `
      <div class="flex justify-between items-center gap-2">
        <span class="seal-stamp seal-accent num">${c.cost} 糧</span>
        <span class="seal-stamp ${f.badgeBg}">${f.name}</span>
      </div>
      <div class="flex items-center gap-2 mt-2">
        ${renderCardSeal(c)}
        <span class="font-serif-tc font-semibold text-sm ui-text-primary truncate">${escapeHtml(c.name)}</span>
      </div>
      ${subNote ? `<div class="text-[11px] ui-text-accent mt-1">${subNote}</div>` : ''}
      <p class="text-[11px] ui-text-secondary mt-1 line-clamp-2">${escapeHtml(c.text)}</p>
      ${isSelected && selectedLabel ? `<div class="mt-2 text-xs font-medium ui-text-neg">${selectedLabel}</div>` : ''}
    `;
    if (!interactive) {
      return `<div class="ui-panel p-3">${inner}</div>`;
    }
    return `
      <button type="button" ${dataAttr}="${dataVal}" class="ui-pick-card ${activeCls}">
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
      <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4">
        <div class="ui-modal-box war-corners max-w-lg w-full overflow-hidden">
          <div class="px-6 py-5 border-b ui-divider text-center">
            <div class="inline-flex items-center justify-center gap-2.5">
              <span class="lobby-brand-seal">鋒</span>
              <h2 class="font-serif-tc text-2xl font-bold ui-text-primary">紙上兵鋒</h2>
              <span class="seal-stamp seal-accent">新手演武</span>
            </div>
            <p class="text-xs sm:text-sm ui-text-secondary mt-2 leading-relaxed">
              初次踏入三國戰場，可用兩分鐘互動實戰學會部署排陣、相鄰護衛、糧倉施計與斬殺取勝。
            </p>
          </div>
          <div class="p-6 space-y-4 text-xs sm:text-sm ui-text-secondary">
            <div class="ui-panel-soft p-3.5 space-y-2 leading-relaxed">
              <div class="flex items-start gap-2">${uiIcon('shield', 'ui-ico mt-0.5 ui-text-accent')}<span><strong class="ui-text-primary font-medium">五格排陣與護衛</strong>：親手將武將部署至中軍，保護左右相鄰友軍</span></div>
              <div class="flex items-start gap-2">${uiIcon('wheat', 'ui-ico mt-0.5 ui-text-accent')}<span><strong class="ui-text-primary font-medium">糧草與糧倉調度</strong>：體驗剩餘糧草自動屯入糧倉，並用糧倉打出謀略</span></div>
              <div class="flex items-start gap-2">${uiIcon('swords', 'ui-ico mt-0.5 ui-text-accent')}<span><strong class="ui-text-primary font-medium">突襲與直擊國力</strong>：擊破敵陣後直取對手國力，將其降至 0 獲勝</span></div>
            </div>
            <div class="flex flex-col gap-2">
              <button type="button" data-action="start-tutorial" class="ui-btn ui-btn-lg ui-btn-primary w-full">
                ${uiIcon('swords')}
                <span>開始互動實戰教學（推薦新手）</span>
              </button>
              <button type="button" data-action="dismiss-tutorial-welcome" class="ui-btn w-full">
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
        <div class="ui-panel-soft p-3.5 text-xs ui-text-primary leading-relaxed border-[var(--accent-border)]">
          <strong class="ui-text-accent font-medium">遊戲目標</strong>：把對手的「國力」（標準 1v1 初始 25 點／北伐遠征 30 點）降至 0 以下即獲勝。每回合運用糧草部署武將、施放謀略並安排五格站位。
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="ui-panel p-3.5">
            <div class="ui-text-accent font-medium text-sm mb-1.5">1. 起手、糧草與糧倉</div>
            <ul class="list-disc pl-4 space-y-1 text-xs ui-text-secondary leading-relaxed">
              <li>先手拿 3 張手牌（首回合不抽牌）；後手拿 4 張且第 1 回合抽 1 張牌並獲得《急行軍》。</li>
              <li>起手調度建議留下 1 至 3 費武將，確保前期穩定鋪場。</li>
              <li>糧草隨回合自動成長，個人上限預設 8 糧，可透過《屯田積糧》或荀彧擴充至 10 糧。</li>
              <li>回合結束未用完的普通糧草會自動存入「糧倉」（上限 3 點，李嚴在場上限 +1），供謀略牌與主動技使用。</li>
            </ul>
          </div>

          <div class="ui-panel p-3.5">
            <div class="ui-text-accent font-medium text-sm mb-1.5">2. 五格排陣與「相鄰護衛」</div>
            <ul class="list-disc pl-4 space-y-1 text-xs ui-text-secondary leading-relaxed">
              <li>戰場分為 1 至 5 號位，沒有固定前排，但帶「護衛」的武將會保護左右相鄰一格的非護衛友軍。</li>
              <li>把高攻低血武將（如黃忠、呂布、貂蟬）放在護衛旁邊，能大幅提升存活率。</li>
              <li>2 號位、4 號位可同時掩護左右兩格，也能觸發【聲東擊西】抽牌加成。</li>
            </ul>
          </div>

          <div class="ui-panel p-3.5">
            <div class="ui-text-accent font-medium text-sm mb-1.5">3. 卡面資訊、出牌與紀錄</div>
            <ul class="list-disc pl-4 space-y-1 text-xs ui-text-secondary leading-relaxed">
              <li>點擊卡片說明按鈕、點擊敵方非目標武將，或選中己方牌後按「查看完整說明」，即可檢視完整效果。</li>
              <li>點手牌武將再點己方空格上陣；點綠框武將再點敵將或敵方空場國力條攻擊；點帶「主動」標記的武將可於操作列發動技能。</li>
              <li>右側「出牌紀錄」可追蹤雙方已打出卡牌；頂列可切換深墨／宣紙雙主題。</li>
            </ul>
          </div>

          <div class="ui-panel p-3.5">
            <div class="ui-text-accent font-medium text-sm mb-1.5">4. 國力防線、手牌上限與組牌</div>
            <ul class="list-disc pl-4 space-y-1 text-xs ui-text-secondary leading-relaxed">
              <li>當己方國力首次跌至防線（1v1 為 ≤ 15、北伐為 ≤ 20）時，下一個己方回合開始額外抽 1 張牌並獲得 +1 點臨時糧草（每場限 1 次）。</li>
              <li>動態手牌上限隨國力遞減：1v1 為 16–25 上限 8 張、9–15 上限 6 張、1–8 上限 4 張（北伐為 21–30 / 11–20 / 1–10）。</li>
              <li>同屏雙人與線上對戰每回合限時 20 秒，另附每場 1 分鐘不回復備用思考時間（AI 與北伐不限時）。</li>
              <li>支援 ${MAX_SAVED_DECK_SLOTS} 組自訂卡組存檔與 4 套官方推薦卡組；單人 AI 每場隨機配置合法 30 張牌組。</li>
            </ul>
          </div>
        </div>

        <div class="ui-panel p-3.5 space-y-2">
          <div class="ui-text-accent font-medium text-sm">進階規則速查</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs ui-text-secondary leading-relaxed">
            <div><strong class="ui-text-primary font-medium">糧草成長曲線</strong>：<span class="num">1→2→3→4→5→5→6→6→7→7→8</span>，上限可擴至 <span class="num">10</span>。</div>
            <div><strong class="ui-text-primary font-medium">傷害與狀態</strong>：僅「普通攻擊」可被護甲抵銷；謀略、技能、灼燒與中毒無視護甲。中毒每回合扣 1 血且攻擊力 -1；鐵索受傷時左右相鄰敵將同步受 1 傷。</div>
            <div><strong class="ui-text-primary font-medium">副陣營與卡池</strong>：副陣營外掛上限 ${MAX_SUB_FACTION_CARDS} 張且費用 ≤ ${SUB_FACTION_MAX_COST}，可在大廳切換僅用基本版對戰 AI。</div>
          </div>
        </div>
      </div>
    `;

    const faqHtml = `
      <div class="space-y-3 text-xs sm:text-sm">
        <div class="ui-panel p-4 space-y-2.5">
          <div class="font-medium ui-text-accent text-sm">九大關鍵字與實戰範例</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs ui-text-secondary leading-relaxed">
            <div class="ui-panel-soft p-2.5">
              <div class="mb-1 flex items-center gap-1.5">${keywordBadgeHtml('GUARD')} <strong class="ui-text-primary font-medium">保護左右相鄰友軍</strong></div>
              保護與自身左右相鄰（各 1 格）的非護衛友軍免受敵方普通攻擊。<br/>
              <span class="ui-text-muted">例：曹仁站 3 號位時，敵方普攻不能打 2 號位或 4 號位友軍。</span>
            </div>
            <div class="ui-panel-soft p-2.5">
              <div class="mb-1 flex items-center gap-1.5">${keywordBadgeHtml('ARMOR')} <strong class="ui-text-primary font-medium">抵銷普通攻擊傷害</strong></div>
              受普通攻擊時先扣除護甲值，己方回合開始會重置；謀略、技能與灼燒無視護甲。<br/>
              <span class="ui-text-muted">例：于禁有 2 點護甲，受 3 攻普攻只扣 1 血，但吃 3 傷【鐵騎突襲】扣 3 血。</span>
            </div>
            <div class="ui-panel-soft p-2.5">
              <div class="mb-1 flex items-center gap-1.5">${keywordBadgeHtml('PIERCE')} <strong class="ui-text-primary font-medium">普攻無視護甲</strong></div>
              發動普通攻擊時完全無視目標護甲，直接扣除生命值。<br/>
              <span class="ui-text-muted">例：關羽攻擊帶護甲的曹仁時，直接造成全額生命傷害。</span>
            </div>
            <div class="ui-panel-soft p-2.5">
              <div class="mb-1 flex items-center gap-1.5">${keywordBadgeHtml('RUSH')} <strong class="ui-text-primary font-medium">登場即可攻擊</strong></div>
              部署上場當回合不進入「整備中」，可立刻攻擊敵方武將或空場國力。<br/>
              <span class="ui-text-muted">例：張飛、馬超上場即可解場（鄧艾登場當回合不可直擊國力）。</span>
            </div>
            <div class="ui-panel-soft p-2.5">
              <div class="mb-1 flex items-center gap-1.5">${keywordBadgeHtml('COMBO')} <strong class="ui-text-primary font-medium">每回合可攻擊兩次</strong></div>
              解除整備後，單一己方回合內最多可主動發動 2 次普通攻擊。<br/>
              <span class="ui-text-muted">例：趙雲、孫策先擊破敵方護衛，再立刻發動第二次攻擊。</span>
            </div>
            <div class="ui-panel-soft p-2.5">
              <div class="mb-1 flex items-center gap-1.5">${keywordBadgeHtml('KILL')} <strong class="ui-text-primary font-medium">擊殺敵將觸發獎勵</strong></div>
              主動攻擊或防守反擊擊殺敵方武將時，皆會觸發專屬效果。<br/>
              <span class="ui-text-muted">例：關羽擊殺抽牌並打敵國力；呂布斬殺後可額外再攻 1 次。</span>
            </div>
            <div class="ui-panel-soft p-2.5">
              <div class="mb-1 flex items-center gap-1.5">${keywordBadgeHtml('DEATHRATTLE')} <strong class="ui-text-primary font-medium">陣亡時觸發效果</strong></div>
              武將生命值歸零陣亡進入墓地時自動發動（先被沉默則不觸發）。<br/>
              <span class="ui-text-muted">例：郭嘉陣亡抽牌；張角陣亡對敵全體武將造成 1 點傷害。</span>
            </div>
            <div class="ui-panel-soft p-2.5">
              <div class="mb-1 flex items-center gap-1.5">${keywordBadgeHtml('SNIPE')} <strong class="ui-text-primary font-medium">普攻無視護衛保護</strong></div>
              普通攻擊可繞過敵方相鄰護衛，直接瞄準任意存活敵將。<br/>
              <span class="ui-text-muted">例：黃忠越過王平狙擊後排諸葛亮，且打受護衛保護目標額外 +2 傷並無視護甲。</span>
            </div>
            <div class="ui-panel-soft p-2.5 sm:col-span-2">
              <div class="mb-1 flex items-center gap-1.5">${keywordBadgeHtml('SHROUD')} <strong class="ui-text-primary font-medium">無法成為指向性謀略目標</strong></div>
              不能被「指定單一／相鄰武將」的謀略牌選為目標（仍會受全體謀略、普攻與不限帷幕技能影響）。<br/>
              <span class="ui-text-muted">例：諸葛亮、陸遜、曹操不能被【出師北伐】指定，但會吃到【火燒赤壁】全體傷害。</span>
            </div>
          </div>
        </div>
        <div class="ui-panel p-3.5">
          <div class="font-medium ui-text-accent">什麼是「臨時護甲」？與基礎護甲有何不同？</div>
          <p class="ui-text-secondary mt-1 leading-relaxed">臨時護甲由技能或謀略（如《空城計》、甄姬、曹仁、諸葛亮）附加，直接疊加於當前護甲上。受普通攻擊時先消耗護甲抵銷傷害，到期後未消耗完的臨時護甲會消失，無法抵銷謀略、技能、灼燒或中毒傷害。</p>
        </div>
        <div class="ui-panel p-3.5">
          <div class="font-medium ui-text-accent">Q1：國力防線補償會重複觸發嗎？</div>
          <p class="ui-text-secondary mt-1 leading-relaxed">當任一方國力首次跌至 ≤ 20 時立即標記觸發，並在該玩家下一個己方回合開始時額外抽 1 張牌與獲得 +1 點臨時糧草，每場對局每人僅限 1 次。</p>
        </div>
        <div class="ui-panel p-3.5">
          <div class="font-medium ui-text-accent">Q2：為何鄧艾在登場回合不能直擊敵方國力？</div>
          <p class="ui-text-secondary mt-1 leading-relaxed">一般武將登場會進入整備；突襲武將可立即攻擊敵將或空場國力。為平衡節奏，鄧艾登場當回合無法攻擊敵方國力，下一回合起可無視敵陣直擊國力。</p>
        </div>
        <div class="ui-panel p-3.5">
          <div class="font-medium ui-text-accent">Q3：牌庫抽乾且沒有武將時如何判定勝負？</div>
          <p class="ui-text-secondary mt-1 leading-relaxed">當一方牌庫為 0 且場上與手牌均無武將牌，而另一方仍有武將時，直接判定有武將方獲勝；若雙方都無牌庫且無武將，待可用謀略打完後比較剩餘國力分勝負。</p>
        </div>
        <div class="ui-panel p-3.5">
          <div class="font-medium ui-text-accent">Q4：如何與好友線上 1v1 對戰？</div>
          <p class="ui-text-secondary mt-1 leading-relaxed">在大廳將對戰模式切換為「線上好友」，選好出戰陣營後按「建立房間」，將 4 位數房號或邀請連結傳給好友即可直接連線開戰。</p>
        </div>
      </div>
    `;

    root.innerHTML = `
      <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4" data-close-backdrop="1">
        <div class="ui-modal-box max-w-3xl w-full mobile-modal-box max-h-[86vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b ui-divider flex items-center justify-between">
            <div class="flex items-center gap-2">
              ${uiIcon('book', 'ui-ico ui-text-accent')}
              <h2 class="font-serif-tc text-lg font-semibold ui-text-primary">規則教學與常見問題</h2>
            </div>
            <button type="button" data-close-modal="1" class="mobile-modal-close ui-btn ui-btn-sm ui-btn-ghost" aria-label="關閉">${uiIcon('x')}</button>
          </div>
          <div class="px-5 py-2.5 border-b ui-divider flex gap-2">
            <button type="button" data-guide-tab="TUTORIAL" class="ui-btn ui-btn-sm ${isTut ? 'ui-btn-primary' : ''}">
              ${uiIcon('book', 'ui-ico ui-ico-sm')}
              <span>遊戲教學與規則</span>
            </button>
            <button type="button" data-guide-tab="FAQ" class="ui-btn ui-btn-sm ${!isTut ? 'ui-btn-primary' : ''}">
              ${uiIcon('help', 'ui-ico ui-ico-sm')}
              <span>常見問題 FAQ</span>
            </button>
          </div>
          <div class="p-5 overflow-y-auto">${isTut ? tutorialHtml : faqHtml}</div>
          <div class="px-5 py-3 border-t ui-divider flex justify-end">
            <button type="button" data-close-modal="1" class="ui-btn ui-btn-primary">開始征戰</button>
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
      return { cls: 'seal-danger', defaultLabel: '陣亡武將', dotCls: 'bg-[var(--sem-neg)]' };
    }
    if (category === 'TACTIC') {
      return { cls: 'kw-guard', defaultLabel: '計策施放', dotCls: 'bg-[var(--sem-armor)]' };
    }
    return { cls: '', defaultLabel: '棄置／爆牌', dotCls: 'bg-[var(--text-muted)]' };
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
      const meta = (DISCARD_CATEGORIES && DISCARD_CATEGORIES[catId]) || { id: catId, label: catId, iconName: 'layers' };
      const active = validFilter === catId;
      return `
        <button type="button" data-graveyard-filter="${catId}"
          class="ui-btn ui-btn-sm ${active ? 'ui-btn-active' : ''}">
          ${uiIcon(meta.iconName || 'layers', 'ui-ico ui-ico-sm')}
          <span>${meta.label}</span>
          <span class="num text-[11px] ui-text-muted">${counts[catId]}</span>
        </button>
      `;
    }).join('');

    const items = filtered.length === 0
      ? `<p class="ui-text-muted text-sm py-10 text-center">${p.graveyard.length === 0 ? '棄牌堆目前空無一物' : '此分類下尚無卡牌'}</p>`
      : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${filtered.map(c => {
          const f = FACTIONS[c.faction] || FACTIONS.NEU;
          const cat = getDiscardCategory(c);
          const badge = getDiscardBadgeMeta(cat);
          const reasonLabel = c.discardReason || badge.defaultLabel;
          return `
            <div class="ui-panel p-3 flex items-start gap-3">
              ${renderCardSeal(c, 'lg')}
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-serif-tc font-medium ui-text-primary text-sm">${escapeHtml(c.name)}</span>
                  <span class="seal-stamp ${f.badgeBg}">${f.name}</span>
                  ${c.type === 'GENERAL' ? `<span class="seal-stamp num">${c.baseAtk || 0}/${c.baseHp || 0}</span>` : ''}
                  <span class="text-xs ui-text-accent ml-auto num">${c.cost} 糧</span>
                </div>
                <div class="flex items-center gap-1.5 flex-wrap mt-1">
                  <span class="seal-stamp ${badge.cls}">${escapeHtml(reasonLabel)}</span>
                  ${c.discardRound ? `<span class="seal-stamp num">第 ${c.discardRound} 回合</span>` : ''}
                </div>
                <p class="text-xs ui-text-secondary mt-1.5 leading-relaxed">${escapeHtml(c.text)}</p>
              </div>
            </div>
          `;
        }).join('')}
      </div>`;

    root.innerHTML = `
      <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4" data-close-backdrop="1">
        <div class="ui-modal-box max-w-2xl w-full mobile-modal-box max-h-[82vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b ui-divider flex items-center justify-between">
            <div>
              <h2 class="font-serif-tc text-lg font-semibold ui-text-primary">${escapeHtml(p.name)} 棄牌堆（<span class="num">${p.graveyard.length}</span> 張）</h2>
              <p class="text-xs ui-text-muted mt-0.5">收錄陣亡武將、已施放計策與棄置爆牌（最新在最前）</p>
            </div>
            <button type="button" data-close-modal="1" class="mobile-modal-close ui-btn ui-btn-sm ui-btn-ghost" aria-label="關閉">${uiIcon('x')}</button>
          </div>
          <div class="px-4 py-2.5 border-b ui-divider flex items-center gap-2 flex-wrap">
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
      if (!c || c.excludeFromCompendium) return false;
      const isExpOnly = isExpeditionOnlyCard(c);
      if (fac !== 'ALL' && c.faction !== fac) return false;
      if (typ !== 'ALL' && c.type !== typ) return false;
      if (cSet === 'EXPEDITION') {
        if (!isExpOnly) return false;
      } else if (cSet === 'BASIC') {
        if (isExpOnly || (c.set || 'BASIC') !== 'BASIC') return false;
      } else if (cSet === 'EXPANSION') {
        if (isExpOnly || c.set !== 'EXPANSION') return false;
      }
      return true;
    }).sort((a, b) => (
      (isExpeditionOnlyCard(a) ? 1 : 0) - (isExpeditionOnlyCard(b) ? 1 : 0) ||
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
      { id: 'BASIC', label: '基本版' },
      { id: 'EXPANSION', label: '擴展版' },
      { id: 'EXPEDITION', label: '北伐限定' }
    ];
    const typeTabs = [
      { id: 'ALL', label: '全部類型' },
      { id: 'GENERAL', label: '武將' },
      { id: 'TACTIC', label: '謀略' }
    ];

    root.innerHTML = `
      <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-3 sm:p-4" data-close-backdrop="1">
        <div class="ui-modal-box max-w-5xl w-full mobile-modal-box max-h-[88vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b ui-divider flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              ${uiIcon('book', 'ui-ico ui-text-accent')}
              <h2 class="font-serif-tc text-lg font-semibold ui-text-primary">全卡牌圖鑑</h2>
              <span class="seal-stamp num">${allCards.length} 張</span>
            </div>
            <button type="button" data-close-modal="1" class="mobile-modal-close ui-btn ui-btn-sm ui-btn-ghost" aria-label="關閉">${uiIcon('x')}</button>
          </div>
          <div class="px-5 py-3 border-b ui-divider flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1.5">
              ${facTabs.map(t => `
                <button type="button" data-comp-faction="${t.id}" class="ui-btn ui-btn-sm ${fac === t.id ? 'ui-btn-primary' : ''}">${t.label}</button>
              `).join('')}
            </div>
            <div class="flex gap-1.5 flex-wrap">
              ${setTabs.map(s => `
                <button type="button" data-comp-set="${s.id}" class="ui-btn ui-btn-sm ${cSet === s.id ? 'ui-btn-active' : ''}">${s.label}</button>
              `).join('')}
              ${typeTabs.map(t => `
                <button type="button" data-comp-type="${t.id}" class="ui-btn ui-btn-sm ${typ === t.id ? 'ui-btn-active' : ''}">${t.label}</button>
              `).join('')}
            </div>
          </div>
          <div class="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            ${allCards.map(c => {
              const f = FACTIONS[c.faction] || FACTIONS.NEU;
              const isExpOnly = isExpeditionOnlyCard(c);
              const expRoleTag = isExpOnly
                ? (c.isTreasure
                  ? '<span class="seal-stamp seal-accent">寶物</span>'
                  : (c.rarity === 'CURSE'
                    ? '<span class="seal-stamp seal-danger">詛咒</span>'
                    : '<span class="seal-stamp">保底</span>'))
                : '';
              return `
                <div class="ui-panel ${c.type === 'GENERAL' ? 'card-type-general' : 'card-type-tactic'} p-3.5 flex flex-col justify-between gap-2">
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2 min-w-0">
                        ${renderCardSeal(c)}
                        <div class="min-w-0">
                          <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="hand-card-name font-serif-tc font-bold text-sm ui-text-primary truncate">${escapeHtml(c.name)}</span>
                            ${isExpOnly ? `<span class="seal-stamp seal-danger">北伐限定</span>` : ''}
                            ${expRoleTag}
                            ${!isExpOnly && c.token ? `<span class="seal-stamp">衍生</span>` : ''}
                          </div>
                          <div class="flex items-center gap-1.5 mt-0.5">
                            <span class="seal-stamp ${f.badgeBg}">${f.name}</span>
                            <span class="text-[11px] ui-text-muted">${c.type === 'GENERAL' ? '武將' : '謀略'}</span>
                          </div>
                        </div>
                      </div>
                      <span class="cost-medallion shrink-0">${c.cost} 糧</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 mt-2">
                      ${c.type === 'GENERAL' ? `
                        <span class="stat-pill stat-pill-atk">${uiIcon('swords', 'w-3 h-3')}${c.atk}</span>
                        <span class="stat-pill stat-pill-hp">${uiIcon('heart', 'w-3 h-3')}${c.hp}</span>
                        ${c.armor ? `<span class="stat-pill stat-pill-armor">${uiIcon('shield', 'w-3 h-3')}${c.armor}</span>` : ''}
                      ` : ''}
                      ${c.campaignModLabel ? `<span class="seal-stamp seal-accent">${escapeHtml(c.campaignModLabel)}</span>` : ''}
                      ${(c.keywords || []).map(keywordBadgeHtml).join('')}
                    </div>
                    <p class="text-xs ui-text-secondary mt-2 leading-relaxed">${escapeHtml(c.text)}</p>
                    ${c.type === 'TACTIC' && c.flavor ? `<p class="font-serif-tc text-[11px] ui-text-muted mt-1.5 pt-1 border-t ui-divider">${escapeHtml(c.flavor)}</p>` : ''}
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
    if (cardOrUnit.disguised && typeof cardOrUnit.owner === 'number' && cardOrUnit.owner !== getViewingPlayerIdx()) {
      cardOrUnit = Object.assign({}, cardOrUnit, {
        id: 'exp_disguised_ship_preview',
        name: cardOrUnit.disguised.name,
        atk: cardOrUnit.disguised.atk,
        baseAtk: cardOrUnit.disguised.atk,
        hp: cardOrUnit.disguised.hp,
        maxHp: cardOrUnit.disguised.hp,
        armor: cardOrUnit.disguised.armor || 0,
        icon: cardOrUnit.disguised.icon || '⛵',
        skillName: '江東戰船',
        keywords: [],
        effects: [],
        text: '江東水師主力戰船，列陣於西陵水面。'
      });
    }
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
      ? `<div class="pt-3 border-t ui-divider">
           <div class="text-xs font-medium ui-text-accent mb-1.5">目前狀態效果</div>
           <div class="flex flex-wrap gap-1.5">
             ${cardOrUnit.effects.map(e => `<span class="seal-stamp">${escapeHtml(e.label || e.type)} (${e.turns || Math.ceil((e.halfTurns || 1) / 2)}回合)</span>`).join('')}
           </div>
         </div>`
      : '';

    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `
      <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4" data-close-backdrop="1">
        <div class="ui-modal-box war-corners max-w-md w-full p-5 space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              ${renderCardSeal({ ...def, ...cardOrUnit }, 'lg')}
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <h3 class="font-serif-tc text-xl font-bold ui-text-primary">${escapeHtml(def.name || cardOrUnit.name)}</h3>
                  <span class="seal-stamp ${f.badgeBg}">${f.name}</span>
                  <span class="cost-medallion">${costVal} 糧</span>
                </div>
                <div class="text-xs ui-text-muted mt-0.5">${def.type === 'GENERAL' ? '武將牌' : '謀略牌'}${def.skillName ? `・【${escapeHtml(def.skillName)}】` : ''}${ownerLabel ? `・${escapeHtml(ownerLabel)}` : ''}</div>
              </div>
            </div>
            <button type="button" data-close-modal="1" class="mobile-modal-close ui-btn ui-btn-sm ui-btn-ghost" aria-label="關閉">${uiIcon('x')}</button>
          </div>

          ${def.type === 'GENERAL' ? `
            <div class="grid grid-cols-3 gap-2 text-center">
              <div class="ui-panel-soft p-2.5 flex flex-col items-center gap-1"><div class="text-[11px] ui-text-muted">攻擊力</div><div class="stat-pill stat-pill-atk text-sm">${uiIcon('swords', 'w-3.5 h-3.5')}${atkVal}</div></div>
              <div class="ui-panel-soft p-2.5 flex flex-col items-center gap-1"><div class="text-[11px] ui-text-muted">生命值</div><div class="stat-pill stat-pill-hp text-sm">${uiIcon('heart', 'w-3.5 h-3.5')}${hpText}</div></div>
              <div class="ui-panel-soft p-2.5 flex flex-col items-center gap-1"><div class="text-[11px] ui-text-muted">護甲</div><div class="stat-pill stat-pill-armor text-sm">${uiIcon('shield', 'w-3.5 h-3.5')}${armorVal}</div></div>
            </div>
          ` : ''}

          ${kws.length > 0 ? `<div class="flex flex-wrap gap-1.5">${kws.map(keywordBadgeHtml).join('')}</div>` : ''}

          <div class="ui-panel-soft p-3.5 text-sm ui-text-primary leading-relaxed">
            ${escapeHtml(displayText)}
          </div>
          ${def.flavor ? `<p class="font-serif-tc text-xs ui-text-muted px-2 py-1.5 border-y ui-divider">${escapeHtml(def.flavor)}</p>` : ''}
          ${effectsHtml}
          <div class="pt-1 flex justify-end">
            <button type="button" data-close-modal="1" class="ui-btn ui-btn-sm">關閉</button>
          </div>
        </div>
      </div>
    `;
  }

  const LEDGER_REASON_LABELS = {
    MATCH_WIN: '對戰勝利獎勵',
    MATCH_PARTICIPATION: '對戰完賽獎勵',
    CAMPAIGN_VICTORY: '北伐凱旋結算',
    CAMPAIGN_SETTLEMENT: '北伐戰功結算',
    SHOP_BUY: '藏寶閣購買',
    DAILY_BONUS: '每日免費軍餉',
    ONE_TIME_BONUS: '限時全服贈禮',
    ADMIN_BONUS: '全服免費贈禮',
    ADMIN_CLAWBACK: '系統異常回收',
    ADMIN_ADJUST: '管理員餘額調整',
    LOCAL_MIGRATION: '本機進度匯入'
  };

  function loadAccountLedger() {
    if (!Api || !Api.isAuthenticated() || UI.accountLedgerLoading) return;
    UI.accountLedgerLoading = true;
    Api.fetchLedger(20).then(res => {
      UI.accountLedger = (res && res.ok && Array.isArray(res.ledger)) ? res.ledger : [];
    }).catch(() => {
      UI.accountLedger = [];
    }).finally(() => {
      UI.accountLedgerLoading = false;
      const modalEl = document.getElementById('account-modal-box');
      if (modalEl) openAccountModal(UI.accountTab, true);
    });
  }

  function openAccountModal(tab, skipLedgerFetch = false) {
    if (tab) UI.accountTab = tab;
    const root = document.getElementById('modal-root');
    if (!root) return;

    const apiAvail = Api && typeof Api.isBackendAvailable === 'function' && Api.isBackendAvailable();
    const user = Api && typeof Api.getUser === 'function' ? Api.getUser() : null;
    const prof = Profile ? Profile.load() : null;
    const coins = prof && prof.wallet ? (prof.wallet.coins || 0) : 0;

    if (user && !skipLedgerFetch && UI.accountLedger === null && !UI.accountLedgerLoading) {
      loadAccountLedger();
    }

    let bodyHtml = '';
    if (!apiAvail) {
      bodyHtml = `
        <div class="p-5 space-y-3 text-sm ui-text-secondary">
          <div class="ui-panel p-4 space-y-2">
            <div class="font-medium ui-text-primary">目前以「離線本地模式」運行</div>
            <p class="text-xs leading-relaxed">尚未偵測到後端伺服器連線，銅錢與外觀目前儲存在本機瀏覽器並受前端數位簽章保護。</p>
            <p class="text-xs leading-relaxed ui-text-muted">若要啟用伺服器權威錢包、帳號雲端同步與交易流水帳，請於專案目錄執行 <code class="px-1.5 py-0.5 rounded bg-[var(--bg-raised)] border border-[var(--border-hairline)] ui-text-primary num">npm start</code> 後開啟 <code class="px-1.5 py-0.5 rounded bg-[var(--bg-raised)] border border-[var(--border-hairline)] ui-text-primary num">http://localhost:3000</code>。</p>
          </div>
        </div>
      `;
    } else if (!user) {
      const isReg = UI.accountTab === 'REGISTER';
      const hasLocalProgress = Boolean(
        prof && ((prof.wallet && prof.wallet.coins > 0) ||
        (Array.isArray(prof.achievements) && prof.achievements.length > 0) ||
        (prof.stats && prof.stats.totalMatches > 0))
      );
      bodyHtml = `
        <div class="p-5 space-y-4">
          ${hasLocalProgress ? `
            <div class="ui-panel-soft p-3 border border-[var(--accent-border)] text-xs ui-text-secondary leading-relaxed">
              <div class="font-medium ui-text-accent mb-0.5">偵測到本機戰績與資源</div>
              目前本機共有 <strong class="ui-text-primary num">${coins} 銅錢</strong> 與 <strong class="ui-text-primary num">${(prof.achievements || []).length} 項成就</strong>；使用「註冊新帳號」或「訪客一鍵體驗」時會自動驗證並完整保留匯入雲端。
            </div>
          ` : ''}
          <div class="grid grid-cols-2 gap-2">
            <button type="button" data-account-tab="LOGIN" class="ui-btn ui-btn-sm ${!isReg ? 'ui-btn-primary' : ''}">登入帳號</button>
            <button type="button" data-account-tab="REGISTER" class="ui-btn ui-btn-sm ${isReg ? 'ui-btn-primary' : ''}">註冊新帳號</button>
          </div>
          <form id="account-auth-form" data-auth-mode="${isReg ? 'REGISTER' : 'LOGIN'}" class="space-y-3">
            <div>
              <label for="account-username-input" class="block text-xs ui-text-secondary mb-1">帳號名稱（2–20 字元，中英文／數字／底線）</label>
              <input id="account-username-input" type="text" required minlength="2" maxlength="20" autocomplete="username" placeholder="請輸入帳號名稱" class="ui-input w-full" />
            </div>
            <div>
              <label for="account-password-input" class="block text-xs ui-text-secondary mb-1">密碼（至少 6 個字元）</label>
              <input id="account-password-input" type="password" required minlength="6" maxlength="64" autocomplete="${isReg ? 'new-password' : 'current-password'}" placeholder="請輸入密碼" class="ui-input w-full" />
            </div>
            ${UI.accountError ? `<div class="text-xs ui-text-neg bg-[var(--sem-neg-soft)] border border-[var(--sem-neg-border)] rounded-lg px-3 py-2">${escapeHtml(UI.accountError)}</div>` : ''}
            <button type="submit" ${UI.accountBusy ? 'disabled' : ''} class="w-full ui-btn ui-btn-primary py-2.5">
              ${UI.accountBusy ? '處理中…' : (isReg ? '建立帳號並啟用雲端錢包' : '登入雲端帳號')}
            </button>
          </form>
          <div class="pt-3 border-t ui-divider space-y-2">
            <div class="text-xs ui-text-muted text-center">想先試玩？可立即建立伺服器端訪客帳號（之後隨時可綁定正式帳密）</div>
            <button type="button" data-action="account-guest" ${UI.accountBusy ? 'disabled' : ''} class="w-full ui-btn ui-btn-sm">
              訪客一鍵體驗（伺服器保管銅錢）
            </button>
          </div>
        </div>
      `;
    } else {
      const ledgerRows = Array.isArray(UI.accountLedger) ? UI.accountLedger : [];
      bodyHtml = `
        <div class="p-5 space-y-4 overflow-y-auto">
          <div class="ui-panel p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="font-semibold text-base ui-text-primary">${escapeHtml(user.username)}</span>
                <span class="seal-stamp ${user.isGuest ? '' : 'seal-pos'}">${user.isGuest ? '訪客帳號' : '正式帳號'}</span>
              </div>
              <div class="text-xs ui-text-muted mt-1">伺服器權威錢包即時同步中・防竄改帳本已啟用</div>
            </div>
            <div class="flex items-center gap-2">
              <span class="ui-chip num">${uiIcon('coins', 'ui-ico ui-ico-sm ui-text-accent')}<span>${coins} 銅錢</span></span>
              <button type="button" data-action="account-logout" ${UI.accountBusy ? 'disabled' : ''} class="ui-btn ui-btn-sm">登出</button>
            </div>
          </div>

          ${user.isGuest ? `
            <form id="account-upgrade-form" class="ui-panel-soft p-4 space-y-2.5 border border-[var(--accent-border)]">
              <div class="text-xs font-medium ui-text-accent">綁定正式帳密（完整保留目前 ${coins} 銅錢、已解鎖成就、戰績與外觀）</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input id="upgrade-username-input" type="text" required minlength="2" maxlength="20" placeholder="設定新帳號名稱" class="ui-input w-full text-xs" />
                <input id="upgrade-password-input" type="password" required minlength="6" maxlength="64" placeholder="設定密碼（至少 6 碼）" class="ui-input w-full text-xs" />
              </div>
              ${UI.accountError ? `<div class="text-xs ui-text-neg">${escapeHtml(UI.accountError)}</div>` : ''}
              <button type="submit" ${UI.accountBusy ? 'disabled' : ''} class="ui-btn ui-btn-sm ui-btn-primary">升級為正式帳號</button>
            </form>
          ` : ''}

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium ui-text-secondary">近期銅錢收支流水帳</span>
              <button type="button" data-action="refresh-ledger" class="ui-btn ui-btn-sm ui-btn-ghost text-xs">重新整理</button>
            </div>
            <div class="ui-panel divide-y divide-[var(--border-hairline)] max-h-56 overflow-y-auto">
              ${UI.accountLedgerLoading ? '<div class="p-4 text-center text-xs ui-text-muted">載入流水帳中…</div>' : (
                ledgerRows.length === 0
                  ? '<div class="p-4 text-center text-xs ui-text-muted">尚無銅錢異動紀錄，完成對局或購買藏品後將顯示於此</div>'
                  : ledgerRows.map(row => {
                    const label = LEDGER_REASON_LABELS[row.reason] || row.reason;
                    const itemName = row.meta && row.meta.name ? `（${escapeHtml(row.meta.name)}）` : '';
                    const isPos = row.delta >= 0;
                    const timeStr = new Date(row.createdAt).toLocaleString('zh-TW', { hour12: false });
                    return `
                      <div class="px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div class="ui-text-primary font-medium">${escapeHtml(label)}${itemName}</div>
                          <div class="text-[11px] ui-text-muted">${escapeHtml(timeStr)}</div>
                        </div>
                        <div class="text-right num">
                          <div class="font-semibold ${isPos ? 'ui-text-pos' : 'ui-text-neg'}">${isPos ? `+${row.delta}` : row.delta}</div>
                          <div class="text-[11px] ui-text-muted">餘額 ${row.balanceAfter}</div>
                        </div>
                      </div>
                    `;
                  }).join('')
              )}
            </div>
          </div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-3 sm:p-4" data-close-backdrop="1">
        <div id="account-modal-box" class="ui-modal-box mobile-modal-box max-w-lg w-full max-h-[88dvh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b ui-divider flex items-center justify-between gap-2">
            <div>
              <h2 class="font-serif-tc text-lg font-semibold ui-text-primary">雲端帳號與錢包安全中心</h2>
              <p class="text-xs ui-text-muted mt-0.5">銅錢結算與藏寶閣購買皆由伺服器資料庫驗證執行</p>
            </div>
            <button type="button" data-close-modal="1" class="mobile-modal-close ui-btn ui-btn-sm ui-btn-ghost" aria-label="關閉">${uiIcon('x')}</button>
          </div>
          ${bodyHtml}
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
    const canClaimBonus = Profile && typeof Profile.canClaimDailyBonus === 'function' && Profile.canClaimDailyBonus();
    const bonusAmt = (Profile && Profile.DAILY_BONUS_COINS) || 50;
    const canClaimOneTimeBonus = Profile && typeof Profile.canClaimOneTimeBonus === 'function' && Profile.canClaimOneTimeBonus();
    const oneTimeBonusAmt = (Profile && Profile.ONE_TIME_BONUS_COINS) || 500;

    root.innerHTML = `
      <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-3 sm:p-4" data-close-backdrop="1">
        <div id="shop-modal-box" class="ui-modal-box mobile-modal-box max-w-4xl w-full max-h-[90dvh] flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3 sm:px-5 sm:py-3.5 border-b ui-divider flex flex-col gap-1">
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-serif-tc text-lg font-semibold ui-text-primary">軍需藏寶閣</h2>
              <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <span class="ui-chip num">${uiIcon('coins', 'ui-ico ui-ico-sm ui-text-accent')}<span>${coins} 銅錢</span></span>
                <button type="button" data-close-modal="1" class="mobile-modal-close ui-btn ui-btn-sm ui-btn-ghost" aria-label="關閉">${uiIcon('x')}</button>
              </div>
            </div>
            <p class="text-xs ui-text-muted">對戰勝敗、每日首勝與北伐結算皆可累積銅錢，僅售外觀藏品</p>
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto">
            ${(!canClaimOneTimeBonus && !canClaimBonus) ? `
              <div class="px-4 py-2 sm:px-5 bg-[var(--bg-raised)] border-b ui-divider flex flex-wrap items-center justify-between gap-2 text-xs ui-text-secondary">
                <span>軍餉福利：全服一次性贈禮與今日軍餉皆已領取</span>
                <span class="seal-stamp seal-pos">明日重置每日軍餉</span>
              </div>
            ` : `
              ${canClaimOneTimeBonus ? `
                <div class="px-4 py-2 sm:px-5 sm:py-2.5 bg-[var(--accent-soft)] border-b ui-divider flex items-center justify-between gap-2.5">
                  <div class="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2 text-xs">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="seal-stamp seal-accent">限定贈禮</span>
                      <span class="font-medium ui-text-primary">全服一次性軍餉福利</span>
                    </div>
                    <span class="ui-text-secondary">每位玩家可免費領取一次 <span class="font-semibold ui-text-accent num">+${oneTimeBonusAmt}</span> 銅錢</span>
                  </div>
                  <div class="shrink-0">
                    <button type="button" data-action="claim-one-time-bonus" ${UI.oneTimeBonusBusy ? 'disabled' : ''} class="ui-btn ui-btn-sm ui-btn-primary">${UI.oneTimeBonusBusy ? '領取中…' : `免費領取 +${oneTimeBonusAmt}<span class="hidden sm:inline"> 銅錢</span>`}</button>
                  </div>
                </div>
              ` : ''}

              ${canClaimBonus ? `
                <div class="px-4 py-2 sm:px-5 sm:py-2.5 bg-[var(--sem-pos-soft)] border-b ui-divider flex items-center justify-between gap-2.5">
                  <div class="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2 text-xs">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="seal-stamp seal-pos">每日福利</span>
                      <span class="font-medium ui-text-primary">每日免費軍餉</span>
                    </div>
                    <span class="ui-text-secondary">全體玩家每日可免費領取 <span class="font-semibold ui-text-accent num">+${bonusAmt}</span> 銅錢</span>
                  </div>
                  <div class="shrink-0">
                    <button type="button" data-action="claim-daily-bonus" ${UI.bonusBusy ? 'disabled' : ''} class="ui-btn ui-btn-sm ui-btn-primary">${UI.bonusBusy ? '領取中…' : `免費領取 +${bonusAmt}<span class="hidden sm:inline"> 銅錢</span>`}</button>
                  </div>
                </div>
              ` : ''}
            `}

            ${deal ? `
              <div class="px-4 py-2 sm:px-5 sm:py-2.5 bg-[var(--accent-soft)] border-b ui-divider flex items-center justify-between gap-2.5">
                <div class="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2 text-xs">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="seal-stamp seal-accent">今日八折</span>
                    <span class="font-medium ui-text-primary truncate">${escapeHtml(deal.item.name)}</span>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="ui-text-muted line-through num">${deal.item.price}</span>
                    <span class="font-semibold ui-text-accent num">${deal.salePrice} 銅錢</span>
                  </div>
                </div>
                <button type="button" data-meta-shop-buy="${deal.item.id}" ${(UI.shopBusy || coins < deal.salePrice) ? 'disabled' : ''} class="ui-btn ui-btn-sm shrink-0 ${coins >= deal.salePrice ? 'ui-btn-primary' : ''}">
                  ${UI.shopBusy ? '處理中…' : (coins >= deal.salePrice ? `購入 ${deal.salePrice}` : '銅錢不足')}
                </button>
              </div>
            ` : ''}

            <div class="sticky top-0 z-10 bg-[var(--bg-card)] px-4 sm:px-5 py-2.5 border-b ui-divider flex flex-wrap items-center gap-1.5 sm:gap-2">
              ${SHOP_TABS.map(t => `
                <button type="button" data-shop-tab="${t.id}" class="ui-btn ui-btn-sm ${UI.shopTab === t.id ? 'ui-btn-primary' : ''}">${t.label}</button>
              `).join('')}
            </div>

            <div class="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              ${items.map(it => {
                const owned = Shop.isOwned(prof, it);
                const equipped = Shop.isEquipped(prof, it);
                const price = Shop.getItemPrice(prof, it);
                const isDeal = deal && deal.item.id === it.id;
                const rarityCls = it.rarity === 'LEGENDARY' ? 'seal-accent' : it.rarity === 'EPIC' ? 'seal-danger' : it.rarity === 'RARE' ? 'seal-pos' : '';
                const previewGlyph = it.category === 'TITLE' ? '印' : it.category === 'UNIT_FRAME' ? '將' : '';
                return `
                  <div class="ui-panel p-3.5 flex flex-col justify-between gap-3 transition-transform duration-150 hover:-translate-y-0.5 ${equipped ? 'border-[var(--accent-border)]' : ''}">
                    <div class="flex gap-3 items-start">
                      <div class="w-14 h-20 rounded-md border border-[var(--border-strong)] shrink-0 flex items-center justify-center text-lg font-serif-tc font-bold shadow-sm ${it.previewClass}">${previewGlyph}</div>
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span class="font-medium text-sm ui-text-primary truncate">${escapeHtml(it.name)}</span>
                          <span class="seal-stamp ${rarityCls}">${SHOP_RARITY_LABELS[it.rarity] || it.rarity}</span>
                        </div>
                        <p class="text-xs ui-text-muted mt-1 leading-snug">${escapeHtml(it.desc)}</p>
                      </div>
                    </div>
                    <div>
                      ${equipped
                        ? '<div class="ui-btn ui-btn-sm w-full ui-btn-active cursor-default">裝備中</div>'
                        : owned
                          ? `<button type="button" data-meta-shop-equip="${it.id}" class="ui-btn ui-btn-sm ui-btn-primary w-full">裝備外觀</button>`
                          : `<button type="button" data-meta-shop-buy="${it.id}" ${(UI.shopBusy || coins < price) ? 'disabled' : ''} class="ui-btn ui-btn-sm w-full ${coins >= price ? 'ui-btn-primary' : ''}">${UI.shopBusy ? '購買中…' : (coins >= price ? `${price} 銅錢${isDeal ? '（八折）' : ''} 購買` : `${price} 銅錢（不足）`)}</button>`}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 7B. Ambient Ink Canvas & Unified Settings / Accessibility / Pause Overlays
  // ==========================================================================
  const AmbientInk = {
    rafId: null,
    particles: [],
    running: false,
    sync(shouldRun) {
      if (shouldRun && !this.running) {
        this.start();
      } else if (!shouldRun && this.running) {
        this.stop();
      }
    },
    start() {
      const cv = document.getElementById('ambient-ink-canvas');
      if (!cv || typeof global.requestAnimationFrame !== 'function') return;
      this.running = true;
      if (this.particles.length === 0) {
        for (let i = 0; i < 26; i++) {
          this.particles.push({
            x: Math.random(),
            y: Math.random(),
            r: 1.0 + Math.random() * 2.2,
            vy: 0.00018 + Math.random() * 0.00032,
            vx: (Math.random() - 0.35) * 0.00014,
            kind: i % 5 === 0 ? 'ember' : 'gold',
            alpha: 0.22 + Math.random() * 0.45,
            phase: Math.random() * Math.PI * 2
          });
        }
      }
      const tick = (ts) => {
        if (!this.running) return;
        const ctx = cv.getContext && cv.getContext('2d');
        if (!ctx) return;
        const w = Math.max(1, global.innerWidth || 1280);
        const h = Math.max(1, global.innerHeight || 720);
        if (cv.width !== w || cv.height !== h) {
          cv.width = w;
          cv.height = h;
        }
        ctx.clearRect(0, 0, w, h);
        const isLight = UI.theme === 'light';
        for (let i = 0; i < this.particles.length; i++) {
          const p = this.particles[i];
          p.y -= p.vy;
          p.x += p.vx + Math.sin(ts * 0.0007 + p.phase) * 0.00009;
          if (p.y < -0.04) {
            p.y = 1.04;
            p.x = 0.25 + Math.random() * 0.78;
          }
          if (p.x > 1.04) p.x = 0.1;
          if (p.x < -0.04) p.x = 0.98;
          const px = p.x * w;
          const py = p.y * h;
          const pulse = 0.65 + 0.35 * Math.sin(ts * 0.002 + p.phase);
          ctx.beginPath();
          ctx.arc(px, py, p.r, 0, Math.PI * 2);
          if (p.kind === 'ember') {
            ctx.fillStyle = isLight
              ? `rgba(166, 44, 33, ${(p.alpha * pulse * 0.75).toFixed(3)})`
              : `rgba(216, 90, 74, ${(p.alpha * pulse).toFixed(3)})`;
          } else {
            ctx.fillStyle = isLight
              ? `rgba(139, 95, 20, ${(p.alpha * pulse * 0.55).toFixed(3)})`
              : `rgba(210, 169, 82, ${(p.alpha * pulse * 0.8).toFixed(3)})`;
          }
          ctx.fill();
        }
        this.rafId = global.requestAnimationFrame(tick);
      };
      this.rafId = global.requestAnimationFrame(tick);
    },
    stop() {
      this.running = false;
      if (this.rafId !== null && typeof global.cancelAnimationFrame === 'function') {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      const cv = document.getElementById('ambient-ink-canvas');
      if (cv && cv.getContext) {
        const ctx = cv.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
      }
    }
  };

  function applySettingsToDOM() {
    const s = UI.settings;
    const isLight = UI.theme === 'light';
    if (document.documentElement) {
      document.documentElement.dataset.theme = isLight ? 'light' : 'dark';
      document.documentElement.classList.toggle('a11y-font-115', s.fontScale === '115');
      document.documentElement.classList.toggle('a11y-font-130', s.fontScale === '130');
    }
    if (document.body) {
      document.body.classList.toggle('theme-dark', !isLight);
      document.body.classList.toggle('theme-light', isLight);
      document.body.classList.toggle('screen-lobby', UI.screen === 'LOBBY');
      document.body.classList.toggle('screen-prep', UI.screen === 'MODE_AI' || UI.screen === 'MODE_ONLINE');
      document.body.classList.toggle('a11y-high-contrast', Boolean(s.highContrast));
      document.body.classList.toggle('a11y-colorblind', Boolean(s.colorblindMode));
      document.body.classList.toggle('a11y-reduced-motion', s.animSpeed === 'reduced');
      document.body.classList.toggle('a11y-no-shake', !s.screenShake || s.animSpeed === 'reduced');
      document.body.classList.toggle('hide-kbd-hints', !s.showShortcuts);
      document.body.dataset.animSpeed = s.animSpeed;
    }
    const wantsAmbient = (UI.screen === 'LOBBY' || UI.screen === 'MODE_AI' || UI.screen === 'MODE_ONLINE') && s.animSpeed !== 'reduced';
    AmbientInk.sync(wantsAmbient);
  }

  function syncAudioScene() {
    if (!Sound || typeof Sound.setScene !== 'function') return;
    if (UI.screen === 'LOBBY') {
      Sound.setScene('LOBBY');
    } else if (UI.screen === 'GAME' && UI.G) {
      if (UI.G.phase === 'GAMEOVER') {
        Sound.setScene('SILENT');
      } else {
        const lowHp = UI.G.players.some(p => p && p.hp <= 15);
        const isOt = Boolean(UI.G.campaign && UI.G.campaign.isOvertime);
        Sound.setScene((lowHp || isOt) ? 'TENSE' : 'BATTLE');
      }
    } else {
      Sound.setScene('PREP');
    }
  }

  function openSettingsModal(tab) {
    if (tab) UI.settingsTab = tab;
    const root = document.getElementById('modal-root');
    if (!root) return;
    const audio = (Sound && typeof Sound.getAudioSettings === 'function')
      ? Sound.getAudioSettings()
      : { masterVolume: 0.78, bgmVolume: 0.55, sfxVolume: 0.85, muted: Boolean(Sound && Sound.muted) };
    const s = UI.settings;
    const activeTab = UI.settingsTab || 'AUDIO_VISUAL';

    const masterPct = Math.round(audio.masterVolume * 100);
    const bgmPct = Math.round(audio.bgmVolume * 100);
    const sfxPct = Math.round(audio.sfxVolume * 100);

    root.innerHTML = `
      <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-3 sm:p-4" data-close-backdrop="1">
        <div id="settings-modal-box" class="ui-modal-box war-corners mobile-modal-box max-w-2xl w-full max-h-[88dvh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b ui-divider flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              ${uiIcon('settings', 'ui-ico ui-text-accent')}
              <h2 class="font-serif-tc text-lg font-bold ui-text-primary">系統設定與無障礙</h2>
            </div>
            <button type="button" data-close-modal="1" class="mobile-modal-close ui-btn ui-btn-sm ui-btn-ghost" aria-label="關閉">${uiIcon('x')}</button>
          </div>

          <div class="px-5 py-2.5 border-b ui-divider flex flex-wrap gap-2 bg-[var(--bg-tray)]">
            <button type="button" data-settings-tab="AUDIO_VISUAL" class="ui-btn ui-btn-sm ${activeTab === 'AUDIO_VISUAL' ? 'ui-btn-primary' : ''}">
              ${uiIcon('volume', 'ui-ico ui-ico-sm')}<span>音訊與視覺</span>
            </button>
            <button type="button" data-settings-tab="ACCESSIBILITY" class="ui-btn ui-btn-sm ${activeTab === 'ACCESSIBILITY' ? 'ui-btn-primary' : ''}">
              ${uiIcon('accessibility', 'ui-ico ui-ico-sm')}<span>無障礙與快捷鍵</span>
            </button>
          </div>

          <div class="p-5 overflow-y-auto space-y-5 flex-1">
            ${activeTab === 'AUDIO_VISUAL' ? `
              <div class="ui-panel p-4 space-y-4">
                <div class="flex items-center justify-between">
                  <span class="font-serif-tc text-sm font-bold ui-text-primary">原創五聲配樂與音效</span>
                  <button type="button" data-action="toggle-mute" class="ui-btn ui-btn-sm ${audio.muted ? 'ui-btn-danger' : ''}">
                    ${uiIcon(audio.muted ? 'mute' : 'volume', 'ui-ico ui-ico-sm')}
                    <span>${audio.muted ? '已全體靜音（點擊開啟）' : '音訊開啟中'}</span>
                  </button>
                </div>
                <div class="space-y-3">
                  <div>
                    <div class="flex justify-between text-xs mb-1">
                      <label for="slider-master" class="ui-text-secondary font-medium">主音量</label>
                      <span id="val-master" class="num ui-text-accent font-semibold">${masterPct}%</span>
                    </div>
                    <input id="slider-master" data-audio-slider="masterVolume" type="range" min="0" max="100" value="${masterPct}" class="ink-slider" />
                  </div>
                  <div>
                    <div class="flex justify-between text-xs mb-1">
                      <label for="slider-bgm" class="ui-text-secondary font-medium">動態五聲配樂（古箏・編鐘・戰鼓）</label>
                      <span id="val-bgm" class="num ui-text-accent font-semibold">${bgmPct}%</span>
                    </div>
                    <input id="slider-bgm" data-audio-slider="bgmVolume" type="range" min="0" max="100" value="${bgmPct}" class="ink-slider" />
                  </div>
                  <div>
                    <div class="flex justify-between text-xs mb-1">
                      <label for="slider-sfx" class="ui-text-secondary font-medium">戰場與紙墨音效</label>
                      <span id="val-sfx" class="num ui-text-accent font-semibold">${sfxPct}%</span>
                    </div>
                    <input id="slider-sfx" data-audio-slider="sfxVolume" type="range" min="0" max="100" value="${sfxPct}" class="ink-slider" />
                  </div>
                </div>
              </div>

              <div class="ui-panel p-4 space-y-4">
                <div class="font-serif-tc text-sm font-bold ui-text-primary">案几主題與動態表現</div>
                <div class="flex items-center justify-between gap-3">
                  <div>
                    <div class="text-xs font-medium ui-text-primary">視覺主題</div>
                    <div class="text-[11px] ui-text-muted">切換深墨夜案與亮色宣紙風格</div>
                  </div>
                  <div class="flex gap-2">
                    <button type="button" data-set-theme="dark" class="ui-btn ui-btn-sm ${UI.theme !== 'light' ? 'ui-btn-primary' : ''}">${uiIcon('moon', 'ui-ico ui-ico-sm')}<span>深墨</span></button>
                    <button type="button" data-set-theme="light" class="ui-btn ui-btn-sm ${UI.theme === 'light' ? 'ui-btn-primary' : ''}">${uiIcon('sun', 'ui-ico ui-ico-sm')}<span>宣紙</span></button>
                  </div>
                </div>
                <div class="pt-3 border-t ui-divider flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <div class="text-xs font-medium ui-text-primary">動畫與出招節奏</div>
                    <div class="text-[11px] ui-text-muted">可調高流暢節奏或停用非必要動態</div>
                  </div>
                  <div class="flex gap-1.5">
                    <button type="button" data-set-anim-speed="normal" class="ui-btn ui-btn-sm ${s.animSpeed === 'normal' ? 'ui-btn-active' : ''}">標準</button>
                    <button type="button" data-set-anim-speed="fast" class="ui-btn ui-btn-sm ${s.animSpeed === 'fast' ? 'ui-btn-active' : ''}">疾速</button>
                    <button type="button" data-set-anim-speed="reduced" class="ui-btn ui-btn-sm ${s.animSpeed === 'reduced' ? 'ui-btn-active' : ''}">減少動態</button>
                  </div>
                </div>
                <div class="pt-3 border-t ui-divider flex items-center justify-between gap-3">
                  <div>
                    <div class="text-xs font-medium ui-text-primary">戰鬥受擊螢幕震動</div>
                    <div class="text-[11px] ui-text-muted">關閉後仍保留木刻視覺閃爍與擊打特效</div>
                  </div>
                  <button type="button" data-toggle-setting="screenShake" role="switch" aria-checked="${s.screenShake ? 'true' : 'false'}" class="ink-switch ${s.screenShake ? 'is-on' : ''}" aria-label="戰鬥螢幕震動"></button>
                </div>
              </div>
            ` : `
              <div class="ui-panel p-4 space-y-4">
                <div class="font-serif-tc text-sm font-bold ui-text-primary">閱讀與視覺無障礙</div>
                <div class="flex items-center justify-between gap-3">
                  <div>
                    <div class="text-xs font-medium ui-text-primary">字體與介面縮放</div>
                    <div class="text-[11px] ui-text-muted">放大全域文字與牌面說明字級</div>
                  </div>
                  <div class="flex gap-1.5">
                    <button type="button" data-set-font-scale="100" class="ui-btn ui-btn-sm ${s.fontScale === '100' ? 'ui-btn-active' : ''}">標準 100%</button>
                    <button type="button" data-set-font-scale="115" class="ui-btn ui-btn-sm ${s.fontScale === '115' ? 'ui-btn-active' : ''}">大字 115%</button>
                    <button type="button" data-set-font-scale="130" class="ui-btn ui-btn-sm ${s.fontScale === '130' ? 'ui-btn-active' : ''}">特大 130%</button>
                  </div>
                </div>
                <div class="pt-3 border-t ui-divider flex items-center justify-between gap-3">
                  <div>
                    <div class="text-xs font-medium ui-text-primary">高對比框線模式</div>
                    <div class="text-[11px] ui-text-muted">加粗卡片與介面邊界並加深底色提高辨識度</div>
                  </div>
                  <button type="button" data-toggle-setting="highContrast" role="switch" aria-checked="${s.highContrast ? 'true' : 'false'}" class="ink-switch ${s.highContrast ? 'is-on' : ''}" aria-label="高對比框線模式"></button>
                </div>
                <div class="pt-3 border-t ui-divider flex items-center justify-between gap-3">
                  <div>
                    <div class="text-xs font-medium ui-text-primary">色覺友善紋理標記</div>
                    <div class="text-[11px] ui-text-muted">為可出牌、可攻擊、合法目標附加雙框線與虛線輪廓</div>
                  </div>
                  <button type="button" data-toggle-setting="colorblindMode" role="switch" aria-checked="${s.colorblindMode ? 'true' : 'false'}" class="ink-switch ${s.colorblindMode ? 'is-on' : ''}" aria-label="色覺友善紋理標記"></button>
                </div>
                <div class="pt-3 border-t ui-divider flex items-center justify-between gap-3">
                  <div>
                    <div class="text-xs font-medium ui-text-primary">顯示鍵盤快捷鍵徽章</div>
                    <div class="text-[11px] ui-text-muted">於戰鬥按鈕顯示 ESC / Space 快捷鍵提示</div>
                  </div>
                  <button type="button" data-toggle-setting="showShortcuts" role="switch" aria-checked="${s.showShortcuts ? 'true' : 'false'}" class="ink-switch ${s.showShortcuts ? 'is-on' : ''}" aria-label="顯示快捷鍵提示"></button>
                </div>
              </div>

              <div class="ui-panel-soft p-4 space-y-2.5 text-xs">
                <div class="font-serif-tc text-sm font-bold ui-text-primary">鍵盤快捷鍵一覽</div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 ui-text-secondary">
                  <div class="flex items-center justify-between"><span>暫停選單／取消選取</span><span class="kbd-hint" style="display:inline-flex">ESC</span></div>
                  <div class="flex items-center justify-between"><span>結束回合／確認無指向謀略</span><span class="kbd-hint" style="display:inline-flex">Space</span></div>
                  <div class="flex items-center justify-between"><span>快速選取第 1–8 張手牌</span><span class="kbd-hint" style="display:inline-flex">1 – 8</span></div>
                  <div class="flex items-center justify-between"><span>觸發已聚焦手牌</span><span class="kbd-hint" style="display:inline-flex">Enter</span></div>
                </div>
              </div>
            `}
          </div>

          <div class="px-5 py-3 border-t ui-divider flex items-center justify-between gap-2 bg-[var(--bg-tray)]">
            <button type="button" data-action="reset-settings" class="ui-btn ui-btn-sm ui-btn-ghost">恢復預設值</button>
            <button type="button" data-close-modal="1" class="ui-btn ui-btn-sm ui-btn-primary">完成</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderPauseOverlay() {
    const G = UI.G;
    if (!G || !UI.isPaused) return '';
    const isOnline = G.mode === 'ONLINE';
    const isCampaign = G.mode === 'CAMPAIGN';
    const isTutorial = Boolean(G.isTutorial);
    const confirmTarget = UI.pauseConfirmAction;

    return `
      <div class="fixed inset-0 z-40 ui-modal-backdrop flex items-center justify-center p-4">
        <div class="ui-modal-box war-corners max-w-sm w-full p-6 space-y-4 text-center">
          <div class="mx-auto w-12 h-12 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center ui-text-accent">
            ${uiIcon('pause')}
          </div>
          <div>
            <h2 class="font-serif-tc text-2xl font-bold ui-text-primary">戰局暫停</h2>
            <p class="text-xs ui-text-muted mt-1">${isOnline ? '線上對戰中僅暫停本地介面，對手回合仍正常進行' : 'AI 行動與動畫提示已暫時凍結'}</p>
          </div>

          <div class="space-y-2.5 pt-1">
            <button type="button" data-action="resume-game" class="ui-btn ui-btn-lg ui-btn-primary w-full">
              ${uiIcon('play', 'ui-ico ui-ico-sm')}
              <span>繼續對戰</span>
            </button>
            <button type="button" data-action="open-settings" class="ui-btn w-full">
              ${uiIcon('settings', 'ui-ico ui-ico-sm')}
              <span>系統設定與無障礙</span>
            </button>
            <button type="button" data-action="open-guide" class="ui-btn w-full">
              ${uiIcon('help', 'ui-ico ui-ico-sm')}
              <span>規則書與關鍵字速查</span>
            </button>

            ${(!isOnline && !isCampaign && !isTutorial) ? (
              confirmTarget === 'RESTART'
                ? `<div class="p-2.5 rounded-lg bg-[var(--sem-neg-soft)] border border-[var(--sem-neg-border)] space-y-2">
                    <div class="text-xs ui-text-neg font-medium">確定要放棄當前局面重新開局嗎？</div>
                    <div class="flex gap-2">
                      <button type="button" data-action="pause-cancel-confirm" class="ui-btn ui-btn-sm flex-1">取消</button>
                      <button type="button" data-action="pause-confirm-restart" class="ui-btn ui-btn-sm ui-btn-danger flex-1">確認重開</button>
                    </div>
                  </div>`
                : `<button type="button" data-action="pause-ask-restart" class="ui-btn w-full">${uiIcon('refresh', 'ui-ico ui-ico-sm')}<span>重新開局</span></button>`
            ) : ''}

            ${confirmTarget === 'EXIT'
              ? `<div class="p-2.5 rounded-lg bg-[var(--sem-neg-soft)] border border-[var(--sem-neg-border)] space-y-2">
                  <div class="text-xs ui-text-neg font-medium">${isCampaign ? '退出戰局將退回遠征營地（不推進關卡）' : isOnline ? '退出將中斷本次線上房號連線' : '確定結束本場對局返回主選單嗎？'}</div>
                  <div class="flex gap-2">
                    <button type="button" data-action="pause-cancel-confirm" class="ui-btn ui-btn-sm flex-1">留在本局</button>
                    <button type="button" data-action="pause-confirm-exit" class="ui-btn ui-btn-sm ui-btn-danger flex-1">確認離開</button>
                  </div>
                </div>`
              : `<button type="button" data-action="pause-ask-exit" class="ui-btn ui-btn-danger w-full">${uiIcon('logout', 'ui-ico ui-ico-sm')}<span>${isCampaign ? '撤出本場戰鬥' : '返回主選單'}</span></button>`}
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 8. Screen Renderers (Minimal Title Lobby, Mode Prep, DeckBuilder, Profile, Campaign)
  // ==========================================================================
  function renderFactionPickCards(selected, targetKey) {
    return FACTION_LIST.map(fid => {
      const f = FACTIONS[fid];
      const isSel = selected === fid;
      const deckCount = getDeckForFaction(fid).length;
      const isCustom = Boolean(customDecks[fid]);
      return `
        <button type="button" data-pick-faction="${targetKey}:${fid}" data-faction-card="${fid}"
          class="ui-pick-card ${isSel ? 'is-selected' : ''}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="card-seal ${f.badgeBg}">${f.name}</span>
            <span class="font-serif-tc font-bold text-sm ui-text-primary truncate">${f.title}</span>
          </div>
          <p class="text-xs ui-text-secondary mt-2 leading-snug line-clamp-2">${f.desc}</p>
          <div class="mt-2.5 flex items-center justify-between gap-2 text-[11px] ui-text-muted">
            <span>${isCustom ? '自訂卡組' : '標準預組'}（<span class="num">${deckCount}</span> 張）</span>
            ${isSel ? `<span class="seal-stamp seal-accent flex items-center gap-1">${uiIcon('check', 'ui-ico ui-ico-sm')}已選</span>` : ''}
          </div>
        </button>
      `;
    }).join('');
  }

  function renderDeckSelectionBand() {
    return `
      <div class="pt-3 ui-section-band space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium ui-text-secondary">推薦牌組與自訂存檔</span>
          <span class="text-[11px] ui-text-muted">一鍵套用出戰</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${FACTION_LIST.map(fid => {
            const rec = RECOMMENDED_DECKS[fid];
            const rf = FACTIONS[fid];
            const active = UI.selectedRecommendedFaction === fid && UI.selectedSavedSlot === null;
            return `
              <button type="button" data-lobby-select-rec="${fid}" class="ui-pick-card p-2 ${active ? 'is-selected' : ''}">
                <div class="flex items-center justify-between gap-1">
                  <span class="seal-stamp ${rf.badgeBg}">${rf.name}+${FACTIONS[rec.subFaction].name}</span>
                  ${active ? uiIcon('check', 'ui-ico ui-ico-sm ui-text-accent') : ''}
                </div>
                <div class="text-xs font-medium ui-text-primary truncate mt-1.5">${escapeHtml(rec.name)}</div>
              </button>
            `;
          }).join('')}
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t ui-divider">
          ${savedDeckSlots.map((slot, idx) => {
            const active = UI.selectedSavedSlot === idx && slot;
            if (!slot) {
              return `<button type="button" data-action="open-deckbuilder-slot" data-slot-idx="${idx}" class="p-2 rounded-lg border border-dashed ui-divider hover:border-[var(--accent-border)] text-left transition"><div class="text-[11px] ui-text-muted num">槽位 ${idx + 1}</div><div class="text-xs ui-text-secondary mt-0.5">+ 組牌</div></button>`;
            }
            const sf = FACTIONS[slot.faction];
            return `<button type="button" data-lobby-select-slot="${idx}" class="ui-pick-card p-2 ${active ? 'is-selected' : ''}"><div class="flex items-center justify-between gap-1"><span class="seal-stamp ${sf.badgeBg}">${sf.name}</span><span class="text-[10px] ui-text-muted num">${idx + 1}</span></div><div class="text-xs font-medium ui-text-primary truncate mt-1">${escapeHtml(slot.name)}</div></button>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderLobby() {
    const hasCampaignSave = Boolean(Campaign && typeof Campaign.load === 'function' && Campaign.load());
    const hasUnclaimedBonus = Boolean(Profile && (
      (typeof Profile.canClaimOneTimeBonus === 'function' && Profile.canClaimOneTimeBonus()) ||
      (typeof Profile.canClaimDailyBonus === 'function' && Profile.canClaimDailyBonus())
    ));
    const cloudUser = Api && typeof Api.getUser === 'function' ? Api.getUser() : null;

    const latestPatch = PATCH_NOTES[0];

    return `
      <main class="title-stage" aria-label="紙上兵鋒主畫面">
        <div class="title-left-column">
          <div class="title-brand-wrap">
            <h1 class="title-calligraphy">紙上兵鋒</h1>
            <span class="title-chop-seal" aria-hidden="true">兵鋒</span>
          </div>

          <nav class="title-menu-stack" aria-label="主選單">
            <button type="button" data-action="open-campaign" class="title-menu-btn is-featured">
              <span>遠征模式</span>
              ${hasCampaignSave ? `<span class="title-menu-sub">續戰</span>` : ''}
            </button>
            <button type="button" data-action="open-mode-ai" class="title-menu-btn">
              <span>人機對弈</span>
            </button>
            <button type="button" data-action="open-mode-online" class="title-menu-btn">
              <span>線上對戰</span>
            </button>
            <button type="button" data-action="open-settings" class="title-menu-btn">
              <span>設定</span>
            </button>
          </nav>
        </div>

        <aside class="title-update-scroll" aria-label="近期更新資訊">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="seal-stamp seal-danger num">${escapeHtml(latestPatch.version)}</span>
              <span class="font-serif-tc font-bold text-sm">近期更新</span>
            </div>
            <span class="text-[11px] opacity-70 num">${escapeHtml(latestPatch.date)}</span>
          </div>
          <ul class="title-update-list">
            ${latestPatch.highlights.slice(0, 4).map(line => `<li>${escapeHtml(line)}</li>`).join('')}
          </ul>
          <button type="button" data-action="open-patch-notes" class="title-update-more-btn">
            <span>檢視完整更新日誌</span>
            <span aria-hidden="true">→</span>
          </button>
        </aside>

        <div class="title-corner-dock" aria-label="藏館與帳號工具列">
          <button type="button" data-action="open-deckbuilder" class="corner-seal-btn" aria-label="組牌工坊">
            ${uiIcon('cards', 'ui-ico')}
            <span class="corner-seal-tip">組牌工坊</span>
          </button>
          <button type="button" data-action="open-compendium" class="corner-seal-btn" aria-label="全卡圖鑑">
            ${uiIcon('book', 'ui-ico')}
            <span class="corner-seal-tip">圖鑑</span>
          </button>
          <button type="button" data-action="open-shop" class="corner-seal-btn" aria-label="藏寶閣">
            ${uiIcon('store', 'ui-ico')}
            ${hasUnclaimedBonus ? '<span class="corner-notify-dot" aria-hidden="true"></span>' : ''}
            <span class="corner-seal-tip">${hasUnclaimedBonus ? '藏寶閣（可領軍餉）' : '藏寶閣'}</span>
          </button>
          <button type="button" data-action="open-profile" class="corner-seal-btn" aria-label="戰功成就">
            ${uiIcon('trophy', 'ui-ico')}
            <span class="corner-seal-tip">成就</span>
          </button>
          <button type="button" data-action="open-account" class="corner-seal-btn" aria-label="雲端帳號">
            ${uiIcon('users', 'ui-ico')}
            ${cloudUser ? '<span class="corner-notify-dot" style="background: var(--sem-pos);" aria-hidden="true"></span>' : ''}
            <span class="corner-seal-tip">${cloudUser ? escapeHtml(cloudUser.username) : '帳號／雲端'}</span>
          </button>
        </div>
      </main>
    `;
  }

  function renderModeAiPrep() {
    if (UI.lobbyMode !== 'AI' && UI.lobbyMode !== 'HOTSEAT') UI.lobbyMode = 'AI';
    const curDiff = AI_DIFFICULTIES[UI.aiDifficulty] || AI_DIFFICULTIES.normal;
    const activeSlot = UI.selectedSavedSlot !== null ? savedDeckSlots[UI.selectedSavedSlot] : null;
    const activeRec = UI.selectedRecommendedFaction && RECOMMENDED_DECKS[UI.selectedRecommendedFaction];

    return `
      <div class="flex-1 flex flex-col items-center justify-center p-3 sm:p-5">
        <div class="w-full max-w-[1140px] ui-shell war-corners prep-shell overflow-hidden">
          <div class="px-5 py-3.5 border-b ui-divider flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <button type="button" data-action="back-lobby" class="ui-btn ui-btn-sm">${uiIcon('back', 'ui-ico ui-ico-sm')}<span>返回主畫面</span></button>
              <h2 class="font-serif-tc text-xl font-bold ui-text-primary">對戰整備</h2>
              <span class="seal-stamp">1v1 演武對弈</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" data-action="start-tutorial" class="ui-btn ui-btn-sm">${uiIcon('compass', 'ui-ico ui-ico-sm')}<span>互動新手教學</span></button>
              <button type="button" data-action="open-deckbuilder" class="ui-btn ui-btn-sm">${uiIcon('cards', 'ui-ico ui-ico-sm')}<span>組牌工坊</span></button>
              <button type="button" data-action="open-guide" class="ui-btn ui-btn-sm">${uiIcon('help', 'ui-ico ui-ico-sm')}<span>規則速查</span></button>
            </div>
          </div>

          <div class="px-5 py-3.5 bg-[var(--bg-tray)] border-b ui-divider space-y-3">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div class="text-xs font-medium ui-text-secondary mb-2">對弈模式</div>
                <div class="grid grid-cols-2 gap-2">
                  <button type="button" data-set-mode="AI" class="ui-btn ui-btn-sm ${UI.lobbyMode === 'AI' ? 'ui-btn-active' : ''}">${uiIcon('cpu', 'ui-ico ui-ico-sm')}<span>單人 AI 對弈</span></button>
                  <button type="button" data-set-mode="HOTSEAT" class="ui-btn ui-btn-sm ${UI.lobbyMode === 'HOTSEAT' ? 'ui-btn-active' : ''}">${uiIcon('users', 'ui-ico ui-ico-sm')}<span>同屏雙人 1v1</span></button>
                </div>
              </div>
              <div>
                <div class="text-xs font-medium ui-text-secondary mb-2">先後手順序</div>
                <div class="grid grid-cols-3 gap-2">
                  <button type="button" data-set-first="RANDOM" class="ui-btn ui-btn-sm ${UI.firstChoice === 'RANDOM' ? 'ui-btn-active' : ''}">${uiIcon('shuffle', 'ui-ico ui-ico-sm')}<span>隨機</span></button>
                  <button type="button" data-set-first="P0" class="ui-btn ui-btn-sm ${UI.firstChoice === 'P0' ? 'ui-btn-active' : ''}">${UI.lobbyMode === 'AI' ? '我方先手' : '玩家一先'}</button>
                  <button type="button" data-set-first="P1" class="ui-btn ui-btn-sm ${UI.firstChoice === 'P1' ? 'ui-btn-active' : ''}">${UI.lobbyMode === 'AI' ? 'AI 先手' : '玩家二先'}</button>
                </div>
              </div>
            </div>

            ${UI.lobbyMode === 'AI' ? `
              <div class="pt-3 border-t ui-divider flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs font-medium ui-text-secondary mr-1">AI 難度</span>
                  ${Object.values(AI_DIFFICULTIES).map(d => `
                    <button type="button" data-set-ai-diff="${d.id}" class="ui-btn ui-btn-sm ${UI.aiDifficulty === d.id ? 'ui-btn-active' : ''}">${d.name}</button>
                  `).join('')}
                  <span class="text-xs ui-text-muted ml-1 hidden xl:inline">${curDiff.desc}</span>
                </div>
                <button type="button" data-toggle-ai-basic="1" class="ui-btn ui-btn-sm ${UI.aiBasicOnly ? 'ui-btn-active' : ''}">
                  ${uiIcon(UI.aiBasicOnly ? 'check' : 'layers', 'ui-ico ui-ico-sm')}
                  <span>僅用基本版卡牌對戰</span>
                </button>
              </div>
            ` : ''}
          </div>

          <div class="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <div class="space-y-3 flex flex-col">
              <div class="flex items-center justify-between">
                <span class="font-serif-tc text-sm font-bold ui-text-primary">${UI.lobbyMode === 'HOTSEAT' ? '玩家一主陣營' : '我方出戰陣營'}</span>
                ${activeSlot ? `<span class="seal-stamp seal-pos">已套用：${escapeHtml(activeSlot.name)}</span>` : activeRec ? `<span class="seal-stamp seal-accent">推薦：${escapeHtml(activeRec.name)}</span>` : ''}
              </div>
              <div class="grid grid-cols-2 gap-2.5">${renderFactionPickCards(UI.p0Faction, 'p0')}</div>
              ${renderDeckSelectionBand()}
            </div>

            <div class="flex flex-col justify-between gap-3">
              <div class="space-y-3">
                <div class="flex items-center justify-between">
                  <span class="font-serif-tc text-sm font-bold ui-text-primary">${UI.lobbyMode === 'AI' ? `敵軍 AI 主陣營（${curDiff.name}）` : '玩家二主陣營'}</span>
                  ${UI.lobbyMode === 'AI' ? `<span class="seal-stamp">每次隨機合法牌組</span>` : ''}
                </div>
                <div class="grid grid-cols-2 gap-2.5">${renderFactionPickCards(UI.p1Faction, 'p1')}</div>
              </div>

              <div class="pt-4 ui-section-band flex flex-wrap items-center justify-end gap-3">
                <button type="button" data-action="start-match" class="ui-btn ui-btn-lg ui-btn-primary w-full sm:w-auto sm:min-w-[220px] text-[15px] tracking-wide">
                  ${uiIcon('swords')}
                  <span>鳴鼓開戰</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderModeOnlinePrep() {
    UI.lobbyMode = 'ONLINE';
    const activeSlot = UI.selectedSavedSlot !== null ? savedDeckSlots[UI.selectedSavedSlot] : null;
    const activeRec = UI.selectedRecommendedFaction && RECOMMENDED_DECKS[UI.selectedRecommendedFaction];

    return `
      <div class="flex-1 flex flex-col items-center justify-center p-3 sm:p-5">
        <div class="w-full max-w-[1140px] ui-shell war-corners prep-shell overflow-hidden">
          <div class="px-5 py-3.5 border-b ui-divider flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <button type="button" data-action="back-lobby" class="ui-btn ui-btn-sm">${uiIcon('back', 'ui-ico ui-ico-sm')}<span>返回主畫面</span></button>
              <h2 class="font-serif-tc text-xl font-bold ui-text-primary">線上對戰整備</h2>
              <span class="seal-stamp seal-pos">好友房號即時連線</span>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" data-action="open-deckbuilder" class="ui-btn ui-btn-sm">${uiIcon('cards', 'ui-ico ui-ico-sm')}<span>組牌工坊</span></button>
              <button type="button" data-action="open-guide" class="ui-btn ui-btn-sm">${uiIcon('help', 'ui-ico ui-ico-sm')}<span>規則速查</span></button>
            </div>
          </div>

          <div class="px-5 py-3 bg-[var(--bg-tray)] border-b ui-divider flex flex-wrap items-center justify-between gap-3">
            <span class="text-xs font-medium ui-text-secondary">先後手順序（由房主決定）</span>
            <div class="grid grid-cols-3 gap-2 w-full sm:w-auto sm:min-w-[300px]">
              <button type="button" data-set-first="RANDOM" class="ui-btn ui-btn-sm ${UI.firstChoice === 'RANDOM' ? 'ui-btn-active' : ''}">${uiIcon('shuffle', 'ui-ico ui-ico-sm')}<span>隨機</span></button>
              <button type="button" data-set-first="P0" class="ui-btn ui-btn-sm ${UI.firstChoice === 'P0' ? 'ui-btn-active' : ''}">房主先手</button>
              <button type="button" data-set-first="P1" class="ui-btn ui-btn-sm ${UI.firstChoice === 'P1' ? 'ui-btn-active' : ''}">客軍先手</button>
            </div>
          </div>

          <div class="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <div class="space-y-3 flex flex-col">
              <div class="flex items-center justify-between">
                <span class="font-serif-tc text-sm font-bold ui-text-primary">我方出戰陣營</span>
                ${activeSlot ? `<span class="seal-stamp seal-pos">已套用：${escapeHtml(activeSlot.name)}</span>` : activeRec ? `<span class="seal-stamp seal-accent">推薦：${escapeHtml(activeRec.name)}</span>` : ''}
              </div>
              <div class="grid grid-cols-2 gap-2.5">${renderFactionPickCards(UI.p0Faction, 'p0')}</div>
              ${renderDeckSelectionBand()}
            </div>

            <div class="ui-panel p-5 flex flex-col justify-between gap-4">
              <div class="space-y-3">
                <div class="flex items-center gap-2">
                  ${uiIcon('globe', 'ui-ico ui-text-accent')}
                  <span class="font-serif-tc text-base font-bold ui-text-primary">好友房號連線（免架設伺服器）</span>
                </div>
                <p class="text-xs ui-text-secondary leading-relaxed">先在左側選好出戰陣營與牌組，再選擇「建立房間」將 4 位房號或邀請連結傳給好友，或直接輸入好友房號加入戰局。</p>
                <button type="button" data-action="online-host" class="ui-btn ui-btn-lg ui-btn-primary w-full">
                  ${uiIcon('flag')}
                  <span>建立房間（我是房主）</span>
                </button>
                ${UI.onlineRole === 'HOST' && UI.onlineStatus === 'WAITING' ? `
                  <div class="ui-panel-soft p-3.5 space-y-2.5 border-[var(--accent-border)]">
                    <div class="flex items-center justify-between">
                      <span class="text-xs ui-text-secondary">等待好友加入${UI.onlineBrokerName ? `（${escapeHtml(UI.onlineBrokerName)}）` : ''}</span>
                      <span class="num text-xl font-bold tracking-wider ui-text-accent">${escapeHtml(UI.onlineRoomCode)}</span>
                    </div>
                    <div class="flex gap-2">
                      <button type="button" data-action="copy-room-code" class="ui-btn ui-btn-sm flex-1">${uiIcon('copy', 'ui-ico ui-ico-sm')}<span>複製房號</span></button>
                      <button type="button" data-action="copy-invite-link" class="ui-btn ui-btn-sm flex-1">${uiIcon('link', 'ui-ico ui-ico-sm')}<span>複製邀請連結</span></button>
                    </div>
                  </div>
                ` : ''}
              </div>

              <div class="pt-4 border-t ui-divider space-y-2.5">
                <label for="online-room-input" class="block text-xs font-medium ui-text-secondary">輸入好友房號加入</label>
                <div class="flex gap-2">
                  <input id="online-room-input" type="text" maxlength="6" inputmode="numeric" placeholder="4 位房號" value="${escapeHtml(UI.onlineInputCode)}" class="ui-input num flex-1" />
                  <button type="button" data-action="online-join" class="ui-btn ui-btn-primary">加入對戰</button>
                </div>
                ${UI.onlineStatus === 'LOADING' || UI.onlineStatus === 'CONNECTING' ? `<div class="text-xs ui-text-accent">${escapeHtml(UI.onlineHint || (UI.onlineStatus === 'LOADING' ? '正在載入連線模組並建立房間…' : `正在連線至房號 ${UI.onlineRoomCode}…`))}</div>` : ''}
                ${UI.onlineError ? `<div class="text-xs ui-text-neg">${escapeHtml(UI.onlineError)}</div>` : ''}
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

    const pool = (typeof getCardsForMode === 'function' ? getCardsForMode('1v1', false) : Object.values(CARD_DB).filter(c => !c.token))
      .filter(c => (
        c.faction === fid ||
        c.faction === 'NEU' ||
        (subFid && c.faction === subFid && c.cost <= SUB_FACTION_MAX_COST)
      ))
      .filter(c => UI.dbFilterType === 'ALL' || c.type === UI.dbFilterType)
      .filter(c => {
        if (UI.dbFilterCost === 'ALL') return true;
        if (UI.dbFilterCost === '5+') return c.cost >= 5;
        return Number(c.cost) === Number(UI.dbFilterCost);
      })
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
    const curveBins = Array(9).fill(0);
    for (const id of UI.dbCards) {
      const card = CARD_DB[id];
      if (card) curveBins[Math.min(8, Math.max(0, Number(card.cost) || 0))]++;
    }
    const maxCurveBin = Math.max(1, ...curveBins);

    return `
      <div class="flex-1 flex flex-col p-4 max-w-[1360px] w-full mx-auto gap-4">
        <div class="ui-shell war-corners px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 flex-wrap">
            <button type="button" data-action="back-lobby" class="ui-btn ui-btn-sm">${uiIcon('back', 'ui-ico ui-ico-sm')}<span>返回大廳</span></button>
            <h2 class="font-serif-tc text-lg font-bold ui-text-primary">組牌工坊</h2>
            <div class="flex gap-1.5">
              ${FACTION_LIST.map(f => `
                <button type="button" data-db-faction="${f}" class="ui-btn ui-btn-sm ${fid === f ? 'ui-btn-primary' : ''}">${FACTIONS[f].name}</button>
              `).join('')}
            </div>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="ui-chip num ${UI.dbCards.length === DECK_SIZE ? 'ui-text-pos' : 'ui-text-accent'}">牌庫 ${UI.dbCards.length}/${DECK_SIZE}</span>
            <button type="button" data-action="db-load-rec" class="ui-btn ui-btn-sm">${uiIcon('layers', 'ui-ico ui-ico-sm')}<span>套用推薦牌組</span></button>
            <button type="button" data-action="db-reset" class="ui-btn ui-btn-sm">重置為預組</button>
            <button type="button" data-action="db-clear" class="ui-btn ui-btn-sm ui-btn-danger">清空</button>
          </div>
        </div>

        <div class="ui-panel px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex flex-wrap items-center gap-2">
            <span class="ui-text-secondary font-medium">副陣營（最多 ${MAX_SUB_FACTION_CARDS} 張，限 ≤ ${SUB_FACTION_MAX_COST} 費）</span>
            <button type="button" data-db-subfaction="" class="ui-btn ui-btn-sm ${!subFid ? 'ui-btn-active' : ''}">無</button>
            ${FACTION_LIST.filter(f => f !== fid).map(f => `
              <button type="button" data-db-subfaction="${f}" class="ui-btn ui-btn-sm ${subFid === f ? 'ui-btn-active' : ''}">${FACTIONS[f].name}</button>
            `).join('')}
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" data-db-filter-type="ALL" class="ui-btn ui-btn-sm ${UI.dbFilterType === 'ALL' ? 'ui-btn-active' : ''}">全部</button>
            <button type="button" data-db-filter-type="GENERAL" class="ui-btn ui-btn-sm ${UI.dbFilterType === 'GENERAL' ? 'ui-btn-active' : ''}">武將</button>
            <button type="button" data-db-filter-type="TACTIC" class="ui-btn ui-btn-sm ${UI.dbFilterType === 'TACTIC' ? 'ui-btn-active' : ''}">謀略</button>
            <span class="h-4 w-px bg-[var(--border-hairline)] mx-0.5" aria-hidden="true"></span>
            ${['ALL', '1', '2', '3', '4', '5+'].map(cv => `
              <button type="button" data-db-filter-cost="${cv}" class="ui-btn ui-btn-sm ${UI.dbFilterCost === cv ? 'ui-btn-active' : ''}">${cv === 'ALL' ? '全費' : `${cv}糧`}</button>
            `).join('')}
            <span class="num font-medium ml-2 ${validation.subCount > MAX_SUB_FACTION_CARDS ? 'ui-text-neg' : 'ui-text-secondary'}">副陣營 ${validation.subCount}/${MAX_SUB_FACTION_CARDS}</span>
          </div>
        </div>

        <div class="flex flex-col lg:flex-row gap-4 items-start pb-6">
          <div class="flex-1 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 w-full">
            ${pool.map(c => {
              const cnt = counts[c.id] || 0;
              const f = FACTIONS[c.faction];
              return `
                <div class="ui-panel ${c.type === 'GENERAL' ? 'card-type-general' : 'card-type-tactic'} p-3.5 flex flex-col justify-between gap-2.5 ${cnt > 0 ? 'border-[var(--accent)]' : ''}">
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2 min-w-0">
                        ${renderCardSeal(c)}
                        <span class="font-serif-tc font-bold ui-text-primary truncate">${escapeHtml(c.name)}</span>
                        <span class="seal-stamp ${f.badgeBg}">${f.name}</span>
                      </div>
                      <span class="cost-medallion shrink-0">${c.cost} 糧</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 mt-2 text-xs">
                      ${c.type === 'GENERAL'
                        ? `<span class="stat-pill stat-pill-atk">${uiIcon('swords', 'w-3 h-3')}${c.atk}</span><span class="stat-pill stat-pill-hp">${uiIcon('heart', 'w-3 h-3')}${c.hp}</span>${c.armor ? `<span class="stat-pill stat-pill-armor">${uiIcon('shield', 'w-3 h-3')}${c.armor}</span>` : ''}`
                        : `<span class="seal-stamp">謀略牌</span>`}
                      ${c.campaignModLabel ? `<span class="seal-stamp seal-accent">${escapeHtml(c.campaignModLabel)}</span>` : ''}
                      ${(c.keywords || []).map(keywordBadgeHtml).join('')}
                    </div>
                    <p class="text-xs ui-text-secondary mt-2 leading-snug">${escapeHtml(c.text)}</p>
                  </div>
                  <div class="flex items-center justify-between pt-2 border-t ui-divider">
                    <span class="text-xs num ${cnt === MAX_COPIES ? 'ui-text-accent font-medium' : 'ui-text-muted'}">已攜帶 ${cnt}/${MAX_COPIES}</span>
                    <div class="flex items-center gap-1.5">
                      <button type="button" data-db-remove="${c.id}" class="ui-btn ui-btn-sm w-8 px-0" ${cnt === 0 ? 'disabled' : ''}>−</button>
                      <button type="button" data-db-add="${c.id}" class="ui-btn ui-btn-sm w-8 px-0" ${cnt >= MAX_COPIES || UI.dbCards.length >= DECK_SIZE ? 'disabled' : ''}>+</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <aside class="w-full lg:w-80 shrink-0 lg:sticky lg:top-4 space-y-3">
            <div class="ui-shell p-4 space-y-3">
              <div class="flex items-center justify-between">
                <h3 class="font-serif-tc text-sm font-semibold ui-text-primary">已儲存卡組（${MAX_SAVED_DECK_SLOTS} 槽位）</h3>
                <span class="text-[11px] ui-text-muted">點擊載入</span>
              </div>
              <div class="space-y-1.5">
                ${savedDeckSlots.map((slot, idx) => {
                  const isSelected = UI.dbSlotIdx === idx;
                  const sf = slot ? FACTIONS[slot.faction] : null;
                  return `
                    <div class="p-2 rounded-lg border transition flex items-center justify-between gap-2 ${isSelected ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]' : 'bg-[var(--bg-raised)] border-[var(--border-hairline)]'}">
                      <button type="button" data-db-select-slot="${idx}" class="flex-1 text-left min-w-0">
                        <div class="flex items-center gap-1.5">
                          <span class="seal-stamp num">${idx + 1}</span>
                          ${slot ? `<span class="seal-stamp ${sf.badgeBg}">${sf.name}${slot.subFaction ? '+' + FACTIONS[slot.subFaction].name : ''}</span>` : ''}
                          <span class="text-xs font-medium ui-text-primary truncate">${slot ? escapeHtml(slot.name) : '空槽位'}</span>
                        </div>
                      </button>
                      ${slot ? `<button type="button" data-db-delete-slot="${idx}" class="ui-btn ui-btn-sm ui-btn-ghost px-1.5" title="刪除槽位">${uiIcon('x', 'ui-ico ui-ico-sm')}</button>` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
              <div class="pt-2 border-t ui-divider space-y-2">
                <input id="db-deck-name-input" type="text" maxlength="20" placeholder="卡組名稱（如：蜀漢快攻）" value="${escapeHtml(displayDeckName)}"
                  class="ui-input w-full" />
                <button type="button" data-action="db-save-slot" class="ui-btn w-full ${validation.valid ? 'ui-btn-primary' : ''}" ${validation.valid ? '' : 'disabled'}>
                  儲存至槽位 ${UI.dbSlotIdx + 1}（<span class="num">${UI.dbCards.length}/${DECK_SIZE}</span>）
                </button>
              </div>
            </div>

            <div class="ui-shell p-4 space-y-2">
              <div class="flex items-center justify-between">
                <h3 class="font-serif-tc text-sm font-semibold ui-text-primary">糧草費用曲線</h3>
                <span class="text-[11px] ui-text-muted num">0–8+ 糧</span>
              </div>
              <div class="deck-curve-bars pt-1">
                ${curveBins.map((count, costIdx) => {
                  const pct = count === 0 ? 4 : Math.max(14, Math.round((count / maxCurveBin) * 100));
                  return `
                    <div class="deck-curve-col" title="${costIdx === 8 ? '8+' : costIdx} 糧：${count} 張">
                      <span class="text-[10px] ui-text-muted num leading-none">${count > 0 ? count : ''}</span>
                      <div class="w-full flex-1 flex items-end">
                        <div class="deck-curve-bar ${count === 0 ? 'opacity-20' : ''}" style="height:${pct}%"></div>
                      </div>
                      <span class="text-[10px] ui-text-secondary num leading-none">${costIdx === 8 ? '8+' : costIdx}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="ui-shell p-4 flex flex-col max-h-[52vh]">
              <div class="flex items-center justify-between pb-2 border-b ui-divider">
                <h3 class="font-serif-tc text-sm font-semibold ui-text-primary">目前卡組清單</h3>
                <span class="text-xs num font-medium ${UI.dbCards.length === DECK_SIZE ? 'ui-text-pos' : 'ui-text-accent'}">${UI.dbCards.length}/${DECK_SIZE}</span>
              </div>
              <div class="overflow-y-auto mt-2 space-y-1.5 pr-1 flex-1">
                ${deckSummaryItems.length === 0
                  ? `<div class="text-xs ui-text-muted text-center py-6">尚未加入任何卡牌</div>`
                  : deckSummaryItems.map(({ card, cnt }) => {
                      const f = FACTIONS[card.faction] || FACTIONS.NEU;
                      return `
                        <button type="button" data-db-remove="${card.id}" title="點擊移出 1 張"
                          class="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-raised)] hover:border-[var(--sem-neg-border)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs transition">
                          <div class="flex items-center gap-2 min-w-0">
                            <span class="cost-medallion shrink-0">${card.cost}</span>
                            <span class="ui-text-primary font-medium truncate">${escapeHtml(card.name)}</span>
                          </div>
                          <div class="flex items-center gap-1.5 shrink-0">
                            <span class="seal-stamp ${f.badgeBg}">${f.name}</span>
                            ${cnt > 1 ? `<span class="text-xs num font-medium ui-text-accent">×${cnt}</span>` : ''}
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
    if (!Profile) return '<div class="p-8 text-center ui-text-secondary">個人檔案模組未載入</div>';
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
        <div class="space-y-3">
          <h3 class="font-serif-tc text-base font-semibold ui-text-primary border-b ui-divider pb-1.5">${cat}</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${list.map(a => {
              const unlocked = Boolean(prof.achievements[a.id]);
              const val = Math.min(a.target, a.getVal(prof));
              const pct = Math.round((val / a.target) * 100);
              return `
                <div class="ui-panel p-3.5 ${unlocked ? 'border-[var(--accent-border)]' : ''}">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <div class="flex items-center gap-1.5 font-medium text-sm ${unlocked ? 'ui-text-accent' : 'ui-text-primary'}">
                        ${uiIcon(unlocked ? 'trophy' : 'lock', 'ui-ico ui-ico-sm')}
                        <span>${escapeHtml(a.name)}</span>
                      </div>
                      <div class="text-xs ui-text-secondary mt-1">${escapeHtml(a.desc)}</div>
                    </div>
                    <span class="seal-stamp num shrink-0 ${unlocked ? 'seal-pos' : ''}">${unlocked ? '已達成' : `${val}/${a.target}`}</span>
                  </div>
                  <div class="mt-2.5 h-1.5 w-full rounded bg-[var(--bg-deep)] border border-[var(--border-hairline)] overflow-hidden">
                    <div class="h-full ${unlocked ? 'bg-[var(--accent)]' : 'bg-[var(--text-muted)]'}" style="width:${pct}%"></div>
                  </div>
                  <div class="mt-1.5 text-xs ui-text-muted">獎勵：${escapeHtml(a.rewardLabel)}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');

    const wuhouGallery = (AchievementManager && typeof AchievementManager.getGalleryData === 'function')
      ? AchievementManager.getGalleryData(prof)
      : null;
    const wuhouSectionHtml = wuhouGallery ? `
      <div class="space-y-3 pt-2">
        <div class="flex items-center justify-between flex-wrap gap-2 border-b ui-divider pb-1.5">
          <h3 class="font-serif-tc text-base font-semibold ui-text-accent">武侯印譜・密卷與隱世（${wuhouGallery.unlockedCount}/${wuhouGallery.totalCount}）</h3>
          <span class="text-xs ui-text-muted">純榮譽收藏・硃砂印章與稱號</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${wuhouGallery.items.map(item => `
            <div class="ui-panel p-3.5 ${item.unlocked ? 'border-[rgba(200,75,60,0.55)]' : ''}">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="flex items-center gap-1.5 font-medium text-sm ${item.unlocked ? 'ui-text-accent' : 'ui-text-primary'}">
                    ${uiIcon(item.unlocked ? 'trophy' : 'scroll', 'ui-ico ui-ico-sm')}
                    <span>${escapeHtml(item.name)}</span>
                  </div>
                  <div class="text-xs ui-text-secondary mt-1">
                    ${item.unlocked ? escapeHtml(item.description) : `詩偈提示：${escapeHtml(item.hintText)}`}
                  </div>
                </div>
                <span class="seal-stamp shrink-0 ${item.unlocked ? 'seal-danger' : ''}">${item.unlocked ? (item.visibility === 'secret' ? '隱世已破' : '密卷已解') : '密卷'}</span>
              </div>
              <div class="mt-2 text-xs ${item.unlocked ? 'ui-text-accent' : 'ui-text-muted'}">榮譽獎勵：${escapeHtml(item.rewardLabel)}</div>
            </div>
          `).join('')}
        </div>
        ${wuhouGallery.lockedSecretCount > 0 ? `
          <div class="ui-panel-soft px-4 py-2.5 text-xs ui-text-muted flex items-center justify-between">
            <span>尚有 <strong class="ui-text-accent num">${wuhouGallery.lockedSecretCount}</strong> 枚隱世印章待發掘（條件不預先揭示，於對局奇景觸發時自動點亮）</span>
            <span class="seal-stamp">隱世未現</span>
          </div>
        ` : `
          <div class="ui-panel-soft px-4 py-2.5 text-xs ui-text-pos">全數隱世印章已悉數收入《武侯印譜》！</div>
        `}
      </div>
    ` : '';

    const renderCosmeticCard = ({ item, unlocked, equipped, equipAttr, previewHtml, lockText }) => `
      <div class="ui-panel p-3.5 flex gap-3 items-center ${equipped ? 'border-[var(--accent)]' : ''}">
        ${previewHtml}
        <div class="min-w-0 flex-1">
          <div class="font-medium text-sm ui-text-primary truncate">${escapeHtml(item.name)}</div>
          <div class="text-xs ui-text-muted leading-snug mt-0.5">${escapeHtml(item.desc)}</div>
          <div class="mt-2">
            ${equipped
              ? '<span class="seal-stamp seal-pos">裝備中</span>'
              : unlocked
                ? `<button type="button" ${equipAttr}="${item.id}" class="ui-btn ui-btn-sm ui-btn-primary">裝備</button>`
                : `<span class="text-[11px] ui-text-muted flex items-center gap-1">${uiIcon('lock', 'ui-ico ui-ico-sm')}${escapeHtml(lockText)}</span>`}
          </div>
        </div>
      </div>
    `;

    const mergeWithShopCosmetics = (baseList, category) => {
      const merged = baseList.slice();
      const seen = new Set(merged.map(x => x.id));
      const shopList = (Shop && Array.isArray(Shop.SHOP_CATALOG)) ? Shop.SHOP_CATALOG : [];
      for (const sItem of shopList) {
        if (sItem.category !== category || seen.has(sItem.cosmeticId)) continue;
        seen.add(sItem.cosmeticId);
        merged.push({
          id: sItem.cosmeticId,
          name: sItem.name,
          desc: sItem.desc,
          previewClass: sItem.previewClass,
          unlockText: `於藏寶閣以 ${sItem.price} 銅錢解鎖`
        });
      }
      return merged;
    };
    const allCardBacks = mergeWithShopCosmetics(Profile.CARD_BACKS, 'CARD_BACK');
    const allUnitFrames = mergeWithShopCosmetics(Profile.UNIT_FRAMES, 'UNIT_FRAME');

    const cosmeticsTabHtml = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="space-y-3">
          <h3 class="font-serif-tc text-base font-semibold ui-text-primary border-b ui-divider pb-1.5">水墨卡背（含成就與藏寶閣）</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${allCardBacks.map(cb => renderCosmeticCard({
              item: cb,
              unlocked: prof.cosmetics.unlockedCardBacks.includes(cb.id),
              equipped: prof.cosmetics.equippedCardBack === cb.id,
              equipAttr: 'data-equip-cardback',
              previewHtml: `<div class="w-14 h-20 rounded-md border border-[var(--border-strong)] shrink-0 shadow-sm ${cb.previewClass}"></div>`,
              lockText: cb.unlockText
            })).join('')}
          </div>
        </div>

        <div class="space-y-3">
          <h3 class="font-serif-tc text-base font-semibold ui-text-primary border-b ui-divider pb-1.5">武將邊框（含成就與藏寶閣）</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${allUnitFrames.map(uf => renderCosmeticCard({
              item: uf,
              unlocked: prof.cosmetics.unlockedFrames.includes(uf.id),
              equipped: prof.cosmetics.equippedFrame === uf.id,
              equipAttr: 'data-equip-frame',
              previewHtml: `<div class="w-14 h-20 rounded-md border-2 bg-[var(--bg-raised)] shrink-0 flex items-center justify-center font-serif-tc font-bold text-lg ${uf.previewClass}">將</div>`,
              lockText: uf.unlockText
            })).join('')}
          </div>
        </div>

        <div class="space-y-3 lg:col-span-2">
          <h3 class="font-serif-tc text-base font-semibold ui-text-primary border-b ui-divider pb-1.5">戰場桌布</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            ${BOARD_SKIN_CATALOG.map(bs => renderCosmeticCard({
              item: bs,
              unlocked: (prof.cosmetics.unlockedBoardSkins || ['default']).includes(bs.id),
              equipped: (prof.cosmetics.equippedBoardSkin || 'default') === bs.id,
              equipAttr: 'data-equip-boardskin',
              previewHtml: `<div class="w-14 h-20 rounded-md border border-[var(--border-strong)] shrink-0 shadow-sm ${bs.previewClass}"></div>`,
              lockText: '於藏寶閣以銅錢解鎖'
            })).join('')}
          </div>
        </div>

        <div class="space-y-3 lg:col-span-2">
          <h3 class="font-serif-tc text-base font-semibold ui-text-primary border-b ui-divider pb-1.5">稱號印記與硃砂印章</h3>
          <div class="ui-panel p-4 space-y-3">
            <div class="text-xs ui-text-secondary">已解鎖稱號（點擊即可配戴於個人名錄與檔案頭銜）</div>
            <div class="flex flex-wrap gap-2">
              <button type="button" data-equip-title="" class="ui-btn ui-btn-sm ${!prof.cosmetics.equippedTitle ? 'ui-btn-primary' : ''}">不配戴稱號</button>
              ${(prof.cosmetics.unlockedTitles || []).length > 0
                ? (prof.cosmetics.unlockedTitles || []).map(t => `
                    <button type="button" data-equip-title="${escapeHtml(t)}" class="ui-btn ui-btn-sm ${prof.cosmetics.equippedTitle === t ? 'ui-btn-primary' : ''}">
                      【${escapeHtml(t)}】
                    </button>
                  `).join('')
                : '<span class="text-xs ui-text-muted self-center">尚未獲得任何稱號</span>'}
            </div>
            <div class="pt-2 border-t ui-divider space-y-2">
              <div class="text-xs ui-text-secondary">《武侯印譜》硃砂印章收藏</div>
              <div class="flex flex-wrap gap-2">
                ${(prof.cosmetics.unlockedStamps || []).length > 0
                  ? (prof.cosmetics.unlockedStamps || []).map(st => `<span class="stamp-seal-pill">🏮 ${escapeHtml(st)}</span>`).join('')
                  : '<span class="text-xs ui-text-muted">尚未點亮任何硃砂印章</span>'}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    return `
      <div class="profile-gallery-root min-h-screen p-4 sm:p-6 flex justify-center">
        <div class="w-full max-w-5xl ui-shell war-corners overflow-hidden">
          <div class="px-5 py-4 border-b ui-divider flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-serif-tc text-xl font-semibold ui-text-primary">成就圖鑑與外觀藏館</h2>
              <p class="text-xs ui-text-muted mt-0.5">每場對戰自動累積戰績，解鎖限定卡背、武將邊框與稱號</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button type="button" data-action="export-profile" class="ui-btn ui-btn-sm">${uiIcon('upload', 'ui-ico ui-ico-sm')}<span>匯出存檔</span></button>
              <button type="button" data-action="import-profile" class="ui-btn ui-btn-sm">${uiIcon('download', 'ui-ico ui-ico-sm')}<span>匯入存檔</span></button>
              <button type="button" data-action="back-lobby" class="ui-btn ui-btn-sm ui-btn-primary">${uiIcon('back', 'ui-ico ui-ico-sm')}<span>返回大廳</span></button>
            </div>
          </div>

          <div class="p-5 space-y-5">
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div class="ui-panel p-3">
                <div class="text-xs ui-text-muted">總對戰／勝率</div>
                <div class="text-lg font-semibold ui-text-primary num mt-1">${prof.lifetime.totalMatches} 場 (${winRate}%)</div>
              </div>
              <div class="ui-panel p-3">
                <div class="text-xs ui-text-muted">四勢力勝場</div>
                <div class="text-sm font-medium ui-text-primary num mt-1.5">蜀${prof.factionWins.SHU} 魏${prof.factionWins.WEI} 吳${prof.factionWins.WU} 群${prof.factionWins.QUN}</div>
              </div>
              <div class="ui-panel p-3">
                <div class="text-xs ui-text-muted">單回合最高傷害</div>
                <div class="text-lg font-semibold ui-text-neg num mt-1">${prof.lifetime.maxTurnDamageEver || 0}</div>
              </div>
              <div class="ui-panel p-3">
                <div class="text-xs ui-text-muted">成就進度</div>
                <div class="text-lg font-semibold ui-text-pos num mt-1">${unlockedCount}/${totalCount}</div>
              </div>
              <div class="ui-panel p-3">
                <div class="text-xs ui-text-muted">稱號印記</div>
                <div class="text-sm font-medium ui-text-accent mt-1.5 truncate">${escapeHtml(prof.cosmetics.equippedTitle || '尚未解鎖')}</div>
              </div>
            </div>

            <div class="flex gap-2 border-b ui-divider pb-3">
              <button type="button" data-profile-tab="ACHIEVEMENTS" class="ui-btn ui-btn-sm ${UI.profileTab === 'ACHIEVEMENTS' ? 'ui-btn-primary' : ''}">成就圖鑑 (${unlockedCount}/${totalCount})</button>
              <button type="button" data-profile-tab="COSMETICS" class="ui-btn ui-btn-sm ${UI.profileTab === 'COSMETICS' ? 'ui-btn-primary' : ''}">外觀藏館</button>
            </div>

            ${UI.profileTab === 'COSMETICS' ? cosmeticsTabHtml : `${achTabHtml}${wuhouSectionHtml}`}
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
    const hasStarterSeal = Boolean(Profile && typeof Profile.hasLegendaryStarterSeal === 'function' && Profile.hasLegendaryStarterSeal());
    const unlockedStamps = (Profile && typeof Profile.getUnlockedOvertimeStamps === 'function')
      ? Profile.getUnlockedOvertimeStamps()
      : [];
    const canSelectRoute = Boolean(Profile && typeof Profile.canSelectOvertimeRoute === 'function' && Profile.canSelectOvertimeRoute());
    const stampDefs = (OvertimeRegistry && Array.isArray(OvertimeRegistry.STAMP_DEFS)) ? OvertimeRegistry.STAMP_DEFS : [];
    const activeRoutes = (OvertimeRegistry && Array.isArray(OvertimeRegistry.ACTIVE_ROUTE_IDS))
      ? OvertimeRegistry.ACTIVE_ROUTE_IDS.map(id => OvertimeRegistry.getRoute(id)).filter(Boolean)
      : [];
    const starterSealChoices = [
      { id: 'relic_yushan', name: '隆中羽扇印', desc: '每回合第 1 張錦囊費用 -1 並抽 1 張牌' },
      { id: 'relic_hubao', name: '虎豹騎兵符', desc: '≤3 費友軍進場 +1 攻，首攻反擊上限 2' },
      { id: 'relic_imperial_seal', name: '傳國玉璽（殘印）', desc: '多勢力開局多抽 1 牌；首張 ≥5 費回 2 糧' }
    ];

    return `
      <div class="min-h-screen p-4 sm:p-6 flex justify-center items-start">
        <div class="w-full max-w-4xl ui-shell war-corners overflow-hidden">
          <div class="px-5 py-4 border-b ui-divider flex items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <h2 class="font-serif-tc text-xl font-bold ui-text-primary">北伐／討伐・出征點將台</h2>
                <span class="seal-stamp seal-danger">單騎闖關</span>
              </div>
              <p class="text-xs ui-text-muted mt-0.5">80/20 專屬卡池・陣地永久營造・7 關曹魏北伐＋第 8～10 關加時終章</p>
            </div>
            <button type="button" data-action="back-lobby" class="ui-btn ui-btn-sm">${uiIcon('back', 'ui-ico ui-ico-sm')}<span>返回大廳</span></button>
          </div>

          <div class="p-5 space-y-5">
            <div>
              <div class="text-xs font-medium ui-text-secondary mb-2">一、選擇征戰路線</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button type="button" data-campaign-mode="CRUSADE" class="ui-pick-card ${UI.campaignSetupMode === 'CRUSADE' ? 'is-selected' : ''}">
                  <div class="font-medium text-sm ui-text-primary">討伐模式（5 層・標準）</div>
                  <div class="text-xs ui-text-muted mt-1">約 15–20 分鐘・內建 2 次軍令重整容錯・通關加碼 +40 銅錢</div>
                </button>
                <button type="button" data-campaign-mode="EXPEDITION" class="ui-pick-card ${UI.campaignSetupMode === 'EXPEDITION' ? 'is-selected' : ''}">
                  <div class="font-medium text-sm ui-text-primary">北伐模式（7 關主線＋3 關逆天加時）</div>
                  <div class="text-xs ui-text-muted mt-1">四階稀有度・陣地營造・雙詞綴拓印・意圖預告・加時挑戰三線終章雙倍積分</div>
                </button>
              </div>
            </div>

            <div>
              <div class="text-xs font-medium ui-text-secondary mb-2">二、選擇出征勢力</div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                ${FACTION_LIST.map(fid => {
                  const f = FACTIONS[fid];
                  return `
                    <button type="button" data-campaign-faction="${fid}" data-faction-card="${fid}" class="ui-pick-card flex flex-col items-center text-center gap-1.5 ${UI.campaignSetupFaction === fid ? 'is-selected' : ''}">
                      <span class="card-seal card-seal-lg ${f.badgeBg}">${f ? f.name : fid}</span>
                      <div class="font-serif-tc text-sm font-bold ui-text-primary">${f ? f.title : fid}</div>
                      <div class="text-[11px] ui-text-muted">18 張初始軍容（下限 18）</div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div>
              <div class="text-xs font-medium ui-text-secondary mb-2">三、開局三選一主題軍包（12 骨幹＋6 主題牌）</div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                ${packs.map(p => `
                  <button type="button" data-campaign-pack="${p.id}" class="ui-pick-card ${activePackId === p.id ? 'is-selected' : ''}">
                    <div class="font-medium text-sm ui-text-primary">${escapeHtml(p.name)}</div>
                    <div class="text-xs ui-text-muted mt-1 leading-snug">${escapeHtml(p.desc)}</div>
                  </button>
                `).join('')}
              </div>
            </div>

            ${UI.campaignSetupMode === 'EXPEDITION' && stampDefs.length > 0 ? `
              <div class="ui-panel-soft p-3.5 space-y-2.5">
                <div class="flex items-center justify-between flex-wrap gap-2">
                  <span class="text-xs font-medium ui-text-primary">北伐三印歸一進度（${unlockedStamps.length}/3）</span>
                  <span class="seal-stamp ${canSelectRoute ? 'seal-pos' : ''}">${canSelectRoute ? '三印全亮・已解鎖指定終章' : '三印全亮解鎖自選終章與傳說起始印璽'}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  ${stampDefs.map(st => {
                    const isUnlocked = unlockedStamps.includes(st.id);
                    return `
                      <div class="stamp-seal-slot ${isUnlocked ? 'is-unlocked' : ''}">
                        <span class="text-xl">${st.icon}</span>
                        <div class="min-w-0">
                          <div class="font-serif-tc text-xs font-bold truncate">${escapeHtml(st.name)}印</div>
                          <div class="text-[10px] opacity-80 truncate">${isUnlocked ? '陽刻已點亮' : '陰刻未解鎖'}</div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
                ${canSelectRoute ? `
                  <div class="pt-2 border-t ui-divider space-y-1.5">
                    <div class="text-xs font-medium ui-text-accent">指定加時終章路線（三印特權）</div>
                    <div class="flex flex-wrap gap-2">
                      <button type="button" data-campaign-route-select="" class="ui-btn ui-btn-sm ${!UI.campaignSetupRoute ? 'ui-btn-active' : ''}">隨機天象</button>
                      ${activeRoutes.map(rt => `
                        <button type="button" data-campaign-route-select="${rt.id}" class="ui-btn ui-btn-sm ${UI.campaignSetupRoute === rt.id ? 'ui-btn-active' : ''}">${escapeHtml(rt.title)}</button>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}
              </div>
            ` : ''}

            ${UI.campaignSetupMode === 'EXPEDITION' && hasStarterSeal ? `
              <div>
                <div class="flex items-center gap-2 mb-2">
                  <span class="text-xs font-medium ui-text-accent">四、傳說級起始天命印璽（三印全亮解鎖）</span>
                  <span class="seal-stamp seal-accent">武侯再世特權</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  ${starterSealChoices.map(s => `
                    <button type="button" data-campaign-starter-seal="${s.id}" class="ui-pick-card ${UI.campaignSetupStarterSeal === s.id ? 'is-selected' : ''}">
                      <div class="font-medium text-sm ui-text-accent">${escapeHtml(s.name)}</div>
                      <div class="text-xs ui-text-muted mt-1 leading-snug">${escapeHtml(s.desc)}</div>
                    </button>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <div class="pt-3 border-t ui-divider flex justify-end">
              <button type="button" data-action="campaign-start-run" class="ui-btn ui-btn-lg ui-btn-primary">${uiIcon('flag')}<span>誓師出征</span></button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderExpeditionCardChip(entry, extraAttrs = '', showRefineCost = false) {
    const def = CARD_DB[entry.cardId];
    if (!def) return '';
    const rMeta = getRarityMeta(def);
    const modLabels = (entry.mods || []).map(mid => {
      const m = (Campaign.FORGE_MODS || []).find(x => x.id === mid);
      return m ? m.label : mid;
    });
    const baseAtk = (def.atk || 0) + (entry.atkBonus || 0) + (entry.baizhanKills || 0);
    const baseHp = (def.hp || 0) + (entry.hpBonus || 0);
    const effCost = Math.max(def.cost === 0 ? 0 : 1, def.cost + (entry.costDelta || 0) - (entry.mods && entry.mods.includes('lightweight') ? 1 : 0));
    const refineCost = PostStage ? PostStage.getRarityRefineCost(entry.cardId) : 30;
    return `
      <div class="ui-panel p-2.5 space-y-1.5 ${rMeta.frameClass}" ${extraAttrs}>
        <div class="flex items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5 min-w-0">
            ${renderCardSeal(def)}
            <span class="font-serif-tc text-sm font-semibold ui-text-primary truncate">${escapeHtml(def.name)}</span>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            ${renderRarityBadge(def)}
            <span class="seal-stamp seal-accent num">${effCost}糧</span>
          </div>
        </div>
        ${def.type === 'GENERAL' ? `
          <div class="text-xs ui-text-secondary num">攻 ${baseAtk} / 血 ${baseHp}${def.armor ? ` / 甲 ${def.armor}` : ''}${entry.baizhanKills ? ` <span class="ui-text-accent">(百戰+${entry.baizhanKills})</span>` : ''}</div>
        ` : `<div class="text-[11px] ui-text-muted">${escapeHtml(def.subType === 'CURSE' ? '負面詛咒卡' : def.subType === 'EQUIPMENT' ? '裝備計策' : '謀略卡')}</div>`}
        ${modLabels.length > 0 ? `<div class="flex flex-wrap gap-1">${modLabels.map(l => `<span class="seal-stamp seal-danger">${escapeHtml(l)}</span>`).join('')}</div>` : ''}
        <div class="text-[11px] ui-text-muted leading-snug">${escapeHtml(def.text)}</div>
        ${showRefineCost && def.type === 'GENERAL' ? `<div class="text-[11px] ui-text-accent num">精煉單次費用：${refineCost} 軍資</div>` : ''}
      </div>
    `;
  }

  function renderCampaignRunBody(run, route, nextBoss) {
    if (run.phase === 'FINISHED' && run.result) {
      const res = run.result;
      return `
        <div class="ui-panel p-5 text-center space-y-4">
          <div class="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] ui-text-accent mx-auto">
            ${uiIcon(res.victory ? 'trophy' : 'scroll')}
          </div>
          <h3 class="font-serif-tc text-2xl font-semibold ui-text-primary">${escapeHtml(res.reason)}</h3>
          ${res.overtimeVictory ? `<div class="flex justify-center gap-2 flex-wrap"><span class="seal-stamp seal-danger">稱號解鎖：克復中原</span><span class="seal-stamp seal-accent">稱號解鎖：武侯再世</span><span class="seal-stamp seal-pos">雙倍積分生效 &times;2</span></div>` : ''}
          ${res.overtimeDefeatProtection ? `<div class="text-xs ui-text-accent">已啟動加時賽敗北保護：第 7 關通關紀錄與成就完整保留。</div>` : ''}
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div class="ui-panel-soft p-3">
              <div class="text-xs ui-text-muted">通關層數</div>
              <div class="text-lg font-semibold ui-text-primary num mt-1">${res.clearedStages}/${route.length}</div>
            </div>
            <div class="ui-panel-soft p-3">
              <div class="text-xs ui-text-muted">層數銅錢</div>
              <div class="text-lg font-semibold ui-text-primary num mt-1">+${res.stageCoins}</div>
            </div>
            <div class="ui-panel-soft p-3">
              <div class="text-xs ui-text-muted">通關與餘資折算</div>
              <div class="text-lg font-semibold ui-text-pos num mt-1">+${res.clearBonus + res.leftoverBonus}</div>
            </div>
            <div class="ui-panel-soft p-3 border-[var(--accent-border)]">
              <div class="text-xs ui-text-accent">總計銅錢${res.multiplier > 1 ? ` (&times;${res.multiplier})` : ''}</div>
              <div class="text-lg font-semibold ui-text-accent num mt-1">${res.totalCoins}</div>
            </div>
          </div>
          <div class="flex justify-center gap-3 pt-2">
            <button type="button" data-action="campaign-abandon" class="ui-btn ui-btn-primary">再啟新征程</button>
            <button type="button" data-action="back-lobby" class="ui-btn">返回大廳</button>
          </div>
        </div>
      `;
    }

    if (run.phase === 'DECREE_AUDIT') {
      const dr = run.lastDecreeResult;
      return `
        <div class="ui-panel p-5 space-y-4">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <h3 class="font-serif-tc text-xl font-bold ui-text-primary">軍令狀驗收與戰報結算</h3>
            <span class="seal-stamp ${dr && dr.success ? 'seal-pos' : 'seal-danger'}">${dr && dr.success ? '軍令達成' : '軍令未成'}</span>
          </div>
          ${dr ? `
            <div class="ui-panel-soft p-4 space-y-1.5">
              <div class="font-medium text-sm ui-text-primary">${escapeHtml(dr.name)}</div>
              <div class="text-xs ui-text-secondary">${escapeHtml(dr.desc)}</div>
              <div class="text-xs font-semibold ${dr.success ? 'ui-text-pos' : 'ui-text-neg'} mt-1">結果：${escapeHtml(dr.rewardSummary)}</div>
            </div>
          ` : ''}
          ${(run.lastStageNotices || []).map(n => `<div class="ui-panel-soft p-3 text-xs ui-text-accent">${escapeHtml(n)}</div>`).join('')}
          <div class="flex justify-end">
            <button type="button" data-action="exp-proceed-spoils" class="ui-btn ui-btn-primary">前往戰果處置（三選一）</button>
          </div>
        </div>
      `;
    }

    if (run.phase === 'SPOILS' && run.pendingSpoils) {
      const spoils = run.pendingSpoils;
      return `
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-serif-tc text-lg font-semibold ui-text-primary">戰果處置（三選一）</h3>
            <span class="ui-chip num">本戰已獲 ${spoils.earnedGold} 軍資</span>
          </div>
          ${(run.lastStageNotices || []).map(n => `<div class="ui-panel-soft p-2.5 text-xs ui-text-accent">${escapeHtml(n)}</div>`).join('')}
          <div class="ui-panel p-4 space-y-3">
            <div class="flex items-center justify-between">
              <div class="font-serif-tc font-semibold text-base ui-text-primary">① 收編降卒（${spoils.noCurseOnRecruit ? '姜維速破獎勵：全出蜀漢 SR/SSR 且免詛咒' : '選 1 張強卡＋塞入《軍心動搖》'}）</div>
              <span class="seal-stamp ${spoils.noCurseOnRecruit ? 'seal-pos' : 'seal-danger'}">${spoils.noCurseOnRecruit ? '無詛咒彩蛋' : '含詛咒風險'}</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              ${(spoils.recruitCards || []).map((item, idx) => {
                const c = CARD_DB[item.cardId];
                const rMeta = getRarityMeta(c);
                return `
                  <button type="button" data-exp-recruit="${idx}" class="ui-pick-card ${rMeta.frameClass} space-y-2 text-left">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-1.5 min-w-0">
                        ${c ? renderCardSeal(c) : ''}
                        <span class="font-serif-tc font-semibold text-sm ui-text-primary truncate">${c ? escapeHtml(c.name) : escapeHtml(item.cardId)}</span>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        ${c ? renderRarityBadge(c) : ''}
                        <span class="seal-stamp seal-accent num">${c ? c.cost : '?'}糧</span>
                      </div>
                    </div>
                    ${item.modLabel ? `<div class="seal-stamp seal-danger">詞綴：${escapeHtml(item.modLabel)}</div><div class="text-[11px] ui-text-accent">${escapeHtml(item.modDesc)}</div>` : ''}
                    <div class="text-xs ui-text-secondary leading-snug">${c ? escapeHtml(c.text) : ''}</div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button type="button" data-exp-spoils="SWAP" class="ui-pick-card p-4 space-y-1.5 text-left">
              <div class="flex items-center justify-between">
                <span class="font-serif-tc font-semibold text-base ui-text-primary">② 整軍換防（1 換 1 汰換）</span>
                <span class="seal-stamp seal-pos">回血 25%</span>
              </div>
              <p class="text-xs ui-text-secondary">回復主將 25% 最大血量，並選 1 張舊卡立刻 3 選 1 同費或高一階新卡補回牌庫。</p>
            </button>
            <button type="button" data-exp-spoils="PLUNDER" class="ui-pick-card p-4 space-y-1.5 text-left">
              <div class="flex items-center justify-between">
                <span class="font-serif-tc font-semibold text-base ui-text-primary">③ 掠奪輜重</span>
                <span class="seal-stamp seal-accent">雙倍軍資</span>
              </div>
              <p class="text-xs ui-text-secondary">放棄選卡，額外獲得 +${spoils.baseGold} 軍資（合計雙倍），且下場戰鬥初始儲備糧草 +1。</p>
            </button>
          </div>
        </div>
      `;
    }

    if (run.phase === 'SWAP_PICK' && run.pendingSwap) {
      const swap = run.pendingSwap;
      return `
        <div class="space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="font-serif-tc text-lg font-semibold ui-text-primary">整軍換防（1 換 1 汰換・總張數不減）</h3>
            <button type="button" data-action="exp-cancel-swap" class="ui-btn ui-btn-sm">略過換防</button>
          </div>
          ${swap.removedIndex < 0 ? `
            <div class="text-xs ui-text-secondary">步驟 1：點選牌庫中 1 張非詛咒卡牌進行替換（將立刻生成 3 張同費或高一階新卡補回）：</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
              ${run.deck.map((entry, idx) => {
                const isCurse = ExpeditionCards && ExpeditionCards.isCurseCard(entry);
                if (isCurse) return '';
                return `<button type="button" data-exp-swap-out="${idx}" class="text-left hover:opacity-95">${renderExpeditionCardChip(entry)}</button>`;
              }).join('')}
            </div>
          ` : `
            <div class="text-xs ui-text-accent">步驟 2：已準備汰換【${escapeHtml(CARD_DB[swap.removedCard.cardId]?.name || swap.removedCard.cardId)}】，請 3 選 1 補入牌庫：</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              ${(swap.candidates || []).map((cand, idx) => `
                <button type="button" data-exp-swap-in="${idx}" class="text-left">${renderExpeditionCardChip(cand)}</button>
              `).join('')}
            </div>
          `}
        </div>
      `;
    }

    if (run.phase === 'EVENT' && run.pendingEvent) {
      const evt = run.pendingEvent;
      const needPickOpt = evt.options.find(o => o.id === UI.campaignEventPickOption && o.needsGeneralPick);
      return `
        <div class="ui-panel p-5 space-y-4">
          <div class="flex items-center gap-2.5">
            <span class="text-2xl">${evt.icon || '📜'}</span>
            <div>
              <h3 class="font-serif-tc text-xl font-bold ui-text-primary">${escapeHtml(evt.title)}</h3>
              <div class="text-xs ui-text-muted">軍情奇遇事件</div>
            </div>
          </div>
          <p class="text-sm ui-text-secondary leading-relaxed">${escapeHtml(evt.desc)}</p>
          ${needPickOpt ? `
            <div class="space-y-2 border-t ui-divider pt-3">
              <div class="flex items-center justify-between">
                <span class="text-xs font-medium ui-text-accent">請選擇 1 名詞綴未滿（&lt;2）的武將：</span>
                <button type="button" data-action="exp-event-cancel-pick" class="ui-btn ui-btn-sm">返回選項</button>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-[300px] overflow-y-auto">
                ${run.deck.map((entry, idx) => {
                  const def = CARD_DB[entry.cardId];
                  if (!def || def.type !== 'GENERAL' || (entry.mods || []).length >= 2) return '';
                  return `<button type="button" data-exp-event-pick-idx="${idx}" class="text-left">${renderExpeditionCardChip(entry)}</button>`;
                }).join('')}
              </div>
            </div>
          ` : `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${evt.options.map(opt => `
                <button type="button" data-exp-event-opt="${opt.id}" class="ui-pick-card p-3.5 text-left">
                  <div class="font-medium text-sm ui-text-primary">${escapeHtml(opt.label)}</div>
                </button>
              `).join('')}
            </div>
          `}
        </div>
      `;
    }

    if (run.phase === 'CAMP') {
      const nonCurseCnt = ExpeditionCards ? ExpeditionCards.getNonCurseCount(run.deck) : run.deck.length;
      const curseEntries = run.deck.map((e, i) => ({ e, i })).filter(x => ExpeditionCards && ExpeditionCards.isCurseCard(x.e));
      const tab = UI.campaignCampTab || 'FORTIFY';
      const slotDefs = PostStage ? PostStage.SLOT_BUFF_DEFS : {};
      const rmCost = Campaign.getRemoveCardCost(run);
      const rfCost = Campaign.getShopRefreshCost(run);
      const canRemove = run.shop && !run.shop.removedThisVisit && nonCurseCnt > (PostStage ? PostStage.MIN_DECK_SIZE : 18) && run.gold >= rmCost;

      return `
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="font-serif-tc text-lg font-semibold ui-text-primary">北伐整備中心</h3>
              <div class="text-xs ui-text-muted num mt-0.5">軍資 ${run.gold} ・ 非詛咒牌 ${nonCurseCnt}/下限 ${PostStage ? PostStage.MIN_DECK_SIZE : 18} ・ 詛咒 ${curseEntries.length} 張${run.freeFortifyCharges ? ` ・ 免費築壘 ${run.freeFortifyCharges}` : ''}${run.freeImprintCharges ? ` ・ 免費拓印 ${run.freeImprintCharges}` : ''}${run.freeRefineCharges ? ` ・ 免費精煉 ${run.freeRefineCharges}` : ''}</div>
            </div>
            <button type="button" data-action="exp-leave-camp" class="ui-btn ui-btn-sm ui-btn-primary">完成整備・選擇下關路線</button>
          </div>
          ${run.lastNotice ? `<div class="ui-panel-soft px-3 py-2 text-xs ui-text-accent">${escapeHtml(run.lastNotice)}</div>` : ''}

          <div class="flex flex-wrap gap-1.5 border-b ui-divider pb-2">
            <button type="button" data-exp-camp-tab="FORTIFY" class="ui-btn ui-btn-sm ${tab === 'FORTIFY' ? 'ui-btn-active' : ''}">陣地營造</button>
            <button type="button" data-exp-camp-tab="REFINE" class="ui-btn ui-btn-sm ${tab === 'REFINE' ? 'ui-btn-active' : ''}">兵法精煉＆拓印</button>
            <button type="button" data-exp-camp-tab="SHOP" class="ui-btn ui-btn-sm ${tab === 'SHOP' ? 'ui-btn-active' : ''}">行腳商隊</button>
            <button type="button" data-exp-camp-tab="PURIFY" class="ui-btn ui-btn-sm ${tab === 'PURIFY' ? 'ui-btn-active' : ''}">淨化詛咒 (${curseEntries.length})</button>
          </div>

          ${tab === 'FORTIFY' ? `
            <div class="space-y-3">
              <div class="text-xs ui-text-secondary">選擇要營造的戰場格位（1～5 號位永久強化，每格限 1 種）：</div>
              <div class="grid grid-cols-5 gap-2">
                ${(run.slotBuffs || [null, null, null, null, null]).map((sb, sIdx) => {
                  const def = sb ? slotDefs[sb.type] : null;
                  const isSel = UI.campaignFortifySlot === sIdx;
                  return `
                    <button type="button" data-exp-fortify-slot="${sIdx}" class="ui-pick-card p-2 text-center ${isSel ? 'is-selected' : ''}">
                      <div class="text-[11px] ui-text-muted">${sIdx + 1}號位</div>
                      <div class="text-sm font-medium ui-text-primary mt-1">${def ? `${def.icon} ${escapeHtml(def.name)}` : '空地'}</div>
                      ${sb && sb.overloaded ? '<div class="text-[10px] ui-text-accent">超載&times;2</div>' : ''}
                    </button>
                  `;
                }).join('')}
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                ${Object.values(slotDefs).map(def => `
                  <div class="ui-panel p-3 flex items-center justify-between gap-2">
                    <div>
                      <div class="font-medium text-sm ui-text-primary">${def.icon} ${escapeHtml(def.name)}</div>
                      <div class="text-xs ui-text-muted mt-0.5">${escapeHtml(def.desc)}</div>
                    </div>
                    <div class="flex flex-col gap-1 shrink-0">
                      <button type="button" data-exp-fortify-build="${def.id}" ${run.gold < def.price ? 'disabled' : ''} class="ui-btn ui-btn-sm ui-btn-primary">${def.price}軍資</button>
                      ${run.freeFortifyCharges > 0 ? `<button type="button" data-exp-fortify-free="${def.id}" class="ui-btn ui-btn-sm">免費券</button>` : ''}
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          ${tab === 'REFINE' ? `
            <div class="space-y-4">
              <div>
                <div class="text-xs font-medium ui-text-secondary mb-2">一、兵法精煉（依稀有度 N=30 / R=45 / SR=60 / SSR=80 軍資提升 +1 攻／血）</div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                  ${run.deck.map(entry => {
                    const def = CARD_DB[entry.cardId];
                    if (!def || def.type !== 'GENERAL') return '';
                    const rCost = PostStage ? PostStage.getRarityRefineCost(entry.cardId) : 30;
                    const canAfford = run.gold >= rCost || run.freeRefineCharges > 0;
                    return `
                      <div class="space-y-1">
                        ${renderExpeditionCardChip(entry, '', true)}
                        <div class="flex gap-1">
                          <button type="button" data-exp-refine="atk:${entry.instanceId}" ${!canAfford ? 'disabled' : ''} class="ui-btn ui-btn-sm flex-1">+1攻 (${run.freeRefineCharges > 0 ? '免費' : rCost})</button>
                          <button type="button" data-exp-refine="hp:${entry.instanceId}" ${!canAfford ? 'disabled' : ''} class="ui-btn ui-btn-sm flex-1">+1血 (${run.freeRefineCharges > 0 ? '免費' : rCost})</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
              <div class="border-t ui-divider pt-3 space-y-2">
                <div class="text-xs font-medium ui-text-secondary">二、鍛造詞綴拓印（${run.freeImprintCharges > 0 ? '有免費拓印券' : `${PostStage ? PostStage.IMPRINT_COST : 85} 軍資`}｜A 卡不消失，B 卡上限 2 不重複詞綴）</div>
                <div class="flex flex-wrap gap-1.5">
                  ${run.deck.filter(e => Array.isArray(e.mods) && e.mods.length > 0).map(e => {
                    const def = CARD_DB[e.cardId];
                    return e.mods.map(mid => {
                      const m = (Campaign.FORGE_MODS || []).find(x => x.id === mid);
                      const isSel = UI.campaignImprintFrom === e.instanceId && UI.campaignImprintMod === mid;
                      return `<button type="button" data-exp-imprint-src="${e.instanceId}:${mid}" class="ui-btn ui-btn-sm ${isSel ? 'ui-btn-active' : ''}">${escapeHtml(def ? def.name : e.cardId)}・【${escapeHtml(m ? m.label : mid)}】</button>`;
                    }).join('');
                  }).join('') || '<span class="text-xs ui-text-muted">目前牌庫尚無含詞綴卡牌</span>'}
                </div>
                ${UI.campaignImprintFrom ? (() => {
                  const selModDef = (Campaign.FORGE_MODS || []).find(x => x.id === UI.campaignImprintMod);
                  const dstList = run.deck.filter(e => {
                    if (e.instanceId === UI.campaignImprintFrom) return false;
                    if (ExpeditionCards && ExpeditionCards.isCurseCard(e)) return false;
                    if ((e.mods || []).length >= 2 || (e.mods || []).includes(UI.campaignImprintMod)) return false;
                    const def = CARD_DB[e.cardId];
                    if (selModDef && selModDef.generalOnly && (!def || def.type !== 'GENERAL')) return false;
                    return true;
                  });
                  return `
                    <div class="text-xs ui-text-accent">選擇欲拓印目標卡（B 卡）：</div>
                    <div class="flex flex-wrap gap-1.5">
                      ${dstList.map(e => {
                        const def = CARD_DB[e.cardId];
                        return `<button type="button" data-exp-imprint-dst="${e.instanceId}" class="ui-btn ui-btn-sm ui-btn-primary">${escapeHtml(def ? def.name : e.cardId)} (${(e.mods || []).length}/2)</button>`;
                      }).join('') || '<span class="text-xs ui-text-muted">無符合此詞綴類型的可用目標卡</span>'}
                    </div>
                  `;
                })() : ''}
              </div>
            </div>
          ` : ''}

          ${tab === 'SHOP' && run.shop ? `
            <div class="space-y-3">
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                ${[...run.shop.generals, ...run.shop.tactics].map(item => {
                  const c = CARD_DB[item.cardId];
                  const rMeta = getRarityMeta(c);
                  return `
                    <div class="ui-panel ${rMeta.frameClass} p-3 flex flex-col justify-between gap-2">
                      <div>
                        <div class="flex items-center justify-between gap-1">
                          <span class="font-medium text-sm ui-text-primary truncate">${c ? escapeHtml(c.name) : escapeHtml(item.cardId)}</span>
                          ${c ? renderRarityBadge(c) : ''}
                        </div>
                        <div class="text-[11px] ui-text-muted mt-1">${c ? escapeHtml(c.text) : ''}</div>
                      </div>
                      <button type="button" data-shop-buy-card="${item.uid}" ${item.sold || run.gold < item.price ? 'disabled' : ''} class="ui-btn ui-btn-sm ui-btn-primary">${item.sold ? '已售罄' : `${item.price} 軍資`}</button>
                    </div>
                  `;
                }).join('')}
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${(run.shop.relics || []).map(item => {
                  const r = Campaign.RELICS.find(x => x.id === item.relicId);
                  return `
                    <div class="ui-panel p-2.5 flex items-center justify-between gap-2">
                      <div><div class="text-sm font-medium ui-text-primary">${r ? escapeHtml(r.name) : ''}</div><div class="text-[11px] ui-text-muted">${r ? escapeHtml(r.desc) : ''}</div></div>
                      <button type="button" data-shop-buy-relic="${item.relicId}" ${item.sold || run.gold < item.price || run.relics.length >= Campaign.MAX_RELICS ? 'disabled' : ''} class="ui-btn ui-btn-sm shrink-0">${item.sold ? '已購' : `${item.price}`}</button>
                    </div>
                  `;
                }).join('')}
              </div>
              <div class="flex flex-wrap gap-2 pt-2 border-t ui-divider">
                <button type="button" data-action="campaign-shop-heal" ${run.shop.healedThisVisit || run.hp >= run.maxHp || run.gold < 30 ? 'disabled' : ''} class="ui-btn ui-btn-sm">醫官回血 45% (30)</button>
                <button type="button" data-action="campaign-shop-refresh" ${run.gold < rfCost ? 'disabled' : ''} class="ui-btn ui-btn-sm">刷新貨架 (${rfCost})</button>
                <button type="button" data-action="campaign-shop-toggle-remove" ${!canRemove ? 'disabled' : ''} class="ui-btn ui-btn-sm ui-btn-danger">裁撤非詛咒卡 (${rmCost}・下限 18)</button>
              </div>
              ${UI.campaignRemovingCard ? `
                <div class="flex flex-wrap gap-1.5 pt-2">
                  ${run.deck.map((entry, idx) => {
                    if (ExpeditionCards && ExpeditionCards.isCurseCard(entry)) return '';
                    const c = CARD_DB[entry.cardId];
                    return `<button type="button" data-shop-remove-idx="${idx}" class="ui-btn ui-btn-sm">${c ? `${escapeHtml(c.name)}(${c.cost})` : entry.cardId}</button>`;
                  }).join('')}
                </div>
              ` : ''}
            </div>
          ` : ''}

          ${tab === 'PURIFY' ? `
            <div class="space-y-3">
              <div class="text-xs ui-text-secondary">淨化負面詛咒卡（每張 45 軍資，不受最低編制 18 張下限限制）：</div>
              ${curseEntries.length === 0 ? `<div class="ui-panel-soft p-4 text-center text-xs ui-text-pos">目前牌庫潔淨無任何詛咒卡！</div>` : `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  ${curseEntries.map(({ e, i }) => `
                    <div class="space-y-1.5">
                      ${renderExpeditionCardChip(e)}
                      <button type="button" data-exp-purify-idx="${i}" ${run.gold < (PostStage ? PostStage.PURIFY_COST : 45) ? 'disabled' : ''} class="ui-btn ui-btn-sm ui-btn-danger w-full">花費 45 軍資淨化此詛咒</button>
                    </div>
                  `).join('')}
                </div>
              `}
            </div>
          ` : ''}
        </div>
      `;
    }

    if (run.phase === 'ROUTE_SELECT' && run.pendingRoute) {
      const pr = run.pendingRoute;
      const isSingleRoute = !Array.isArray(pr.routes) || pr.routes.length <= 1;
      if (isSingleRoute) UI.campaignRoutePick = 'STEADY';
      return `
        <div class="space-y-4">
          <h3 class="font-serif-tc text-lg font-semibold ui-text-primary">${isSingleRoute ? '下關行軍決戰與軍令狀接取' : '下關行軍路線二選一與軍令狀接取'}</h3>
          <div class="grid grid-cols-1 ${isSingleRoute ? '' : 'sm:grid-cols-2'} gap-3">
            ${(pr.routes || []).map(rt => `
              <button type="button" data-exp-route-pick="${rt.type}" class="ui-pick-card p-4 text-left ${(UI.campaignRoutePick || 'STEADY') === rt.type ? 'is-selected' : ''}">
                <div class="flex items-center justify-between">
                  <span class="font-serif-tc font-semibold text-base ui-text-primary">${escapeHtml(rt.title)}</span>
                  <span class="seal-stamp ${rt.type === 'AMBUSH' ? 'seal-danger' : 'seal-pos'}">${escapeHtml(rt.tag)}</span>
                </div>
                <p class="text-xs ui-text-secondary mt-1.5">${escapeHtml(rt.desc)}</p>
              </button>
            `).join('')}
          </div>
          <div>
            <div class="text-xs font-medium ui-text-secondary mb-2">選接軍令狀懸賞（可不接或任選 1 項；<span class="ui-text-neg font-semibold">失敗將扣除 30 軍資，不足歸零</span>）：</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              ${(pr.decrees || []).map(d => `
                <button type="button" data-exp-decree-pick="${d.id}" class="ui-pick-card p-3 text-left ${UI.campaignDecreePick === d.id ? 'is-selected' : ''}">
                  <div class="font-medium text-sm ui-text-primary">${escapeHtml(d.name)}</div>
                  <div class="text-xs ui-text-secondary mt-1">${escapeHtml(d.desc)}</div>
                  <div class="text-[11px] ui-text-accent mt-1">報酬：${escapeHtml(d.rewardText)}</div>
                  <div class="text-[11px] ui-text-neg mt-0.5">失敗懲罰：扣除 30 軍資（不足歸零）</div>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="flex justify-end gap-2">
            <button type="button" data-action="exp-confirm-route" class="ui-btn ui-btn-lg ui-btn-primary">確認路線・前往備戰</button>
          </div>
        </div>
      `;
    }

    if (run.phase === 'OVERTIME_CHOICE') {
      const lockedRoute = (OvertimeRegistry && typeof OvertimeRegistry.getRoute === 'function')
        ? OvertimeRegistry.getRoute(run.overtimeRouteId)
        : null;
      return `
        <div class="ui-panel p-5 space-y-4">
          <div class="text-center space-y-1.5">
            <span class="seal-stamp seal-accent">五丈原・司馬懿已破</span>
            <h3 class="font-serif-tc text-2xl font-bold ui-text-primary">第 7 關克復！選擇北伐最終走向</h3>
            <p class="text-xs ui-text-secondary">可選擇立即「凱旋班師」鎖定勝果，或燃點七星燈挑戰《星落不滅・逆天改命》第 8～10 關終章！</p>
          </div>
          ${lockedRoute ? `
            <div class="p-4 rounded-lg border-2 border-red-600/80 bg-red-950/30 space-y-1.5">
              <div class="flex items-center justify-between flex-wrap gap-2">
                <span class="font-serif-tc text-base font-bold text-amber-200">🔮 明牌天象預警：${escapeHtml(lockedRoute.title)}</span>
                <span class="seal-stamp seal-danger">可解鎖印章：【${escapeHtml(lockedRoute.stampName)}】</span>
              </div>
              <div class="text-xs text-red-100/90 leading-relaxed">卦象【${escapeHtml(lockedRoute.omenTitle)}】：${escapeHtml(lockedRoute.omenWarning)}</div>
            </div>
          ` : ''}
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button type="button" data-exp-overtime="false" class="ui-pick-card p-4 text-left space-y-2">
              <div class="flex items-center justify-between"><span class="font-serif-tc font-bold text-base ui-text-primary">凱旋班師</span><span class="seal-stamp seal-pos">鎖定勝果</span></div>
              <p class="text-xs ui-text-secondary">立即以第 7 關勝利結算全部銅錢與「克復中原」稱號，無任何失敗風險。</p>
            </button>
            <button type="button" data-exp-overtime="true" class="ui-pick-card p-4 text-left space-y-2 border-[var(--accent-border)]">
              <div class="flex items-center justify-between"><span class="font-serif-tc font-bold text-base ui-text-accent">燃燈續命・直搗洛陽</span><span class="seal-stamp seal-danger">8～10 關加時</span></div>
              <p class="text-xs ui-text-secondary">僅回復 30% 最大血量並獲 0 費《薪火相傳》與《絕境死士》保底；勝則獲雙倍積分、對應終章印章與「武侯再世」稱號；敗北亦保留第 7 關通關紀錄！</p>
            </button>
          </div>
        </div>
      `;
    }

    if (run.phase === 'OVERTIME_COUNCIL') {
      const upgradedSlots = (run.slotBuffs || []).map((sb, i) => (sb && !sb.overloaded ? { sb, i } : null)).filter(Boolean);
      const strengthenedCards = run.deck.filter(e => !(ExpeditionCards && ExpeditionCards.isCurseCard(e)) && ((e.mods || []).length > 0 || (e.atkBonus || 0) > 0 || (e.hpBonus || 0) > 0));
      const copyPool = strengthenedCards.length > 0 ? strengthenedCards : run.deck.filter(e => !(ExpeditionCards && ExpeditionCards.isCurseCard(e)));

      return `
        <div class="ui-panel p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="font-serif-tc text-xl font-bold ui-text-accent">加時專屬間歇【背水軍議】（三選一）</h3>
            <span class="seal-stamp seal-danger">孤軍深入・無卡包掉落</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="ui-panel-soft p-3 space-y-2">
              <div class="font-medium text-sm ui-text-primary">① 【拓印兵法】</div>
              <div class="text-xs ui-text-secondary">複製牌庫中 1 張已強化核心卡（含詞綴與精煉）加入牌庫。</div>
              <div class="max-h-[150px] overflow-y-auto space-y-1">
                ${copyPool.slice(0, 8).map(e => `<button type="button" data-exp-council-copy="${e.instanceId}" class="ui-btn ui-btn-sm w-full text-left">${escapeHtml(CARD_DB[e.cardId]?.name || e.cardId)}</button>`).join('')}
              </div>
            </div>
            <div class="ui-panel-soft p-3 flex flex-col justify-between gap-2">
              <div>
                <div class="font-medium text-sm ui-text-primary">② 【焚舟淨化】</div>
                <div class="text-xs ui-text-secondary mt-1">永久移除最多 2 張詛咒牌並回復 35% 最大血量。</div>
              </div>
              <button type="button" data-exp-council="BURN_PURIFY" class="ui-btn ui-btn-sm ui-btn-primary w-full">執行焚舟淨化</button>
            </div>
            <div class="ui-panel-soft p-3 space-y-2">
              <div class="font-medium text-sm ui-text-primary">③ 【陣地超載】</div>
              <div class="text-xs ui-text-secondary">使 1 個已升級陣地效果永久翻倍，代價是當前與最大血量永久減 15%。</div>
              <div class="space-y-1">
                ${upgradedSlots.map(({ sb, i }) => `<button type="button" data-exp-council-slot="${i}" class="ui-btn ui-btn-sm ui-btn-danger w-full">超載 ${i + 1} 號位【${escapeHtml(PostStage?.SLOT_BUFF_DEFS[sb.type]?.name || sb.type)}】</button>`).join('') || '<div class="text-[11px] ui-text-muted">尚無未超載之已升級陣地</div>'}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (run.phase === 'REWARD') {
      return `
        <div class="space-y-3">
          <h3 class="font-serif-tc text-lg font-semibold ui-text-primary">戰後軍功：三選一強化鍛造卡</h3>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            ${(run.pendingRewards || []).map((item, idx) => {
              const card = CARD_DB[item.cardId];
              return `
                <button type="button" data-campaign-reward="${idx}" class="ui-pick-card space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                      ${card ? renderCardSeal(card) : ''}
                      <span class="font-serif-tc font-semibold text-sm ui-text-primary truncate">${card ? escapeHtml(card.name) : escapeHtml(item.cardId)}</span>
                    </div>
                    <span class="seal-stamp seal-accent num">${card ? card.cost : '?'} 糧</span>
                  </div>
                  <div class="seal-stamp seal-danger">鍛造：${escapeHtml(item.modLabel)}</div>
                  <div class="text-xs ui-text-accent">${escapeHtml(item.modDesc)}</div>
                  <div class="text-xs ui-text-secondary leading-snug">${card ? escapeHtml(card.text) : ''}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="flex justify-end">
            <button type="button" data-campaign-reward="-1" class="ui-btn ui-btn-sm">跳過選卡（回復 8 點國力）</button>
          </div>
        </div>
      `;
    }

    if (run.phase === 'FORK') {
      return `
        <div class="space-y-3">
          <h3 class="font-serif-tc text-lg font-semibold ui-text-primary">雙岔行軍抉擇</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            ${(run.pendingForks || []).map(f => `
              <button type="button" data-campaign-fork="${f.id}" class="ui-pick-card p-4 space-y-2">
                <div class="flex items-center justify-between">
                  <span class="font-serif-tc font-semibold text-base ui-text-primary">${escapeHtml(f.title)}</span>
                  <span class="seal-stamp seal-accent">${escapeHtml(f.tag)}</span>
                </div>
                <p class="text-xs ui-text-secondary leading-relaxed">${escapeHtml(f.desc)}</p>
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
            <div class="flex items-center gap-2">
              <h3 class="font-serif-tc text-lg font-semibold ui-text-primary">軍需行腳商隊</h3>
              <span class="ui-chip num">軍資 ${run.gold}</span>
            </div>
            <button type="button" data-action="campaign-leave-shop" class="ui-btn ui-btn-sm ui-btn-primary">離開商隊前往備戰</button>
          </div>

          <div>
            <div class="text-xs font-medium ui-text-secondary mb-2">募兵與謀略貨架</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              ${[...run.shop.generals, ...run.shop.tactics].map(item => {
                const c = CARD_DB[item.cardId];
                return `
                  <div class="ui-panel p-3 flex flex-col justify-between gap-2.5">
                    <div>
                      <div class="flex items-center justify-between gap-1.5">
                        <div class="flex items-center gap-2 min-w-0">
                          ${c ? renderCardSeal(c) : ''}
                          <span class="font-medium text-sm ui-text-primary truncate">${c ? escapeHtml(c.name) : escapeHtml(item.cardId)}</span>
                        </div>
                        ${item.discounted ? '<span class="seal-stamp seal-danger">五折</span>' : ''}
                      </div>
                      <div class="text-xs ui-text-muted mt-1.5 leading-snug">${c ? escapeHtml(c.text) : ''}</div>
                    </div>
                    <button type="button" data-shop-buy-card="${item.uid}" ${item.sold || run.gold < item.price ? 'disabled' : ''} class="ui-btn ui-btn-sm w-full ${!item.sold && run.gold >= item.price ? 'ui-btn-primary' : ''}">
                      ${item.sold ? '已售罄' : `${item.price} 招募`}
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div>
            <div class="text-xs font-medium ui-text-secondary mb-2">軍印專櫃（最多持有 5 枚）</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${(run.shop.relics || []).map(item => {
                const r = Campaign.RELICS.find(x => x.id === item.relicId);
                return `
                  <div class="ui-panel p-3 flex items-center justify-between gap-3">
                    <div>
                      <div class="font-medium text-sm ui-text-primary">${r ? escapeHtml(r.name) : escapeHtml(item.relicId)}</div>
                      <div class="text-xs ui-text-muted mt-0.5">${r ? escapeHtml(r.desc) : ''}</div>
                    </div>
                    <button type="button" data-shop-buy-relic="${item.relicId}" ${item.sold || run.gold < item.price || run.relics.length >= Campaign.MAX_RELICS ? 'disabled' : ''} class="ui-btn ui-btn-sm shrink-0 ${!item.sold && run.gold >= item.price ? 'ui-btn-primary' : ''}">
                      ${item.sold ? '已購' : `${item.price} 軍資`}
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t ui-divider">
            <button type="button" data-action="campaign-shop-heal" ${run.shop.healedThisVisit || run.hp >= run.maxHp || run.gold < 30 ? 'disabled' : ''} class="ui-btn">
              軍糧醫官（回 45% 國力・30）
            </button>
            <button type="button" data-action="campaign-shop-refresh" ${run.gold < rfCost ? 'disabled' : ''} class="ui-btn">
              ${uiIcon('refresh', 'ui-ico ui-ico-sm')}<span>更替貨單（${rfCost}）</span>
            </button>
            <button type="button" data-action="campaign-shop-toggle-remove" ${!canRemove ? 'disabled' : ''} class="ui-btn ui-btn-danger">
              整軍裁員（${rmCost}・下限 ${Campaign.MIN_DECK_SIZE_FOR_REMOVAL}）
            </button>
          </div>

          ${UI.campaignRemovingCard ? `
            <div class="ui-panel p-3 border-[var(--sem-neg-border)] space-y-2">
              <div class="text-xs font-medium ui-text-neg">點擊欲移除的牌（目前 ${run.deck.length} 張，最低保留 ${Campaign.MIN_DECK_SIZE_FOR_REMOVAL} 張）</div>
              <div class="flex flex-wrap gap-1.5">
                ${run.deck.map((entry, idx) => {
                  const c = CARD_DB[entry.cardId];
                  return `<button type="button" data-shop-remove-idx="${idx}" class="ui-btn ui-btn-sm">${c ? `${escapeHtml(c.name)} (${c.cost})` : escapeHtml(entry.cardId)}</button>`;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }

    const visibleRoute = (run.mode === 'EXPEDITION' && !run.isOvertime) ? route.slice(0, 7) : route;

    return `
      <div class="space-y-4">
        ${run.lastNotice ? `<div class="ui-panel-soft px-3 py-2 text-xs ui-text-primary">${escapeHtml(run.lastNotice)}</div>` : ''}
        ${run.activeDecree ? `<div class="ui-panel-soft px-3 py-2 text-xs ui-text-accent">已接軍令狀：<strong>${escapeHtml(run.activeDecree.name)}</strong>（${escapeHtml(run.activeDecree.desc)}｜報酬：${escapeHtml(run.activeDecree.rewardText)}｜失敗：-30 軍資）</div>` : ''}
        ${nextBoss ? `
          <div class="ui-panel p-4 border-[var(--accent-border)] space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 flex-wrap">
                <h3 class="font-serif-tc text-xl font-bold ui-text-primary">${escapeHtml(nextBoss.name)}</h3>
                <span class="seal-stamp seal-accent">第 ${run.stageIdx + 1}/${visibleRoute.length} 關軍情</span>
                ${run.routeType === 'AMBUSH' ? '<span class="seal-stamp seal-danger">奇襲險道</span>' : ''}
              </div>
              <div class="text-right text-xs ui-text-secondary space-y-0.5">
                <div>主題：<span class="ui-text-primary font-medium">${escapeHtml(nextBoss.theme)}</span></div>
                <div class="num">國力 ${nextBoss.hp + (run.eliteBoostNext ? 4 : 0)} ・ AI ${escapeHtml((AI_DIFFICULTIES[nextBoss.aiDifficulty] && AI_DIFFICULTIES[nextBoss.aiDifficulty].name) || nextBoss.aiDifficulty)}</div>
              </div>
            </div>
            <div class="ui-panel-soft p-3 text-xs ui-text-secondary">
              <strong class="ui-text-primary font-medium">敵將天命【${escapeHtml(nextBoss.passiveName)}】</strong>：${escapeHtml(nextBoss.passiveDesc)}
            </div>
            <div class="flex justify-end">
              <button type="button" data-action="campaign-enter-battle" class="ui-btn ui-btn-lg ui-btn-primary">${uiIcon('swords')}<span>鳴鼓進軍</span></button>
            </div>
          </div>
        ` : ''}

        <div class="campaign-trail no-scrollbar">
          ${visibleRoute.map((st, idx) => {
            const isCleared = idx < run.stageIdx;
            const isCurrent = idx === run.stageIdx;
            const isRevealed = idx <= run.stageIdx;
            const status = isCleared ? '已破' : isCurrent ? '當前' : (st.isOvertime ? '加時' : '待戰');
            const cls = isCleared ? 'is-cleared' : isCurrent ? 'is-current' : 'opacity-75';
            const displayEnemy = isRevealed ? st.name.split('・').pop() : '未知敵軍';
            return `
              <div class="campaign-node ${cls}">
                <div class="text-[11px] ${isCurrent ? 'ui-text-accent font-semibold' : isCleared ? 'ui-text-pos' : 'ui-text-muted'} num flex items-center justify-center gap-1">
                  ${isCleared ? uiIcon('check', 'w-3 h-3') : ''}<span>第 ${idx + 1} 關・${status}</span>
                </div>
                <div class="text-xs font-medium ${isRevealed ? 'ui-text-primary' : 'ui-text-muted'} truncate mt-1">${escapeHtml(displayEnemy)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderCampaignScreen() {
    if (!Campaign) return '<div class="p-8 text-center ui-text-secondary">北伐模組尚未載入</div>';
    const run = UI.campaignRun;
    if (!run) return renderCampaignSetupScreen();

    const route = Campaign.getStageRoute(run.mode, run);
    const nextBoss = Campaign.getNextBossPreview(run);
    const omenRoute = (run.mode === 'EXPEDITION' && run.overtimeOmenRevealed && OvertimeRegistry && typeof OvertimeRegistry.getRoute === 'function')
      ? OvertimeRegistry.getRoute(run.overtimeRouteId)
      : null;
    const revealOmenTitle = Boolean(run.clearedMain7 || run.isOvertime);
    const relicHtml = run.relics.length
      ? run.relics.map(rid => {
          const r = Campaign.RELICS.find(x => x.id === rid);
          return r ? `<span class="seal-stamp seal-accent" title="${escapeHtml(r.desc)}">${escapeHtml(r.name)}</span>` : '';
        }).join('')
      : '<span class="text-xs ui-text-muted">尚未獲得軍印（上限 5 枚）</span>';

    const slotDefs = PostStage ? PostStage.SLOT_BUFF_DEFS : {};
    const slotBuffStrip = run.mode === 'EXPEDITION' && Array.isArray(run.slotBuffs)
      ? `<div class="px-5 py-2 border-b ui-divider flex flex-wrap items-center gap-2 text-xs">
          <span class="ui-text-secondary font-medium">戰場陣地：</span>
          ${run.slotBuffs.map((sb, i) => {
            const d = sb && slotDefs[sb.type];
            return `<span class="slot-pill ${sb && sb.overloaded ? 'slot-pill-overload' : ''}">${i + 1}號:${d ? `${d.icon}${escapeHtml(d.name)}${sb.overloaded ? '×2' : ''}` : '空'}</span>`;
          }).join('')}
        </div>`
      : '';

    return `
      <div class="min-h-screen p-4 sm:p-6 flex justify-center items-start">
        <div class="w-full max-w-5xl ui-shell overflow-hidden">
          <div class="px-5 py-4 border-b ui-divider flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-serif-tc text-xl font-semibold ui-text-primary">${run.mode === 'CRUSADE' ? '討伐模式（5 層）' : (run.isOvertime ? '北伐終章・星落不滅（8～10 關加時）' : '北伐模式（7 關主線 + 3 關加時）')}</h2>
              <div class="flex flex-wrap items-center gap-3 text-xs ui-text-secondary num mt-1">
                <span>國力 ${run.hp}/${run.maxHp}</span>
                <span>軍資 ${run.gold}</span>
                <span>牌組 ${run.deck.length} 張</span>
                <span>軍令重整 ${run.retryCharges} 次</span>
              </div>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              ${omenRoute ? (revealOmenTitle
                ? `<span class="seal-stamp seal-danger" title="${escapeHtml(omenRoute.omenWarning)}">🔮 天象卦象：${escapeHtml(omenRoute.omenTitle)}（${escapeHtml(omenRoute.title)}）</span>`
                : `<span class="seal-stamp seal-danger" title="${escapeHtml(omenRoute.omenWarning)}（克復第 7 關後揭曉終章路線）">🔮 天象提示：${escapeHtml(omenRoute.omenTitle)}</span>`) : ''}
              <button type="button" data-action="campaign-abandon" class="ui-btn ui-btn-sm ui-btn-danger">撤軍重置</button>
              <button type="button" data-action="back-lobby" class="ui-btn ui-btn-sm">暫存回大廳</button>
            </div>
          </div>

          <div class="px-5 py-2.5 border-b ui-divider flex flex-wrap items-center gap-2">
            <span class="text-xs font-medium ui-text-secondary">已攜帶軍印：</span>
            ${relicHtml}
          </div>
          ${slotBuffStrip}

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
    const displayUnit = (isOpponentSide && u.disguised)
      ? Object.assign({}, u, {
          name: u.disguised.name,
          atk: u.disguised.atk,
          hp: u.disguised.hp,
          maxHp: u.disguised.hp,
          armor: u.disguised.armor || 0,
          icon: u.disguised.icon || u.icon,
          keywords: [],
          effects: []
        })
      : u;
    const atkVal = (isOpponentSide && u.disguised) ? u.disguised.atk : getUnitAtk(u, G);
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
    const stateClasses = [
      isSelectedAttacker
        ? 'unit-selected-attacker'
        : isValidTarget
        ? 'target-valid'
        : ready
        ? 'attack-ready cursor-pointer'
        : hasGuard
        ? 'unit-has-guard'
        : '',
      u.isPrep ? 'unit-prep' : (u.attacksUsed >= maxAtks ? 'unit-spent' : '')
    ].filter(Boolean).join(' ');

    const effectsHtml = u.effects.map(e => {
      const cls = e.type === 'burn'
        ? 'kw-offense'
        : (e.val < 0 || e.type === 'temp_silence' || e.type === 'no_active' || e.type === 'half_atk')
        ? 'kw-guard'
        : 'kw-rush';
      return `<span class="kw-badge ${cls} num">${escapeHtml(e.label)} ${e.turns || Math.ceil((e.halfTurns || 1) / 2)}t</span>`;
    }).join('');

    const rMeta = getRarityMeta(u);
    const unitModsHtml = [
      u.campaignModLabel ? `<span class="kw-badge kw-accent">${escapeHtml(u.campaignModLabel)}</span>` : '',
      u.baizhanKills ? `<span class="kw-badge kw-offense num">百戰+${u.baizhanKills}</span>` : '',
      u.qinglongEquipped ? `<span class="kw-badge kw-rush">🌙青龍偃月</span>` : ''
    ].filter(Boolean).join('');

    return `
      <div data-unit-click="${ownerIdx}:${slotIdx}"
        class="ink-card-unit card-type-general ${rMeta.frameClass} relative w-full flex-1 min-h-[114px] sm:min-h-[120px] unit-card-frame p-2 sm:p-2.5 flex flex-col justify-between select-none ${stateClasses} ${animClasses}">
        <div class="flex items-start justify-between gap-1">
          <div class="flex items-center gap-1.5 min-w-0">
            ${renderCardSeal(displayUnit)}
            <span class="unit-name-text font-serif-tc font-bold text-xs sm:text-sm ui-text-primary truncate">${escapeHtml(displayUnit.name)}</span>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            ${renderRarityBadge(displayUnit)}
            <button type="button" data-inspect-unit="${ownerIdx}:${slotIdx}" title="查看完整說明" class="unit-info-btn w-5 h-5 rounded flex items-center justify-center bg-[var(--bg-raised)] hover:border-[var(--accent-border)] border border-[var(--border-hairline)] ui-text-muted">${uiIcon('info', 'w-3 h-3')}</button>
            <span class="unit-faction-pill seal-stamp ${f.badgeBg}">${f.name}</span>
          </div>
        </div>

        <div class="flex flex-wrap gap-1 my-1">
          ${u.fortified ? `<span class="kw-badge kw-guard">🏯固守免戰</span>` : ''}
          ${u.flankProtected && (G.players[ownerIdx].board[1] || G.players[ownerIdx].board[3]) ? `<span class="kw-badge kw-guard">👑側翼護衛</span>` : ''}
          ${u.isPrep && !u.fortified && !u.cannotAttack ? `<span class="kw-badge">整備中</span>` : ''}
          ${!u.isPrep && !u.fortified && !u.cannotAttack && u.attacksUsed < maxAtks && !isOpponentSide ? `<span class="kw-badge kw-rush">可攻${maxAtks > 1 ? ` ${maxAtks - u.attacksUsed}/${maxAtks}` : ''}</span>` : ''}
          ${!u.isPrep && !u.fortified && u.attacksUsed >= maxAtks ? `<span class="kw-badge">已行動</span>` : ''}
          ${silencedNow ? `<span class="kw-badge kw-offense">已沉默</span>` : ''}
          ${u.frozenNextTurn ? `<span class="kw-badge kw-guard">緩兵</span>` : ''}
          ${canActive ? `<span class="kw-badge kw-accent">主動</span>` : ''}
          ${u.id === 'wei_simayi' && !silencedNow && !(u.activeUsesTotal > 0) ? `<span class="kw-badge kw-accent num">權謀 ${u.quanmou || 0}/3</span>` : ''}
          ${unitModsHtml}
          ${u.id === 'qun_chendeng' && !silencedNow && (slotIdx === 0 || slotIdx === BOARD_SIZE - 1) && !displayUnit.keywords.includes('SHROUD') ? keywordBadgeHtml('SHROUD') : ''}
          ${displayUnit.keywords.map(keywordBadgeHtml).join('')}
          ${effectsHtml}
        </div>

        <div class="unit-stats-row unit-stat-bar">
          <span class="stat-pill stat-pill-atk">${uiIcon('swords', 'w-3 h-3')}${atkVal}</span>
          <div class="flex items-center gap-1">
            ${displayUnit.armor > 0 ? `<span class="stat-pill stat-pill-armor">${uiIcon('shield', 'w-3 h-3')}${displayUnit.armor}</span>` : ''}
            ${u.fortified
              ? `<span class="stat-pill stat-pill-armor">🏯固守</span>`
              : `<span class="stat-pill stat-pill-hp ${displayUnit.hp < displayUnit.maxHp ? 'is-damaged' : ''}">${uiIcon('heart', 'w-3 h-3')}${displayUnit.hp}/${displayUnit.maxHp}</span>`}
          </div>
        </div>

        ${isBurning ? `<svg class="flame-overlay absolute bottom-0 left-0 w-full h-7 opacity-75" viewBox="0 0 120 32" preserveAspectRatio="none"><defs><linearGradient id="fg-${u.uid}" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#b83b2a" stop-opacity="0.72"/><stop offset="100%" stop-color="#d97736" stop-opacity="0"/></linearGradient></defs><path d="M0,32 Q12,10 24,26 Q38,4 52,24 Q68,2 82,25 Q96,8 108,24 Q115,14 120,32 Z" fill="url(#fg-${u.uid})"/></svg>` : ''}
        ${isPoisoned ? `<div class="poison-overlay absolute bottom-1 right-2 seal-stamp kw-rush">毒</div>` : ''}
      </div>
    `;
  }

  function renderSlotStatusStrip(G, ownerIdx, slotIdx, isOpponentSide) {
    const p = G.players[ownerIdx];
    const pills = [];
    const sb = p.slotBuffs && p.slotBuffs[slotIdx];
    const slotDefs = PostStage ? PostStage.SLOT_BUFF_DEFS : {};
    if (sb && slotDefs[sb.type]) {
      const def = slotDefs[sb.type];
      const dText = sb.overloaded ? def.overloadDesc : def.desc;
      pills.push(`<span class="slot-pill ${sb.overloaded ? 'slot-pill-overload' : ''}" data-slot-info="${escapeHtml(`${def.name}：${dText}`)}" title="${escapeHtml(dText)}">${def.icon}${escapeHtml(def.name)}${sb.overloaded ? '×2' : ''}</span>`);
    }
    if (p.slotDisabledTurns && p.slotDisabledTurns[slotIdx] > 0) {
      const info = `毀營焚寨：此格陣地暫時失效（剩餘 ${p.slotDisabledTurns[slotIdx]} 回合）`;
      pills.push(`<span class="slot-pill slot-pill-disabled" data-slot-info="${escapeHtml(info)}" title="${escapeHtml(info)}">💥毀營${p.slotDisabledTurns[slotIdx]}t</span>`);
    }
    if (p.floodedSlots && p.floodedSlots[slotIdx] > 0) {
      const info = `水淹七軍：此格被洪水淹沒，無法部署新武將（剩餘 ${p.floodedSlots[slotIdx]} 回合）`;
      pills.push(`<span class="slot-pill slot-pill-flood" data-slot-info="${escapeHtml(info)}" title="${escapeHtml(info)}">🌊淹沒${p.floodedSlots[slotIdx]}t</span>`);
    }
    if (p.flameSlots && p.flameSlots[slotIdx]) {
      const info = '赤壁烈焰：玩家回合結束時，停留此格的友軍受 2 點穿甲傷害';
      pills.push(`<span class="slot-pill slot-pill-flame" data-slot-info="${escapeHtml(info)}" title="${escapeHtml(info)}">🔥烈焰-2</span>`);
    }
    if (p.chokeSlots && p.chokeSlots[slotIdx]) {
      const info = '長江天險：部署武將至此格時糧草消耗 +1';
      pills.push(`<span class="slot-pill slot-pill-choke" data-slot-info="${escapeHtml(info)}" title="${escapeHtml(info)}">⛓️天險+1費</span>`);
    }
    if (p.enemyCommandTentSlot === slotIdx) {
      const info = '敵軍帥帳：敵方回合結束時為該格守軍回復 2 血';
      pills.push(`<span class="slot-pill slot-pill-tent" data-slot-info="${escapeHtml(info)}" title="${escapeHtml(info)}">⛺帥帳+2血</span>`);
    }
    if (p.barricades && p.barricades[slotIdx] > 0) {
      const info = `路障封鎖：無法在此格部署武將（剩餘 ${p.barricades[slotIdx]} 回合）`;
      pills.push(`<span class="slot-pill slot-pill-barricade" data-slot-info="${escapeHtml(info)}" title="${escapeHtml(info)}">🚧路障</span>`);
    }
    if (Array.isArray(p.arrowRainSlots) && p.arrowRainSlots.includes(slotIdx)) {
      const amb = G.campaign && G.campaign.routeType === 'AMBUSH';
      const info = `箭雨預警：回合結束停留此格受 1 點穿甲傷${amb ? '（奇襲險道：此格部署 +1 費）' : ''}`;
      pills.push(`<span class="slot-pill slot-pill-arrow" data-slot-info="${escapeHtml(info)}" title="${escapeHtml(info)}">🎯箭雨-1</span>`);
    }
    if (p.sevenStarSlots && p.sevenStarSlots[slotIdx]) {
      const info = '七星續命燈：下一次於此格陣亡時滿血復活並 +2/+2';
      pills.push(`<span class="slot-pill slot-pill-lamp" data-slot-info="${escapeHtml(info)}" title="${escapeHtml(info)}">🕯️續命燈</span>`);
    }
    if (p.zhonghuiSealedSlot === slotIdx) {
      const info = '鍾會封印：鍾會在場時封印此格首詞綴與陣地效果';
      pills.push(`<span class="slot-pill slot-pill-sealed" data-slot-info="${escapeHtml(info)}" title="${escapeHtml(info)}">🔒鍾會封印</span>`);
    }
    if (isOpponentSide && G.enemyIntent && Array.isArray(G.enemyIntent.unitIntents)) {
      const uiIntent = G.enemyIntent.unitIntents[slotIdx];
      if (uiIntent) {
        pills.push(`<span class="unit-intent-tag" title="${escapeHtml(uiIntent.notes || '')}">⚔️${uiIntent.targetType === 'HOLD' ? '禁攻' : (uiIntent.targetType === 'HERO' ? `打主將${uiIntent.expectedDmg}` : `攻${uiIntent.targetSlot + 1}號(${uiIntent.expectedDmg})`)}</span>`);
      }
    }
    return pills.length > 0 ? `<div class="slot-status-strip">${pills.join('')}</div>` : '';
  }

  function renderBoardRow(ownerIdx, isOpponentSide) {
    const G = UI.G;
    const viewIdx = getViewingPlayerIdx();
    const isMyTurn = isLocalPlayersMainTurn(G, viewIdx);
    const selectedCard = isMyTurn && UI.selectedHandUid !== null
      ? G.players[viewIdx].hand.find(c => c.uid === UI.selectedHandUid)
      : null;
    const isDeployingGeneral = Boolean(!isOpponentSide && selectedCard && selectedCard.type === 'GENERAL');
    const isSelectingAllySlot = Boolean(!isOpponentSide && selectedCard && selectedCard.type === 'TACTIC' && selectedCard.target === 'ally_slot');

    const strips = Array.from({ length: BOARD_SIZE }, (_, slotIdx) => renderSlotStatusStrip(G, ownerIdx, slotIdx, isOpponentSide));
    const rowHasStrip = strips.some(Boolean);

    return `
      <div class="board-row-scroll no-scrollbar w-full">
        <div class="board-grid-5 grid grid-cols-5 gap-2 sm:gap-2.5 w-full items-stretch">
          ${Array.from({ length: BOARD_SIZE }, (_, slotIdx) => {
            const p = G.players[ownerIdx];
            const u = p.board[slotIdx];
            const slotKey = `unit-${ownerIdx}-${slotIdx}`;
            const vfx = G.vfxEvents.filter(v => v.targetKey === slotKey);
            const vfxHtml = vfx.map(v => `<div class="float-dmg text-sm sm:text-base ${v.colorClass}">${escapeHtml(v.text)}</div>`).join('');
            const deathEvt = (G.animEvents || []).find(a => a.kind === 'death' && a.owner === ownerIdx && a.slot === slotIdx);
            const deathGhostHtml = deathEvt ? `
              <div class="anim-death-ghost absolute inset-0 z-20 rounded-lg bg-[var(--sem-neg-soft)] border border-[var(--sem-neg)] flex flex-col items-center justify-center p-2">
                <span class="font-serif-tc text-xs font-semibold ui-text-primary">${escapeHtml(deathEvt.name)}</span>
                <span class="text-[11px] font-medium ui-text-neg mt-1">陣亡</span>
              </div>
            ` : '';
            const isArrowRain = Array.isArray(p.arrowRainSlots) && p.arrowRainSlots.includes(slotIdx);
            const isBarricaded = p.barricades && p.barricades[slotIdx] > 0;
            const isFlooded = p.floodedSlots && p.floodedSlots[slotIdx] > 0;
            const isFlame = p.flameSlots && p.flameSlots[slotIdx];
            const isChoke = p.chokeSlots && p.chokeSlots[slotIdx];
            const isDisabledSlot = p.slotDisabledTurns && p.slotDisabledTurns[slotIdx] > 0;
            const isOverloadedSlot = p.slotBuffs && p.slotBuffs[slotIdx] && p.slotBuffs[slotIdx].overloaded;
            const statusStrip = strips[slotIdx] || (rowHasStrip ? '<div class="slot-status-strip"></div>' : '');
            const alertClass = [
              isArrowRain ? 'slot-arrow-rain-alert' : '',
              isFlame ? 'slot-flame-alert' : '',
              isChoke ? 'slot-choke-alert' : '',
              isDisabledSlot ? 'slot-disabled-alert' : '',
              isOverloadedSlot ? 'slot-buff-overloaded' : '',
              isSelectingAllySlot ? 'slot-target-lamp' : ''
            ].filter(Boolean).join(' ');

            if (u) {
              const guarded = isProtectedByAdjacentGuard(p.board, slotIdx);
              const guardRing = guarded ? `<span class="absolute -top-2 right-1.5 z-10 seal-stamp kw-guard">受護衛</span>` : '';
              return `<div class="flex flex-col">${statusStrip}<div class="relative flex-1 flex flex-col ${alertClass}">${guardRing}${renderBoardUnit(u, ownerIdx, slotIdx, isOpponentSide)}${vfxHtml}</div></div>`;
            }
            const canDeployHere = isDeployingGeneral && !isBarricaded && !isFlooded;
            return `
              <div class="flex flex-col">
                ${statusStrip}
                <div data-empty-slot="${ownerIdx}:${slotIdx}"
                  class="empty-slot-mobile empty-slot-cell relative flex-1 ${canDeployHere ? 'slot-deployable' : ''} ${isBarricaded ? 'slot-barricade-blocked' : ''} ${isFlooded ? 'slot-flooded' : ''} ${alertClass}">
                  <span class="slot-label-text text-[11px] font-medium">${SLOT_NAMES[slotIdx]}</span>
                  ${isBarricaded ? `<span class="mt-1 seal-stamp seal-danger">🚧封鎖中</span>` : (isFlooded ? `<span class="mt-1 seal-stamp seal-accent">🌊淹沒中</span>` : (canDeployHere ? `<span class="mt-2 seal-stamp seal-accent">點擊上陣</span>` : (isSelectingAllySlot ? `<span class="mt-2 seal-stamp seal-pos">🕯️標記此格</span>` : '')))}
                  ${deathGhostHtml}
                  ${vfxHtml}
                </div>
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
            <span class="text-2xl leading-none">${escapeHtml(b.emoji)}</span>
            <span class="text-xs font-medium">${escapeHtml(b.label || b.text)}</span>
          </div>
        </div>
      `;
    }
    return `
      <div class="comms-bubble ${tailCls} ${toneCls}">
        <div class="flex items-start gap-2">
          ${b.emoji ? `<span class="text-base leading-snug shrink-0">${escapeHtml(b.emoji)}</span>` : ''}
          <span class="text-xs sm:text-[13px] font-medium leading-snug">${escapeHtml(b.text)}</span>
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
    if (toggleBtn) toggleBtn.classList.remove('ui-btn-active');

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
          class="ui-btn ui-btn-sm ${isAct ? 'ui-btn-active' : ''}">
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
              class="comms-item-btn ui-pick-card p-2 flex flex-col items-center justify-center gap-1 text-center">
              <span class="text-2xl leading-none">${escapeHtml(it.emoji)}</span>
              <span class="text-[10px] ui-text-secondary truncate max-w-full">${escapeHtml(it.label)}</span>
            </button>
          `).join('')}
        </div>`
      : `<div class="space-y-1.5">
          ${items.map(it => `
            <button type="button" data-send-comms="${it.id}"
              class="comms-item-btn ui-pick-card w-full px-3 py-2 flex items-center gap-2">
              <span class="text-base leading-none shrink-0">${escapeHtml(it.emoji)}</span>
              <span class="text-xs font-medium ui-text-primary leading-snug">${escapeHtml(it.text)}</span>
            </button>
          `).join('')}
        </div>`;

    return `
      <div id="battle-comms-popover" class="comms-popover flex flex-col overflow-hidden">
        <div class="px-3.5 py-2.5 border-b ui-divider flex items-center justify-between gap-2">
          <span class="font-serif-tc text-sm font-semibold ui-text-primary">戰場互動</span>
          <div class="flex items-center gap-1.5">
            <button type="button" data-action="toggle-mute-opp"
              class="ui-btn ui-btn-sm ${UI.comms.mutedOpponent ? 'ui-btn-danger' : ''}">
              ${UI.comms.mutedOpponent ? '已靜音對手' : '靜音對手'}
            </button>
            <button type="button" data-action="close-comms-panel" class="ui-btn ui-btn-sm ui-btn-ghost px-1.5" aria-label="關閉">${uiIcon('x', 'ui-ico ui-ico-sm')}</button>
          </div>
        </div>
        <div class="px-2.5 py-2 border-b ui-divider flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          ${tabsHtml}
        </div>
        ${remMs > 0 ? `<div class="px-3 py-1 bg-[var(--accent-soft)] border-b ui-divider text-[11px] ui-text-accent num">發言冷卻中（${(remMs / 1000).toFixed(1)} 秒）</div>` : ''}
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
    const defaultDefLine = G.mode === 'CAMPAIGN'
      ? (typeof DEFENSE_LINE_CAMPAIGN === 'number' ? DEFENSE_LINE_CAMPAIGN : 20)
      : (typeof DEFENSE_LINE_1V1 === 'number' ? DEFENSE_LINE_1V1 : 15);
    const defThreshold = (G.mode === 'CAMPAIGN' && G.campaignCache && pIdx === 0)
      ? (G.campaignCache.defenseLineThreshold || defaultDefLine)
      : defaultDefLine;
    const defenseLineLeftPct = p.maxHp > defThreshold ? Math.min(95, (defThreshold / p.maxHp) * 100) : null;
    const hpBarCls = hpPct > 40 ? 'hp-fill-pos' : 'hp-fill-neg';
    const vfx = G.vfxEvents.filter(v => v.targetKey === `hero-${pIdx}`);
    const vfxHtml = vfx.map(v => `<div class="float-dmg text-base ${v.colorClass}">${escapeHtml(v.text)}</div>`).join('');
    const reserveCap = (typeof Sanguo.getReserveFoodCap === 'function')
      ? Sanguo.getReserveFoodCap(G, pIdx)
      : (p.board.some(u => u && u.id === 'shu_liyan' && !isUnitSilenced(u)) ? MAX_RESERVE_FOOD + 1 : MAX_RESERVE_FOOD);
    const equippedCardBackCls = (Profile && Profile.getEquippedCardBack && Profile.getEquippedCardBack().previewClass) || 'cb-preview-default';
    const handLimit = getHandLimit(p.hp, G.mode);
    const handLimitTooltip = G.mode === 'CAMPAIGN'
      ? '手牌上限隨國力遞減：21–30 國力 = 8 張、11–20 = 6 張、1–10 = 4 張'
      : '手牌上限隨國力遞減：16–25 國力 = 8 張、9–15 = 6 張、1–8 = 4 張';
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
        class="mobile-player-bar player-bar-surface relative flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2 ${canHitThisHero ? 'target-valid' : G.activePlayer === pIdx ? 'is-active' : ''}">
        ${vfxHtml}
        <div id="comms-bubble-slot-${pIdx}" class="comms-bubble-anchor ${isOpponent ? 'comms-anchor-opp' : 'comms-anchor-me'}">${renderCommsBubbleHtml(pIdx)}</div>
        <div class="flex items-center gap-2.5">
          <div class="card-seal card-seal-lg ${f.badgeBg}">${f.name}</div>
          <div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="font-serif-tc font-bold text-sm ui-text-primary">${escapeHtml(p.name)}</span>
              <span class="seal-stamp">${pIdx === G.firstPlayer ? '先手' : '後手'}</span>
              ${isOpponent && G.mode === 'CAMPAIGN' && G.directBodyLink ? `<span class="seal-stamp seal-danger">本體直連</span>` : ''}
              ${isOpponent && G.mode === 'CAMPAIGN' && p.retreatedBoss ? `<span class="seal-stamp seal-accent">休整中（剩 ${p.retreatedBoss.turnsRemaining} 回歸位）</span>` : ''}
              ${isOpponent ? `<button type="button" data-action="toggle-mute-opp" class="ui-btn ui-btn-sm min-h-0 h-6 px-2 text-[11px] ${UI.comms && UI.comms.mutedOpponent ? 'ui-btn-danger' : ''}" title="${UI.comms && UI.comms.mutedOpponent ? '已靜音對手互動（點擊解除）' : '靜音對手互動'}">${uiIcon(UI.comms && UI.comms.mutedOpponent ? 'mute' : 'message', 'w-3 h-3')}${UI.comms && UI.comms.mutedOpponent ? '<span>已靜音</span>' : ''}</button>` : ''}
              ${G.activePlayer === pIdx && G.phase === 'MAIN' ? `<span class="seal-stamp seal-accent">行動中</span>` : ''}
              ${canHitThisHero ? `<span class="seal-stamp seal-danger">可直擊國力</span>` : ''}
            </div>
            <div class="flex items-center gap-2 mt-1">
              <div class="hp-track" title="國力進度（金色刻度線為 ${defThreshold} 國力防線觸發線）">
                ${defenseLineLeftPct !== null ? `<span class="hp-defense-notch" style="left:${defenseLineLeftPct.toFixed(1)}%"></span>` : ''}
                <div class="h-full transition-[width] duration-300 ${hpBarCls}" style="width:${hpPct}%"></div>
              </div>
              <span class="mobile-hp-text text-xs font-semibold num ${p.hp <= 10 ? 'ui-text-neg' : 'ui-text-pos'}">國力 ${p.hp}/${p.maxHp}</span>
              ${(p.heroArmor || 0) > 0 ? `<span class="seal-stamp seal-accent num">🛡️護甲 ${p.heroArmor}</span>` : ''}
              ${p.defenseLinePending
                ? `<span class="seal-stamp seal-accent">下回防線 +1牌/+1糧</span>`
                : p.defenseLineTriggered
                  ? `<span class="seal-stamp">防線已觸發</span>`
                  : `<span class="seal-stamp" title="國力首次跌至 ≤ ${defThreshold}，下回合額外抽 1 牌並獲得 +1 臨時糧">防線 ≤${defThreshold}</span>`}
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap text-xs">
          <div class="mobile-resource-pill ui-chip num">
            ${uiIcon('wheat', 'ui-ico ui-ico-sm ui-text-accent')}
            <span>糧草 <strong class="ui-text-accent">${p.food}</strong>/${p.maxFood}${(p.foodCap && p.foodCap > MAX_FOOD_CAP) ? ` (上限${p.foodCap})` : ''}${p.tempFood > 0 ? ` <span class="ui-text-pos">+${p.tempFood}臨</span>` : ''}</span>
          </div>
          <div class="ui-chip num" title="糧倉：回合結束自動儲存未用完的普通糧草（上限 3），僅可用於謀略牌與主動技">
            ${uiIcon('warehouse', 'ui-ico ui-ico-sm ui-text-secondary')}
            <span>糧倉 <strong>${p.reserveFood || 0}</strong>/${reserveCap}</span>
          </div>
          <div class="ui-chip num" title="${isOpponent ? '敵方牌庫與剩餘張數' : '我方已裝備卡背與剩餘牌庫張數'}">
            <span class="${isOpponent ? 'enemy-card-back' : `ink-card-back ${equippedCardBackCls}`} battle-deck-stack"></span>
            <div class="leading-tight">
              <div class="text-[10px] ui-text-muted">牌庫</div>
              <div class="text-xs font-semibold ui-text-primary">${p.deck.length}</div>
            </div>
          </div>
          ${isOpponent && p.hand.length > 0 ? `
            <div class="flex items-center gap-1 px-1" title="敵方手牌（${p.hand.length}張）">
              ${Array.from({ length: Math.min(5, p.hand.length) }).map(() => `<span class="enemy-card-back opp-hand-cardback"></span>`).join('')}
              ${p.hand.length > 5 ? `<span class="text-[11px] num ui-text-neg ml-0.5">+${p.hand.length - 5}</span>` : ''}
            </div>
          ` : ''}
          <div class="ui-chip num ${p.hand.length > handLimit ? 'border-[var(--sem-neg-border)] ui-text-neg' : ''}" title="${handLimitTooltip}">
            ${uiIcon('cards', 'ui-ico ui-ico-sm ui-text-secondary')}
            <span>${(isOpponent && G.mode === 'CAMPAIGN' && p.enemyHandMode === 'intent_only') ? '意圖主導（無手牌）' : `手牌 ${p.hand.length}/${handLimit}`}</span>
          </div>
          <button type="button" data-open-graveyard="${pIdx}"
            class="ui-btn h-auto py-1 px-2 text-left"
            title="${topDiscard ? `點擊檢視${p.name}的棄牌堆（最新：${topDiscard.name}・${topDiscard.discardReason || topDiscardMeta.defaultLabel}）` : `點擊檢視${p.name}的棄牌堆（目前為空）`}">
            <span class="battle-discard-stack ${stackLayerCls}">
              ${topDiscard ? `
                <span class="font-serif-tc text-xs font-semibold ${(topDiscardFaction && topDiscardFaction.id !== 'NEU') ? 'ui-text-accent' : 'ui-text-primary'}">${escapeHtml((topDiscard.type === 'TACTIC' ? '計' : (topDiscard.name || '牌').charAt(0)))}</span>
                <span class="discard-dot ${topDiscardMeta.dotCls}"></span>
              ` : uiIcon('archive', 'w-3.5 h-3.5 ui-text-muted')}
            </span>
            <div class="leading-tight max-w-[78px]">
              <div class="text-[10px] ui-text-muted num">棄牌 ${p.graveyard.length}</div>
              <div class="text-[11px] font-medium truncate ${topDiscard ? 'ui-text-primary' : 'ui-text-muted'}">${topDiscard ? escapeHtml(topDiscard.name) : '尚無棄牌'}</div>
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
      return `<div class="text-center text-xs ui-text-muted py-6">手牌已空</div>`;
    }

    return `
      <div class="mobile-hand-strip no-scrollbar flex gap-2.5 overflow-x-auto pb-2 pt-3 px-1 items-stretch">
        ${p.hand.map(c => {
          const playable = isMyTurn && canPlayCard(G, viewIdx, c);
          const selected = UI.selectedHandUid === c.uid;
          const f = FACTIONS[c.faction] || FACTIONS.NEU;
          const effCost = getEffectiveCardCostUI(G, viewIdx, c);
          const affordable = getTotalFood(p, c.type) >= effCost;
          const discounted = effCost < c.cost;
          const costCls = !affordable
            ? 'is-unaffordable'
            : discounted
              ? 'is-discount'
              : '';

          const rMeta = getRarityMeta(c);
          const handModBadge = c.campaignModLabel ? `<span class="seal-stamp seal-danger">${escapeHtml(c.campaignModLabel)}</span>` : '';

          return `
            <div data-hand-card="${c.uid}" role="button" tabindex="0"
              class="hand-card ink-card-hand ${c.type === 'GENERAL' ? 'card-type-general' : 'card-type-tactic'} ${rMeta.frameClass} text-left w-[144px] sm:w-[152px] shrink-0 p-2.5 flex flex-col justify-between cursor-pointer ${selected
                ? 'selected'
                : playable
                ? 'is-playable'
                : 'is-unplayable'}">
              <div>
                <div class="flex items-center justify-between gap-1">
                  <div class="flex items-center gap-1 min-w-0">
                    <span class="cost-medallion ${costCls}" ${discounted ? `title="原費用 ${c.cost}，已減免至 ${effCost}"` : ''}>${effCost} 糧</span>
                    ${playable ? `<span class="playable-pill" title="目前可出牌"><span class="playable-pill-dot"></span>可出</span>` : ''}
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <span class="seal-stamp ${f.badgeBg}">${f.name}</span>
                    <button type="button" data-inspect-hand="${c.uid}" title="點擊查看完整說明" class="hand-info-btn w-5 h-5 rounded flex items-center justify-center bg-[var(--bg-raised)] border border-[var(--border-hairline)] ui-text-muted hover:border-[var(--accent-border)]">${uiIcon('info', 'w-3 h-3')}</button>
                  </div>
                </div>
                <div class="flex items-center justify-between gap-1.5 mt-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    ${renderCardSeal(c)}
                    <span class="hand-card-name font-serif-tc font-bold text-sm ui-text-primary truncate">${escapeHtml(c.name)}</span>
                  </div>
                  <span class="shrink-0">${renderRarityBadge(c)}</span>
                </div>
                ${(c.keywords.length > 0 || handModBadge) ? `<div class="flex flex-wrap gap-1 mt-1.5">${handModBadge}${c.keywords.map(keywordBadgeHtml).join('')}</div>` : ''}
              </div>
              <div class="hand-stats-row unit-stat-bar mt-2">
                ${c.type === 'GENERAL'
                  ? `<span class="stat-pill stat-pill-atk">${uiIcon('swords', 'w-3 h-3')}${c.baseAtk}</span><div class="flex items-center gap-1">${c.baseArmor ? `<span class="stat-pill stat-pill-armor">${uiIcon('shield', 'w-3 h-3')}${c.baseArmor}</span>` : ''}<span class="stat-pill stat-pill-hp">${uiIcon('heart', 'w-3 h-3')}${c.baseHp}</span></div>`
                  : `<span class="seal-stamp">謀略</span><span class="ui-text-secondary text-[11px] font-medium">${TACTIC_TARGET_LABELS[c.target] || '指定友將'}</span>`}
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
        <div class="fixed inset-0 z-40 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-md w-full p-6 text-center space-y-2">
            <div class="mx-auto w-10 h-10 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center ui-text-accent">${uiIcon('clock')}</div>
            <h2 class="font-serif-tc text-xl font-semibold ui-text-primary">等待對手起手調度</h2>
            <p class="text-xs ui-text-secondary">目前由 ${escapeHtml(p.name)} 選擇初始手牌，請稍候片刻。</p>
          </div>
        </div>
      `;
    }
    if (p.isAI) {
      return `
        <div class="fixed inset-0 z-40 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box p-6 text-center max-w-sm w-full space-y-2">
            <div class="mx-auto w-10 h-10 rounded-lg bg-[var(--bg-raised)] border border-[var(--border-strong)] flex items-center justify-center ui-text-accent">${uiIcon('cpu')}</div>
            <h2 class="font-serif-tc text-lg font-semibold ui-text-primary">${escapeHtml(p.name)} 正在起手調度</h2>
            <p class="text-xs ui-text-muted">請稍候片刻</p>
          </div>
        </div>
      `;
    }

    return `
      <div class="fixed inset-0 z-40 ui-modal-backdrop flex items-center justify-center p-4">
        <div class="ui-modal-box war-corners max-w-3xl w-full p-5 sm:p-6">
          <div class="flex items-center justify-between flex-wrap gap-2 mb-3">
            <div>
              <h2 class="font-serif-tc text-xl font-bold ui-text-primary">起手調度（${escapeHtml(p.name)}）</h2>
              <p class="text-xs sm:text-sm ui-text-secondary mt-1">
                你是${actor === G.firstPlayer ? '先手（3 張手牌，第 1 回合不抽牌）' : '後手（4 張手牌，第 1 回合獲得《急行軍》）'}。點擊任意手牌標記換牌，確認後洗回牌庫並重抽相同張數。
              </p>
            </div>
            <span class="seal-stamp seal-accent num">已選換牌 ${UI.mulliganSelected.size} 張</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
            ${p.hand.map(c => {
              const isSel = UI.mulliganSelected.has(c.uid);
              const f = FACTIONS[c.faction] || FACTIONS.NEU;
              return `
                <button type="button" data-mulligan-toggle="${c.uid}"
                  class="relative ui-pick-card ${c.type === 'GENERAL' ? 'card-type-general' : 'card-type-tactic'} flex flex-col justify-between min-h-[158px] ${isSel ? 'border-[var(--sem-neg)] bg-[var(--sem-neg-soft)]' : ''}">
                  <div>
                    <div class="flex items-center justify-between gap-1">
                      <span class="cost-medallion">${c.cost} 糧</span>
                      <span class="seal-stamp ${f.badgeBg}">${f.name}</span>
                    </div>
                    <div class="flex items-center gap-1.5 mt-2">
                      ${renderCardSeal(c)}
                      <span class="font-serif-tc font-bold text-sm ui-text-primary truncate">${escapeHtml(c.name)}</span>
                    </div>
                    <p class="text-xs ui-text-secondary mt-1.5 leading-snug">${escapeHtml(c.text)}</p>
                  </div>
                  <div class="unit-stat-bar mt-2">
                    ${c.type === 'GENERAL'
                      ? `<span class="stat-pill stat-pill-atk">${uiIcon('swords', 'w-3 h-3')}${c.baseAtk}</span><span class="stat-pill stat-pill-hp">${uiIcon('heart', 'w-3 h-3')}${c.baseHp}${c.baseArmor ? ` / 甲${c.baseArmor}` : ''}</span>`
                      : `<span class="seal-stamp">謀略牌</span>`}
                  </div>
                  ${isSel ? `<div class="mt-2 text-center"><span class="seal-stamp seal-danger">已標記更換</span></div>` : ''}
                </button>
              `;
            }).join('')}
          </div>
          <div class="flex justify-end gap-3">
            <button type="button" data-action="confirm-mulligan" class="ui-btn ui-btn-lg ui-btn-primary">確認調度並繼續</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderHotseatCurtain() {
    const p = UI.G.players[UI.hotseatPrivacyFor];
    return `
      <div class="fixed inset-0 z-50 bg-[var(--bg-deep)] flex items-center justify-center p-4">
        <div class="ui-modal-box p-7 text-center max-w-md w-full space-y-3">
          <div class="mx-auto w-10 h-10 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center ui-text-accent">${uiIcon('shield')}</div>
          <h2 class="font-serif-tc text-xl font-semibold ui-text-primary">請交給 ${escapeHtml(p.name)}</h2>
          <p class="text-sm ui-text-secondary">陣營：${FACTIONS[p.faction].title}。確認對手已避開螢幕後，點擊下方按鈕繼續。</p>
          <button type="button" data-action="dismiss-curtain" class="ui-btn ui-btn-lg ui-btn-primary mt-2">我已就位，顯示手牌</button>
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
        <div class="fixed inset-0 z-40 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-sm w-full p-5 text-center space-y-2">
            <div class="mx-auto w-9 h-9 rounded-lg bg-[var(--bg-raised)] border border-[var(--border-strong)] flex items-center justify-center ui-text-accent">${uiIcon('clock')}</div>
            <h3 class="font-serif-tc text-lg font-semibold ui-text-primary">等待對手做出決策</h3>
            <p class="text-xs ui-text-secondary">對手正在結算技能或整理手牌。</p>
          </div>
        </div>
      `;
    }

    const p = G.players[viewIdx];
    const enemy = G.players[1 - viewIdx];

    if (pr.kind === 'JIAXU_LUANWU') {
      return `
        <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-2xl w-full max-h-[85vh] flex flex-col p-5 gap-4 overflow-hidden">
            <div>
              <h3 class="font-serif-tc text-xl font-semibold ui-text-primary">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
              <p class="text-xs ui-text-secondary mt-1">${escapeHtml(pr.desc)}</p>
            </div>
            <div class="space-y-2 overflow-y-auto py-1">
              <div class="text-xs font-medium ui-text-accent">選項一：點選棄置 1 張手牌（免受全體傷害）</div>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                ${p.hand.map(c => renderPromptCardTile(c, {
                  dataAttr: 'data-luanwu-discard',
                  dataVal: c.uid
                })).join('')}
              </div>
            </div>
            <div class="pt-3 border-t ui-divider flex flex-wrap items-center justify-between gap-3">
              <span class="text-xs ui-text-muted">或保留手牌，承受己方全體 1 傷與 -1 攻（1 大回合）</span>
              <button type="button" data-action="luanwu-take-aoe" class="ui-btn ui-btn-danger shrink-0">承受全體 1 傷與 -1 攻</button>
            </div>
          </div>
        </div>
      `;
    }

    if (pr.kind === 'REVEAL_ENEMY_HAND') {
      const cards = pr.cards || [];
      return `
        <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-3xl w-full max-h-[85vh] flex flex-col p-5 gap-4 overflow-hidden">
            <div>
              <h3 class="font-serif-tc text-xl font-semibold ui-text-primary">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
              <p class="text-xs ui-text-secondary mt-1">${escapeHtml(pr.desc)}</p>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 overflow-y-auto py-1">
              ${cards.map(c => renderPromptCardTile(c, {
                interactive: false,
                subNote: c.type === 'GENERAL' ? `武將 攻${c.baseAtk} 血${c.baseHp}` : '謀略牌'
              })).join('')}
            </div>
            <div class="flex justify-end pt-2 border-t ui-divider">
              <button type="button" data-action="prompt-reveal-ok" class="ui-btn ui-btn-primary">確認關閉</button>
            </div>
          </div>
        </div>
      `;
    }

    if (pr.kind === 'PICK_ENEMY_HAND') {
      const cards = pr.cards || [];
      return `
        <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-3xl w-full max-h-[85vh] flex flex-col p-5 gap-4 overflow-hidden">
            <div>
              <h3 class="font-serif-tc text-xl font-semibold ui-text-primary">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
              <p class="text-xs ui-text-secondary mt-1">${escapeHtml(pr.desc)}</p>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 overflow-y-auto py-1">
              ${cards.map(c => renderPromptCardTile(c, {
                dataAttr: 'data-prompt-enemy-card',
                dataVal: c.uid,
                subNote: c.type === 'TACTIC' ? '謀略：下回費 +1' : '武將：下回 -1/-1'
              })).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (pr.kind === 'CHOICE') {
      const gridColsCls = pr.options.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';
      return `
        <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-xl w-full p-5 space-y-4">
            <div>
              <h3 class="font-serif-tc text-xl font-semibold ui-text-primary">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
              <p class="text-xs ui-text-secondary mt-1">${escapeHtml(pr.desc || '請選擇一項效果立即發動')}</p>
            </div>
            <div class="grid grid-cols-1 ${gridColsCls} gap-3">
              ${pr.options.map(opt => `
                <button type="button" data-prompt-choice="${escapeHtml(opt.id)}" class="ui-pick-card p-4">
                  <div class="font-medium text-sm ui-text-accent">${escapeHtml(opt.label)}</div>
                  ${opt.desc ? `<p class="text-xs ui-text-secondary mt-1.5 leading-relaxed">${escapeHtml(opt.desc)}</p>` : ''}
                </button>
              `).join('')}
            </div>
            ${pr.context && pr.context.cost ? `
              <div class="flex justify-end pt-2 border-t ui-divider">
                <button type="button" data-action="prompt-cancel-ally" class="ui-btn ui-btn-sm">取消施放</button>
              </div>
            ` : ''}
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
        <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-2xl w-full p-5 space-y-4">
            <div>
              <h3 class="font-serif-tc text-xl font-semibold ui-text-primary">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
              <p class="text-xs ui-text-secondary mt-1">${escapeHtml(pr.desc)}</p>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
              ${allies.map(({ u, s }) => `
                <button type="button" data-prompt-target="${s}" class="ui-pick-card p-3">
                  <div class="text-[11px] ui-text-muted mb-1">${SLOT_NAMES[s]}</div>
                  <div class="flex items-center gap-1.5">
                    ${renderCardSeal(u)}
                    <span class="font-serif-tc font-semibold text-sm ui-text-primary truncate">${escapeHtml(u.name)}</span>
                  </div>
                  <div class="flex gap-2 mt-2 text-xs font-medium num">
                    <span class="ui-text-accent">攻 ${getUnitAtk(u, G)}</span>
                    <span class="ui-text-pos">血 ${u.hp}/${u.maxHp}</span>
                    ${u.armor ? `<span class="text-[var(--sem-armor)]">甲 ${u.armor}</span>` : ''}
                  </div>
                  <p class="text-[11px] ui-text-muted mt-1 line-clamp-2">${escapeHtml(u.text)}</p>
                </button>
              `).join('')}
            </div>
            ${pr.context && pr.context.cost ? `
              <div class="flex justify-end pt-2 border-t ui-divider">
                <button type="button" data-action="prompt-cancel-ally" class="ui-btn ui-btn-sm">取消施放</button>
              </div>
            ` : ''}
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
        <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-3xl w-full max-h-[85vh] flex flex-col p-5 gap-4 overflow-hidden">
            <div>
              <h3 class="font-serif-tc text-xl font-semibold ui-text-primary">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
              <p class="text-xs ui-text-secondary mt-1">${escapeHtml(promptHint)}</p>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 overflow-y-auto py-1">
              ${p.hand.map(c => renderPromptCardTile(c, {
                dataAttr: 'data-prompt-single-card',
                dataVal: c.uid,
                subNote: c.type === 'TACTIC' ? tacticSubNote : '武將'
              })).join('')}
            </div>
            <div class="flex justify-end gap-2 pt-2 border-t ui-divider">
              <button type="button" data-action="prompt-cancel" class="ui-btn ui-btn-sm">${cancelLabel}</button>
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
        <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-2xl w-full p-5 space-y-4">
            <div>
              <h3 class="font-serif-tc text-xl font-semibold ui-text-primary">${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】</h3>
              <p class="text-xs ui-text-secondary mt-1">${escapeHtml(pr.desc)}</p>
            </div>
            ${enemies.length === 0 ? `
              <div class="ui-panel-soft p-4 text-center text-xs ui-text-secondary">
                敵方場上目前沒有任何可指定的合法武將目標。
              </div>
              <div class="flex justify-end">
                <button type="button" data-action="prompt-cancel-target" class="ui-btn ui-btn-primary">關閉返回</button>
              </div>
            ` : `
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                ${enemies.map(({ u, s }) => `
                  <button type="button" data-prompt-target="${s}" class="ui-pick-card p-3">
                    <div class="text-[11px] ui-text-muted mb-1">${SLOT_NAMES[s]}</div>
                    <div class="flex items-center gap-1.5">
                      ${renderCardSeal(u)}
                      <span class="font-serif-tc font-semibold text-sm ui-text-primary truncate">${escapeHtml(u.name)}</span>
                    </div>
                    <div class="flex gap-2 mt-2 text-xs font-medium num">
                      <span class="ui-text-accent">攻 ${getUnitAtk(u, G)}</span>
                      <span class="ui-text-pos">血 ${u.hp}/${u.maxHp}</span>
                      ${u.armor ? `<span class="text-[var(--sem-armor)]">甲 ${u.armor}</span>` : ''}
                    </div>
                    <p class="text-[11px] ui-text-muted mt-1 line-clamp-2">${escapeHtml(u.text)}</p>
                  </button>
                `).join('')}
              </div>
              ${pr.context && pr.context.cost ? `
                <div class="flex justify-end pt-2 border-t ui-divider">
                  <button type="button" data-action="prompt-cancel-target" class="ui-btn ui-btn-sm">取消發動</button>
                </div>
              ` : ''}
            `}
          </div>
        </div>
      `;
    }

    if (pr.kind === 'ZHUGEKE_DISCARD') {
      const selCount = UI.promptSelected.size;
      const canConfirm = selCount >= 1 && selCount <= pr.maxDiscard && getTotalFood(p, 'TACTIC') >= 1;
      return `
        <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-3xl w-full max-h-[85vh] flex flex-col p-5 gap-4 overflow-hidden">
            <div>
              <h3 class="font-serif-tc text-xl font-semibold ui-text-primary">
                ${escapeHtml(pr.sourceName)}・【${escapeHtml(pr.skillName)}】（已選 ${selCount}/${pr.maxDiscard} 張）
              </h3>
              <p class="text-xs ui-text-secondary mt-1">
                消耗 1 糧，選擇 1 至 ${pr.maxDiscard} 張手牌洗回牌庫，每棄 1 張對敵全體武將造成 1 點傷害；若本次未擊殺任何敵將，己方國力 -1。
              </p>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 overflow-y-auto py-1">
              ${p.hand.map(c => renderPromptCardTile(c, {
                dataAttr: 'data-prompt-card',
                dataVal: c.uid,
                isSelected: UI.promptSelected.has(c.uid),
                selectedLabel: '已選專權'
              })).join('')}
            </div>
            <div class="flex justify-end gap-2 pt-2 border-t ui-divider">
              <button type="button" data-action="prompt-cancel-zhugeke" class="ui-btn ui-btn-sm">取消</button>
              <button type="button" data-action="prompt-confirm" class="ui-btn ${canConfirm ? 'ui-btn-primary' : ''}" ${canConfirm ? '' : 'disabled'}>
                確認專權（1 糧）
              </button>
            </div>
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
        <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-3xl w-full max-h-[85vh] flex flex-col p-5 gap-4 overflow-hidden">
            <div>
              <h3 class="font-serif-tc text-xl font-semibold ui-text-primary">
                ${isZhiheng ? `孫權・【制衡】（已選 ${selCount}/${pr.maxDiscard} 張）` : `手牌超過上限（需棄置 ${pr.count} 張，已選 ${selCount} 張）`}
              </h3>
              <p class="text-xs ui-text-secondary mt-1">
                ${isZhiheng ? `選擇 1 至 ${pr.maxDiscard} 張手牌洗回牌庫並重抽等量新牌（0 糧免費；選擇 2 張以上額外多抽 1 牌並存入 1 點糧倉）。` : escapeHtml(pr.reason)}
              </p>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 overflow-y-auto py-1">
              ${p.hand.map(c => renderPromptCardTile(c, {
                dataAttr: 'data-prompt-card',
                dataVal: c.uid,
                isSelected: UI.promptSelected.has(c.uid),
                selectedLabel: isZhiheng ? '已選制衡' : '已選棄置'
              })).join('')}
            </div>
            <div class="flex justify-end gap-2 pt-2 border-t ui-divider">
              ${isZhiheng ? `<button type="button" data-action="prompt-cancel" class="ui-btn ui-btn-sm">取消</button>` : ''}
              <button type="button" data-action="prompt-confirm" class="ui-btn ${canConfirm ? 'ui-btn-primary' : ''}" ${canConfirm ? '' : 'disabled'}>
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
        <div class="fixed inset-0 z-50 ui-modal-backdrop flex items-center justify-center p-4">
          <div class="ui-modal-box max-w-lg w-full p-6 text-center space-y-4">
            <div class="mx-auto w-12 h-12 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center ui-text-accent">${uiIcon('trophy')}</div>
            <h2 class="font-serif-tc text-2xl font-semibold ui-text-primary">互動新手教學完成</h2>
            <p class="ui-text-secondary text-sm leading-relaxed">
              你已親手完成排陣護衛、屯糧入倉、武將交換、突襲進攻、糧倉施計與直擊國力，往後進入遊戲將不再自動彈出教學。
            </p>
            <div class="ui-panel-soft p-3.5 text-left text-xs ui-text-secondary space-y-1.5 leading-relaxed">
              <div><strong class="ui-text-primary font-medium">下一步建議</strong>：在大廳挑選蜀、魏、吳、群任一勢力，從「初級・新兵」AI 展開正式 1v1 對戰。</div>
              <div><strong class="ui-text-primary font-medium">進階提示</strong>：國力首次跌至 ≤ 20 會觸發「國力防線補償」（下回 +1 抽牌、+1 臨時糧草）。</div>
            </div>
            <div class="flex flex-wrap justify-center gap-3 pt-1">
              <button type="button" data-action="back-lobby" class="ui-btn ui-btn-lg ui-btn-primary">進入大廳開始正式對戰</button>
              <button type="button" data-action="start-tutorial" class="ui-btn ui-btn-lg">重玩一次教學</button>
            </div>
          </div>
        </div>
      `;
    }

    const viewIdx = getViewingPlayerIdx();
    const isPlayerVictory = G.winner === viewIdx;
    const isDraw = G.winner === 'DRAW';
    const title = isDraw ? '雙方平局' : `${escapeHtml(G.players[G.winner].name)} 獲勝`;
    const chopLabel = isDraw ? '和局' : isPlayerVictory ? '凱旋' : '惜敗';
    const chopCls = isDraw ? 'is-draw' : isPlayerVictory ? 'is-win' : 'is-loss';

    if (!G._gameOverSfxPlayed) {
      G._gameOverSfxPlayed = true;
      if (VFX && typeof VFX.clear === 'function') VFX.clear();
      if (Sound) {
        if (isPlayerVictory || isDraw) {
          if (typeof Sound.playVictory === 'function') Sound.playVictory();
        } else {
          if (typeof Sound.playDefeat === 'function') Sound.playDefeat();
        }
      }
    }

    const hl = (Stats && typeof Stats.computeHighlights === 'function') ? Stats.computeHighlights(G) : null;
    const totalRounds = hl ? Math.max(1, Math.ceil((hl.turns || 1) / 2)) : 1;
    const maxTurnRound = (hl && hl.maxTurnDamage && hl.maxTurnDamage.turn) ? Math.max(1, Math.ceil(hl.maxTurnDamage.turn / 2)) : 0;
    const highlightHtml = hl ? `
      <div class="recap-grid">
        <div class="recap-card">
          <div class="recap-label">${escapeHtml(hl.mvpLabel)}</div>
          <div class="recap-value ui-text-accent">${escapeHtml(hl.mvp.name)}</div>
          <div class="recap-sub">${escapeHtml(hl.mvp.title)}・${escapeHtml(hl.mvp.summary)}</div>
        </div>
        <div class="recap-card">
          <div class="recap-label">最高單回合傷害</div>
          <div class="recap-value ui-text-primary num">${hl.maxTurnDamage.value} 傷</div>
          <div class="recap-sub">${maxTurnRound ? `第 ${maxTurnRound} 回合爆發` : '尚無爆發紀錄'}</div>
        </div>
        <div class="recap-card">
          <div class="recap-label">逆轉次數</div>
          <div class="recap-value ui-text-pos num">
            ${hl.comebacks.count} 次${hl.comebacks.isDefenseLineComeback ? '<span class="recap-seal">背水逆轉</span>' : ''}
          </div>
          <div class="recap-sub num">最低國力 ${hl.comebacks.minHp}・共 ${totalRounds} 回合</div>
        </div>
      </div>
    ` : '';

    return `
      <div class="fixed inset-0 z-40 ui-modal-backdrop flex items-center justify-center p-4 overflow-y-auto">
        <div class="results-scroll war-corners p-6 sm:p-8 text-center max-w-2xl w-full space-y-4">
          <div class="results-chop-emblem ${chopCls}" aria-hidden="true">${chopLabel}</div>
          <div>
            <h2 class="font-serif-tc text-2xl sm:text-3xl font-bold ui-text-primary">${title}</h2>
            <p class="text-sm ui-text-secondary leading-relaxed mt-1">${escapeHtml(G.winReason)}</p>
          </div>
          ${highlightHtml}
          ${(G._earnedCoins && G._earnedCoins > 0) ? `
            <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-xs font-medium ui-text-accent num">
              ${uiIcon('coins', 'ui-ico ui-ico-sm')}
              <span>本局獲得 +${G._earnedCoins} 銅錢${(Profile && Profile.isCloudMode && Profile.isCloudMode()) ? '（已存入雲端錢包）' : ''}</span>
            </div>
          ` : ''}
          ${(G._newAchievements && G._newAchievements.length > 0) ? `
            <div class="ui-panel-soft p-3 border-[var(--accent-border)] text-left">
              <div class="text-xs font-medium ui-text-accent mb-2">本局新解鎖成就（已自動存入外觀藏館）</div>
              <div class="flex flex-wrap gap-2">
                ${G._newAchievements.map(a => `<span class="seal-stamp seal-accent">${escapeHtml(a.name)}・${escapeHtml(a.rewardLabel)}</span>`).join('')}
              </div>
            </div>
          ` : ''}
          <div class="grid grid-cols-2 gap-3 text-xs ui-panel-soft p-3">
            <div>
              <div class="ui-text-muted">${escapeHtml(G.players[0].name)}</div>
              <div class="font-semibold text-base ui-text-pos num mt-0.5">國力 ${Math.max(0, G.players[0].hp)}</div>
            </div>
            <div>
              <div class="ui-text-muted">${escapeHtml(G.players[1].name)}</div>
              <div class="font-semibold text-base ui-text-neg num mt-0.5">國力 ${Math.max(0, G.players[1].hp)}</div>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-center gap-3 pt-1">
            ${G.mode === 'CAMPAIGN'
              ? `<button type="button" data-action="campaign-resolve-gameover" class="ui-btn ui-btn-lg ui-btn-primary">${uiIcon('flag')}<span>結算本關戰功並繼續遠征</span></button>`
              : `<button type="button" data-action="rematch" class="ui-btn ui-btn-lg ui-btn-primary">${uiIcon('swords')}<span>再戰一局</span></button>`}
            ${hl ? `<button type="button" data-action="copy-highlight" class="ui-btn ui-btn-lg">${uiIcon('copy', 'ui-ico ui-ico-sm')}<span>複製戰報高光</span></button>` : ''}
            <button type="button" data-action="back-lobby" class="ui-btn ui-btn-lg">返回主畫面</button>
          </div>
        </div>
      </div>
    `;
  }

  function getActionHintText() {
    const G = UI.G;
    const viewIdx = getViewingPlayerIdx();
    if (G.phase !== 'MAIN') return '';
    if (G.players[G.activePlayer].isAI) return '敵軍 AI 正在思考並執行行動';
    if (G.activePlayer !== viewIdx) return '對手回合進行中，請等待對手行動';

    if (UI.selectedHandUid !== null) {
      const card = G.players[viewIdx].hand.find(c => c.uid === UI.selectedHandUid);
      if (card) {
        if (card.type === 'GENERAL') return `已選武將【${card.name}】— 點擊己方空位部署，或取消選擇`;
        if (card.target === 'enemy_general') return `已選謀略【${card.name}】— 點擊合法敵方武將（無視護衛，不可指帷幕）`;
        if (card.target === 'enemy_adjacent_pair') return `已選謀略【${card.name}】— 點擊一對相鄰非帷幕敵將中的任一位`;
        if (card.target === 'ally_general') return `已選謀略【${card.name}】— 點擊一名合法友方武將`;
        if (card.target === 'ally_slot') return `已選謀略【${card.name}】— 點擊己方任意 1 個戰場格位（1～5 號位）進行標記`;
        return `已選謀略【${card.name}】— 再次點擊此牌或按「確認施放」生效`;
      }
    }

    if (UI.selectedAttackerSlot !== null) {
      const u = G.players[viewIdx].board[UI.selectedAttackerSlot];
      if (!u) return '點擊手牌部署武將或施放謀略，或點擊綠框武將發動攻擊';
      const valid = getValidAttackTargets(G, viewIdx, UI.selectedAttackerSlot);
      if (valid.canHitHero) return `【${u.name}】準備出擊 — 敵陣空虛，點擊上方敵方國力條直接攻擊`;
      if (G.players[1 - viewIdx].board.some(eu => unitHasGuard(eu)) && !unitHasSnipe(u)) {
        return `【${u.name}】準備出擊 — 敵方護衛正在掩護相鄰友軍，請選擇合法目標`;
      }
      return `【${u.name}】準備出擊 — 請點擊敵方存活武將發動攻擊`;
    }

    return '點擊手牌部署武將或施放謀略，或點擊綠框武將發動攻擊';
  }

  function renderPlayedHistoryAside(G, viewIdx, oppIdx) {
    const renderHistList = (list, emptyText) => {
      if (!list || list.length === 0) return `<div class="text-xs ui-text-muted py-2 text-center">${emptyText}</div>`;
      return list.slice().reverse().map(item => {
        const rf = FACTIONS[item.faction] || FACTIONS.NEU;
        return `
          <button type="button" data-inspect-card-id="${item.id}" class="w-full text-left px-2.5 py-2 rounded-lg bg-[var(--bg-raised)] hover:border-[var(--accent-border)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 transition">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-[11px] ui-text-muted num shrink-0">R${item.round}</span>
              <span class="font-serif-tc text-xs font-medium ui-text-primary truncate">${escapeHtml(item.name)}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span class="seal-stamp ${rf.badgeBg}">${rf.name}</span>
              <span class="text-[11px] ui-text-accent num">${item.cost}</span>
            </div>
          </button>
        `;
      }).join('');
    };

    const oppHist = G.players[oppIdx].playedHistory || [];
    const myHist = G.players[viewIdx].playedHistory || [];
    return `
      <aside class="w-full lg:w-64 xl:w-72 shrink-0 ui-shell flex flex-col max-h-[380px] lg:max-h-[calc(100vh-88px)] overflow-hidden">
        <div class="px-3.5 py-2.5 border-b ui-divider flex items-center justify-between">
          <span class="font-medium text-xs ui-text-primary flex items-center gap-1.5">${uiIcon('history', 'ui-ico ui-ico-sm ui-text-accent')}<span>出牌紀錄</span></span>
          <button type="button" data-action="toggle-played-col" class="ui-btn ui-btn-sm ui-btn-ghost min-h-0 h-6 px-2 text-xs">收起</button>
        </div>
        <div class="flex-1 overflow-y-auto p-3 space-y-3">
          <div>
            <div class="text-xs font-medium ui-text-neg mb-1.5 flex items-center justify-between">
              <span>敵方（${escapeHtml(G.players[oppIdx].name)}）</span>
              <span class="text-[11px] ui-text-muted num">${oppHist.length} 張</span>
            </div>
            <div class="space-y-1.5">${renderHistList(oppHist, '尚未打出卡牌')}</div>
          </div>
          <div class="pt-3 border-t ui-divider">
            <div class="text-xs font-medium ui-text-pos mb-1.5 flex items-center justify-between">
              <span>我方（${escapeHtml(G.players[viewIdx].name)}）</span>
              <span class="text-[11px] ui-text-muted num">${myHist.length} 張</span>
            </div>
            <div class="space-y-1.5">${renderHistList(myHist, '尚未打出卡牌')}</div>
          </div>
        </div>
      </aside>
    `;
  }

  function renderEnemyIntentBanner(G) {
    if (!G || G.mode !== 'CAMPAIGN' || !G.enemyIntent || !G.enemyIntent.bossAction) return '';
    const ba = G.enemyIntent.bossAction;
    const dangerCls = ba.dangerLevel === 'lethal' ? 'is-lethal' : (ba.dangerLevel === 'warn' ? 'is-warn' : '');
    const slotText = Array.isArray(ba.targetSlots) && ba.targetSlots.length > 0
      ? `目標格：${ba.targetSlots.map(s => `${s + 1}號`).join('、')}`
      : '';
    return `
      <div class="intent-banner ${dangerCls}" data-action="toggle-intent-tooltip" role="button" tabindex="0">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-sm">${ba.icon || '⚠️'}</span>
            <span class="text-xs font-semibold ui-text-accent">敵方意圖預告</span>
            <span class="font-serif-tc text-xs sm:text-sm font-bold ui-text-primary">${escapeHtml(ba.title)}</span>
            <span class="text-xs ui-text-secondary truncate">${escapeHtml(ba.summary)}</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${slotText ? `<span class="seal-stamp seal-danger">${escapeHtml(slotText)}</span>` : ''}
            <span class="text-[11px] ui-text-muted underline">${UI.intentTooltipOpen ? '收起詳情' : '點擊詳情'}</span>
          </div>
        </div>
        ${UI.intentTooltipOpen ? `
          <div class="intent-tooltip-panel">
            <div>${escapeHtml(ba.detail)}</div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function pauseTurnTimer(G) {
    if (G && G.turnTimer && G.turnTimer.enabled && G.turnTimer.turnStartedAt && !G.turnTimer.pausedAt) {
      G.turnTimer.pausedAt = Date.now();
    }
  }

  function resumeTurnTimer(G) {
    if (G && G.turnTimer && G.turnTimer.enabled && G.turnTimer.pausedAt) {
      const pausedDur = Math.max(0, Date.now() - G.turnTimer.pausedAt);
      if (G.turnTimer.turnStartedAt) G.turnTimer.turnStartedAt += pausedDur;
      G.turnTimer.pausedAt = null;
    }
  }

  function clearTurnClockTimer() {
    if (UI.turnClockTimer) {
      clearInterval(UI.turnClockTimer);
      UI.turnClockTimer = null;
    }
  }

  function formatClockSec(sec) {
    const s = Math.max(0, Math.ceil(sec));
    if (s >= 60) {
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${m}:${String(r).padStart(2, '0')}`;
    }
    return `${s}s`;
  }

  function computeTurnClockSnapshot(G) {
    if (!G || G.phase !== 'MAIN' || G.winner !== null || !G.turnTimer || !G.turnTimer.enabled || !G.turnTimer.turnStartedAt) {
      return null;
    }
    const pIdx = G.activePlayer;
    const baseMs = G.turnTimer.baseTurnMs || 20000;
    const bankMs = (G.turnTimer.extraBankMs && typeof G.turnTimer.extraBankMs[pIdx] === 'number')
      ? G.turnTimer.extraBankMs[pIdx]
      : 0;
    const totalAllowed = baseMs + bankMs;
    const offset = (G.mode === 'ONLINE' && UI.onlineRole === 'GUEST') ? (UI.onlineClockOffsetMs || 0) : 0;
    const isLocallyPaused = Boolean(G.turnTimer.pausedAt || UI.hotseatPrivacyFor !== null || (UI.isPaused && G.mode !== 'ONLINE'));
    const effectiveNow = (G.turnTimer.pausedAt || (Date.now() - offset));
    const elapsed = Math.max(0, effectiveNow - G.turnTimer.turnStartedAt);
    const totalRemMs = Math.max(0, totalAllowed - elapsed);
    const turnRemMs = Math.max(0, baseMs - elapsed);
    const usedExtraMs = Math.max(0, elapsed - baseMs);
    const bankRemMs = Math.max(0, bankMs - usedExtraMs);
    const inExtra = turnRemMs <= 0 && bankRemMs > 0;
    return {
      pIdx,
      turnRemSec: Math.ceil(turnRemMs / 1000),
      bankRemSec: Math.ceil(bankRemMs / 1000),
      totalRemMs,
      inExtra,
      isDanger: totalRemMs <= 10000,
      isPaused: isLocallyPaused
    };
  }

  function renderTurnClockHtml(G) {
    const snap = computeTurnClockSnapshot(G);
    if (!snap) return '';
    const pName = (G.players[snap.pIdx] && G.players[snap.pIdx].name) || '';
    const mainLabel = snap.inExtra ? `備用 ${formatClockSec(snap.bankRemSec)}` : `${snap.turnRemSec}s`;
    return `
      <div id="turn-clock-wrap" class="turn-clock-pill ${snap.inExtra ? 'is-extra' : ''} ${snap.isDanger ? 'is-danger' : ''}" title="每回合 20 秒思考時間，加上每場 1 分鐘不回復備用時間；耗盡即自動結束回合">
        <span class="turn-clock-label">${escapeHtml(pName)}</span>
        <span id="turn-clock-main" class="num font-bold">${mainLabel}</span>
        <span id="turn-clock-bank" class="turn-clock-bank num">備用 ${formatClockSec(snap.bankRemSec)}</span>
      </div>
    `;
  }

  function updateTurnClockDomAndTimeout() {
    if (UI.screen !== 'GAME' || !UI.G || UI.G.phase !== 'MAIN' || !UI.G.turnTimer || !UI.G.turnTimer.enabled) {
      clearTurnClockTimer();
      return;
    }
    const G = UI.G;
    const snap = computeTurnClockSnapshot(G);
    if (!snap) return;

    const wrapEl = document.getElementById('turn-clock-wrap');
    const mainEl = document.getElementById('turn-clock-main');
    const bankEl = document.getElementById('turn-clock-bank');
    if (wrapEl && mainEl && bankEl) {
      wrapEl.classList.toggle('is-extra', snap.inExtra);
      wrapEl.classList.toggle('is-danger', snap.isDanger);
      mainEl.textContent = snap.inExtra ? `備用 ${formatClockSec(snap.bankRemSec)}` : `${snap.turnRemSec}s`;
      bankEl.textContent = `備用 ${formatClockSec(snap.bankRemSec)}`;
    }

    if (snap.totalRemMs <= 0 && !snap.isPaused && typeof forceTimeoutTurnEnd === 'function') {
      if (G.mode === 'ONLINE' && UI.onlineRole !== 'HOST') return;
      if (forceTimeoutTurnEnd(G, { force: true })) {
        UI.selectedHandUid = null;
        UI.selectedAttackerSlot = null;
        UI.promptSelected = new Set();
        showToast('思考時間耗盡，系統已自動結束回合', 'gold');
        if (G.mode === 'HOTSEAT' && G.phase === 'MAIN') {
          UI.hotseatPrivacyFor = G.activePlayer;
          pauseTurnTimer(G);
        }
        if (G.mode === 'ONLINE') {
          syncOnlineStateAndRender();
        } else {
          render();
        }
      }
    }
  }

  function ensureTurnClockInterval() {
    if (UI.screen === 'GAME' && UI.G && UI.G.phase === 'MAIN' && UI.G.turnTimer && UI.G.turnTimer.enabled) {
      if (!UI.turnClockTimer) {
        UI.turnClockTimer = setInterval(updateTurnClockDomAndTimeout, 200);
      }
    } else {
      clearTurnClockTimer();
    }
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
        <header class="ui-header px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 sticky top-0 z-30">
          <div class="flex items-center gap-2 sm:gap-3 flex-wrap">
            <span class="font-serif-tc font-bold text-base ui-text-primary">紙上兵鋒</span>
            <span class="seal-stamp num">第 ${roundNum} 回合</span>
            ${renderTurnClockHtml(G)}
            ${G.mode === 'AI' ? `<span class="seal-stamp">${diffCfg.name}</span>` : ''}
            ${G.mode === 'ONLINE' ? `<span class="seal-stamp seal-pos num">房號 ${escapeHtml(UI.onlineRoomCode)}・${UI.onlineRole === 'HOST' ? '房主' : '客軍'}</span>${UI.onlineReconnecting ? `<span class="seal-stamp seal-accent">自動重連中</span>` : ''}` : ''}
          </div>
          <div class="mobile-header-tools no-scrollbar flex items-center gap-1.5">
            <button type="button" data-action="toggle-played-col" class="ui-btn ui-btn-sm ${UI.showPlayedCol ? 'ui-btn-active' : ''}">${uiIcon('history', 'ui-ico ui-ico-sm')}<span>出牌</span></button>
            <button type="button" data-action="toggle-log" class="ui-btn ui-btn-sm ${UI.showLogDrawer ? 'ui-btn-active' : ''}">${uiIcon('scroll', 'ui-ico ui-ico-sm')}<span>戰報 <span class="num">${G.log.length}</span></span></button>
            <button type="button" data-action="open-compendium" class="ui-btn ui-btn-sm">${uiIcon('book', 'ui-ico ui-ico-sm')}<span>圖鑑</span></button>
            <button type="button" data-action="open-pause" class="ui-btn ui-btn-sm ${UI.isPaused ? 'ui-btn-active' : ''}">${uiIcon('pause', 'ui-ico ui-ico-sm')}<span>暫停</span><span class="kbd-hint">ESC</span></button>
          </div>
        </header>

        <div class="flex-1 flex flex-col lg:flex-row gap-3 p-2.5 sm:p-3">
          <div class="flex-1 flex flex-col gap-2.5 min-w-0 battle-ink-bg war-corners p-2.5 sm:p-3">
            ${(G.isTutorial && Tutorial) ? Tutorial.renderCoachBanner(Tutorial.getCurrentStep(G, UI)) : ''}
            ${G.activeDecreeBanner ? `
              <div class="decree-top-banner flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-sm">${G.activeDecreeBanner.icon || '📜'}</span>
                  <span class="font-serif-tc text-xs sm:text-sm font-bold text-amber-200">${escapeHtml(G.activeDecreeBanner.title)}</span>
                  <span class="text-xs text-red-100/90">${escapeHtml(G.activeDecreeBanner.desc)}</span>
                </div>
              </div>
            ` : ''}
            ${renderPlayerBar(oppIdx, true)}
            ${renderEnemyIntentBanner(G)}
            ${renderBoardRow(oppIdx, true)}

            <div class="mobile-action-bar battle-command-bar px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
              <span class="action-hint-text text-xs sm:text-sm font-medium ui-text-primary">${escapeHtml(getActionHintText())}</span>
              <div class="flex items-center gap-2 ml-auto flex-wrap">
                ${selectedCard && selectedCard.type === 'TACTIC' && selectedCard.target === 'none' ? `
                  <button type="button" data-action="cast-selected-tactic" class="ui-btn ui-btn-sm ui-btn-primary">確認施放【${escapeHtml(selectedCard.name)}】</button>
                ` : ''}
                ${isMyTurn && UI.selectedAttackerSlot !== null && canUseActiveSkill(G, viewIdx, UI.selectedAttackerSlot) ? (() => {
                  const su = G.players[viewIdx].board[UI.selectedAttackerSlot];
                  const usesNote = su.activeSkill.maxUses ? ` 剩${su.activeSkill.maxUses - (su.activeUsesTotal || 0)}次` : '';
                  return `
                    <button type="button" data-action="trigger-active-skill" class="ui-btn ui-btn-sm ui-btn-primary">
                      發動【${escapeHtml(su.activeSkill.name)}】${su.activeSkill.cost > 0 ? `(${su.activeSkill.cost}糧${usesNote})` : `(免費${usesNote})`}
                    </button>
                  `;
                })() : ''}
                ${(UI.selectedHandUid !== null || UI.selectedAttackerSlot !== null) ? `
                  <button type="button" data-action="inspect-selected" class="ui-btn ui-btn-sm">${uiIcon('info', 'ui-ico ui-ico-sm')}<span>查看說明</span></button>
                  <button type="button" data-action="cancel-selection" class="ui-btn ui-btn-sm">取消選擇</button>
                ` : ''}
                <button type="button" data-action="toggle-comms-panel"
                  class="ui-btn ui-btn-sm ${UI.comms && UI.comms.panelOpen ? 'ui-btn-active' : ''}"
                  title="發送表情或三國短語">${uiIcon('message', 'ui-ico ui-ico-sm')}<span>互動</span></button>
                <button type="button" data-action="end-turn"
                  class="ui-btn ${isMyTurn ? 'ui-btn-primary' : ''}"
                  ${isMyTurn ? '' : 'disabled'}><span>結束回合</span><span class="kbd-hint">Space</span>${uiIcon('skip', 'ui-ico ui-ico-sm')}</button>
              </div>
            </div>

            ${renderBoardRow(viewIdx, false)}
            ${renderPlayerBar(viewIdx, false)}

            <div class="battle-hand-tray px-3 py-1">
              ${renderHand(viewIdx)}
            </div>
          </div>

          ${UI.showPlayedCol ? renderPlayedHistoryAside(G, viewIdx, oppIdx) : ''}

          ${UI.showLogDrawer ? `
            <aside class="w-full lg:w-72 shrink-0 ui-shell flex flex-col max-h-[360px] lg:max-h-[calc(100vh-88px)] overflow-hidden">
              <div class="px-3.5 py-2.5 border-b ui-divider flex items-center justify-between">
                <span class="font-medium text-xs ui-text-primary flex items-center gap-1.5">${uiIcon('scroll', 'ui-ico ui-ico-sm ui-text-accent')}<span>戰報記錄</span></span>
                <button type="button" data-action="toggle-log" class="ui-btn ui-btn-sm ui-btn-ghost min-h-0 h-6 px-2 text-xs">收起</button>
              </div>
              <div class="p-3 overflow-y-auto space-y-1.5 text-xs ui-text-secondary flex-1" id="battle-log-list">
                ${G.log.slice().reverse().map(line => `<div class="pb-1.5 border-b ui-divider leading-relaxed">${escapeHtml(line)}</div>`).join('')}
              </div>
            </aside>
          ` : ''}
        </div>
      </div>

      ${UI.hotseatPrivacyFor !== null ? renderHotseatCurtain() : ''}
      ${UI.hotseatPrivacyFor === null && G.phase === 'MULLIGAN' ? renderMulliganOverlay() : ''}
      ${G.pendingPrompt ? renderPendingPromptOverlay() : ''}
      ${G.phase === 'GAMEOVER' ? renderGameOverOverlay() : ''}
      ${UI.isPaused && G.phase !== 'GAMEOVER' ? renderPauseOverlay() : ''}
      ${UI.comms && UI.comms.panelOpen ? renderCommsPopover() : ''}
    `;
  }

  function isVfxBusy() {
    return Boolean(VFX && typeof VFX.isInputLocked === 'function' && VFX.isInputLocked());
  }

  function dispatchVfxFromState(G) {
    if (!VFX || !G) return;
    const anims = G.animEvents || [];
    const vfxs = G.vfxEvents || [];
    const cfg = (global.Sanguo && global.Sanguo.VFX_CONFIG) || null;
    const queueCfg = (cfg && cfg.QUEUE) || { attackLockMs: 180, heavyLockMs: 230, fireLockMs: 210, tacticLockMs: 185 };
    const viewIdx = getViewingPlayerIdx();
    const getUnitEl = (o, s) => document.querySelector(`[data-unit-click="${o}:${s}"]`);
    const getSlotEl = (o, s) => document.querySelector(`[data-unit-click="${o}:${s}"], [data-empty-slot="${o}:${s}"]`);
    const getHeroEl = (o) => document.querySelector(`[data-hero-click="${o}"]`);

    const deathKeys = new Set(
      anims.filter(a => a.kind === 'death').map(a => `${a.owner}:${a.slot}`)
    );

    if (vfxs.some(v => v.text && v.text.includes('觸發國力防線'))) {
      VFX.triggerDefenseLine(getHeroEl(0) || getHeroEl(1));
    }

    anims.filter(a => a.kind === 'deploy').forEach(a => {
      VFX.triggerDeploy(getUnitEl(a.owner, a.slot));
    });

    anims.filter(a => a.kind === 'attack').forEach(a => {
      const attackerEl = getSlotEl(a.attackerOwner, a.attackerSlot);
      const targetEl = a.targetType === 'HERO'
        ? getHeroEl(a.targetOwner)
        : getSlotEl(a.targetOwner, a.targetSlot);
      const isLethal = a.targetType === 'UNIT' && deathKeys.has(`${a.targetOwner}:${a.targetSlot}`);
      const isHeavy = Boolean(a.pierce) || a.targetType === 'HERO' || isLethal;
      const shakeIntensity = (a.targetType === 'HERO' || isLethal)
        ? 'crit'
        : (a.pierce ? 'heavy' : 'normal');

      VFX.playSlashSpark(targetEl, {
        attackerEl,
        heavy: isHeavy,
        pierce: Boolean(a.pierce),
        isHero: a.targetType === 'HERO',
        lethal: isLethal,
        slashDir: a.slashDir
      });
      VFX.shakeBoard({
        intensity: shakeIntensity,
        fromEl: attackerEl,
        toEl: targetEl,
        attackerOwner: a.attackerOwner,
        viewIdx
      });
      if (typeof VFX.lockInput === 'function') {
        VFX.lockInput(isHeavy ? queueCfg.heavyLockMs : queueCfg.attackLockMs);
      }
    });

    anims.filter(a => a.kind === 'death').forEach(a => {
      if (VFX.playDeath) VFX.playDeath(getSlotEl(a.owner, a.slot));
    });

    anims.filter(a => a.kind === 'kill_bonus').forEach(a => {
      if (VFX.playKillBonus) VFX.playKillBonus(getUnitEl(a.owner, a.slot));
    });

    const burnTargets = anims
      .filter(a => a.kind === 'fx' && a.fxType === 'burn')
      .map(a => getSlotEl(a.owner, a.slot))
      .filter(Boolean);

    const hasFireSkill = anims.some(a =>
      a.kind === 'skill' && (a.fxType === 'burn' || ['英姿', '火計', '連營', '度勢'].includes(a.skillName))
    );

    const fxPlayedKeys = new Set();
    anims.filter(a => a.kind === 'fx').forEach(a => {
      if (a.slot !== undefined && a.slot !== null) {
        fxPlayedKeys.add(`${a.owner}:${a.slot}:${a.fxType}`);
      }
      const targetEl = (a.slot === undefined || a.slot === null)
        ? getHeroEl(a.owner)
        : getSlotEl(a.owner, a.slot);
      if (a.fxType === 'shield' && VFX.playShieldBlock) {
        VFX.playShieldBlock(targetEl);
      } else if (a.fxType === 'shield_break' && VFX.playShieldBreak) {
        VFX.playShieldBreak(targetEl);
      } else if (a.fxType === 'heal' && VFX.playHeal) {
        VFX.playHeal(targetEl);
      } else if (a.fxType === 'buff' && VFX.playBuff) {
        VFX.playBuff(getUnitEl(a.owner, a.slot));
      } else if (a.fxType === 'poison' && VFX.playPoison) {
        VFX.playPoison(targetEl);
      } else if (a.fxType === 'silence' && VFX.playSilence) {
        VFX.playSilence(targetEl);
      } else if (a.fxType === 'burn' && !hasFireSkill && VFX.playBurn) {
        VFX.playBurn(targetEl);
        if (typeof VFX.lockInput === 'function') VFX.lockInput(queueCfg.fireLockMs);
      }
    });

    // 錦囊／計策觸發印記（含非火攻系計策；火攻系由火流／爆燃接手）
    anims.filter(a => a.kind === 'tactic').forEach(a => {
      if (!VFX.playTacticSigil) return;
      const card = a.card || {};
      const isFireCard = card.id && (/fire|burn|huoji|lianying|torch/i.test(card.id) || ['火計', '連營', '火燒連營', '火攻'].includes(card.name));
      if (isFireCard && burnTargets.length > 0) return;

      const enemyIdx = 1 - a.owner;
      let targets = [];
      if (card.target === 'enemy_general') {
        targets = [getSlotEl(enemyIdx, a.targetSlot)];
      } else if (card.target === 'ally_general' || card.target === 'ally_slot') {
        targets = [getSlotEl(a.owner, a.targetSlot)];
      } else if (card.target === 'enemy_adjacent_pair') {
        targets = [getSlotEl(enemyIdx, a.targetSlot), getSlotEl(enemyIdx, a.targetSlot + 1)];
      } else {
        targets = [getHeroEl(a.owner) || document.querySelector('.battle-ink-bg')];
      }
      targets.filter(Boolean).forEach(el => {
        VFX.playTacticSigil(el, { card });
      });
      if (typeof VFX.lockInput === 'function') VFX.lockInput(queueCfg.tacticLockMs);
    });

    const SUPPLY_SKILLS = new Set(['遺計', '王佐', '好施', '明策', '飛矢', '黃天', '巧械']);
    const DISRUPT_SKILLS = new Set(['斷糧', '料敵', '劫營', '傾國', '離間', '滅計']);

    anims.filter(a => a.kind === 'skill').forEach(a => {
      const enemyIdx = 1 - a.owner;
      const casterSlot = (typeof a.slot === 'number' && a.slot >= 0)
        ? a.slot
        : G.players[a.owner].board.findIndex(u => u && u.name === a.unitName);
      const casterEl = casterSlot !== -1
        ? (getSlotEl(a.owner, casterSlot) || getHeroEl(a.owner))
        : getHeroEl(a.owner);
      if (a.fxType === 'burn' || ['英姿', '火計', '連營', '度勢'].includes(a.skillName)) {
        const targets = burnTargets.length ? burnTargets : [getHeroEl(enemyIdx)];
        VFX.playFireStream(casterEl, targets, { staggerMs: 80 });
        VFX.shakeBoard({
          intensity: targets.length > 1 ? 'heavy' : 'normal',
          fromEl: casterEl,
          toEl: targets[0],
          attackerOwner: a.owner,
          viewIdx
        });
        if (typeof VFX.lockInput === 'function') VFX.lockInput(queueCfg.fireLockMs);
        VFX.showCallout(`${a.unitName}・${a.skillName}！`, { tone: 'fire' });
      } else if (a.skillName === '亂武') {
        const enemyEls = Array.from(document.querySelectorAll(`[data-unit-click^="${enemyIdx}:"]`));
        VFX.triggerLuanwuPulse(enemyEls);
      } else if (a.skillName === '完殺') {
        VFX.playInkSplash(getHeroEl(enemyIdx), { mode: 'dispel' });
      } else if (a.fxType === 'unyielding' && VFX.playUnyielding) {
        VFX.playUnyielding(casterEl);
        VFX.showCallout(`${a.unitName}・${a.skillName}！`, { tone: 'gold' });
      } else if (a.fxType === 'shield') {
        if (!fxPlayedKeys.has(`${a.owner}:${casterSlot}:shield`) && VFX.playShieldBlock) {
          VFX.playShieldBlock(casterEl);
        }
        VFX.showCallout(`${a.unitName}・${a.skillName}！`, { tone: 'gold' });
      } else if (a.fxType === 'buff') {
        if (!fxPlayedKeys.has(`${a.owner}:${casterSlot}:buff`) && VFX.playBuff) {
          VFX.playBuff(casterEl);
        }
      } else if (DISRUPT_SKILLS.has(a.skillName) && VFX.playSkillDisrupt) {
        VFX.playSkillDisrupt(casterEl, getHeroEl(enemyIdx));
        VFX.showCallout(`${a.unitName}・${a.skillName}！`, { tone: 'ink' });
      } else if ((a.fxType === 'skill' || SUPPLY_SKILLS.has(a.skillName)) && VFX.playSkillSupply) {
        VFX.playSkillSupply(casterEl, { summon: a.skillName === '黃天' });
      }
    });
  }

  // ==========================================================================
  // 10. Root Render Cycle
  // ==========================================================================
  const SCREEN_RENDERERS = {
    LOBBY: renderLobby,
    MODE_AI: renderModeAiPrep,
    MODE_ONLINE: renderModeOnlinePrep,
    DECKBUILDER: renderDeckBuilder,
    PROFILE: renderProfileGallery,
    CAMPAIGN: renderCampaignScreen
  };

  function render() {
    ensureFxStyles();
    applySettingsToDOM();
    syncAudioScene();
    if (document.body) {
      const isOvertimeNight = Boolean(
        (UI.screen === 'CAMPAIGN' && UI.campaignRun && UI.campaignRun.overtimeThemeActive) ||
        (UI.screen === 'GAME' && UI.G && UI.G.campaign && UI.G.campaign.isOvertime)
      );
      document.body.classList.toggle('theme-overtime-night', isOvertimeNight);
    }
    const app = document.getElementById('app');
    if (!app) return;
    if (Profile) Profile.applyCosmeticsToDOM();

    if (SCREEN_RENDERERS[UI.screen]) {
      clearTurnClockTimer();
      app.innerHTML = SCREEN_RENDERERS[UI.screen]();
      if (global.Sanguo.DevMod && typeof global.Sanguo.DevMod.syncUI === 'function') global.Sanguo.DevMod.syncUI();
      return;
    }

    if (UI.screen === 'GAME' && UI.G) {
      const tacticEvts = UI.G.animEvents ? UI.G.animEvents.filter(a => a.kind === 'tactic') : [];
      const skillEvts = UI.G.animEvents ? UI.G.animEvents.filter(a => a.kind === 'skill') : [];
      app.innerHTML = renderGame();
      ensureTurnClockInterval();
      dispatchVfxFromState(UI.G);
      if (UI.G.isTutorial && Tutorial) Tutorial.applySpotlight(Tutorial.getCurrentStep(UI.G, UI));
      if (tacticEvts.length > 0) showTacticShowcase(tacticEvts[tacticEvts.length - 1]);
      if (skillEvts.length > 0) showSkillShowcase(skillEvts[skillEvts.length - 1]);
      if (UI.G.vfxEvents && UI.G.vfxEvents.length > 0) UI.G.vfxEvents = [];
      if (UI.G.animEvents && UI.G.animEvents.length > 0) UI.G.animEvents = [];

      // Safety wakeup if AI owns current decision and no timer is scheduled
      if (!UI.aiTimer && !(UI.isPaused && UI.G.mode !== 'ONLINE') && !(UI.devAiPaused && UI.G.mode !== 'ONLINE')) {
        const g = UI.G;
        const aiNeedsMulligan = g.phase === 'MULLIGAN' && g.players[g.mulliganActor] && g.players[g.mulliganActor].isAI;
        const aiNeedsMain = g.phase === 'MAIN' && g.players[g.activePlayer] && g.players[g.activePlayer].isAI && !(g.pendingPrompt && !g.players[g.pendingPrompt.owner].isAI);
        if (aiNeedsMulligan || aiNeedsMain) {
          scheduleAITurnIfNeeded();
        }
      }
    }
    if (global.Sanguo.DevMod && typeof global.Sanguo.DevMod.syncUI === 'function') global.Sanguo.DevMod.syncUI();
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
    showToast(`已儲存【${deckName}】至槽位 ${UI.dbSlotIdx + 1} 並設為出戰卡組`, 'success');
    render();
  }

  const ACTION_HANDLERS = {
    'open-mode-ai': () => {
      if (Sound && typeof Sound.playStamp === 'function') Sound.playStamp();
      if (UI.lobbyMode === 'ONLINE') UI.lobbyMode = 'AI';
      UI.screen = 'MODE_AI';
      render();
    },
    'open-mode-online': () => {
      if (Sound && typeof Sound.playStamp === 'function') Sound.playStamp();
      UI.lobbyMode = 'ONLINE';
      UI.screen = 'MODE_ONLINE';
      render();
    },
    'open-settings': () => {
      if (Sound && typeof Sound.playClick === 'function') Sound.playClick();
      openSettingsModal();
    },
    'reset-settings': () => {
      UI.settings = {
        animSpeed: 'normal',
        screenShake: true,
        highContrast: false,
        fontScale: '100',
        colorblindMode: false,
        showShortcuts: true
      };
      UI.theme = 'dark';
      safeStorageSet(THEME_STORAGE_KEY, UI.theme);
      saveStoredSettings(UI.settings);
      if (Sound && typeof Sound.setAudioSettings === 'function') {
        Sound.setAudioSettings({ masterVolume: 0.78, bgmVolume: 0.55, sfxVolume: 0.85, muted: false });
      }
      applySettingsToDOM();
      openSettingsModal();
      render();
      showToast('已恢復預設音訊與無障礙設定', 'gold');
    },
    'open-pause': () => {
      if (!UI.G || UI.G.phase === 'GAMEOVER') return;
      UI.isPaused = !UI.isPaused;
      UI.pauseConfirmAction = null;
      if (UI.isPaused) {
        if (UI.G.mode !== 'ONLINE') {
          clearAiTimer();
          pauseTurnTimer(UI.G);
        }
        if (Sound && typeof Sound.playPause === 'function') Sound.playPause();
      } else {
        if (UI.G.mode !== 'ONLINE' && UI.hotseatPrivacyFor === null) resumeTurnTimer(UI.G);
        if (Sound && typeof Sound.playClick === 'function') Sound.playClick();
        scheduleAITurnIfNeeded();
      }
      render();
    },
    'resume-game': () => {
      UI.isPaused = false;
      UI.pauseConfirmAction = null;
      if (UI.G && UI.G.mode !== 'ONLINE' && UI.hotseatPrivacyFor === null) resumeTurnTimer(UI.G);
      if (Sound && typeof Sound.playClick === 'function') Sound.playClick();
      render();
      scheduleAITurnIfNeeded();
    },
    'pause-ask-restart': () => {
      UI.pauseConfirmAction = 'RESTART';
      render();
    },
    'pause-ask-exit': () => {
      UI.pauseConfirmAction = 'EXIT';
      render();
    },
    'pause-cancel-confirm': () => {
      UI.pauseConfirmAction = null;
      render();
    },
    'pause-confirm-restart': () => {
      UI.isPaused = false;
      UI.pauseConfirmAction = null;
      startNewMatch();
    },
    'pause-confirm-exit': () => {
      UI.isPaused = false;
      UI.pauseConfirmAction = null;
      clearAiTimer();
      clearTurnClockTimer();
      resetBattleComms(true);
      if (UI.G && UI.G.mode === 'CAMPAIGN') {
        UI.G = null;
        UI.screen = 'CAMPAIGN';
        render();
        return;
      }
      if (UI.G && UI.G.mode === 'ONLINE') cleanupOnlineSession(true);
      UI.G = null;
      UI.screen = 'LOBBY';
      render();
    },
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
      showToast('已跳過教學，隨時可於大廳點擊「互動新手教學」體驗', 'gold');
    },
    'open-guide': () => openGuideFaqModal(),
    'open-rules': () => openGuideFaqModal('TUTORIAL'),
    'open-compendium': () => openCompendiumModal(),
    'open-patch-notes': () => openPatchNotesModal(),
    'open-shop': () => openShopModal(),
    'claim-daily-bonus': async () => {
      if (!Profile || UI.bonusBusy || typeof Profile.claimDailyBonusAsync !== 'function') return;
      UI.bonusBusy = true;
      if (document.getElementById('shop-modal-box')) openShopModal();
      try {
        const res = await Profile.claimDailyBonusAsync();
        if (res && res.ok) {
          UI.accountLedger = null;
          showToast(`已領取免費軍餉 +${res.bonusCoins || 50} 銅錢！`, 'success');
        } else {
          showToast((res && res.error) || '今日免費軍餉已領取', 'error');
        }
      } finally {
        UI.bonusBusy = false;
        if (document.getElementById('shop-modal-box')) openShopModal();
        render();
      }
    },
    'claim-one-time-bonus': async () => {
      if (!Profile || UI.oneTimeBonusBusy || typeof Profile.claimOneTimeBonusAsync !== 'function') return;
      UI.oneTimeBonusBusy = true;
      if (document.getElementById('shop-modal-box')) openShopModal();
      try {
        const res = await Profile.claimOneTimeBonusAsync();
        if (res && res.ok) {
          UI.accountLedger = null;
          showToast(`已領取限定軍餉贈禮 +${res.bonusCoins || 500} 銅錢！`, 'success');
        } else {
          showToast((res && res.error) || '一次性 500 銅錢福利已領取過', 'error');
        }
      } finally {
        UI.oneTimeBonusBusy = false;
        if (document.getElementById('shop-modal-box')) openShopModal();
        render();
      }
    },
    'open-account': () => {
      UI.accountError = '';
      UI.accountLedger = null;
      openAccountModal();
    },
    'account-guest': async () => {
      if (!Api || UI.accountBusy) return;
      UI.accountBusy = true;
      UI.accountError = '';
      openAccountModal(UI.accountTab, true);
      try {
        const res = await Api.loginAsGuest();
        if (res && res.ok) {
          UI.accountLedger = null;
          showToast(`歡迎【${res.user.username}】，雲端錢包已啟用`, 'success');
          openAccountModal();
          render();
        } else {
          UI.accountError = (res && res.error) || '建立訪客帳號失敗';
          openAccountModal(UI.accountTab, true);
        }
      } finally {
        UI.accountBusy = false;
      }
    },
    'account-logout': async () => {
      if (!Api || UI.accountBusy) return;
      UI.accountBusy = true;
      UI.accountError = '';
      try {
        await Api.logout();
        UI.accountLedger = null;
        showToast('已登出雲端帳號，切換為本地模式', 'info');
        openAccountModal('LOGIN', true);
        render();
      } finally {
        UI.accountBusy = false;
      }
    },
    'refresh-ledger': () => {
      UI.accountLedger = null;
      loadAccountLedger();
    },
    'open-profile': () => {
      UI.screen = 'PROFILE';
      render();
    },
    'toggle-mute': () => {
      Sound.muted = !Sound.muted;
      if (document.getElementById('settings-modal-box')) openSettingsModal();
      render();
    },
    'toggle-theme': () => {
      UI.theme = UI.theme === 'dark' ? 'light' : 'dark';
      safeStorageSet(THEME_STORAGE_KEY, UI.theme);
      if (document.getElementById('settings-modal-box')) openSettingsModal();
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
      showToast(UI.comms.mutedOpponent ? '已靜音對手的表情與互動' : '已解除靜音對手', 'gold');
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
      if (UI.G && !UI.isPaused) resumeTurnTimer(UI.G);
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
      copyToClipboard(url, '已複製好友邀請連結，直接傳給好友即可加入');
    },
    'start-match': () => startNewMatch(),
    'copy-highlight': () => {
      if (UI.G && Stats && typeof Stats.computeHighlights === 'function') {
        copyToClipboard(Stats.computeHighlights(UI.G).shareText, '已複製本局戰報高光');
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
        packId,
        starterSealId: UI.campaignSetupStarterSeal,
        overtimeRouteId: UI.campaignSetupRoute
      });
      if (Api && typeof Api.isAuthenticated === 'function' && Api.isAuthenticated()) {
        const runRef = UI.campaignRun;
        Api.startCampaign({
          mode: runRef.mode,
          faction: runRef.faction
        }).then(res => {
          if (res && res.ok && res.runId) {
            runRef._serverRunId = res.runId;
            if (Campaign && typeof Campaign.save === 'function') Campaign.save(runRef);
          }
        }).catch(() => {});
      }
      render();
    },
    'campaign-enter-battle': () => {
      if (!Campaign || !UI.campaignRun) return;
      const cfg = Campaign.enterBattle(UI.campaignRun);
      if (!cfg) return;
      clearAiTimer();
      closeModal();
      UI.isPaused = false;
      UI.pauseConfirmAction = null;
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
      showToast(r.ok ? '已由軍糧醫官調治回血' : r.msg, r.ok ? 'success' : 'error');
      render();
    },
    'campaign-shop-refresh': () => {
      if (!Campaign || !UI.campaignRun) return;
      const r = Campaign.refreshShop(UI.campaignRun);
      showToast(r.ok ? '已更替商隊貨單' : r.msg, r.ok ? 'success' : 'error');
      render();
    },
    'campaign-shop-toggle-remove': () => {
      UI.campaignRemovingCard = !UI.campaignRemovingCard;
      render();
    },
    'toggle-intent-tooltip': () => {
      UI.intentTooltipOpen = !UI.intentTooltipOpen;
      render();
    },
    'exp-proceed-spoils': () => {
      if (PostStage && UI.campaignRun) { PostStage.proceedFromDecreeAudit(UI.campaignRun); render(); }
    },
    'exp-cancel-swap': () => {
      if (PostStage && UI.campaignRun) { PostStage.cancelSwapToCamp(UI.campaignRun); render(); }
    },
    'exp-event-cancel-pick': () => {
      UI.campaignEventPickOption = null;
      render();
    },
    'exp-leave-camp': () => {
      if (PostStage && UI.campaignRun) {
        UI.campaignRemovingCard = false;
        UI.campaignImprintFrom = null;
        UI.campaignImprintMod = null;
        UI.campaignRoutePick = 'STEADY';
        UI.campaignDecreePick = null;
        PostStage.leaveCamp(UI.campaignRun);
        render();
      }
    },
    'exp-confirm-route': () => {
      if (PostStage && UI.campaignRun) {
        PostStage.confirmRouteAndDecree(UI.campaignRun, UI.campaignRoutePick || 'STEADY', UI.campaignDecreePick || null);
        render();
      }
    },
    'export-profile': () => {
      if (!Profile) return;
      copyToClipboard(Profile.exportSaveCode(), '存檔代碼已複製至剪貼簿', true);
    },
    'import-profile': () => {
      if (!Profile) return;
      const code = global.prompt('請貼上先前匯出的存檔代碼：');
      if (!code) return;
      const res = Profile.importSaveCode(code);
      if (res.ok) {
        showToast('存檔匯入成功', 'success');
        render();
      } else {
        showToast(res.error || '匯入失敗', 'error');
      }
    },
    'back-lobby': () => {
      clearAiTimer();
      clearTurnClockTimer();
      closeModal();
      UI.isPaused = false;
      UI.pauseConfirmAction = null;
      resetBattleComms(true);
      if (Sound && typeof Sound.playBack === 'function') Sound.playBack();
      if (UI.onlineClient || UI.onlineStatus !== 'IDLE') cleanupOnlineSession(true);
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
    'prompt-cancel-ally': () => {
      if (!UI.G || !UI.G.pendingPrompt || UI.G.pendingPrompt.kind !== 'TARGET_ALLY') return;
      dispatchGameAction('RESOLVE_PROMPT', { response: { cancel: true } }, G =>
        resolvePendingPrompt(G, G.pendingPrompt.owner, { cancel: true })
      );
    },
    'prompt-cancel-zhugeke': () => {
      if (!UI.G || !UI.G.pendingPrompt || UI.G.pendingPrompt.kind !== 'ZHUGEKE_DISCARD') return;
      UI.promptSelected = new Set();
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
      if (!UI.G || UI.selectedAttackerSlot === null || isVfxBusy()) return;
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
          pauseTurnTimer(G);
        }
        return true;
      });
    },
    'cast-selected-tactic': () => {
      if (!UI.G || UI.selectedHandUid === null || isVfxBusy()) return;
      const uid = UI.selectedHandUid;
      UI.selectedHandUid = null;
      dispatchGameAction('PLAY_TACTIC', { cardUid: uid, targetSlot: null }, G =>
        playTactic(G, getViewingPlayerIdx(), uid, null)
      );
    },
    'end-turn': () => {
      if (!UI.G || isVfxBusy()) return;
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
          pauseTurnTimer(G);
        }
        return true;
      });
    }
  };

  // Ordered data-attribute delegation table (checked before [data-action] & board click)
  const DATA_ATTR_HANDLERS = [
    ['data-settings-tab', (_el, val) => {
      openSettingsModal(val || 'AUDIO_VISUAL');
    }],
    ['data-set-theme', (_el, val) => {
      UI.theme = val === 'light' ? 'light' : 'dark';
      safeStorageSet(THEME_STORAGE_KEY, UI.theme);
      applySettingsToDOM();
      openSettingsModal();
      render();
    }],
    ['data-set-anim-speed', (_el, val) => {
      UI.settings.animSpeed = ['normal', 'fast', 'reduced'].includes(val) ? val : 'normal';
      saveStoredSettings(UI.settings);
      applySettingsToDOM();
      openSettingsModal();
      render();
    }],
    ['data-set-font-scale', (_el, val) => {
      UI.settings.fontScale = ['100', '115', '130'].includes(val) ? val : '100';
      saveStoredSettings(UI.settings);
      applySettingsToDOM();
      openSettingsModal();
      render();
    }],
    ['data-toggle-setting', (_el, key) => {
      if (key in UI.settings) {
        UI.settings[key] = !UI.settings[key];
        saveStoredSettings(UI.settings);
        applySettingsToDOM();
        openSettingsModal();
        render();
      }
    }],
    ['data-db-filter-type', (_el, val) => {
      UI.dbFilterType = val || 'ALL';
      render();
    }],
    ['data-db-filter-cost', (_el, val) => {
      UI.dbFilterCost = val || 'ALL';
      render();
    }],
    ['data-account-tab', (_el, val) => {
      UI.accountError = '';
      openAccountModal(val, true);
    }],
    ['data-shop-tab', (el, val) => openShopModal(val)],
    ['data-meta-shop-buy', async (_el, val) => {
      if (!Shop || UI.shopBusy) return;
      UI.shopBusy = true;
      openShopModal();
      try {
        const r = typeof Shop.buyItemAsync === 'function'
          ? await Shop.buyItemAsync(val)
          : Shop.buyItem(val);
        showToast(r.ok ? `已購入【${r.item.name}】` : r.msg, r.ok ? 'success' : 'error');
      } finally {
        UI.shopBusy = false;
        openShopModal();
        render();
      }
    }],
    ['data-meta-shop-equip', (_el, val) => {
      if (!Shop) return;
      const r = Shop.equipItem(val);
      showToast(r.ok ? `已裝備【${r.item.name}】` : r.msg, r.ok ? 'success' : 'error');
      openShopModal();
      render();
    }],
    ['data-campaign-mode', (_el, val) => { UI.campaignSetupMode = val; render(); }],
    ['data-campaign-faction', (_el, val) => { UI.campaignSetupFaction = val; UI.campaignSetupPackId = null; render(); }],
    ['data-campaign-pack', (_el, val) => { UI.campaignSetupPackId = val; render(); }],
    ['data-campaign-starter-seal', (_el, val) => { UI.campaignSetupStarterSeal = val; render(); }],
    ['data-campaign-route-select', (_el, val) => { UI.campaignSetupRoute = val || null; render(); }],
    ['data-slot-info', (_el, val, e) => {
      if (e) e.stopPropagation();
      if (val) showToast(val, 'gold');
    }],
    ['data-exp-recruit', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      const r = PostStage.chooseSpoils(UI.campaignRun, 'RECRUIT', Number(val));
      showToast(r.ok ? '已收編降卒強卡（含《軍心動搖》）' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-spoils', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      const r = PostStage.chooseSpoils(UI.campaignRun, val, 0);
      showToast(r.ok ? (val === 'PLUNDER' ? '掠奪輜重成功：雙倍軍資＋下戰初始糧 +1' : '進入整軍換防') : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-swap-out', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      const r = PostStage.selectSwapOutCard(UI.campaignRun, Number(val));
      if (!r.ok) showToast(r.msg, 'error');
      render();
    }],
    ['data-exp-swap-in', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      const r = PostStage.confirmSwapInCard(UI.campaignRun, Number(val));
      showToast(r.ok ? '整軍換防完成，牌庫總張數不變' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-event-opt', (_el, val) => {
      if (!PostStage || !UI.campaignRun || !UI.campaignRun.pendingEvent) return;
      const opt = (UI.campaignRun.pendingEvent.options || []).find(o => o.id === val);
      if (opt && opt.needsGeneralPick) {
        UI.campaignEventPickOption = val;
        render();
        return;
      }
      const r = PostStage.resolveEventChoice(UI.campaignRun, val, -1);
      showToast(r.ok ? (r.msg || '事件處理完成') : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-event-pick-idx', (_el, val) => {
      if (!PostStage || !UI.campaignRun || !UI.campaignEventPickOption) return;
      const optId = UI.campaignEventPickOption;
      const r = PostStage.resolveEventChoice(UI.campaignRun, optId, Number(val));
      if (r.ok) UI.campaignEventPickOption = null;
      showToast(r.ok ? '已賦予武將進階詞綴' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-camp-tab', (_el, val) => { UI.campaignCampTab = val || 'FORTIFY'; render(); }],
    ['data-exp-fortify-slot', (_el, val) => { UI.campaignFortifySlot = Number(val); render(); }],
    ['data-exp-fortify-build', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      const r = PostStage.fortifySlot(UI.campaignRun, UI.campaignFortifySlot || 0, val, false);
      showToast(r.msg || (r.ok ? '陣地營造完成' : '失敗'), r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-fortify-free', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      const r = PostStage.fortifySlot(UI.campaignRun, UI.campaignFortifySlot || 0, val, true);
      showToast(r.msg || (r.ok ? '陣地免費升級完成' : '失敗'), r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-refine', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      const [statType, instId] = val.split(':');
      const r = PostStage.refineCard(UI.campaignRun, instId, statType, (UI.campaignRun.freeRefineCharges || 0) > 0);
      showToast(r.msg || (r.ok ? '精煉完成' : '失敗'), r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-imprint-src', (_el, val) => {
      const [instId, modId] = val.split(':');
      if (UI.campaignImprintFrom === instId && UI.campaignImprintMod === modId) {
        UI.campaignImprintFrom = null; UI.campaignImprintMod = null;
      } else {
        UI.campaignImprintFrom = instId; UI.campaignImprintMod = modId;
      }
      render();
    }],
    ['data-exp-imprint-dst', (_el, val) => {
      if (!PostStage || !UI.campaignRun || !UI.campaignImprintFrom || !UI.campaignImprintMod) return;
      const r = PostStage.imprintMod(UI.campaignRun, UI.campaignImprintFrom, UI.campaignImprintMod, val, (UI.campaignRun.freeImprintCharges || 0) > 0);
      if (r.ok) { UI.campaignImprintFrom = null; UI.campaignImprintMod = null; }
      showToast(r.msg || (r.ok ? '詞綴拓印完成' : '失敗'), r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-purify-idx', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      const r = PostStage.purifyCurse(UI.campaignRun, Number(val));
      showToast(r.msg || (r.ok ? '已淨化詛咒' : '失敗'), r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-route-pick', (_el, val) => { UI.campaignRoutePick = val; render(); }],
    ['data-exp-decree-pick', (_el, val) => { UI.campaignDecreePick = UI.campaignDecreePick === val ? null : val; render(); }],
    ['data-exp-overtime', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      PostStage.chooseOvertimeBranch(UI.campaignRun, val === 'true');
      render();
    }],
    ['data-exp-council-copy', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      const r = PostStage.chooseOvertimeCouncil(UI.campaignRun, 'IMPRINT_COPY', val);
      showToast(r.ok ? '已拓印核心強化卡至牌庫' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-council', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      const r = PostStage.chooseOvertimeCouncil(UI.campaignRun, val, null);
      showToast(r.ok ? '背水軍議執行完成' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-exp-council-slot', (_el, val) => {
      if (!PostStage || !UI.campaignRun) return;
      const r = PostStage.chooseOvertimeCouncil(UI.campaignRun, 'SLOT_OVERLOAD', Number(val));
      showToast(r.ok ? '陣地超載完成（效果永久翻倍）' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-campaign-reward', (_el, val) => {
      if (Campaign && UI.campaignRun) { Campaign.pickRewardCard(UI.campaignRun, Number(val)); render(); }
    }],
    ['data-campaign-fork', (_el, val) => {
      if (Campaign && UI.campaignRun) { Campaign.pickForkChoice(UI.campaignRun, val); render(); }
    }],
    ['data-shop-buy-card', (_el, val) => {
      if (!Campaign || !UI.campaignRun) return;
      const r = Campaign.buyShopCard(UI.campaignRun, val);
      showToast(r.ok ? '招募成功，已加入北伐牌組' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-shop-buy-relic', (_el, val) => {
      if (!Campaign || !UI.campaignRun) return;
      const r = Campaign.buyShopRelic(UI.campaignRun, val);
      showToast(r.ok ? '軍印已納入囊中' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-shop-remove-idx', (_el, val) => {
      if (!Campaign || !UI.campaignRun) return;
      const r = Campaign.useShopRemoveCard(UI.campaignRun, Number(val));
      if (r.ok) UI.campaignRemovingCard = false;
      showToast(r.ok ? '已裁撤該張卡牌' : r.msg, r.ok ? 'success' : 'error');
      render();
    }],
    ['data-profile-tab', (_el, val) => { UI.profileTab = val || 'ACHIEVEMENTS'; render(); }],
    ['data-equip-cardback', (_el, val) => {
      if (Profile && Profile.equipCardBack(val)) { showToast('已更換水墨卡背', 'success'); render(); }
    }],
    ['data-equip-boardskin', (_el, val) => {
      if (Profile && Profile.equipBoardSkin && Profile.equipBoardSkin(val)) { showToast('已更換戰場桌布', 'success'); render(); }
    }],
    ['data-equip-frame', (_el, val) => {
      if (Profile && Profile.equipFrame(val)) { showToast('已更換武將邊框', 'success'); render(); }
    }],
    ['data-equip-title', (_el, val) => {
      if (Profile && typeof Profile.equipTitle === 'function' && Profile.equipTitle(val)) {
        showToast(val ? `已配戴稱號【${val}】` : '已卸下稱號', 'success');
        render();
      }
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
      const maxPick = (UI.G.pendingPrompt.kind === 'ZHIHENG' || UI.G.pendingPrompt.kind === 'ZHUGEKE_DISCARD')
        ? UI.G.pendingPrompt.maxDiscard
        : UI.G.pendingPrompt.count;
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
        const resFood = G.players[viewIdx].reserveFood || 0;
        if (card.type === 'GENERAL' && resFood > 0 && (availFood + resFood) >= effCost) {
          showToast(`普通糧草不足（需 ${effCost}，目前 ${availFood}；糧倉 ${resFood} 僅供謀略與主動技使用）`, 'error');
        } else {
          showToast(`糧草不足（需要 ${effCost}，目前 ${availFood}）`, 'error');
        }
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
    if (UI.selectedHandUid !== null && Sound && typeof Sound.playCardSelect === 'function') {
      Sound.playCardSelect();
    }
    render();
  }

  function handleMainPhaseBoardClick(e) {
    if (!UI.G || UI.G.phase !== 'MAIN' || UI.isPaused || isVfxBusy()) return;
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
          if (G.players[viewIdx].barricades && G.players[viewIdx].barricades[slot] > 0) {
            Sound.playError();
            showToast('此格已被【糧道被截／路障】封鎖，本回合無法部署武將', 'error');
            return;
          }
          if (G.players[viewIdx].floodedSlots && G.players[viewIdx].floodedSlots[slot] > 0) {
            Sound.playError();
            showToast('此格已被【水淹七軍】淹沒，無法部署武將', 'error');
            return;
          }
          const cardUid = card.uid;
          UI.selectedHandUid = null;
          dispatchGameAction('PLAY_GENERAL', { cardUid, slotIdx: slot }, state =>
            playGeneral(state, viewIdx, cardUid, slot)
          );
        } else if (card && card.type === 'TACTIC' && card.target === 'ally_slot') {
          const cardUid = card.uid;
          UI.selectedHandUid = null;
          dispatchGameAction('PLAY_TACTIC', { cardUid, targetSlot: slot }, state =>
            playTactic(state, viewIdx, cardUid, slot)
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
            showToast('【帷幕】武將無法成為單體／相鄰指向謀略的目標', 'error');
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
          showToast('相鄰護衛原則：該敵方武將正受到相鄰「護衛」武將保護，無法直接普通攻擊', 'error');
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

  // 輕微觸覺與紙墨音效（滑鼠懸停與一般按鈕）
  document.addEventListener('pointerover', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('.title-menu-btn, .corner-seal-btn') : null;
    if (btn && Sound && typeof Sound.playHover === 'function') {
      Sound.playHover();
    }
  }, { passive: true });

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
          toggleBtn.classList.remove('ui-btn-active');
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
        if (Sound && typeof Sound.playClick === 'function' && !['open-mode-ai', 'open-mode-online', 'open-pause', 'back-lobby'].includes(action)) {
          Sound.playClick();
        }
        handler(actBtn, e);
        return;
      }
    }

    handleMainPhaseBoardClick(e);
  });

  // Preserve controlled text inputs & audio sliders across background re-renders
  document.addEventListener('input', (e) => {
    if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-audio-slider')) {
      const key = e.target.getAttribute('data-audio-slider');
      const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
      if (Sound && typeof Sound.setAudioSettings === 'function') {
        Sound.setAudioSettings({ [key]: pct / 100 });
      }
      const spanMap = { masterVolume: 'val-master', bgmVolume: 'val-bgm', sfxVolume: 'val-sfx' };
      const lbl = document.getElementById(spanMap[key]);
      if (lbl) lbl.textContent = `${pct}%`;
      return;
    }
    if (e.target.id === 'online-room-input') {
      UI.onlineInputCode = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
    } else if (e.target.id === 'db-deck-name-input') {
      UI.dbDeckName = e.target.value;
    }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (!form || !form.id) return;
    if (form.id === 'account-auth-form') {
      e.preventDefault();
      if (!Api || UI.accountBusy) return;
      const uEl = document.getElementById('account-username-input');
      const pEl = document.getElementById('account-password-input');
      const username = uEl ? uEl.value : '';
      const password = pEl ? pEl.value : '';
      const mode = form.getAttribute('data-auth-mode') || 'LOGIN';
      UI.accountBusy = true;
      UI.accountError = '';
      openAccountModal(UI.accountTab, true);
      try {
        const res = mode === 'REGISTER'
          ? await Api.register(username, password)
          : await Api.login(username, password);
        if (res && res.ok) {
          UI.accountLedger = null;
          showToast(mode === 'REGISTER' ? '註冊成功！已啟用雲端錢包' : `歡迎回來，${res.user.username}`, 'success');
          openAccountModal();
          render();
        } else {
          UI.accountError = (res && res.error) || '驗證失敗';
          openAccountModal(UI.accountTab, true);
        }
      } finally {
        UI.accountBusy = false;
      }
    } else if (form.id === 'account-upgrade-form') {
      e.preventDefault();
      if (!Api || UI.accountBusy) return;
      const uEl = document.getElementById('upgrade-username-input');
      const pEl = document.getElementById('upgrade-password-input');
      const username = uEl ? uEl.value : '';
      const password = pEl ? pEl.value : '';
      UI.accountBusy = true;
      UI.accountError = '';
      openAccountModal(UI.accountTab, true);
      try {
        const res = await Api.upgradeGuest(username, password);
        if (res && res.ok) {
          showToast(`已成功綁定正式帳號【${res.user.username}】`, 'success');
          openAccountModal();
          render();
        } else {
          UI.accountError = (res && res.error) || '帳號升級失敗';
          openAccountModal(UI.accountTab, true);
        }
      } finally {
        UI.accountBusy = false;
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === 'Escape') {
      const modalRoot = document.getElementById('modal-root');
      if (modalRoot && modalRoot.innerHTML.trim() !== '') {
        closeModal();
        return;
      }
      if (UI.comms && UI.comms.panelOpen) {
        UI.comms.panelOpen = false;
        render();
        return;
      }
      if (UI.selectedHandUid !== null || UI.selectedAttackerSlot !== null) {
        UI.selectedHandUid = null;
        UI.selectedAttackerSlot = null;
        render();
        return;
      }
      if (UI.screen === 'GAME' && UI.G && UI.G.phase !== 'GAMEOVER') {
        ACTION_HANDLERS['open-pause']();
        return;
      }
      if (UI.screen === 'MODE_AI' || UI.screen === 'MODE_ONLINE' || UI.screen === 'DECKBUILDER' || UI.screen === 'PROFILE') {
        ACTION_HANDLERS['back-lobby']();
      }
      return;
    }

    if (inInput) return;

    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.hasAttribute && e.target.hasAttribute('data-hand-card')) {
      if (!UI.G || UI.G.phase !== 'MAIN' || UI.isPaused) return;
      const viewIdx = getViewingPlayerIdx();
      if (!isLocalPlayersMainTurn(UI.G, viewIdx)) return;
      e.preventDefault();
      handleHandCardInteract(UI.G, viewIdx, Number(e.target.getAttribute('data-hand-card')));
      return;
    }

    if (UI.screen === 'GAME' && UI.G && UI.G.phase === 'MAIN' && !UI.isPaused) {
      const modalRoot = document.getElementById('modal-root');
      if (modalRoot && modalRoot.innerHTML.trim() !== '') return;
      if (UI.G.pendingPrompt || UI.hotseatPrivacyFor !== null) return;
      const viewIdx = getViewingPlayerIdx();
      if (!isLocalPlayersMainTurn(UI.G, viewIdx)) return;

      if (e.key >= '1' && e.key <= '8') {
        const idx = Number(e.key) - 1;
        const card = UI.G.players[viewIdx].hand[idx];
        if (card) {
          e.preventDefault();
          handleHandCardInteract(UI.G, viewIdx, card.uid);
        }
        return;
      }
      if (e.code === 'Space' && (!e.target || e.target.tagName !== 'BUTTON')) {
        e.preventDefault();
        const selCard = UI.selectedHandUid !== null
          ? UI.G.players[viewIdx].hand.find(c => c.uid === UI.selectedHandUid)
          : null;
        if (selCard && selCard.type === 'TACTIC' && selCard.target === 'none') {
          ACTION_HANDLERS['cast-selected-tactic']();
        } else {
          ACTION_HANDLERS['end-turn']();
        }
      }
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
      UI.screen = 'MODE_ONLINE';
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

  global.Sanguo.DevBridge = Object.freeze({
    getState() {
      return {
        G: UI.G,
        screen: UI.screen,
        campaignRun: UI.campaignRun,
        aiPaused: Boolean(UI.devAiPaused)
      };
    },
    isOnlineMatch() {
      return Boolean(UI.G && UI.G.mode === 'ONLINE');
    },
    rerender() {
      render();
    },
    notify(msg, type = 'info') {
      showToast(msg, type);
    },
    setAiPaused(paused) {
      UI.devAiPaused = Boolean(paused);
      if (UI.devAiPaused) {
        clearAiTimer();
      } else {
        scheduleAITurnIfNeeded();
      }
      render();
    },
    stepAiOnce() {
      const G = UI.G;
      if (!G || G.mode === 'ONLINE') return { ok: false, error: '目前不在單機對戰中' };
      if (G.phase === 'MULLIGAN' && G.players[G.mulliganActor] && G.players[G.mulliganActor].isAI) {
        const swaps = aiChooseMulligan(G, G.mulliganActor);
        performMulligan(G, G.mulliganActor, swaps);
        render();
        return { ok: true, action: 'mulligan' };
      }
      if (G.phase === 'MAIN' && G.players[G.activePlayer] && G.players[G.activePlayer].isAI) {
        if (G.pendingPrompt && !G.players[G.pendingPrompt.owner].isAI) {
          return { ok: false, error: '正等待我方回應彈窗' };
        }
        const acted = (G.isTutorial && Tutorial) ? Tutorial.runEnemyStep(G) : runAIStep(G);
        if (!acted && G.phase === 'MAIN' && G.players[G.activePlayer].isAI) {
          if (G.pendingPrompt && G.players[G.pendingPrompt.owner].isAI) G.pendingPrompt = null;
          endTurn(G);
        }
        render();
        return { ok: true, action: acted ? 'step' : 'endTurn' };
      }
      return { ok: false, error: '目前不是 AI 行動時機' };
    },
    refreshCampaign() {
      if (Campaign) {
        UI.campaignRun = Campaign.load();
      }
      render();
    }
  });

  function maybeAutoOpenTutorial() {
    if (UI._tutorialAutoChecked || UI.screen !== 'LOBBY') return;
    UI._tutorialAutoChecked = true;
    const hasRoomParam = typeof window !== 'undefined' && window.location && /(?:\?|&)room=/.test(window.location.search || '');
    if (hasRoomParam) return;
    const modalRoot = document.getElementById('modal-root');
    if (modalRoot && modalRoot.innerHTML.trim() !== '') return;
    if (Tutorial && typeof Tutorial.shouldAutoSpawn === 'function' && Tutorial.shouldAutoSpawn()) {
      openTutorialWelcomeModal();
    }
  }

  render();
  if (Api && typeof Api.init === 'function') {
    Api.onUpdate(() => {
      if (Profile) Profile.applyCosmeticsToDOM();
      render();
    });
    Api.init().then(() => {
      if (Profile) Profile.applyCosmeticsToDOM();
      render();
      maybeAutoOpenTutorial();
    }).catch(() => {
      maybeAutoOpenTutorial();
    });
  } else {
    maybeAutoOpenTutorial();
  }
})(window);
