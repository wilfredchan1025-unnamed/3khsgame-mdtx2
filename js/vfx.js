/* ============================================================================
 * 《三國·謀定天下》— PixelFX 戰鬥視覺特效系統
 *
 * 基於 window.PixelFX 實時逐幀光柵化核心，搭配三國礦物色盤（墨黑深卷／宣紙淺卷）
 * 區分：普攻斬擊（單弧刀光）、破甲重斬（雙斬頓幀）、直擊國力（朱砂星爆衝擊）
 * 並涵蓋部署、護盾格擋／破盾、火燒連營、回復、增益、陣亡、毒傷、亂武／完殺與國力防線。
 * ============================================================================ */
(function () {
  'use strict';

  window.Sanguo = window.Sanguo || {};

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let lastTs = 0;
  let seedCounter = 101;
  let activeEffects = [];
  let projectiles = [];
  let pendingTimers = [];
  const bufferPool = Object.create(null);

  const VISUAL_CENTERS = {
    'melee/sword-slash': [64, 54],
    'melee/double-slash': [81, 62],
    'impacts/crit-hit': [105, 72],
    'impacts/hit-spark': [70, 47],
    'impacts/heavy-landing': [85, 53],
    'impacts/shield-block': [77, 68],
    'impacts/parry': [96, 62],
    'ice/ice-shatter': [114, 56],
    'fire/fire-ring': [112, 68],
    'explosions/small-explosion': [145, 132],
    'explosions/implosion': [103, 93],
    'holy/heal-aoe': [128, 78],
    'pickups/collect-burst': [58, 57],
    'spawn/poof': [52, 46],
    'nature/acid-splash': [94, 71]
  };

  const PALETTES = {
    dark: {
      normalSlash: ['#242830', '#4b5563', '#7e8999', '#b6bec8', '#dee4ec', '#f5f7fa', '#ffffff'],
      normalSparks: ['#fff0b3', '#ffd266', '#e88b3a', '#c95224'],
      pierceSlash: ['#330a0a', '#721614', '#ad261e', '#d84a2a', '#ef7e3a', '#f5c166', '#fff2cf'],
      pierceSparks: ['#fff6cc', '#ffd85c', '#f07828', '#c82818'],
      heroImpact: ['#2a0808', '#60120e', '#9e1e16', '#cf3422', '#eb6728', '#f6ae3c', '#fce398', '#ffffff'],
      hitSpark: ['#4a1712', '#b8281e', '#e04f24', '#f28a30', '#ffd258', '#fff0a8', '#ffffff'],
      deploy: ['#1a1714', '#2e2923', '#494239', '#6e6456', '#988c79', '#c7baa2', '#ece3d2'],
      deployStone: '#5a5042',
      shieldBlock: ['#2a1d0b', '#4d3612', '#7a581c', '#a87e28', '#d4a842', '#edd07c', '#f7e6ad', '#fff8de'],
      shieldBreak: ['#1a1714', '#362f26', '#5a4e3d', '#847256', '#ae9872', '#d3be96', '#ead8b6', '#f8efd8'],
      fire: ['#42130e', '#7c1c14', '#ba2c1a', '#e35522', '#f7882c', '#ffc247', '#ffe278', '#fff3b8', '#ffffff'],
      fireStone: '#4a3d33',
      heal: ['#10261d', '#1a4232', '#27654a', '#3b8c66', '#5bb686', '#8fd7ab', '#c8efcf', '#eefaf0'],
      buff: ['#2e1e08', '#5d3c0f', '#8f5e18', '#c48928', '#e5b44c', '#f4d37c', '#faebc0', '#fff8e2'],
      killBonus: ['#330d0a', '#6b1b14', '#a32c1d', '#d44c26', '#ed8938', '#f5c25c', '#fae6a8', '#ffffff'],
      death: ['#221f1c', '#453f39', '#70685e', '#9e9588', '#ccc2b4', '#f0e8da'],
      deathStars: ['#f5c65c', '#fae8aa', '#ffffff'],
      inkSplash: ['#0e0c14', '#1f192b', '#382e4d', '#574878', '#7c6ca4', '#aca0cf', '#ded8ee'],
      silence: ['#101824', '#1f3046', '#334d6e', '#4d7098', '#7398bf', '#a8c4de', '#e2edf7'],
      poison: ['#0f1c12', '#1b3820', '#2b5830', '#3d7b40', '#57a252', '#86c66a', '#c3e896', '#e8f6cc'],
      defenseLine: ['#2a1a08', '#6a4410', '#b07a1a', '#e8b030', '#ffe066', '#fff6c4', '#ffffff']
    },
    light: {
      normalSlash: ['#101318', '#1e242c', '#384250', '#5c687a', '#8fa0b2', '#d5dde6', '#eef2f6'],
      normalSparks: ['#8f5212', '#bf741b', '#de9932', '#f3cf76'],
      pierceSlash: ['#2b0908', '#5a1310', '#8e1f18', '#bd3022', '#d95432', '#e78b4a', '#f5cf9a'],
      pierceSparks: ['#7a1e12', '#ad3618', '#d96926', '#f2bd58'],
      heroImpact: ['#260707', '#54100d', '#881b14', '#b32c1e', '#cf5522', '#da8928', '#e6bd56', '#f8e5b2'],
      hitSpark: ['#3a100c', '#8f1f16', '#b83c1c', '#d16b22', '#df9f32', '#ebd07c', '#faf0cc'],
      deploy: ['#181410', '#2d261e', '#473d31', '#655747', '#877662', '#a8967f', '#cfc1ab'],
      deployStone: '#453b2f',
      shieldBlock: ['#221606', '#422c0c', '#6b4914', '#94681c', '#b9892a', '#d3a948', '#e5c976', '#f7e9ba'],
      shieldBreak: ['#161310', '#2e271f', '#4d4133', '#705e48', '#947e60', '#b7a07d', '#d3bf9c', '#eadcc2'],
      fire: ['#360d09', '#66150e', '#992114', '#bf3c1a', '#d86622', '#e39632', '#ebc15c', '#f5df96', '#fbf2d4'],
      fireStone: '#3c3128',
      heal: ['#0b1e16', '#143627', '#1e543c', '#2a7552', '#3c966b', '#5fb389', '#92cfad', '#d1ecd8'],
      buff: ['#261806', '#4f320a', '#7d5012', '#a66e1b', '#c68f2c', '#dab14d', '#e8cf80', '#f7ecc4'],
      killBonus: ['#2a0907', '#58130e', '#892016', '#b3381e', '#cf6726', '#df9b3c', '#ecc77a', '#f7e6b8'],
      death: ['#1b1815', '#342e28', '#544c43', '#766b5f', '#9c9080', '#c7baa8'],
      deathStars: ['#b87e22', '#deb04a', '#f5dfa0'],
      inkSplash: ['#0a080f', '#181322', '#2d243f', '#463861', '#635385', '#8b7aad', '#beb4d4'],
      silence: ['#0b121c', '#162538', '#253e5c', '#395a80', '#547aa3', '#7ba0c4', '#b8cee3'],
      poison: ['#0b160d', '#142b18', '#204524', '#2e6330', '#41823e', '#61a152', '#8ec274', '#cce3b3'],
      defenseLine: ['#261706', '#56360c', '#8e5e14', '#b8831f', '#d4a738', '#e8cb6e', '#f7eab5']
    }
  };

  function isLightTheme() {
    return document.documentElement && document.documentElement.dataset.theme === 'light';
  }

  function themePalette() {
    return isLightTheme() ? PALETTES.light : PALETTES.dark;
  }

  function ensureCanvas() {
    if (canvas && canvas.isConnected) return true;
    canvas = document.getElementById('vfx-layer');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'vfx-layer';
      canvas.className = 'vfx-canvas-layer';
      document.body.appendChild(canvas);
    }
    ctx = canvas.getContext('2d');
    if (!ctx) return false;
    resizeCanvas();
    return true;
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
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
    if (bufferPool[entry.key].length < 16) {
      bufferPool[entry.key].push(entry);
    }
  }

  function scheduleLoop() {
    if (rafId != null) return;
    lastTs = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function tick(ts) {
    rafId = null;
    if (!ensureCanvas()) return;
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    resizeCanvas();
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.imageSmoothingEnabled = false;

    const PFX = window.PixelFX;
    const lightK = isLightTheme() ? 0.18 : 0.55;

    // 1. Update & draw active PixelFX instances
    const nextEffects = [];
    for (let i = 0; i < activeEffects.length; i++) {
      const inst = activeEffects[i];
      if (inst.delayMs > 0) {
        inst.delayMs -= rawDt * 1000;
        nextEffects.push(inst);
        continue;
      }

      if (inst.freezeRemainingMs > 0) {
        inst.freezeRemainingMs -= rawDt * 1000;
      } else {
        inst.fx.update(rawDt * inst.speed);
        if (inst.freezeMs > 0 && !inst.frozenDone && inst.fx.t >= 0.05) {
          inst.frozenDone = true;
          inst.freezeRemainingMs = inst.freezeMs;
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
      PFX.composite(buf.frame, buf.out, null, lightK);
      buf.ctx.putImageData(buf.imgData, 0, 0);

      const drawW = Math.round(inst.w * inst.scale);
      const drawH = Math.round(inst.h * inst.scale);
      const drawX = Math.round(inst.x - inst.drawCx * inst.scale);
      const drawY = Math.round(inst.y - inst.drawCy * inst.scale);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buf.canvas, drawX, drawY, drawW, drawH);
      ctx.restore();

      nextEffects.push(inst);
    }
    activeEffects = nextEffects;

    // 2. Update & draw crisp pixel ember projectiles (used by playFireStream)
    const nextProjectiles = [];
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      pr.elapsed += rawDt * 1000;
      if (pr.elapsed < 0) {
        nextProjectiles.push(pr);
        continue;
      }
      const p = Math.min(1, pr.elapsed / pr.duration);
      const inv = 1 - p;
      const x = inv * inv * pr.x0 + 2 * inv * p * pr.cx + p * p * pr.x1;
      const y = inv * inv * pr.y0 + 2 * inv * p * pr.cy + p * p * pr.y1;

      pr.trail.push({ x, y });
      if (pr.trail.length > 7) pr.trail.shift();

      for (let k = 0; k < pr.trail.length; k++) {
        const pt = pr.trail[k];
        const frac = (k + 1) / pr.trail.length;
        const size = Math.max(2, Math.round(frac * 5)) * 2;
        ctx.fillStyle = frac > 0.7 ? pr.coreColor : pr.tailColor;
        ctx.globalAlpha = frac * 0.9;
        ctx.fillRect(Math.round(pt.x - size / 2), Math.round(pt.y - size / 2), size, size);
      }
      ctx.globalAlpha = 1;

      if (p >= 1) {
        if (typeof pr.onArrive === 'function') pr.onArrive();
      } else {
        nextProjectiles.push(pr);
      }
    }
    projectiles = nextProjectiles;

    if (activeEffects.length > 0 || projectiles.length > 0) {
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

  function spawnPixelFx(effectId, x, y, opts) {
    const PFX = window.PixelFX;
    if (!PFX || !PFX.FX || !PFX.FX[effectId]) return null;
    if (!ensureCanvas()) return null;

    const o = opts || {};
    const mod = PFX.FX[effectId];
    const size = mod.meta.size || [128, 128];
    const origin = mod.meta.origin || [size[0] >> 1, size[1] >> 1];
    const center = VISUAL_CENTERS[effectId] || [size[0] >> 1, size[1] >> 1];
    const w = size[0];
    const h = size[1];
    const flip = Boolean(o.flip);
    const localX = flip ? (w - origin[0]) : origin[0];
    const localY = origin[1];

    const fxOpts = Object.assign({}, o.fxOptions || {}, {
      x: localX,
      y: localY,
      flip,
      seed: o.seed != null ? o.seed : (++seedCounter * 17)
    });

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
      drawCx: flip ? (w - center[0]) : center[0],
      drawCy: center[1],
      scale: o.scale != null ? o.scale : 1.5,
      speed: o.speed != null ? o.speed : 1,
      delayMs: o.delayMs || 0,
      freezeMs: o.freezeMs || 0,
      freezeRemainingMs: 0,
      frozenDone: false
    };

    activeEffects.push(inst);
    scheduleLoop();
    return inst;
  }

  function spawnOnElement(effectId, targetEl, opts) {
    const pos = getCenter(targetEl);
    const x = pos ? pos.x : window.innerWidth * 0.5;
    const y = pos ? pos.y + ((opts && opts.yRatio != null) ? pos.rect.height * opts.yRatio : 0) : window.innerHeight * 0.45;
    return spawnPixelFx(effectId, x, y, opts);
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
    if (ctx && canvas) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
    const calloutHost = document.getElementById('vfx-callout-host');
    if (calloutHost) calloutHost.innerHTML = '';
  }

  function shakeBoard(intensity) {
    const container = document.getElementById('game-container') || document.body;
    const cls = intensity === 'heavy' ? 'vfx-shake-heavy' : 'vfx-shake-normal';
    container.classList.remove('vfx-shake-normal', 'vfx-shake-heavy');
    void container.offsetWidth;
    container.classList.add(cls);
    const id = setTimeout(() => {
      container.classList.remove(cls);
    }, intensity === 'heavy' ? 440 : 280);
    pendingTimers.push(id);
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
    const pal = themePalette();
    triggerElFlash(unitEl, 'vfx-deploy-pop', 420);
    spawnOnElement('impacts/heavy-landing', unitEl, {
      yRatio: 0.24,
      scale: 1.45,
      speed: 1.35,
      fxOptions: {
        palette: pal.deploy,
        stone: pal.deployStone
      }
    });
  }

  function playSlashSpark(targetEl, opts) {
    const o = opts || {};
    const pal = themePalette();
    const isHero = Boolean(o.isHero);
    const isPierce = Boolean(o.pierce);
    const isHeavy = Boolean(o.heavy) || isPierce || isHero;
    const flip = o.slashDir === 2 || (o.slashDir == null && (seedCounter % 2 === 1));

    triggerElFlash(targetEl, 'vfx-hit-flash', isHeavy ? 520 : 380);

    if (isHero) {
      // 直擊國力：朱砂星爆衝擊 + 頓幀 + 交叉雙斬
      spawnOnElement('impacts/crit-hit', targetEl, {
        scale: 1.6,
        speed: 1.15,
        freezeMs: 55,
        flip,
        fxOptions: { palette: pal.heroImpact }
      });
      spawnOnElement('melee/double-slash', targetEl, {
        scale: 1.6,
        speed: 1.1,
        delayMs: 25,
        flip: !flip,
        fxOptions: {
          palette: pal.pierceSlash,
          sparks: pal.pierceSparks
        }
      });
    } else if (isPierce) {
      // 破甲重斬：交叉雙斬 + 頓幀 + 火花
      spawnOnElement('melee/double-slash', targetEl, {
        scale: 1.65,
        speed: 1.05,
        freezeMs: 50,
        flip,
        fxOptions: {
          palette: pal.pierceSlash,
          sparks: pal.pierceSparks
        }
      });
      spawnOnElement('impacts/hit-spark', targetEl, {
        scale: 1.45,
        speed: 1.1,
        delayMs: 40,
        flip: !flip,
        fxOptions: { palette: pal.hitSpark }
      });
    } else {
      // 普攻斬擊：清脆單弧鋼刀光 + 輕 Spark
      spawnOnElement('melee/sword-slash', targetEl, {
        scale: 1.55,
        speed: 1.15,
        flip,
        fxOptions: {
          palette: pal.normalSlash,
          sparks: pal.normalSparks
        }
      });
      spawnOnElement('impacts/hit-spark', targetEl, {
        scale: 1.2,
        speed: 1.2,
        delayMs: 35,
        flip,
        fxOptions: { palette: pal.hitSpark }
      });
    }
  }

  function playBurn(targetEl, opts) {
    const pal = themePalette();
    const o = opts || {};
    triggerElFlash(targetEl, 'vfx-burn-flash', 520);
    spawnOnElement(o.ring ? 'fire/fire-ring' : 'explosions/small-explosion', targetEl, {
      scale: o.ring ? 1.3 : 1.1,
      speed: o.ring ? 2.1 : 2.5,
      yRatio: o.ring ? 0.2 : 0,
      fxOptions: o.ring
        ? { palette: pal.fire, reach: 72 }
        : { palette: pal.fire, stone: pal.fireStone, size: 0.72 }
    });
  }

  function playFireStream(fromEl, targetEls, opts) {
    const pal = themePalette();
    const o = opts || {};
    const targets = Array.isArray(targetEls) ? targetEls.filter(Boolean) : [targetEls].filter(Boolean);
    const origin = getCenter(fromEl);

    if (!targets.length) {
      playBurn(fromEl, { ring: true });
      return;
    }

    const useRing = targets.length > 1;
    const staggerMs = o.staggerMs != null ? o.staggerMs : 80;

    if (!origin || !ensureCanvas()) {
      targets.forEach((t, idx) => {
        const id = setTimeout(() => playBurn(t, { ring: useRing }), idx * staggerMs);
        pendingTimers.push(id);
      });
      return;
    }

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
        coreColor: pal.fire[pal.fire.length - 2],
        tailColor: pal.fire[3],
        onArrive: () => playBurn(t, { ring: useRing })
      });
    });
    scheduleLoop();
  }

  function playShieldBlock(targetEl) {
    const pal = themePalette();
    spawnOnElement('impacts/shield-block', targetEl, {
      scale: 1.5,
      speed: 1.25,
      fxOptions: {
        palette: pal.shieldBlock,
        sparks: pal.pierceSparks
      }
    });
  }

  function playShieldBreak(targetEl) {
    const pal = themePalette();
    triggerElFlash(targetEl, 'vfx-hit-flash', 460);
    spawnOnElement('ice/ice-shatter', targetEl, {
      scale: 1.35,
      speed: 1.85,
      fxOptions: {
        palette: pal.shieldBreak
      }
    });
  }

  function playHeal(targetEl) {
    const pal = themePalette();
    spawnOnElement('holy/heal-aoe', targetEl, {
      scale: 1.2,
      speed: 1.8,
      yRatio: 0.16,
      fxOptions: {
        palette: pal.heal,
        reach: 76
      }
    });
  }

  function playBuff(targetEl) {
    const pal = themePalette();
    triggerElFlash(targetEl, 'vfx-buff-flash', 480);
    spawnOnElement('pickups/collect-burst', targetEl, {
      scale: 1.45,
      speed: 1.25,
      fxOptions: {
        palette: pal.buff
      }
    });
  }

  function playUnyielding(targetEl) {
    const pal = themePalette();
    triggerElFlash(targetEl, 'vfx-unyielding-flash', 580);
    spawnOnElement('impacts/parry', targetEl, {
      scale: 1.45,
      speed: 1.25,
      freezeMs: 45,
      fxOptions: {
        palette: pal.defenseLine
      }
    });
  }

  function playSkillSupply(targetEl, opts) {
    const pal = themePalette();
    const o = opts || {};
    triggerElFlash(targetEl, 'vfx-supply-flash', 500);
    if (o.summon) {
      spawnOnElement('spawn/poof', targetEl, {
        scale: 1.4,
        speed: 1.35,
        fxOptions: {
          palette: pal.buff,
          stars: pal.deathStars
        }
      });
      return;
    }
    spawnOnElement('holy/heal-aoe', targetEl, {
      scale: 1.1,
      speed: 1.9,
      yRatio: 0.18,
      fxOptions: {
        palette: pal.heal,
        reach: 64
      }
    });
    spawnOnElement('pickups/collect-burst', targetEl, {
      scale: 1.25,
      speed: 1.35,
      delayMs: 50,
      fxOptions: {
        palette: pal.buff
      }
    });
  }

  function playSkillDisrupt(casterEl, targetEl) {
    if (casterEl) triggerElFlash(casterEl, 'vfx-ink-flash', 360);
    if (targetEl) playInkSplash(targetEl, { mode: 'silence' });
  }

  function playKillBonus(targetEl) {
    const pal = themePalette();
    spawnOnElement('pickups/collect-burst', targetEl, {
      scale: 1.55,
      speed: 1.2,
      fxOptions: {
        palette: pal.killBonus
      }
    });
    spawnOnElement('impacts/hit-spark', targetEl, {
      scale: 1.25,
      speed: 1.2,
      delayMs: 60,
      fxOptions: { palette: pal.hitSpark }
    });
  }

  function playDeath(slotEl) {
    const pal = themePalette();
    spawnOnElement('spawn/poof', slotEl, {
      scale: 1.5,
      speed: 1.3,
      fxOptions: {
        palette: pal.death,
        stars: pal.deathStars
      }
    });
  }

  function playInkSplash(targetEl, opts) {
    const pal = themePalette();
    const o = opts || {};
    triggerElFlash(targetEl, 'vfx-ink-flash', 540);
    spawnOnElement('explosions/implosion', targetEl, {
      scale: 1.3,
      speed: 1.35,
      fxOptions: {
        palette: o.mode === 'silence' ? pal.silence : pal.inkSplash
      }
    });
  }

  function playSilence(targetEl) {
    playInkSplash(targetEl, { mode: 'silence' });
  }

  function playPoison(targetEl) {
    const pal = themePalette();
    spawnOnElement('nature/acid-splash', targetEl, {
      scale: 1.25,
      speed: 1.75,
      yRatio: 0.15,
      fxOptions: {
        palette: pal.poison
      }
    });
  }

  function triggerLuanwuPulse(enemyEls) {
    const targets = Array.isArray(enemyEls) ? enemyEls.filter(Boolean) : [];
    targets.forEach((el, idx) => {
      const id = setTimeout(() => playInkSplash(el, { mode: 'luanwu' }), idx * 75);
      pendingTimers.push(id);
    });
    shakeBoard('heavy');
    showCallout('亂武・群雄混戰！', { tone: 'ink' });
  }

  function triggerDefenseLine(heroEl) {
    const pal = themePalette();
    const target = heroEl || document.querySelector('[data-hero-click="0"]') || document.querySelector('[data-hero-click]');
    spawnOnElement('impacts/parry', target, {
      scale: 1.6,
      speed: 1.25,
      freezeMs: 55,
      fxOptions: {
        palette: pal.defenseLine
      }
    });
    shakeBoard('heavy');
    showCallout('觸發國力防線！', { tone: 'gold' });
  }

  window.addEventListener('resize', resizeCanvas, { passive: true });

  Sanguo.VFX = {
    clear,
    shakeBoard,
    showCallout,
    triggerDeploy,
    playSlashSpark,
    playFireStream,
    playBurn,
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
