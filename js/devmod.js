(function (global) {
  'use strict';

  const Sanguo = global.Sanguo = global.Sanguo || {};

  // ==========================================================================
  // 方案 A + B 權限設定
  // - 方案 A：本機環境（localhost / 127.0.0.1 / file://）免密碼自動啟用
  // - 方案 B：公開部署環境預設完全隱藏；須透過 Ctrl+Shift+D（Mac: Cmd+Shift+D）
  //          或點擊畫面左上角 5 下觸發口令驗證，驗證通過僅於目前分頁解鎖
  // - 更改口令：在瀏覽器 Console 執行 Sanguo.DevMod.hashPasscode('你的新密碼')
  //            將輸出的雜湊值替換下方 PASSCODE_HASH 即可（程式內不存明文密碼）
  // ==========================================================================
  const PASSCODE_SALT = 'sanguo-mdtx-dev-v1::';
  const PASSCODE_HASH = '29a6db750b82efe8bd2fdfe0400eb1def1c8b030d8159ad3cb77b06a59e3d51d'; // 預設口令：mdtx2026
  const SESSION_UNLOCK_KEY = 'sanguo_devmod_unlocked_v1';

  // 純 JS 同步 SHA-256（支援 file://、http:// 與 https://）
  const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function sha256Hex(str) {
    const utf8 = unescape(encodeURIComponent(str));
    const bytes = [];
    for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i) & 0xff);
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
    bytes.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

    const H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const W = new Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let offset = 0; offset < bytes.length; offset += 64) {
      for (let i = 0; i < 16; i++) {
        const j = offset + i * 4;
        W[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map(v => v.toString(16).padStart(8, '0')).join('');
  }

  function hashPasscode(raw) {
    return sha256Hex(PASSCODE_SALT + String(raw || ''));
  }

  function isLocalEnv() {
    try {
      const loc = global.location;
      if (!loc) return false;
      if (loc.protocol === 'file:') return true;
      const host = String(loc.hostname || '').toLowerCase();
      return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]' || host.endsWith('.local');
    } catch (_) {
      return false;
    }
  }

  function isSessionUnlocked() {
    try {
      return Boolean(global.sessionStorage && global.sessionStorage.getItem(SESSION_UNLOCK_KEY) === '1');
    } catch (_) {
      return false;
    }
  }

  function setSessionUnlocked(flag) {
    try {
      if (!global.sessionStorage) return;
      if (flag) global.sessionStorage.setItem(SESSION_UNLOCK_KEY, '1');
      else global.sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    } catch (_) {}
  }

  const state = {
    open: false,
    authModalOpen: false,
    authError: '',
    simulatePublic: false, // 讓本機開發者可一鍵預覽「公開部署隱藏鎖定」狀態
    tab: 'BATTLE', // BATTLE | CARDS | META | INSPECT
    targetIdx: 0, // 0 = 我方, 1 = 敵方
    cardFaction: 'ALL',
    cardType: 'ALL',
    cardQuery: '',
    zeroCost: true,
    cornerTapTimes: []
  };

  function isUnlocked() {
    if (isLocalEnv() && !state.simulatePublic) return true;
    return isSessionUnlocked();
  }

  function isOnlineMatch() {
    return Boolean(Sanguo.DevBridge && typeof Sanguo.DevBridge.isOnlineMatch === 'function' && Sanguo.DevBridge.isOnlineMatch());
  }

  function isAuthorized() {
    return isUnlocked() && !isOnlineMatch();
  }

  function escapeHtml(v) {
    if (v === null || v === undefined) return '';
    return String(v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function notify(msg, type = 'info') {
    if (Sanguo.DevBridge && typeof Sanguo.DevBridge.notify === 'function') {
      Sanguo.DevBridge.notify(msg, type);
    }
  }

  function getBridgeState() {
    if (Sanguo.DevBridge && typeof Sanguo.DevBridge.getState === 'function') {
      return Sanguo.DevBridge.getState();
    }
    return { G: null, screen: 'LOBBY', campaignRun: null, aiPaused: false };
  }

  function rerenderGame() {
    if (Sanguo.DevBridge && typeof Sanguo.DevBridge.rerender === 'function') {
      Sanguo.DevBridge.rerender();
    }
  }

  function getRoot() {
    let root = document.getElementById('devmod-root');
    if (!root && document.body) {
      root = document.createElement('div');
      root.id = 'devmod-root';
      document.body.appendChild(root);
    }
    return root;
  }

  // ==========================================================================
  // Rendering
  // ==========================================================================
  function renderAuthModal() {
    return `
      <div class="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" data-dev-action="close-auth">
        <div class="w-full max-w-sm rounded-xl border border-amber-500/40 bg-slate-900 text-slate-100 shadow-2xl p-5" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-base font-bold text-amber-300">🔐 開發者模式口令驗證</h3>
            <button type="button" class="text-slate-400 hover:text-white text-sm px-2 py-0.5" data-dev-action="close-auth">✕</button>
          </div>
          <p class="text-xs text-slate-400 mb-3">目前為非本機環境（或模擬公開模式），請輸入開發者口令以於本分頁解鎖測試面板。</p>
          <form id="devmod-auth-form" class="space-y-3">
            <input
              id="devmod-passcode-input"
              type="password"
              autocomplete="off"
              placeholder="輸入開發者口令…"
              class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
            />
            ${state.authError ? `<div class="text-xs text-rose-400">${escapeHtml(state.authError)}</div>` : ''}
            <div class="flex justify-end gap-2">
              <button type="button" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300" data-dev-action="close-auth">取消</button>
              <button type="submit" class="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs">解鎖</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function renderBattleTab(G, aiPaused) {
    if (!G) {
      return `
        <div class="p-3 rounded-lg bg-slate-800/70 border border-slate-700 text-xs text-slate-300 leading-relaxed">
          目前不在對戰中。進入「單人 AI 對戰」、「本機雙人」或「北伐戰役」後，即可在此調整糧草、國力、場上武將與 AI 狀態。
        </div>
      `;
    }
    const tIdx = state.targetIdx;
    const p = G.players[tIdx];
    const p0Name = G.players[0] ? G.players[0].name : '我方';
    const p1Name = G.players[1] ? G.players[1].name : '敵方';

    return `
      <div class="space-y-3">
        <!-- 目標切換 -->
        <div class="flex items-center gap-1.5">
          <span class="text-[11px] text-slate-400 shrink-0">操作對象：</span>
          <button type="button" data-dev-action="set-target" data-val="0"
            class="flex-1 py-1.5 rounded text-xs font-bold border ${tIdx === 0 ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'}">
            我方（${escapeHtml(p0Name)}）
          </button>
          <button type="button" data-dev-action="set-target" data-val="1"
            class="flex-1 py-1.5 rounded text-xs font-bold border ${tIdx === 1 ? 'bg-rose-600/30 border-rose-400 text-rose-200' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'}">
            敵方（${escapeHtml(p1Name)}）
          </button>
        </div>

        <!-- 糧草控制 -->
        <div class="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/80 space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-amber-300">🌾 糧草控制</span>
            <span class="text-slate-300 font-mono">目前 ${p.food}/${p.maxFood}（儲備 ${p.reserveFood || 0}）</span>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <button type="button" data-dev-action="food-refill" class="px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs">補滿當前糧草</button>
            <button type="button" data-dev-action="food-max10" class="px-2 py-1.5 rounded bg-amber-600/30 hover:bg-amber-600/50 border border-amber-500/40 text-amber-200 text-xs">上限 10 + 補滿</button>
            <button type="button" data-dev-action="food-reserve" class="px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs">儲備糧 +3</button>
            <button type="button" data-dev-action="food-zero" class="px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs text-slate-300">糧草歸零</button>
          </div>
        </div>

        <!-- 國力控制 -->
        <div class="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/80 space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-rose-300">❤️ 主公國力</span>
            <span class="text-slate-300 font-mono">${p.hp} / ${p.maxHp}</span>
          </div>
          <div class="grid grid-cols-4 gap-1.5">
            <button type="button" data-dev-action="hp-delta" data-val="5" class="px-2 py-1.5 rounded bg-emerald-700/40 hover:bg-emerald-700/60 text-emerald-200 text-xs">+5</button>
            <button type="button" data-dev-action="hp-delta" data-val="-5" class="px-2 py-1.5 rounded bg-rose-700/40 hover:bg-rose-700/60 text-rose-200 text-xs">-5</button>
            <button type="button" data-dev-action="hp-full" class="px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs">回滿</button>
            <button type="button" data-dev-action="hp-one" class="px-2 py-1.5 rounded bg-rose-900/60 hover:bg-rose-800/80 text-rose-200 text-xs">設 1 HP</button>
          </div>
        </div>

        <!-- 場上武將操作 -->
        <div class="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/80 space-y-2">
          <div class="text-xs font-bold text-sky-300">⚔️ 場上武將操作（${escapeHtml(p.name)}）</div>
          <div class="grid grid-cols-2 gap-1.5">
            <button type="button" data-dev-action="board-ready" class="px-2 py-1.5 rounded bg-sky-700/40 hover:bg-sky-700/60 text-sky-100 text-xs">全體立即行動/重置攻擊</button>
            <button type="button" data-dev-action="board-heal" class="px-2 py-1.5 rounded bg-emerald-700/40 hover:bg-emerald-700/60 text-emerald-100 text-xs">全體回復滿血</button>
            <button type="button" data-dev-action="board-silence" class="px-2 py-1.5 rounded bg-purple-700/40 hover:bg-purple-700/60 text-purple-100 text-xs">全體沉默</button>
            <button type="button" data-dev-action="board-clear-dr" class="px-2 py-1.5 rounded bg-rose-700/40 hover:bg-rose-700/60 text-rose-100 text-xs">清場（觸發遺計）</button>
            <button type="button" data-dev-action="board-clear-silent" class="col-span-2 px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs text-slate-200">靜默清場（不觸發遺計）</button>
          </div>
        </div>

        <!-- 回合、AI 與勝負 -->
        <div class="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/80 space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-indigo-300">⏱️ 回合與 AI 控制</span>
            <span class="text-[11px] text-slate-400">T${G.turnNumber} · ${escapeHtml(G.phase)}</span>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <button type="button" data-dev-action="toggle-ai-pause"
              class="px-2 py-1.5 rounded text-xs font-bold border ${aiPaused ? 'bg-amber-500/30 border-amber-400 text-amber-200' : 'bg-slate-700 border-slate-600 text-slate-200 hover:bg-slate-600'}">
              ${aiPaused ? '▶ 恢復 AI 自動行動' : '⏸ 暫停 AI 自動行動'}
            </button>
            <button type="button" data-dev-action="step-ai" class="px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs">AI 單步執行</button>
            <button type="button" data-dev-action="skip-mulligan" class="px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs">跳過換牌階段</button>
            <button type="button" data-dev-action="force-end-turn" class="px-2 py-1.5 rounded bg-indigo-700/50 hover:bg-indigo-700/70 text-indigo-100 text-xs">強制結束回合</button>
            <button type="button" data-dev-action="force-win" data-val="0" class="px-2 py-1.5 rounded bg-emerald-700/50 hover:bg-emerald-700/70 text-emerald-100 text-xs">直接判我方勝</button>
            <button type="button" data-dev-action="force-win" data-val="1" class="px-2 py-1.5 rounded bg-rose-700/50 hover:bg-rose-700/70 text-rose-100 text-xs">直接判敵方勝</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderCardsTab(G) {
    if (!G) {
      return `
        <div class="p-3 rounded-lg bg-slate-800/70 border border-slate-700 text-xs text-slate-300">
          進入對戰後即可從圖鑑任意發牌至我方或敵方手牌。
        </div>
      `;
    }
    const db = Sanguo.CARD_DB || {};
    const q = state.cardQuery.trim().toLowerCase();
    const cards = Object.values(db).filter(c => {
      if (state.cardFaction !== 'ALL' && c.faction !== state.cardFaction) return false;
      if (state.cardType !== 'ALL' && c.type !== state.cardType) return false;
      if (q) {
        const hay = `${c.name || ''} ${c.id || ''} ${c.text || ''} ${c.skillName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => (a.cost - b.cost) || String(a.name).localeCompare(String(b.name)));

    const factions = [
      { id: 'ALL', label: '全勢力' },
      { id: 'SHU', label: '蜀' },
      { id: 'WEI', label: '魏' },
      { id: 'WU', label: '吳' },
      { id: 'QUN', label: '群' },
      { id: 'NEUTRAL', label: '中立' }
    ];

    return `
      <div class="space-y-2.5">
        <!-- 抽牌快捷 -->
        <div class="grid grid-cols-3 gap-1.5">
          <button type="button" data-dev-action="draw-card" data-val="0:1" class="px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs">我方抽 1</button>
          <button type="button" data-dev-action="draw-card" data-val="0:3" class="px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs">我方抽 3</button>
          <button type="button" data-dev-action="draw-card" data-val="1:1" class="px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs">敵方抽 1</button>
        </div>

        <!-- 目標與 0 費 -->
        <div class="flex items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-1">
            <button type="button" data-dev-action="set-target" data-val="0"
              class="px-2 py-1 rounded border ${state.targetIdx === 0 ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200' : 'bg-slate-800 border-slate-700 text-slate-400'}">給我方</button>
            <button type="button" data-dev-action="set-target" data-val="1"
              class="px-2 py-1 rounded border ${state.targetIdx === 1 ? 'bg-rose-600/30 border-rose-400 text-rose-200' : 'bg-slate-800 border-slate-700 text-slate-400'}">給敵方</button>
          </div>
          <label class="flex items-center gap-1.5 cursor-pointer text-amber-200">
            <input type="checkbox" id="devmod-zero-cost" ${state.zeroCost ? 'checked' : ''} class="accent-amber-400" />
            <span>0 費測試卡</span>
          </label>
        </div>

        <!-- 搜尋與篩選 -->
        <input
          id="devmod-card-search"
          type="text"
          value="${escapeHtml(state.cardQuery)}"
          placeholder="搜尋卡名 / ID / 技能關鍵字…"
          class="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
        />

        <div class="flex flex-wrap gap-1">
          ${factions.map(f => `
            <button type="button" data-dev-action="filter-faction" data-val="${f.id}"
              class="px-2 py-0.5 rounded text-[11px] border ${state.cardFaction === f.id ? 'bg-amber-500/30 border-amber-400 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-400'}">
              ${f.label}
            </button>
          `).join('')}
          <button type="button" data-dev-action="filter-type" data-val="${state.cardType === 'ALL' ? 'GENERAL' : state.cardType === 'GENERAL' ? 'TACTIC' : 'ALL'}"
            class="ml-auto px-2 py-0.5 rounded text-[11px] bg-slate-800 border border-slate-600 text-sky-300">
            類型：${state.cardType === 'ALL' ? '全部' : state.cardType === 'GENERAL' ? '武將' : '計策'}
          </button>
        </div>

        <!-- 卡牌清單 -->
        <div class="text-[11px] text-slate-400">符合 ${cards.length} 張（點擊即加入手牌）</div>
        <div class="max-h-64 overflow-y-auto space-y-1 pr-1">
          ${cards.slice(0, 60).map(c => `
            <button type="button" data-dev-action="spawn-card" data-val="${escapeHtml(c.id)}"
              class="w-full text-left px-2.5 py-1.5 rounded bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 flex items-center justify-between gap-2 transition">
              <div class="min-w-0">
                <div class="text-xs font-bold text-slate-100 truncate">
                  <span class="text-amber-300 font-mono mr-1">[${c.cost}費]</span>${escapeHtml(c.name)}
                  ${c.token ? '<span class="ml-1 text-[10px] text-purple-300">(衍生)</span>' : ''}
                </div>
                <div class="text-[10px] text-slate-400 truncate">${c.type === 'GENERAL' ? `武將 ${c.atk}/${c.hp}` : '計策'} · ${escapeHtml(c.text || '')}</div>
              </div>
              <span class="shrink-0 text-[11px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">+手牌</span>
            </button>
          `).join('') || '<div class="text-xs text-slate-500 py-4 text-center">無符合卡牌</div>'}
        </div>
      </div>
    `;
  }

  function renderMetaTab(campaignRun) {
    const prof = Sanguo.Profile ? Sanguo.Profile.load() : null;
    const coins = prof && prof.wallet ? prof.wallet.coins : 0;

    return `
      <div class="space-y-3">
        <!-- 銅錢與商城 -->
        <div class="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/80 space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-amber-300">🪙 銅錢測試（保留存檔簽章）</span>
            <span class="font-mono text-amber-200">${coins} 銅錢</span>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <button type="button" data-dev-action="grant-coins" data-val="1000" class="px-2 py-1.5 rounded bg-amber-600/30 hover:bg-amber-600/50 border border-amber-500/40 text-amber-200 text-xs">+1,000 銅錢</button>
            <button type="button" data-dev-action="grant-coins" data-val="5000" class="px-2 py-1.5 rounded bg-amber-600/30 hover:bg-amber-600/50 border border-amber-500/40 text-amber-200 text-xs">+5,000 銅錢</button>
          </div>
        </div>

        <!-- 戰役工具 -->
        <div class="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/80 space-y-2">
          <div class="text-xs font-bold text-emerald-300">🚩 北伐戰役工具</div>
          ${campaignRun ? `
            <div class="text-[11px] text-slate-300">
              目前進度：第 ${(campaignRun.stageIndex || 0) + 1} 關 · 國力 ${campaignRun.hp}/${campaignRun.maxHp} · 軍餉 ${campaignRun.gold || 0}
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              <button type="button" data-dev-action="campaign-gold" data-val="100" class="px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs">軍餉 +100</button>
              <button type="button" data-dev-action="campaign-heal" class="px-2 py-1.5 rounded bg-emerald-700/40 hover:bg-emerald-700/60 text-emerald-100 text-xs">主公回滿血</button>
              <button type="button" data-dev-action="campaign-clear" class="col-span-2 px-2 py-1.5 rounded bg-rose-800/50 hover:bg-rose-700/60 text-rose-200 text-xs">清空目前戰役存檔</button>
            </div>
          ` : `
            <div class="text-[11px] text-slate-400">目前沒有進行中的戰役存檔。進入北伐戰役開局後可在此調整軍餉與血量。</div>
          `}
        </div>

        <!-- 權限與安全預覽 -->
        <div class="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/80 space-y-2">
          <div class="text-xs font-bold text-slate-200">🛡️ 權限與環境測試（方案 A+B）</div>
          <div class="text-[11px] text-slate-400 leading-relaxed">
            環境：<span class="text-slate-200">${isLocalEnv() ? '本機環境（免密啟用）' : '公開網域（口令已解鎖）'}</span><br/>
            隱藏入口：<code class="text-amber-300">Ctrl+Shift+D</code>（Mac: <code class="text-amber-300">Cmd+Shift+D</code>）或連點左上角 5 下。
          </div>
          <div class="flex gap-1.5">
            ${isLocalEnv() ? `
              <button type="button" data-dev-action="simulate-public" class="flex-1 px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-xs text-amber-200">
                模擬公開環境鎖定
              </button>
            ` : ''}
            <button type="button" data-dev-action="lock-dev" class="flex-1 px-2 py-1.5 rounded bg-rose-900/60 hover:bg-rose-800/70 text-xs text-rose-200">
              🔒 立即鎖定面板
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderInspectTab(bridgeState) {
    const G = bridgeState.G;
    if (!G) {
      return `
        <div class="space-y-2 text-xs font-mono text-slate-300">
          <div class="p-2.5 rounded bg-slate-950 border border-slate-800">
            screen: ${escapeHtml(bridgeState.screen)}<br/>
            G: null（尚未進入對戰）
          </div>
        </div>
      `;
    }
    const p0 = G.players[0];
    const p1 = G.players[1];
    const deckTop = (p) => p.deck.slice(-8).reverse().map(c => `${c.name}(${c.cost})`).join('、') || '空';
    const logs = (G.log || []).slice(-12).reverse();

    return `
      <div class="space-y-2.5 text-xs">
        <div class="p-2.5 rounded bg-slate-950 border border-slate-800 font-mono text-[11px] space-y-1 text-slate-200">
          <div>mode=<span class="text-amber-300">${escapeHtml(G.mode)}</span> phase=<span class="text-emerald-300">${escapeHtml(G.phase)}</span> turn=<span class="text-sky-300">${G.turnNumber}</span></div>
          <div>activePlayer=${G.activePlayer} (${escapeHtml(G.players[G.activePlayer]?.name || '-')}) aiPaused=${bridgeState.aiPaused}</div>
          <div>pendingPrompt=${G.pendingPrompt ? escapeHtml(G.pendingPrompt.type || 'ACTIVE') : 'null'}</div>
          <div class="pt-1 border-t border-slate-800 text-emerald-200">
            P0: HP ${p0.hp}/${p0.maxHp} · 糧 ${p0.food}/${p0.maxFood}(+${p0.reserveFood || 0}) · 手${p0.hand.length} 庫${p0.deck.length} 墓${p0.graveyard.length}
          </div>
          <div class="text-rose-200">
            P1: HP ${p1.hp}/${p1.maxHp} · 糧 ${p1.food}/${p1.maxFood}(+${p1.reserveFood || 0}) · 手${p1.hand.length} 庫${p1.deck.length} 墓${p1.graveyard.length}
          </div>
        </div>

        <div class="p-2 rounded bg-slate-800/60 border border-slate-700/80 space-y-1 text-[11px]">
          <div class="font-bold text-slate-300">📚 牌庫頂部預覽（次抽由左至右）</div>
          <div class="text-emerald-200/90">我方：${escapeHtml(deckTop(p0))}</div>
          <div class="text-rose-200/90">敵方：${escapeHtml(deckTop(p1))}</div>
        </div>

        <div class="p-2 rounded bg-slate-950 border border-slate-800 space-y-1">
          <div class="font-bold text-[11px] text-slate-400">📜 最近對戰日誌</div>
          <div class="max-h-40 overflow-y-auto space-y-1 text-[11px] text-slate-300">
            ${logs.map(l => `<div class="leading-snug border-b border-slate-800/60 pb-1">${escapeHtml(l)}</div>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderPanel() {
    const root = getRoot();
    if (!root) return;

    // 連線對戰強制禁用並隱藏所有開發者 UI
    if (isOnlineMatch()) {
      state.open = false;
      state.authModalOpen = false;
      root.innerHTML = '';
      return;
    }

    if (state.authModalOpen) {
      root.innerHTML = renderAuthModal();
      const inp = document.getElementById('devmod-passcode-input');
      if (inp) setTimeout(() => inp.focus(), 20);
      return;
    }

    // 公開環境未解鎖時：完全不渲染任何 DOM（對一般玩家 100% 隱形）
    if (!isUnlocked()) {
      state.open = false;
      root.innerHTML = '';
      return;
    }

    const bridgeState = getBridgeState();
    const badgeText = (isLocalEnv() && !state.simulatePublic) ? '本機' : '已解鎖';

    if (!state.open) {
      root.innerHTML = `
        <button
          type="button"
          data-dev-action="toggle-panel"
          title="開發者測試面板 (Alt+D)"
          class="fixed bottom-3 right-3 z-[95] px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-amber-500 hover:text-slate-950 text-amber-300 border border-amber-500/50 shadow-lg text-xs font-mono font-bold tracking-wide transition"
        >
          🛠️ DEV · ${badgeText}${bridgeState.aiPaused ? ' · ⏸AI' : ''}
        </button>
      `;
      return;
    }

    const tabs = [
      { id: 'BATTLE', label: '⚡ 對戰' },
      { id: 'CARDS', label: '🃏 發牌' },
      { id: 'META', label: '🏰 進度' },
      { id: 'INSPECT', label: '🔍 狀態' }
    ];

    let bodyHtml = '';
    if (state.tab === 'BATTLE') bodyHtml = renderBattleTab(bridgeState.G, bridgeState.aiPaused);
    else if (state.tab === 'CARDS') bodyHtml = renderCardsTab(bridgeState.G);
    else if (state.tab === 'META') bodyHtml = renderMetaTab(bridgeState.campaignRun);
    else bodyHtml = renderInspectTab(bridgeState);

    root.innerHTML = `
      <aside class="fixed bottom-3 right-3 z-[95] w-[350px] max-w-[94vw] max-h-[82vh] flex flex-col rounded-xl bg-slate-900/95 backdrop-blur-md border border-amber-500/40 shadow-2xl text-slate-100 overflow-hidden">
        <!-- Header -->
        <div class="flex items-center justify-between px-3 py-2 bg-slate-950/90 border-b border-slate-800">
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-amber-300">🛠️ 開發者測試面板</span>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 text-amber-200 border border-amber-500/30">${badgeText}</span>
          </div>
          <div class="flex items-center gap-1">
            <button type="button" data-dev-action="toggle-panel" class="px-2 py-0.5 rounded hover:bg-slate-800 text-xs text-slate-400 hover:text-white" title="收合 (Alt+D)">—</button>
          </div>
        </div>

        <!-- Tabs -->
        <div class="grid grid-cols-4 border-b border-slate-800 bg-slate-950/50">
          ${tabs.map(t => `
            <button type="button" data-dev-action="set-tab" data-val="${t.id}"
              class="py-2 text-xs font-bold transition ${state.tab === t.id ? 'text-amber-300 border-b-2 border-amber-400 bg-slate-800/50' : 'text-slate-400 hover:text-slate-200'}">
              ${t.label}
            </button>
          `).join('')}
        </div>

        <!-- Body -->
        <div class="p-3 overflow-y-auto flex-1">
          ${bodyHtml}
        </div>
      </aside>
    `;
  }

  // ==========================================================================
  // Actions & Event Listeners
  // ==========================================================================
  function handleDevAction(action, val) {
    if (action === 'close-auth') {
      state.authModalOpen = false;
      state.authError = '';
      renderPanel();
      return;
    }

    if (!isAuthorized()) {
      notify('目前未解鎖或處於連線對戰中，已禁止開發者操作', 'error');
      renderPanel();
      return;
    }

    const bridgeState = getBridgeState();
    const G = bridgeState.G;
    const DevActions = Sanguo.DevActions;
    const tIdx = state.targetIdx;

    switch (action) {
      case 'toggle-panel':
        state.open = !state.open;
        renderPanel();
        return;
      case 'set-tab':
        state.tab = val || 'BATTLE';
        renderPanel();
        return;
      case 'set-target':
        state.targetIdx = Number(val) === 1 ? 1 : 0;
        renderPanel();
        return;
      case 'filter-faction':
        state.cardFaction = val || 'ALL';
        renderPanel();
        return;
      case 'filter-type':
        state.cardType = val || 'ALL';
        renderPanel();
        return;
      case 'simulate-public':
        state.simulatePublic = true;
        setSessionUnlocked(false);
        state.open = false;
        notify('已切換為模擬公開環境（按鈕隱藏，按 Ctrl+Shift+D 或連點左上角 5 下可輸入口令解鎖）');
        renderPanel();
        return;
      case 'lock-dev':
        setSessionUnlocked(false);
        if (isLocalEnv()) state.simulatePublic = true;
        state.open = false;
        notify('開發者面板已鎖定');
        renderPanel();
        return;

      // ---- Battle Actions ----
      case 'food-refill': {
        if (!G || !DevActions) return;
        const p = G.players[tIdx];
        DevActions.setFood(G, tIdx, { food: Math.max(p.maxFood, 1) });
        rerenderGame();
        return;
      }
      case 'food-max10': {
        if (!G || !DevActions) return;
        DevActions.setFood(G, tIdx, { maxFood: 10, food: 10 });
        rerenderGame();
        return;
      }
      case 'food-reserve': {
        if (!G || !DevActions) return;
        const p = G.players[tIdx];
        DevActions.setFood(G, tIdx, { reserveFood: (p.reserveFood || 0) + 3 });
        rerenderGame();
        return;
      }
      case 'food-zero': {
        if (!G || !DevActions) return;
        DevActions.setFood(G, tIdx, { food: 0, reserveFood: 0 });
        rerenderGame();
        return;
      }
      case 'hp-delta': {
        if (!G || !DevActions) return;
        DevActions.adjustHp(G, tIdx, { delta: Number(val) || 0 });
        rerenderGame();
        return;
      }
      case 'hp-full': {
        if (!G || !DevActions) return;
        DevActions.adjustHp(G, tIdx, { exact: G.players[tIdx].maxHp });
        rerenderGame();
        return;
      }
      case 'hp-one': {
        if (!G || !DevActions) return;
        DevActions.adjustHp(G, tIdx, { exact: 1 });
        rerenderGame();
        return;
      }
      case 'board-ready': {
        if (!G || !DevActions) return;
        DevActions.readyAllUnits(G, tIdx);
        rerenderGame();
        return;
      }
      case 'board-heal': {
        if (!G || !DevActions) return;
        DevActions.healBoard(G, tIdx);
        rerenderGame();
        return;
      }
      case 'board-silence': {
        if (!G || !DevActions) return;
        DevActions.silenceBoard(G, tIdx);
        rerenderGame();
        return;
      }
      case 'board-clear-dr': {
        if (!G || !DevActions) return;
        DevActions.clearBoard(G, tIdx, true);
        rerenderGame();
        return;
      }
      case 'board-clear-silent': {
        if (!G || !DevActions) return;
        DevActions.clearBoard(G, tIdx, false);
        rerenderGame();
        return;
      }
      case 'toggle-ai-pause': {
        if (Sanguo.DevBridge) Sanguo.DevBridge.setAiPaused(!bridgeState.aiPaused);
        return;
      }
      case 'step-ai': {
        if (!Sanguo.DevBridge) return;
        const res = Sanguo.DevBridge.stepAiOnce();
        if (!res.ok) notify(res.error || '無法執行 AI 單步', 'error');
        return;
      }
      case 'skip-mulligan': {
        if (!G || !DevActions) return;
        const res = DevActions.skipMulligan(G);
        if (!res.ok) notify(res.error, 'error');
        rerenderGame();
        return;
      }
      case 'force-end-turn': {
        if (!G || G.phase !== 'MAIN') {
          notify('目前不在 MAIN 階段，無法結束回合', 'error');
          return;
        }
        G.pendingPrompt = null;
        Sanguo.endTurn(G);
        rerenderGame();
        return;
      }
      case 'force-win': {
        if (!G || !DevActions) return;
        DevActions.forceVictory(G, Number(val) === 1 ? 1 : 0);
        rerenderGame();
        return;
      }

      // ---- Card Spawner Actions ----
      case 'draw-card': {
        if (!G || typeof Sanguo.drawCard !== 'function') return;
        const [pStr, cntStr] = String(val || '0:1').split(':');
        const pIdx = Number(pStr) === 1 ? 1 : 0;
        const count = Math.max(1, Math.min(5, Number(cntStr) || 1));
        for (let i = 0; i < count; i++) Sanguo.drawCard(G, pIdx, 'DEV');
        rerenderGame();
        return;
      }
      case 'spawn-card': {
        if (!G || !DevActions) return;
        const res = DevActions.addCardToHand(G, tIdx, val, { zeroCost: state.zeroCost });
        if (!res.ok) notify(res.error, 'error');
        else notify(`已將【${res.card.name}】加入${tIdx === 0 ? '我方' : '敵方'}手牌`, 'success');
        rerenderGame();
        return;
      }

      // ---- Meta & Campaign Actions ----
      case 'grant-coins': {
        if (!Sanguo.Profile || typeof Sanguo.Profile.devGrantCoins !== 'function') return;
        const res = Sanguo.Profile.devGrantCoins(Number(val) || 1000);
        if (res.ok) {
          notify(`已發放測試銅錢，目前餘額 ${res.coins}`, 'success');
          rerenderGame();
        } else {
          notify(res.error || '發放失敗', 'error');
        }
        return;
      }
      case 'campaign-gold': {
        if (!Sanguo.Campaign || !bridgeState.campaignRun) return;
        bridgeState.campaignRun.gold = (bridgeState.campaignRun.gold || 0) + (Number(val) || 100);
        Sanguo.Campaign.save(bridgeState.campaignRun);
        notify(`已增加戰役軍餉，目前 ${bridgeState.campaignRun.gold}`, 'success');
        if (Sanguo.DevBridge) Sanguo.DevBridge.refreshCampaign();
        return;
      }
      case 'campaign-heal': {
        if (!Sanguo.Campaign || !bridgeState.campaignRun) return;
        bridgeState.campaignRun.hp = bridgeState.campaignRun.maxHp || 30;
        Sanguo.Campaign.save(bridgeState.campaignRun);
        notify('已回復戰役主公血量至滿值', 'success');
        if (Sanguo.DevBridge) Sanguo.DevBridge.refreshCampaign();
        return;
      }
      case 'campaign-clear': {
        if (!Sanguo.Campaign) return;
        Sanguo.Campaign.clear();
        notify('已清空目前戰役存檔');
        if (Sanguo.DevBridge) Sanguo.DevBridge.refreshCampaign();
        return;
      }
    }
  }

  function openAuthOrToggle() {
    if (isOnlineMatch()) {
      notify('連線對戰模式已鎖定開發者工具', 'error');
      return;
    }
    if (isUnlocked()) {
      state.open = !state.open;
      renderPanel();
    } else {
      state.authError = '';
      state.authModalOpen = true;
      renderPanel();
    }
  }

  function bindGlobalListeners() {
    document.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('[data-dev-action]') : null;
      if (btn) {
        e.preventDefault();
        e.stopPropagation();
        handleDevAction(btn.getAttribute('data-dev-action'), btn.getAttribute('data-val'));
        return;
      }

      // 方案 B 手機/滑鼠隱藏手勢：於非本機未解鎖狀態下，2.5 秒內連點左上角 (48x48) 5 下
      if (!isUnlocked() && !isOnlineMatch() && e.clientX <= 48 && e.clientY <= 48) {
        const now = Date.now();
        state.cornerTapTimes = state.cornerTapTimes.filter(t => now - t <= 2500);
        state.cornerTapTimes.push(now);
        if (state.cornerTapTimes.length >= 5) {
          state.cornerTapTimes = [];
          state.authError = '';
          state.authModalOpen = true;
          renderPanel();
        }
      }
    });

    document.addEventListener('input', (e) => {
      if (e.target && e.target.id === 'devmod-card-search') {
        state.cardQuery = e.target.value || '';
        const caret = e.target.selectionStart;
        renderPanel();
        const nextInp = document.getElementById('devmod-card-search');
        if (nextInp) {
          nextInp.focus();
          if (typeof caret === 'number') nextInp.setSelectionRange(caret, caret);
        }
      }
    });

    document.addEventListener('change', (e) => {
      if (e.target && e.target.id === 'devmod-zero-cost') {
        state.zeroCost = Boolean(e.target.checked);
      }
    });

    document.addEventListener('submit', (e) => {
      if (e.target && e.target.id === 'devmod-auth-form') {
        e.preventDefault();
        const inp = document.getElementById('devmod-passcode-input');
        const raw = inp ? inp.value : '';
        if (hashPasscode(raw) === PASSCODE_HASH) {
          setSessionUnlocked(true);
          state.authModalOpen = false;
          state.authError = '';
          state.open = true;
          notify('開發者模式已解鎖（僅限目前分頁）', 'success');
          renderPanel();
        } else {
          state.authError = '口令錯誤，請重試。';
          renderPanel();
        }
      }
    });

    document.addEventListener('keydown', (e) => {
      const key = String(e.key || '').toLowerCase();
      // Ctrl+Shift+D 或 Cmd+Shift+D：通用開啟/口令解鎖
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && key === 'd') {
        e.preventDefault();
        openAuthOrToggle();
        return;
      }
      // Alt+D：已解鎖（含本機）快速切換面板
      if (e.altKey && !e.ctrlKey && !e.metaKey && key === 'd' && isUnlocked()) {
        e.preventDefault();
        openAuthOrToggle();
        return;
      }
      if (e.key === 'Escape' && state.authModalOpen) {
        state.authModalOpen = false;
        state.authError = '';
        renderPanel();
      }
    });
  }

  Sanguo.DevMod = Object.freeze({
    isLocalEnv,
    isUnlocked,
    isAuthorized,
    hashPasscode,
    syncUI: renderPanel
  });

  bindGlobalListeners();
  renderPanel();
})(window);
