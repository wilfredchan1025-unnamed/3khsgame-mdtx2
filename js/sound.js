/* ============================================================================
 * 《紙上兵鋒》— 原創分層五聲音階配樂與多層次戰場音效引擎（純 Web Audio API）
 *
 * 1. 零外部音檔依賴，所有配樂與音效皆於瀏覽器即時合成：
 *    - 動態四層五聲音階 BGM（D 羽調式：D, F, G, A, C）
 *      1) 風墨氛圍底噪與五度低鳴
 *      2) 古箏撥弦旋律層（雙振盪器＋濾波包絡＋立體聲延遲回聲）
 *      3) 青銅編鐘泛音點綴層（FM 鐘聲合成）
 *      4) 戰鼓與竹簡律動層（隨 LOBBY / PREP / BATTLE / TENSE 自動切換張力）
 *    - 多層次紙墨與戰場 SFX（懸停、竹簡點擊、朱砂落印、抽牌翻紙、落陣、施計、刀鋒、破甲、斬將、凱旋）
 * 2. 完整向後相容 window.Sanguo.Sound 既有介面與無頭環境安全保護
 * ============================================================================ */
(function (global) {
  'use strict';

  const AUDIO_STORAGE_KEY = 'zsb_audio_v1';

  const DEFAULT_SETTINGS = {
    masterVolume: 0.78,
    bgmVolume: 0.55,
    sfxVolume: 0.85,
    muted: false
  };

  function clamp01(v, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(1, n));
  }

  function loadStoredAudio() {
    try {
      const raw = global.localStorage ? global.localStorage.getItem(AUDIO_STORAGE_KEY) : null;
      if (!raw) return Object.assign({}, DEFAULT_SETTINGS);
      const parsed = JSON.parse(raw);
      return {
        masterVolume: clamp01(parsed.masterVolume, DEFAULT_SETTINGS.masterVolume),
        bgmVolume: clamp01(parsed.bgmVolume, DEFAULT_SETTINGS.bgmVolume),
        sfxVolume: clamp01(parsed.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
        muted: Boolean(parsed.muted)
      };
    } catch (_) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function saveStoredAudio(cfg) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(cfg));
      }
    } catch (_) {}
  }

  // D 羽調式五聲音階（Hz）：D3, F3, G3, A3, C4, D4, F4, G4, A4, C5, D5, F5, A5
  const PENTA = {
    D3: 146.83, F3: 174.61, G3: 196.00, A3: 220.00, C4: 261.63,
    D4: 293.66, F4: 349.23, G4: 392.00, A4: 440.00, C5: 523.25,
    D5: 587.33, F5: 698.46, G5: 783.99, A5: 880.00
  };

  const SCENE_CONFIG = {
    LOBBY: {
      tempoMs: 440,
      bgmGain: 0.42,
      droneFreq: PENTA.D3 * 0.5,
      droneGain: 0.055,
      windGain: 0.022,
      drumMode: 'NONE',
      bellProb: 0.25,
      pluckProb: 0.48,
      phrases: [
        ['D4', null, 'A4', null, 'G4', 'F4', 'D4', null, 'C4', null, 'D4', null, null, 'F4', 'A4', null],
        ['A4', null, 'C5', null, 'D5', null, 'A4', null, 'G4', null, 'F4', 'D4', 'A3', null, null, null]
      ]
    },
    PREP: {
      tempoMs: 365,
      bgmGain: 0.46,
      droneFreq: PENTA.D3 * 0.5,
      droneGain: 0.06,
      windGain: 0.018,
      drumMode: 'WOOD',
      bellProb: 0.22,
      pluckProb: 0.58,
      phrases: [
        ['D4', 'F4', 'A4', null, 'G4', null, 'F4', 'D4', 'C4', 'D4', 'F4', null, 'A4', null, 'G4', null],
        ['D5', null, 'C5', 'A4', 'G4', 'F4', 'D4', null, 'F4', 'G4', 'A4', null, 'D4', null, null, null]
      ]
    },
    BATTLE: {
      tempoMs: 310,
      bgmGain: 0.52,
      droneFreq: PENTA.D3 * 0.5,
      droneGain: 0.07,
      windGain: 0.016,
      drumMode: 'WAR',
      bellProb: 0.28,
      pluckProb: 0.70,
      phrases: [
        ['D4', null, 'A4', 'G4', 'F4', 'D4', 'F4', 'G4', 'A4', null, 'C5', 'A4', 'G4', 'F4', 'D4', null],
        ['D5', 'C5', 'A4', null, 'F4', 'G4', 'A4', 'C5', 'D5', null, 'A4', 'G4', 'F4', 'D4', 'C4', 'D4']
      ]
    },
    TENSE: {
      tempoMs: 255,
      bgmGain: 0.58,
      droneFreq: PENTA.D3 * 0.5,
      droneGain: 0.085,
      windGain: 0.025,
      drumMode: 'URGENT',
      bellProb: 0.36,
      pluckProb: 0.82,
      phrases: [
        ['D4', 'F4', 'A4', 'D5', 'C5', 'A4', 'G4', 'F4', 'D4', 'A4', 'C5', 'D5', 'F5', 'D5', 'C5', 'A4'],
        ['A4', 'G4', 'F4', 'D4', 'C4', 'D4', 'F4', 'A4', 'D5', null, 'C5', 'A4', 'G4', 'F4', 'D4', null]
      ]
    }
  };

  const initialCfg = loadStoredAudio();

  const Sound = {
    ctx: null,
    masterGain: null,
    bgmGain: null,
    sfxGain: null,
    echoIn: null,
    noiseBuffer: null,

    _muted: initialCfg.muted,
    _masterVolume: initialCfg.masterVolume,
    _bgmVolume: initialCfg.bgmVolume,
    _sfxVolume: initialCfg.sfxVolume,

    _unlocked: false,
    _scene: 'LOBBY',
    _bgmTimer: null,
    _stepIdx: 0,
    _phraseIdx: 0,
    _droneNodes: null,
    _lastHoverAt: 0,

    get muted() {
      return this._muted;
    },
    set muted(val) {
      this._muted = Boolean(val);
      this._persist();
      this._syncGains();
      if (this._muted) this._stopBgmLoop();
      else if (this._unlocked) this._startBgmLoop();
    },

    getAudioSettings() {
      return {
        masterVolume: this._masterVolume,
        bgmVolume: this._bgmVolume,
        sfxVolume: this._sfxVolume,
        muted: this._muted
      };
    },

    setAudioSettings(partial) {
      if (!partial || typeof partial !== 'object') return this.getAudioSettings();
      if ('masterVolume' in partial) this._masterVolume = clamp01(partial.masterVolume, this._masterVolume);
      if ('bgmVolume' in partial) this._bgmVolume = clamp01(partial.bgmVolume, this._bgmVolume);
      if ('sfxVolume' in partial) this._sfxVolume = clamp01(partial.sfxVolume, this._sfxVolume);
      if ('muted' in partial) this._muted = Boolean(partial.muted);
      this._persist();
      this._syncGains();
      if (this._muted || this._bgmVolume <= 0.001 || this._masterVolume <= 0.001) {
        this._stopBgmLoop();
      } else if (this._unlocked) {
        this._startBgmLoop();
      }
      return this.getAudioSettings();
    },

    _persist() {
      saveStoredAudio({
        masterVolume: this._masterVolume,
        bgmVolume: this._bgmVolume,
        sfxVolume: this._sfxVolume,
        muted: this._muted
      });
    },

    _ensureGraph() {
      if (this.ctx) return this.ctx;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        const bgm = ctx.createGain();
        const sfx = ctx.createGain();

        // 簡易立體聲古風堂音回聲匯流排（僅供 BGM 與特定法術共鳴）
        const echoIn = ctx.createGain();
        const delayL = ctx.createDelay(0.6);
        const fbL = ctx.createGain();
        const echoFilter = ctx.createBiquadFilter();
        delayL.delayTime.value = 0.24;
        fbL.gain.value = 0.28;
        echoFilter.type = 'lowpass';
        echoFilter.frequency.value = 2100;

        echoIn.connect(delayL);
        delayL.connect(echoFilter);
        echoFilter.connect(fbL);
        fbL.connect(delayL);
        echoFilter.connect(bgm);

        bgm.connect(master);
        sfx.connect(master);
        master.connect(ctx.destination);

        this.ctx = ctx;
        this.masterGain = master;
        this.bgmGain = bgm;
        this.sfxGain = sfx;
        this.echoIn = echoIn;
        this._buildNoiseBuffer(ctx);
        this._syncGains();
        return ctx;
      } catch (_) {
        return null;
      }
    },

    _buildNoiseBuffer(ctx) {
      try {
        const len = Math.floor(ctx.sampleRate * 1.5);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let b0 = 0; let b1 = 0; let b2 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.96300 * b1 + white * 0.2965164;
          b2 = 0.57000 * b2 + white * 1.0526913;
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
        }
        this.noiseBuffer = buf;
      } catch (_) {
        this.noiseBuffer = null;
      }
    },

    _syncGains() {
      if (!this.ctx || !this.masterGain || !this.bgmGain || !this.sfxGain) return;
      const now = this.ctx.currentTime;
      const m = this._muted ? 0 : this._masterVolume;
      const cfg = SCENE_CONFIG[this._scene] || SCENE_CONFIG.LOBBY;
      const bgmTarget = this._muted ? 0 : (this._bgmVolume * (cfg.bgmGain || 0.45));
      const sfxTarget = this._muted ? 0 : this._sfxVolume;
      try {
        this.masterGain.gain.setTargetAtTime(m, now, 0.04);
        this.bgmGain.gain.setTargetAtTime(bgmTarget, now, 0.25);
        this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.03);
        if (this._droneNodes && this._droneNodes.gain) {
          const dVal = (this._scene === 'SILENT' || this._scene === 'VICTORY' || this._scene === 'DEFEAT')
            ? 0
            : (cfg.droneGain || 0.05);
          this._droneNodes.gain.gain.setTargetAtTime(dVal, now, 0.45);
        }
        if (this._droneNodes && this._droneNodes.windGain) {
          const wVal = (this._scene === 'SILENT' || this._scene === 'VICTORY' || this._scene === 'DEFEAT')
            ? 0
            : (cfg.windGain || 0.02);
          this._droneNodes.windGain.gain.setTargetAtTime(wVal, now, 0.45);
        }
      } catch (_) {}
    },

    ensure() {
      if (this._muted) return null;
      const ctx = this._ensureGraph();
      if (!ctx) return null;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    },

    unlock() {
      this._unlocked = true;
      const ctx = this._ensureGraph();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          this._syncGains();
          if (!this._muted && this._bgmVolume > 0.001) this._startBgmLoop();
        }).catch(() => {});
      } else {
        this._syncGains();
        if (!this._muted && this._bgmVolume > 0.001) this._startBgmLoop();
      }
    },

    setScene(sceneName) {
      const next = sceneName || 'LOBBY';
      if (this._scene === next) return;
      this._scene = next;
      this._stepIdx = 0;
      this._syncGains();
      if (this._unlocked && !this._muted) {
        if (next === 'SILENT' || next === 'VICTORY' || next === 'DEFEAT') {
          this._stopBgmLoop();
        } else {
          this._startBgmLoop(true);
        }
      }
    },

    _ensureDroneLayer() {
      if (!this.ctx || !this.bgmGain || this._droneNodes) return;
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(PENTA.D3 * 0.5, now);
        osc2.frequency.setValueAtTime(PENTA.A3 * 0.5, now);
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        gain.gain.setValueAtTime(0.0001, now);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(this.bgmGain);
        osc1.start(now);
        osc2.start(now);

        let windSrc = null;
        let windGain = null;
        if (this.noiseBuffer) {
          windSrc = ctx.createBufferSource();
          windSrc.buffer = this.noiseBuffer;
          windSrc.loop = true;
          const windFilter = ctx.createBiquadFilter();
          windFilter.type = 'bandpass';
          windFilter.frequency.value = 420;
          windFilter.Q.value = 1.4;
          windGain = ctx.createGain();
          windGain.gain.setValueAtTime(0.0001, now);
          windSrc.connect(windFilter);
          windFilter.connect(windGain);
          windGain.connect(this.bgmGain);
          windSrc.start(now);
        }

        this._droneNodes = { osc1, osc2, gain, windSrc, windGain };
        this._syncGains();
      } catch (_) {}
    },

    _startBgmLoop(restart = false) {
      if (this._muted || this._bgmVolume <= 0.001 || this._masterVolume <= 0.001) return;
      if (this._scene === 'SILENT' || this._scene === 'VICTORY' || this._scene === 'DEFEAT') return;
      const ctx = this._ensureGraph();
      if (!ctx) return;
      if (ctx.state !== 'running') return;
      this._ensureDroneLayer();

      if (this._bgmTimer && !restart) return;
      this._stopBgmTimerOnly();

      const cfg = SCENE_CONFIG[this._scene] || SCENE_CONFIG.LOBBY;
      const tick = () => {
        if (this._muted || !this.ctx || this.ctx.state !== 'running') return;
        const activeCfg = SCENE_CONFIG[this._scene];
        if (!activeCfg) return;
        this._playBgmStep(activeCfg);
      };
      this._bgmTimer = setInterval(tick, cfg.tempoMs);
    },

    _stopBgmTimerOnly() {
      if (this._bgmTimer) {
        clearInterval(this._bgmTimer);
        this._bgmTimer = null;
      }
    },

    _stopBgmLoop() {
      this._stopBgmTimerOnly();
      if (this._droneNodes && this.ctx) {
        const now = this.ctx.currentTime;
        try {
          if (this._droneNodes.gain) this._droneNodes.gain.gain.setTargetAtTime(0.0001, now, 0.2);
          if (this._droneNodes.windGain) this._droneNodes.windGain.gain.setTargetAtTime(0.0001, now, 0.2);
        } catch (_) {}
      }
    },

    _playGuzhengPluck(freq, dur = 1.15, vol = 0.14, delay = 0, toEcho = true) {
      const ctx = this.ctx;
      if (!ctx || !this.bgmGain) return;
      try {
        const now = ctx.currentTime + delay;
        const oscMain = ctx.createOscillator();
        const oscHarm = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        oscMain.type = 'triangle';
        oscMain.frequency.setValueAtTime(freq, now);
        oscHarm.type = 'sine';
        oscHarm.frequency.setValueAtTime(freq * 2, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(5200, freq * 6), now);
        filter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.4), now + dur * 0.7);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        const harmGain = ctx.createGain();
        harmGain.gain.value = 0.28;

        oscMain.connect(filter);
        oscHarm.connect(harmGain);
        harmGain.connect(filter);
        filter.connect(gain);
        gain.connect(this.bgmGain);
        if (toEcho && this.echoIn) {
          const send = ctx.createGain();
          send.gain.value = 0.35;
          gain.connect(send);
          send.connect(this.echoIn);
        }

        oscMain.start(now);
        oscHarm.start(now);
        oscMain.stop(now + dur + 0.05);
        oscHarm.stop(now + dur + 0.05);
      } catch (_) {}
    },

    _playBronzeBell(freq, dur = 1.6, vol = 0.08, delay = 0) {
      const ctx = this.ctx;
      if (!ctx || !this.bgmGain) return;
      try {
        const now = ctx.currentTime + delay;
        const carrier = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        const gain = ctx.createGain();

        carrier.type = 'sine';
        carrier.frequency.setValueAtTime(freq, now);
        mod.type = 'sine';
        mod.frequency.setValueAtTime(freq * 2.41, now);
        modGain.gain.setValueAtTime(freq * 0.75, now);
        modGain.gain.exponentialRampToValueAtTime(1, now + dur * 0.5);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        mod.connect(modGain);
        modGain.connect(carrier.frequency);
        carrier.connect(gain);
        gain.connect(this.bgmGain);
        if (this.echoIn) {
          const send = ctx.createGain();
          send.gain.value = 0.45;
          gain.connect(send);
          send.connect(this.echoIn);
        }

        carrier.start(now);
        mod.start(now);
        carrier.stop(now + dur + 0.05);
        mod.stop(now + dur + 0.05);
      } catch (_) {}
    },

    _playWarDrum(accent = false, isWood = false) {
      const ctx = this.ctx;
      if (!ctx || !this.bgmGain) return;
      try {
        const now = ctx.currentTime;
        if (isWood) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(accent ? 740 : 590, now);
          osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(accent ? 0.075 : 0.045, now + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
          osc.connect(g);
          g.connect(this.bgmGain);
          osc.start(now);
          osc.stop(now + 0.1);
          return;
        }
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(accent ? 122 : 92, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(accent ? 0.22 : 0.13, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.3);
      } catch (_) {}
    },

    _playBgmStep(cfg) {
      const step = this._stepIdx % 16;
      if (step === 0) this._phraseIdx = (this._phraseIdx + 1) % cfg.phrases.length;
      const phrase = cfg.phrases[this._phraseIdx] || cfg.phrases[0];
      const noteName = phrase[step];

      if (noteName && PENTA[noteName] && Math.random() < (cfg.pluckProb || 0.7)) {
        const vel = (step % 4 === 0) ? 0.15 : 0.105;
        this._playGuzhengPluck(PENTA[noteName], step % 4 === 0 ? 1.35 : 0.95, vel);
      }

      // 編鐘重拍點綴
      if ((step === 0 || step === 8) && Math.random() < (cfg.bellProb || 0.25)) {
        const bellNote = step === 0 ? PENTA.D4 : PENTA.A4;
        this._playBronzeBell(bellNote, 1.7, 0.065, 0.02);
      }

      // 戰鼓層
      if (cfg.drumMode === 'WOOD') {
        if (step % 4 === 0 || step === 10) this._playWarDrum(step === 0, true);
      } else if (cfg.drumMode === 'WAR') {
        if (step === 0 || step === 8) this._playWarDrum(true, false);
        else if (step === 4 || step === 12 || step === 14) this._playWarDrum(false, false);
      } else if (cfg.drumMode === 'URGENT') {
        if (step % 4 === 0) this._playWarDrum(true, false);
        else if (step % 2 === 0 || step === 15) this._playWarDrum(false, false);
      }

      this._stepIdx = (this._stepIdx + 1) % 32;
    },

    // ---- 基礎音色建構器（SFX 匯流排）----
    tone(freq, dur = 0.14, type = 'triangle', gainVal = 0.12, delay = 0, endFreq = null) {
      const ctx = this.ensure();
      if (!ctx || !this.sfxGain) return;
      try {
        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq && endFreq > 20) {
          osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainVal), now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      } catch (_) {}
    },

    noiseBurst(dur = 0.12, filterFreq = 1400, q = 1.0, gainVal = 0.1, delay = 0, filterType = 'bandpass') {
      const ctx = this.ensure();
      if (!ctx || !this.sfxGain || !this.noiseBuffer) return;
      try {
        const now = ctx.currentTime + delay;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(filterFreq, now);
        filter.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainVal, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(filter);
        filter.connect(g);
        g.connect(this.sfxGain);
        src.start(now);
        src.stop(now + dur + 0.03);
      } catch (_) {}
    },

    // ---- 紙墨與介面多層次 SFX ----
    playHover() {
      const nowMs = Date.now();
      if (nowMs - this._lastHoverAt < 65) return;
      this._lastHoverAt = nowMs;
      this.noiseBurst(0.045, 2400, 1.8, 0.032, 0, 'highpass');
    },

    playClick() {
      this.tone(540, 0.048, 'triangle', 0.075, 0, 290);
      this.noiseBurst(0.03, 1800, 1.4, 0.04, 0);
    },

    playBack() {
      this.tone(360, 0.08, 'triangle', 0.08, 0, 190);
      this.noiseBurst(0.06, 900, 1.0, 0.045, 0.01);
    },

    playStamp() {
      // 朱砂大印厚重落印：紙張震動 + 低沉印泥敲擊 + 古銅回韻
      this.tone(135, 0.18, 'sine', 0.22, 0, 46);
      this.tone(220, 0.11, 'triangle', 0.11, 0, 92);
      this.noiseBurst(0.09, 620, 0.9, 0.14, 0, 'lowpass');
    },

    playPause() {
      this.tone(587.33, 0.18, 'sine', 0.09, 0);
      this.tone(440, 0.22, 'triangle', 0.07, 0.06);
    },

    playCardSelect() {
      this.noiseBurst(0.075, 2100, 1.3, 0.06, 0);
      this.tone(440, 0.07, 'sine', 0.07, 0.01, 587.33);
    },

    playDraw() {
      this.noiseBurst(0.09, 2600, 1.1, 0.07, 0, 'bandpass');
      this.tone(392, 0.08, 'triangle', 0.06, 0.02, 523.25);
    },

    // ---- 戰場操作與打擊分層 SFX ----
    playDeploy() {
      // 木刻落陣：低音鼓底 + 棋子敲擊 + 銅邊共鳴
      this.tone(140, 0.16, 'sine', 0.2, 0, 58);
      this.tone(293.66, 0.14, 'triangle', 0.12, 0.02);
      this.tone(440, 0.18, 'sine', 0.08, 0.06);
      this.noiseBurst(0.07, 900, 1.1, 0.1, 0);
    },

    playTactic() {
      // 錦囊施計：翻紙疾風 + 五聲上揚撥弦 + 編鐘餘韻
      this.noiseBurst(0.14, 2400, 0.9, 0.08, 0);
      this.tone(PENTA.D4, 0.16, 'triangle', 0.11, 0.02);
      this.tone(PENTA.A4, 0.18, 'sine', 0.1, 0.07);
      this.tone(PENTA.D5, 0.26, 'sine', 0.11, 0.12);
    },

    playAttack() {
      // 兵鋒交擊：刀鋒破風 + 金鐵交鳴 + 戰場悶擊
      this.noiseBurst(0.11, 3200, 1.2, 0.13, 0, 'highpass');
      this.tone(240, 0.09, 'sawtooth', 0.13, 0.01, 88);
      this.tone(110, 0.16, 'sine', 0.2, 0.03, 44);
      this.tone(1180, 0.08, 'triangle', 0.06, 0.02, 620);
    },

    playShield() {
      // 護甲格擋：青銅厚盾 + 金石清響
      this.tone(330, 0.12, 'triangle', 0.12, 0, 260);
      this.tone(784, 0.15, 'sine', 0.09, 0.02);
      this.noiseBurst(0.06, 1500, 2.0, 0.07, 0);
    },

    playKill() {
      // 斬將擊破：重擊斷音 + 戰鼓鳴金
      this.noiseBurst(0.14, 1400, 0.9, 0.14, 0);
      this.tone(180, 0.18, 'sawtooth', 0.14, 0, 52);
      this.tone(PENTA.D4, 0.16, 'triangle', 0.12, 0.04);
      this.tone(PENTA.A4, 0.22, 'sine', 0.11, 0.10);
      this.tone(PENTA.D5, 0.28, 'triangle', 0.1, 0.16);
    },

    playTurn() {
      // 回合輪轉：竹簡展開 + 低鳴鼓韻
      this.noiseBurst(0.08, 1700, 1.2, 0.06, 0);
      this.tone(PENTA.D4, 0.15, 'sine', 0.11, 0.01);
      this.tone(PENTA.A4, 0.22, 'triangle', 0.09, 0.08);
    },

    playError() {
      this.tone(175, 0.1, 'sawtooth', 0.08, 0, 130);
      this.tone(145, 0.12, 'triangle', 0.07, 0.05, 110);
    },

    playEmote(isTaunt = false) {
      if (isTaunt) {
        this.tone(440, 0.09, 'triangle', 0.085);
        this.tone(349.23, 0.09, 'triangle', 0.075, 0.06);
        this.tone(523.25, 0.14, 'sine', 0.085, 0.12);
      } else {
        this.tone(587.33, 0.1, 'sine', 0.075);
        this.tone(880, 0.15, 'triangle', 0.075, 0.06);
      }
    },

    playVictory() {
      // 凱旋定音：重印鼓鳴＋五聲音階上行琶音＋清亮編鐘
      this.tone(98, 0.35, 'sine', 0.22, 0, 42);
      [PENTA.D4, PENTA.F4, PENTA.A4, PENTA.C5, PENTA.D5, PENTA.A5].forEach((f, i) => {
        this.tone(f, 0.42, i % 2 === 0 ? 'triangle' : 'sine', 0.12, 0.06 + i * 0.085);
      });
    },

    playDefeat() {
      // 惜敗餘韻：低沉銅鑼與五聲下行
      this.tone(88, 0.45, 'sine', 0.2, 0, 38);
      [PENTA.A4, PENTA.G4, PENTA.F4, PENTA.D4, PENTA.A3].forEach((f, i) => {
        this.tone(f, 0.38, 'triangle', 0.095, 0.08 + i * 0.12);
      });
    },

    playStampSeal() {
      // 硃砂落印：沉厚印泥重擊 + 木刻案幾回響 + 輕微金石餘韻
      this.tone(115, 0.16, 'sine', 0.24, 0, 42);
      this.tone(310, 0.07, 'triangle', 0.12, 0.006, 150);
      this.noiseBurst(0.06, 1450, 1.4, 0.11, 0, 'bandpass');
      this.tone(PENTA.D5, 0.26, 'sine', 0.07, 0.03);
      this.tone(PENTA.A5, 0.3, 'triangle', 0.05, 0.07);
    },

    playSfx(sfxName, ...args) {
      if (!sfxName) return;
      const map = {
        stamp_seal: 'playStampSeal',
        deploy: 'playDeploy',
        tactic: 'playTactic',
        attack: 'playAttack',
        shield: 'playShield',
        kill: 'playKill',
        turn: 'playTurn',
        error: 'playError',
        victory: 'playVictory',
        defeat: 'playDefeat'
      };
      const fnName = map[sfxName] || sfxName;
      if (typeof this[fnName] === 'function') {
        this[fnName](...args);
      }
    }
  };

  // 全域首次使用者操作自動解鎖 Web Audio（不阻斷無頭環境）
  if (typeof global.addEventListener === 'function') {
    const unlockOnce = () => {
      Sound.unlock();
      global.removeEventListener('pointerdown', unlockOnce, true);
      global.removeEventListener('keydown', unlockOnce, true);
    };
    global.addEventListener('pointerdown', unlockOnce, { capture: true, passive: true });
    global.addEventListener('keydown', unlockOnce, { capture: true, passive: true });
  }

  global.Sanguo = global.Sanguo || {};
  global.Sanguo.Sound = Sound;
  global.Sanguo.playSfx = (sfxName, ...args) => Sound.playSfx(sfxName, ...args);
})(window);
