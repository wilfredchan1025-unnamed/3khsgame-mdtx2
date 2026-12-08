/* ============================================================================
 * 《紙上兵鋒》— PixelFX 水墨木刻版畫戰鬥視覺特效系統
 *
 * 架構設計：
 *  1. 雙層獨立透明畫布（bg = null）：
 *     - #vfx-layer-ink（墨色與煙塵層）：宣紙主題啟用 mix-blend-mode: multiply
 *     - #vfx-layer-accent（朱砂火攻與泥金錦囊層）：維持 mix-blend-mode: normal
 *  2. 參數與色盤統一由 window.Sanguo.VFX_CONFIG 提供，宣紙模式下強制低 lightK 並禁用純白
 *  3. 邏輯解析度下限 128×128 / 160×160（大特效保留完整畫幅不裁切）
 *  4. 單軸方向性 easeOutExpo 震動（鎖定 .battle-ink-bg）+ 65–85ms 受擊頓幀（Hit-Stop）＋ 1 幀木刻拓印濾鏡
 *  5. 輕量前端視覺輸入鎖（含最大安全上限與 clear() 自動釋放）
 * ============================================================================ */
(function () {
  'use strict';

  window.Sanguo = window.Sanguo || {};

  const FALLBACK_CFG = {
    CANVAS: { minLogicalSize: 128, largeLogicalSize: 160, defaultScale: 1.0, maxDpr: 2 },
    EFFECT_MAP: {
      slash: 'melee/sword-slash',
      thrust: 'melee/thrust',
      doubleSlash: 'melee/double-slash',
      critHit: 'impacts/crit-hit',
      hitSpark: 'impacts/hit-spark',
      deployLanding: 'impacts/heavy-landing',
      bluntHit: 'impacts/blunt-hit',
      shieldBlock: 'impacts/shield-block',
      parry: 'impacts/parry',
      shieldBreak: 'ice/ice-shatter',
      fireRing: 'fire/fire-ring',
      fireFlame: 'fire/flame-pillar',
      fireExplosion: 'explosions/small-explosion',
      smokePuff: 'spawn/poof',
      smokeCloud: 'explosions/smoke-bomb',
      dustBurst: 'impacts/blunt-hit',
      inkSplash: 'explosions/implosion',
      tacticSigil: 'shadow/hex-sigil',
      tacticCircle: 'arcane/magic-circle-cast',
      tacticBurst: 'arcane/mana-burst',
      tacticRing: 'holy/smite',
      heal: 'holy/heal-aoe',
      buff: 'pickups/collect-burst',
      death: 'spawn/poof',
      poison: 'nature/acid-splash'
    },
    VISUAL_CENTERS: {},
    THEMES: { light: {}, dark: {} },
    SHAKE: {
      normal: { amplitude: 4, crossJitter: 1, durationMs: 130 },
      heavy: { amplitude: 6.5, crossJitter: 1, durationMs: 145 },
      crit: { amplitude: 8, crossJitter: 1, durationMs: 160 },
      oscillations: 2.25
    },
    HITSTOP: { normalMs: 65, heavyMs: 85, stampFallbackMs: 28 },
    QUEUE: { attackLockMs: 180, heavyLockMs: 230, fireLockMs: 210, tacticLockMs: 185, maxLockCeilingMs: 450 }
  };

  function getCfg() {
    return window.Sanguo.VFX_CONFIG || FALLBACK_CFG;
  }

  let inkCanvas = null;
  let inkCtx = null;
  let accentCanvas = null;
  let accentCtx = null;
  let rafId = null;
  let lastTs = 0;
  let seedCounter = 101;
  let activeEffects = [];
  let projectiles = [];
  let pendingTimers = [];
  let shakeState = null;
  let hitStopState = null;
  let inputLockUntil = 0;
  let inputLockTimer = null;
  const bufferPool = Object.create(null);

  function isLightTheme() {
    if (document.body && document.body.classList.contains('theme-light')) return true;
    return Boolean(document.documentElement && document.documentElement.dataset.theme === 'light');
  }

  function prefersReducedMotion() {
    if (document.body && document.body.classList.contains('a11y-reduced-motion')) return true;
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function themePreset(key) {
    const cfg = getCfg();
    const bucket = isLightTheme() ? cfg.THEMES.light : cfg.THEMES.dark;
    return (bucket && bucket[key]) || (cfg.THEMES.light && cfg.THEMES.light[key]) || null;
  }

  function resolveEffectId(keyOrId) {
    const map = getCfg().EFFECT_MAP || {};
    return map[keyOrId] || keyOrId;
  }

  function ensureCanvasPair() {
    const legacy = document.getElementById('vfx-layer');
    if (legacy && legacy.parentNode) legacy.parentNode.removeChild(legacy);

    if (!inkCanvas || !inkCanvas.isConnected) {
      inkCanvas = document.getElementById('vfx-layer-ink');
      if (!inkCanvas) {
        inkCanvas = document.createElement('canvas');
        inkCanvas.id = 'vfx-layer-ink';
        inkCanvas.className = 'vfx-canvas-layer vfx-canvas-ink';
        document.body.appendChild(inkCanvas);
      }
      inkCtx = inkCanvas.getContext('2d');
    }

    if (!accentCanvas || !accentCanvas.isConnected) {
      accentCanvas = document.getElementById('vfx-layer-accent');
      if (!accentCanvas) {
        accentCanvas = document.createElement('canvas');
        accentCanvas.id = 'vfx-layer-accent';
        accentCanvas.className = 'vfx-canvas-layer vfx-canvas-accent';
        document.body.appendChild(accentCanvas);
      }
      accentCtx = accentCanvas.getContext('2d');
    }

    if (!inkCtx || !accentCtx) return false;
    resizeCanvases();
    return true;
  }

  function resizeSingleCanvas(cv, context, dpr, pw, ph) {
    if (!cv || !context) return;
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.imageSmoothingEnabled = false;
  }

  function resizeCanvases() {
    if (!inkCanvas && !accentCanvas) return;
    const maxDpr = (getCfg().CANVAS && getCfg().CANVAS.maxDpr) || 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    resizeSingleCanvas(inkCanvas, inkCtx, dpr, pw, ph);
    resizeSingleCanvas(accentCanvas, accentCtx, dpr, pw, ph);
  }

  function acquireBuffer(w, h) {
    const PFX = window.PixelFX;
    const key = w + 'x' + h;
    const bucket = bufferPool[key];
    if (bucket && bucket.length > 0) {
      const entry = bucket.pop();
      entry.out.fill(0);
      PFX.clearFrame(entry.frame);
      return entry;
    }
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    const imgData = octx.createImageData(w, h);
    return {
      key,
      w,
      h,
      canvas: off,
      ctx: octx,
      imgData,
      out: imgData.data,
      frame: PFX.createFrame(w, h, 0, 0)
    };
  }

  function releaseBuffer(entry) {
    if (!entry) return;
    if (!bufferPool[entry.key]) bufferPool[entry.key] = [];
    if (bufferPool[entry.key].length < 20) {
      bufferPool[entry.key].push(entry);
    }
  }

  function scheduleLoop() {
    if (rafId != null) return;
    lastTs = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  // ---- Hit-Stop 與木刻拓印閃幀 --------------------------------------------

  function clearWoodblockStamp() {
    if (!hitStopState || hitStopState.stampCleared) return;
    hitStopState.stampCleared = true;
    const el = hitStopState.stampEl;
    if (el && el.classList) {
      el.classList.remove('vfx-woodblock-stamp');
    }
  }

  function endHitStop() {
    if (!hitStopState) return;
    clearWoodblockStamp();
    if (hitStopState.stampRafId != null) {
      cancelAnimationFrame(hitStopState.stampRafId);
    }
    if (hitStopState.stampTimerId != null) {
      clearTimeout(hitStopState.stampTimerId);
    }
    const paused = hitStopState.pausedEls || [];
    for (let i = 0; i < paused.length; i++) {
      const el = paused[i];
      if (el && el.classList) el.classList.remove('vfx-hitstop-paused');
    }
    hitStopState = null;
  }

  function triggerHitStop(opts) {
    const o = opts || {};
    const cfg = getCfg().HITSTOP || FALLBACK_CFG.HITSTOP;
    const durationMs = Math.max(0, Math.min(120, Number(o.durationMs) || cfg.normalMs));
    if (durationMs <= 0) return;

    endHitStop();

    const pausedEls = [];
    if (o.targetEl && o.targetEl.classList) {
      o.targetEl.classList.add('vfx-hitstop-paused');
      pausedEls.push(o.targetEl);
    }
    if (o.attackerEl && o.attackerEl !== o.targetEl && o.attackerEl.classList) {
      o.attackerEl.classList.add('vfx-hitstop-paused');
      pausedEls.push(o.attackerEl);
    }

    let stampEl = null;
    if (o.targetEl && o.targetEl.classList) {
      stampEl = o.targetEl;
      stampEl.classList.add('vfx-woodblock-stamp');
    }

    const state = {
      remainingMs: durationMs,
      pausedEls,
      stampEl,
      stampCleared: false,
      stampRafId: null,
      stampTimerId: null
    };
    hitStopState = state;

    if (stampEl) {
      state.stampRafId = requestAnimationFrame(() => {
        if (hitStopState === state) clearWoodblockStamp();
      });
      state.stampTimerId = setTimeout(() => {
        if (hitStopState === state) clearWoodblockStamp();
      }, cfg.stampFallbackMs || 28);
    }

    scheduleLoop();
  }

  // ---- 單軸方向性螢幕震動（easeOutExpo） ------------------------------------

  function clearShakeTransform() {
    if (!shakeState) return;
    const el = shakeState.targetEl;
    if (el && el.style) {
      el.style.transform = '';
      el.style.willChange = '';
    }
    shakeState = null;
  }

  function resolveDirectionalVector(opts) {
    const o = opts || {};
    if (o.fromEl && o.toEl) {
      const a = getCenter(o.fromEl);
      const b = getCenter(o.toEl);
      if (a && b) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (len > 4) return { ux: dx / len, uy: dy / len };
      }
    }
    if (typeof o.dx === 'number' || typeof o.dy === 'number') {
      const dx = Number(o.dx) || 0;
      const dy = Number(o.dy) || 0;
      const len = Math.hypot(dx, dy);
      if (len > 0.001) return { ux: dx / len, uy: dy / len };
    }
    if (typeof o.attackerOwner === 'number' && typeof o.viewIdx === 'number') {
      return o.attackerOwner === o.viewIdx ? { ux: 0, uy: -1 } : { ux: 0, uy: 1 };
    }
    return { ux: 0, uy: 1 };
  }

  function shakeBoard(intensityOrOpts) {
    if (prefersReducedMotion()) return;
    if (document.body && document.body.classList.contains('a11y-no-shake')) return;
    const o = typeof intensityOrOpts === 'string'
      ? { intensity: intensityOrOpts }
      : (intensityOrOpts || {});
    const targetEl = document.querySelector('.battle-ink-bg') || document.getElementById('app');
    if (!targetEl) return;

    const shakeCfg = getCfg().SHAKE || FALLBACK_CFG.SHAKE;
    const level = o.intensity === 'crit' ? 'crit' : (o.intensity === 'heavy' ? 'heavy' : 'normal');
    const params = shakeCfg[level] || shakeCfg.normal;
    const vec = resolveDirectionalVector(o);
    const primaryIsY = Math.abs(vec.uy) >= Math.abs(vec.ux);
    const primaryDir = primaryIsY ? (vec.uy >= 0 ? 1 : -1) : (vec.ux >= 0 ? 1 : -1);
    const crossSign = (seedCounter % 2 === 0) ? 1 : -1;

    clearShakeTransform();
    targetEl.style.willChange = 'transform';

    shakeState = {
      targetEl,
      elapsedMs: 0,
      durationMs: Math.max(120, Math.min(160, Number(params.durationMs) || 140)),
      amplitude: Math.min(8, Math.max(2, Number(params.amplitude) || 4)),
      crossJitter: Math.min(1, Math.max(0, Number(params.crossJitter) || 1)),
      oscillations: shakeCfg.oscillations || 2.25,
      primaryIsY,
      primaryDir,
      crossSign
    };

    scheduleLoop();
  }

  function updateShake(dtMs) {
    if (!shakeState) return;
    const s = shakeState;
    if (!s.targetEl || !s.targetEl.isConnected) {
      shakeState = null;
      return;
    }

    s.elapsedMs += dtMs;
    const p = Math.min(1, s.elapsedMs / s.durationMs);
    if (p >= 1) {
      clearShakeTransform();
      return;
    }

    // easeOutExpo 快速指數衰減（首幀衝擊最大，120–160ms 內迅速收斂）
    const decay = Math.pow(2, -10 * p);
    const primaryWave = Math.cos(p * Math.PI * 2 * s.oscillations);
    const crossWave = Math.sin(p * Math.PI * 3);

    const mainOffset = s.primaryDir * s.amplitude * decay * primaryWave;
    const crossOffset = s.crossSign * s.crossJitter * decay * crossWave;

    const tx = s.primaryIsY ? crossOffset : mainOffset;
    const ty = s.primaryIsY ? mainOffset : crossOffset;
    s.targetEl.style.transform = 'translate3d(' + tx.toFixed(2) + 'px, ' + ty.toFixed(2) + 'px, 0)';
  }

  // ---- 結算前端視覺鎖 -------------------------------------------------------

  function releaseInputLock() {
    inputLockUntil = 0;
    if (inputLockTimer != null) {
      clearTimeout(inputLockTimer);
      inputLockTimer = null;
    }
  }

  function lockInput(durationMs) {
    const queueCfg = getCfg().QUEUE || FALLBACK_CFG.QUEUE;
    const ceiling = queueCfg.maxLockCeilingMs || 450;
    const speedScale = (document.body && document.body.dataset.animSpeed === 'fast') ? 0.55 : (prefersReducedMotion() ? 0.1 : 1);
    const ms = Math.max(0, Math.min(ceiling, Math.round((Number(durationMs) || 0) * speedScale)));
    if (ms <= 0) return;

    const now = performance.now();
    const nextUntil = Math.min(now + ceiling, Math.max(inputLockUntil, now + ms));
    inputLockUntil = nextUntil;

    if (inputLockTimer != null) clearTimeout(inputLockTimer);
    inputLockTimer = setTimeout(() => {
      inputLockTimer = null;
      if (performance.now() >= inputLockUntil) {
        inputLockUntil = 0;
      }
    }, Math.max(10, Math.ceil(nextUntil - now) + 8));
  }

  function isInputLocked() {
    if (inputLockUntil <= 0) return false;
    if (performance.now() >= inputLockUntil) {
      releaseInputLock();
      return false;
    }
    return true;
  }

  function getLockRemainingMs() {
    if (!isInputLocked()) return 0;
    return Math.max(0, Math.ceil(inputLockUntil - performance.now()));
  }

  function enqueueResolution(steps) {
    if (!Array.isArray(steps) || steps.length === 0) return;
    let accum = 0;
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (!step || typeof step.run !== 'function') continue;
      accum += Math.max(0, Number(step.delayMs) || 0);
      if (accum === 0) {
        step.run();
      } else {
        const id = setTimeout(() => step.run(), accum);
        pendingTimers.push(id);
      }
    }
  }

  // ---- 主渲染迴圈 -----------------------------------------------------------

  function tick(ts) {
    rafId = null;
    if (!ensureCanvasPair()) return;

    const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    const dtMs = rawDt * 1000;
    lastTs = ts;

    resizeCanvases();
    inkCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    accentCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    inkCtx.imageSmoothingEnabled = false;
    accentCtx.imageSmoothingEnabled = false;

    const hitStopActive = Boolean(hitStopState && hitStopState.remainingMs > 0);
    if (hitStopState) {
      hitStopState.remainingMs -= dtMs;
      if (hitStopState.remainingMs <= 0) {
        endHitStop();
      }
    }

    updateShake(dtMs);

    const PFX = window.PixelFX;

    // 1. 更新並繪製 PixelFX 實例（依層級寫入 ink / accent 透明畫布）
    const nextEffects = [];
    for (let i = 0; i < activeEffects.length; i++) {
      const inst = activeEffects[i];
      if (inst.delayMs > 0) {
        inst.delayMs -= dtMs;
        nextEffects.push(inst);
        continue;
      }

      const frozenByHitStop = hitStopActive && inst.affectedByHitStop && inst.fx.t >= inst.hitStopTriggerT;

      if (!frozenByHitStop) {
        if (inst.freezeRemainingMs > 0) {
          inst.freezeRemainingMs -= dtMs;
        } else {
          inst.fx.update(rawDt * inst.speed);
          if (inst.freezeMs > 0 && !inst.frozenDone && inst.fx.t >= 0.05) {
            inst.frozenDone = true;
            inst.freezeRemainingMs = inst.freezeMs;
          }
        }
      }

      if (inst.fx.done()) {
        releaseBuffer(inst.buf);
        continue;
      }

      const buf = inst.buf;
      PFX.clearFrame(buf.frame);
      inst.fx.draw(buf.frame);
      buf.out.fill(0);
      // 背景參數強制為 null，輸出純透明背景並只套用一次 lightK
      PFX.composite(buf.frame, buf.out, null, inst.lightK);
      buf.ctx.putImageData(buf.imgData, 0, 0);

      const drawW = Math.round(inst.w * inst.scale);
      const drawH = Math.round(inst.h * inst.scale);
      const drawX = Math.round(inst.x - inst.drawCx * inst.scale);
      const drawY = Math.round(inst.y - inst.drawCy * inst.scale);
      const targetCtx = inst.layer === 'ink' ? inkCtx : accentCtx;

      targetCtx.save();
      targetCtx.imageSmoothingEnabled = false;
      targetCtx.drawImage(buf.canvas, drawX, drawY, drawW, drawH);
      targetCtx.restore();

      nextEffects.push(inst);
    }
    activeEffects = nextEffects;

    // 2. 更新並繪製火箭／火攻余燼拋射軌跡（繪製於 accent 層）
    const nextProjectiles = [];
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      if (!hitStopActive) {
        pr.elapsed += dtMs;
      }
      if (pr.elapsed < 0) {
        nextProjectiles.push(pr);
        continue;
      }
      const p = Math.min(1, pr.elapsed / pr.duration);
      const inv = 1 - p;
      const x = inv * inv * pr.x0 + 2 * inv * p * pr.cx + p * p * pr.x1;
      const y = inv * inv * pr.y0 + 2 * inv * p * pr.cy + p * p * pr.y1;

      if (!hitStopActive) {
        pr.trail.push({ x, y });
        if (pr.trail.length > 7) pr.trail.shift();
      }

      for (let k = 0; k < pr.trail.length; k++) {
        const pt = pr.trail[k];
        const frac = (k + 1) / pr.trail.length;
        const size = Math.max(2, Math.round(frac * 4)) * 2;
        accentCtx.fillStyle = frac > 0.7 ? pr.coreColor : pr.tailColor;
        accentCtx.globalAlpha = frac * 0.85;
        accentCtx.fillRect(Math.round(pt.x - size / 2), Math.round(pt.y - size / 2), size, size);
      }
      accentCtx.globalAlpha = 1;

      if (p >= 1) {
        if (typeof pr.onArrive === 'function') pr.onArrive();
      } else {
        nextProjectiles.push(pr);
      }
    }
    projectiles = nextProjectiles;

    if (activeEffects.length > 0 || projectiles.length > 0 || shakeState || hitStopState) {
      scheduleLoop();
    }
  }

  function getCenter(el) {
    if (!el || typeof el.getBoundingClientRect !== 'function') return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return null;
    return {
      x: r.left + r.width / 2,
      y: r.top + r.height / 2,
      rect: r
    };
  }

  function triggerElFlash(el, className, ms) {
    if (!el || !el.classList) return;
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
    const id = setTimeout(() => {
      if (el && el.classList) el.classList.remove(className);
    }, ms || 520);
    pendingTimers.push(id);
  }

  function buildFxOptionsFromPreset(preset, extra) {
    const out = {};
    if (preset) {
      if (preset.palette) out.palette = preset.palette;
      if (preset.sparks) out.sparks = preset.sparks;
      if (preset.stone) out.stone = preset.stone;
      if (preset.dust) out.dust = preset.dust;
      if (preset.clod) out.clod = preset.clod;
      if (preset.stars) out.stars = preset.stars;
    }
    if (extra) Object.assign(out, extra);
    return out;
  }

  function spawnPixelFx(effectKeyOrId, x, y, opts) {
    const PFX = window.PixelFX;
    const effectId = resolveEffectId(effectKeyOrId);
    if (!PFX || !PFX.FX || !PFX.FX[effectId]) return null;
    if (!ensureCanvasPair()) return null;

    const cfg = getCfg();
    const o = opts || {};
    const preset = o.presetKey ? themePreset(o.presetKey) : null;
    const mod = PFX.FX[effectId];
    const nativeSize = mod.meta.size || [128, 128];
    const nativeW = nativeSize[0];
    const nativeH = nativeSize[1];
    const origin = mod.meta.origin || [nativeW >> 1, nativeH >> 1];
    const centers = cfg.VISUAL_CENTERS || {};
    const center = centers[effectId] || [nativeW >> 1, nativeH >> 1];

    // 確保邏輯畫布不低於 128×128（或 160×160），同時完整容納大型特效不裁切
    const minLogical = o.logicalSize || (cfg.CANVAS && cfg.CANVAS.minLogicalSize) || 128;
    const w = Math.max(minLogical, nativeW);
    const h = Math.max(minLogical, nativeH);
    const padX = Math.floor((w - nativeW) / 2);
    const padY = Math.floor((h - nativeH) / 2);

    const flip = Boolean(o.flip);
    const localX = (flip ? (nativeW - origin[0]) : origin[0]) + padX;
    const localY = origin[1] + padY;

    const lightK = Math.max(0, o.light != null ? Number(o.light) : (preset && preset.light != null ? Number(preset.light) : 0.1));
    const layer = o.layer || (preset && preset.layer) || 'accent';

    // createFx 的 opts.light 與 composite(..., lightK) 會相乘：
    // 此處將 opts.light 固定為 0（徹底關閉光暈）或 1，僅於 composite() 套用一次精確的 lightK。
    const fxOpts = Object.assign(
      buildFxOptionsFromPreset(preset, o.fxOptions),
      {
        x: localX,
        y: localY,
        flip,
        light: lightK <= 0 ? 0 : 1,
        seed: o.seed != null ? o.seed : (++seedCounter * 17)
      }
    );

    const fx = PFX.createFx(mod, fxOpts);
    const buf = acquireBuffer(w, h);
    const inst = {
      id: effectId,
      fx,
      buf,
      w,
      h,
      x,
      y,
      drawCx: (flip ? (nativeW - center[0]) : center[0]) + padX,
      drawCy: center[1] + padY,
      scale: o.scale != null ? o.scale : ((cfg.CANVAS && cfg.CANVAS.defaultScale) || 1.0),
      speed: o.speed != null ? o.speed : 1,
      delayMs: o.delayMs || 0,
      freezeMs: o.freezeMs || 0,
      freezeRemainingMs: 0,
      frozenDone: false,
      affectedByHitStop: Boolean(o.affectedByHitStop),
      hitStopTriggerT: o.hitStopTriggerT != null ? o.hitStopTriggerT : 0.02,
      lightK,
      layer
    };

    activeEffects.push(inst);
    scheduleLoop();
    return inst;
  }

  function spawnOnElement(effectKeyOrId, targetEl, opts) {
    const pos = getCenter(targetEl);
    const x = pos ? pos.x : window.innerWidth * 0.5;
    const y = pos ? pos.y + ((opts && opts.yRatio != null) ? pos.rect.height * opts.yRatio : 0) : window.innerHeight * 0.45;
    return spawnPixelFx(effectKeyOrId, x, y, opts);
  }

  // ---- 公開 API -------------------------------------------------------------

  function clear() {
    if (rafId != null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    for (let i = 0; i < activeEffects.length; i++) {
      releaseBuffer(activeEffects[i].buf);
    }
    activeEffects = [];
    projectiles = [];
    for (let i = 0; i < pendingTimers.length; i++) {
      clearTimeout(pendingTimers[i]);
    }
    pendingTimers = [];
    clearShakeTransform();
    endHitStop();
    releaseInputLock();
    if (inkCtx && inkCanvas) {
      inkCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
    if (accentCtx && accentCanvas) {
      accentCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
    const calloutHost = document.getElementById('vfx-callout-host');
    if (calloutHost) calloutHost.innerHTML = '';
  }

  function showCallout(text, opts) {
    if (!text) return;
    let host = document.getElementById('vfx-callout-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'vfx-callout-host';
      document.body.appendChild(host);
    }
    const o = opts || {};
    const node = document.createElement('div');
    node.className = 'vfx-callout' + (o.tone ? ' vfx-callout--' + o.tone : '');
    node.textContent = text;
    host.appendChild(node);
    const id = setTimeout(() => {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, o.durationMs || 1450);
    pendingTimers.push(id);
  }

  function triggerDeploy(unitEl) {
    if (!unitEl) return;
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    triggerElFlash(unitEl, 'vfx-deploy-pop', 420);
    spawnOnElement('deployLanding', unitEl, {
      presetKey: 'deploy',
      logicalSize: cfg.minLogicalSize,
      yRatio: 0.24,
      scale: 0.95,
      speed: 1.35
    });
    spawnOnElement('dustBurst', unitEl, {
      presetKey: 'smoke',
      logicalSize: cfg.minLogicalSize,
      yRatio: 0.22,
      scale: 0.85,
      speed: 1.25
    });
  }

  function playSlashSpark(targetEl, opts) {
    const o = opts || {};
    const cfg = getCfg();
    const largeSize = (cfg.CANVAS && cfg.CANVAS.largeLogicalSize) || 160;
    const minSize = (cfg.CANVAS && cfg.CANVAS.minLogicalSize) || 128;
    const hitStopCfg = cfg.HITSTOP || FALLBACK_CFG.HITSTOP;

    const isHero = Boolean(o.isHero);
    const isPierce = Boolean(o.pierce);
    const isLethal = Boolean(o.lethal);
    const isHeavy = Boolean(o.heavy) || isPierce || isHero || isLethal;
    const flip = o.slashDir === 2 || (o.slashDir == null && (seedCounter % 2 === 1));

    triggerElFlash(targetEl, 'vfx-hit-flash', isHeavy ? 420 : 280);
    triggerHitStop({
      durationMs: isHeavy ? hitStopCfg.heavyMs : hitStopCfg.normalMs,
      targetEl,
      attackerEl: o.attackerEl
    });

    if (isHero || isLethal) {
      spawnOnElement('critHit', targetEl, {
        presetKey: 'heroImpact',
        logicalSize: largeSize,
        scale: 1.0,
        speed: 1.15,
        affectedByHitStop: true,
        flip
      });
      spawnOnElement('doubleSlash', targetEl, {
        presetKey: 'pierceSlash',
        logicalSize: largeSize,
        scale: 1.05,
        speed: 1.1,
        delayMs: 20,
        affectedByHitStop: true,
        flip: !flip
      });
      spawnOnElement('dustBurst', targetEl, {
        presetKey: 'smoke',
        logicalSize: minSize,
        scale: 0.95,
        speed: 1.2,
        delayMs: 30
      });
    } else if (isPierce) {
      spawnOnElement('thrust', targetEl, {
        presetKey: 'thrust',
        logicalSize: largeSize,
        scale: 1.0,
        speed: 1.1,
        affectedByHitStop: true,
        flip
      });
      spawnOnElement('doubleSlash', targetEl, {
        presetKey: 'pierceSlash',
        logicalSize: largeSize,
        scale: 1.0,
        speed: 1.1,
        delayMs: 24,
        affectedByHitStop: true,
        flip: !flip
      });
      spawnOnElement('dustBurst', targetEl, {
        presetKey: 'smoke',
        logicalSize: minSize,
        scale: 0.85,
        speed: 1.25,
        delayMs: 36
      });
    } else {
      spawnOnElement('slash', targetEl, {
        presetKey: 'slash',
        logicalSize: largeSize,
        scale: 1.05,
        speed: 1.15,
        affectedByHitStop: true,
        flip
      });
      spawnOnElement('hitSpark', targetEl, {
        presetKey: 'hitSpark',
        logicalSize: minSize,
        scale: 0.9,
        speed: 1.2,
        delayMs: 28,
        affectedByHitStop: true,
        flip
      });
    }
  }

  function playBurn(targetEl, opts) {
    const o = opts || {};
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    triggerElFlash(targetEl, 'vfx-burn-flash', 480);

    if (o.ring) {
      spawnOnElement('fireRing', targetEl, {
        presetKey: 'fire',
        logicalSize: cfg.largeLogicalSize,
        scale: 0.95,
        speed: 2.1,
        yRatio: 0.2,
        fxOptions: { reach: 68 }
      });
    } else if (o.pillar) {
      spawnOnElement('fireFlame', targetEl, {
        presetKey: 'fire',
        logicalSize: cfg.largeLogicalSize,
        scale: 0.82,
        speed: 3.0,
        yRatio: 0.22,
        fxOptions: { height: 110 }
      });
    } else {
      spawnOnElement('fireExplosion', targetEl, {
        presetKey: 'fire',
        logicalSize: cfg.largeLogicalSize,
        scale: 0.8,
        speed: 2.5,
        fxOptions: { size: 0.68 }
      });
    }

    spawnOnElement('smokePuff', targetEl, {
      presetKey: 'smoke',
      logicalSize: cfg.minLogicalSize,
      scale: 0.9,
      speed: 1.4,
      delayMs: 90
    });
  }

  function playFireStream(fromEl, targetEls, opts) {
    const firePreset = themePreset('fire') || { palette: ['#1f1412', '#6e2219', '#b83b28', '#d98a3c'] };
    const o = opts || {};
    const targets = Array.isArray(targetEls) ? targetEls.filter(Boolean) : [targetEls].filter(Boolean);
    const origin = getCenter(fromEl);

    if (!targets.length) {
      playBurn(fromEl, { ring: true });
      return;
    }

    const useRing = targets.length > 1;
    const staggerMs = o.staggerMs != null ? o.staggerMs : 80;

    if (!origin || !ensureCanvasPair()) {
      targets.forEach((t, idx) => {
        const id = setTimeout(() => playBurn(t, { ring: useRing, pillar: !useRing }), idx * staggerMs);
        pendingTimers.push(id);
      });
      return;
    }

    const pal = firePreset.palette;
    targets.forEach((t, idx) => {
      const dest = getCenter(t);
      if (!dest) return;
      const midX = (origin.x + dest.x) * 0.5 + (idx % 2 === 0 ? -28 : 28);
      const midY = Math.min(origin.y, dest.y) - 44 - (idx % 3) * 14;
      projectiles.push({
        x0: origin.x,
        y0: origin.y,
        cx: midX,
        cy: midY,
        x1: dest.x,
        y1: dest.y,
        elapsed: -(idx * staggerMs),
        duration: 240,
        trail: [],
        coreColor: pal[pal.length - 1],
        tailColor: pal[Math.max(1, pal.length - 2)],
        onArrive: () => playBurn(t, { ring: useRing, pillar: !useRing && idx === 0 })
      });
    });
    scheduleLoop();
  }

  function playTacticSigil(targetEl, opts) {
    if (!targetEl) return;
    const o = opts || {};
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    const isRing = o.mode === 'ring' || (o.card && o.card.target === 'none');
    triggerElFlash(targetEl, 'vfx-ink-flash', 420);

    spawnOnElement(isRing ? 'tacticCircle' : 'tacticSigil', targetEl, {
      presetKey: 'tactic',
      logicalSize: cfg.largeLogicalSize,
      scale: isRing ? 0.78 : 0.9,
      speed: isRing ? 2.2 : 2.3,
      yRatio: isRing ? 0.18 : 0.08
    });

    if (isRing) {
      spawnOnElement('tacticBurst', targetEl, {
        presetKey: 'tactic',
        logicalSize: cfg.largeLogicalSize,
        scale: 0.75,
        speed: 1.5,
        delayMs: 60
      });
    }
  }

  function playShieldBlock(targetEl) {
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    spawnOnElement('shieldBlock', targetEl, {
      presetKey: 'shieldBlock',
      logicalSize: cfg.largeLogicalSize,
      scale: 0.72,
      speed: 1.35
    });
  }

  function playShieldBreak(targetEl) {
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    triggerElFlash(targetEl, 'vfx-hit-flash', 380);
    spawnOnElement('shieldBreak', targetEl, {
      presetKey: 'shieldBreak',
      logicalSize: cfg.largeLogicalSize,
      scale: 0.9,
      speed: 1.85
    });
  }

  function playHeal(targetEl) {
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    spawnOnElement('heal', targetEl, {
      presetKey: 'heal',
      logicalSize: cfg.largeLogicalSize,
      scale: 0.85,
      speed: 1.8,
      yRatio: 0.16,
      fxOptions: { reach: 68 }
    });
  }

  function playBuff(targetEl) {
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    triggerElFlash(targetEl, 'vfx-buff-flash', 460);
    spawnOnElement('buff', targetEl, {
      presetKey: 'buff',
      logicalSize: cfg.minLogicalSize,
      scale: 1.0,
      speed: 1.25
    });
  }

  function playUnyielding(targetEl) {
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    triggerElFlash(targetEl, 'vfx-unyielding-flash', 520);
    spawnOnElement('parry', targetEl, {
      presetKey: 'defenseLine',
      logicalSize: cfg.largeLogicalSize,
      scale: 0.95,
      speed: 1.25,
      freezeMs: 45
    });
  }

  function playSkillSupply(targetEl, opts) {
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    const o = opts || {};
    triggerElFlash(targetEl, 'vfx-supply-flash', 480);
    if (o.summon) {
      spawnOnElement('smokePuff', targetEl, {
        presetKey: 'buff',
        logicalSize: cfg.minLogicalSize,
        scale: 1.0,
        speed: 1.35
      });
      return;
    }
    spawnOnElement('heal', targetEl, {
      presetKey: 'heal',
      logicalSize: cfg.largeLogicalSize,
      scale: 0.8,
      speed: 1.9,
      yRatio: 0.18,
      fxOptions: { reach: 60 }
    });
    spawnOnElement('buff', targetEl, {
      presetKey: 'buff',
      logicalSize: cfg.minLogicalSize,
      scale: 0.9,
      speed: 1.35,
      delayMs: 50
    });
  }

  function playSkillDisrupt(casterEl, targetEl) {
    if (casterEl) triggerElFlash(casterEl, 'vfx-ink-flash', 360);
    if (targetEl) playInkSplash(targetEl, { mode: 'silence' });
  }

  function playKillBonus(targetEl) {
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    spawnOnElement('buff', targetEl, {
      presetKey: 'killBonus',
      logicalSize: cfg.minLogicalSize,
      scale: 1.05,
      speed: 1.2
    });
    spawnOnElement('hitSpark', targetEl, {
      presetKey: 'hitSpark',
      logicalSize: cfg.minLogicalSize,
      scale: 0.9,
      speed: 1.2,
      delayMs: 55
    });
  }

  function playDeath(slotEl) {
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    spawnOnElement('smokePuff', slotEl, {
      presetKey: 'death',
      logicalSize: cfg.minLogicalSize,
      scale: 1.05,
      speed: 1.3
    });
    spawnOnElement('smokeCloud', slotEl, {
      presetKey: 'smoke',
      logicalSize: cfg.largeLogicalSize,
      scale: 0.65,
      speed: 2.6,
      yRatio: 0.15
    });
  }

  function playInkSplash(targetEl, opts) {
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    const o = opts || {};
    triggerElFlash(targetEl, 'vfx-ink-flash', 500);
    spawnOnElement('inkSplash', targetEl, {
      presetKey: o.mode === 'silence' ? 'silence' : 'inkSplash',
      logicalSize: cfg.largeLogicalSize,
      scale: 0.88,
      speed: 1.35
    });
  }

  function playSilence(targetEl) {
    playInkSplash(targetEl, { mode: 'silence' });
  }

  function playPoison(targetEl) {
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    spawnOnElement('poison', targetEl, {
      presetKey: 'poison',
      logicalSize: cfg.largeLogicalSize,
      scale: 0.85,
      speed: 1.75,
      yRatio: 0.15
    });
  }

  function triggerLuanwuPulse(enemyEls) {
    const targets = Array.isArray(enemyEls) ? enemyEls.filter(Boolean) : [];
    targets.forEach((el, idx) => {
      const id = setTimeout(() => playInkSplash(el, { mode: 'luanwu' }), idx * 75);
      pendingTimers.push(id);
    });
    shakeBoard({ intensity: 'heavy', dx: 0, dy: -1 });
    showCallout('亂武・群雄混戰！', { tone: 'ink' });
  }

  function triggerDefenseLine(heroEl) {
    const cfg = getCfg().CANVAS || FALLBACK_CFG.CANVAS;
    const target = heroEl || document.querySelector('[data-hero-click="0"]') || document.querySelector('[data-hero-click]');
    spawnOnElement('parry', target, {
      presetKey: 'defenseLine',
      logicalSize: cfg.largeLogicalSize,
      scale: 1.0,
      speed: 1.25,
      freezeMs: 55
    });
    spawnOnElement('tacticRing', target, {
      presetKey: 'tactic',
      logicalSize: cfg.largeLogicalSize,
      scale: 0.78,
      speed: 2.1
    });
    shakeBoard({ intensity: 'heavy', dx: 0, dy: 1 });
    showCallout('觸發國力防線！', { tone: 'gold' });
  }

  window.addEventListener('resize', resizeCanvases, { passive: true });

  window.Sanguo.VFX = {
    clear,
    shakeBoard,
    triggerHitStop,
    lockInput,
    isInputLocked,
    getLockRemainingMs,
    releaseInputLock,
    enqueueResolution,
    showCallout,
    triggerDeploy,
    playSlashSpark,
    playFireStream,
    playBurn,
    playTacticSigil,
    playShieldBlock,
    playShieldBreak,
    playHeal,
    playBuff,
    playUnyielding,
    playSkillSupply,
    playSkillDisrupt,
    playKillBonus,
    playDeath,
    playInkSplash,
    playSilence,
    playPoison,
    triggerLuanwuPulse,
    triggerDefenseLine
  };
})();
