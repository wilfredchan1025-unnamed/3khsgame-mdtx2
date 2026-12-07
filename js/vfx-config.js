/* ============================================================================
 * 《三國·謀定天下》— 水墨木刻版畫 PixelFX 視覺與打擊感參數設定檔
 *
 * 集中管理：
 *  1. 雙主題色盤與低發光係數（宣紙淺卷嚴禁純白，並壓低 lightK 防止泛白過曝）
 *  2. 邏輯畫布解析度（128 / 160）與像素縮放倍率
 *  3. 雙層畫布分流（ink 墨色層於宣紙模式 mix-blend-mode: multiply；accent 朱砂/泥金層 normal）
 *  4. 單軸方向性螢幕震動（easeOutExpo）與受擊頓幀（Hit-Stop）參數
 *  5. 結算前端視覺輸入鎖安全時間上限
 * ============================================================================ */
(function (global) {
  'use strict';

  global.Sanguo = global.Sanguo || {};

  const CANVAS = Object.freeze({
    minLogicalSize: 128,
    largeLogicalSize: 160,
    defaultScale: 1.0,
    maxDpr: 2
  });

  const EFFECT_MAP = Object.freeze({
    slash: 'melee/sword-slash',
    thrust: 'melee/thrust',
    doubleSlash: 'melee/double-slash',
    critHit: 'impacts/crit-hit',
    hitSpark: 'impacts/hit-spark',
    deployLanding: 'impacts/heavy-landing',
    bluntHit: 'impacts/blunt-hit',
    shieldBlock: 'impacts/parry',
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
  });

  const VISUAL_CENTERS = Object.freeze({
    'melee/sword-slash': [64, 54],
    'melee/double-slash': [81, 62],
    'melee/thrust': [92, 42],
    'impacts/crit-hit': [105, 72],
    'impacts/hit-spark': [70, 47],
    'impacts/heavy-landing': [85, 53],
    'impacts/shield-block': [77, 68],
    'impacts/parry': [96, 62],
    'impacts/blunt-hit': [62, 50],
    'ice/ice-shatter': [114, 56],
    'fire/fire-ring': [112, 68],
    'fire/flame-pillar': [91, 156],
    'explosions/small-explosion': [145, 132],
    'explosions/implosion': [103, 93],
    'explosions/smoke-bomb': [118, 122],
    'holy/heal-aoe': [128, 78],
    'holy/smite': [112, 137],
    'arcane/magic-circle-cast': [99, 128],
    'arcane/mana-burst': [103, 89],
    'shadow/hex-sigil': [84, 60],
    'pickups/collect-burst': [58, 57],
    'spawn/poof': [52, 46],
    'nature/acid-splash': [94, 71]
  });

  // 宣紙木刻版畫預設集（禁用純白 #fff，light 嚴格壓低於 0..0.2）
  const LIGHT_THEME = Object.freeze({
    slash: {
      palette: ['#181512', '#3b332b', '#7a6f63', '#e8dec8'],
      sparks: ['#181512', '#3b332b', '#7a6f63', '#c9b37e'],
      light: 0,
      layer: 'ink'
    },
    thrust: {
      palette: ['#181512', '#3b332b', '#7a6f63', '#e8dec8'],
      sparks: ['#3b332b', '#6e2219', '#b83b28', '#e8dec8'],
      light: 0.08,
      layer: 'ink'
    },
    pierceSlash: {
      palette: ['#181512', '#3b332b', '#7a6f63', '#e8dec8'],
      sparks: ['#3b332b', '#6e2219', '#b83b28', '#d98a3c'],
      light: 0.1,
      layer: 'ink'
    },
    heroImpact: {
      palette: ['#1f1412', '#6e2219', '#b83b28', '#d98a3c'],
      light: 0.12,
      layer: 'accent'
    },
    hitSpark: {
      palette: ['#181512', '#3b332b', '#7a6f63', '#e8dec8'],
      light: 0.06,
      layer: 'ink'
    },
    fire: {
      palette: ['#1f1412', '#6e2219', '#b83b28', '#d98a3c'],
      stone: '#3b332b',
      light: 0.15,
      layer: 'accent'
    },
    smoke: {
      palette: ['#26221e', '#544c44', '#8c8275', '#bfb5a4'],
      stone: '#544c44',
      dust: '#8c8275',
      clod: '#544c44',
      stars: ['#544c44', '#8c8275', '#bfb5a4'],
      light: 0,
      layer: 'ink'
    },
    tactic: {
      palette: ['#1a2426', '#2c4c52', '#4b7b82', '#c9b37e'],
      light: 0.2,
      layer: 'accent'
    },
    deploy: {
      palette: ['#26221e', '#544c44', '#8c8275', '#bfb5a4'],
      stone: '#544c44',
      dust: '#8c8275',
      clod: '#544c44',
      light: 0,
      layer: 'ink'
    },
    death: {
      palette: ['#26221e', '#544c44', '#8c8275', '#bfb5a4'],
      stars: ['#544c44', '#8c8275', '#c9b37e'],
      light: 0,
      layer: 'ink'
    },
    shieldBlock: {
      palette: ['#59421d', '#946e2a', '#c9b37e', '#e8dec8'],
      sparks: ['#59421d', '#946e2a', '#c9b37e', '#e8dec8'],
      light: 0.12,
      layer: 'accent'
    },
    shieldBreak: {
      palette: ['#181512', '#3b332b', '#7a6f63', '#bfb5a4'],
      light: 0.05,
      layer: 'ink'
    },
    heal: {
      palette: ['#14241e', '#244a3a', '#3f7a60', '#a9c9b2'],
      light: 0.15,
      layer: 'accent'
    },
    buff: {
      palette: ['#241b10', '#5e441c', '#9e752c', '#c9b37e'],
      light: 0.18,
      layer: 'accent'
    },
    killBonus: {
      palette: ['#1f1412', '#6e2219', '#b83b28', '#c9b37e'],
      light: 0.16,
      layer: 'accent'
    },
    inkSplash: {
      palette: ['#181512', '#2e2924', '#544c44', '#8c8275'],
      light: 0,
      layer: 'ink'
    },
    silence: {
      palette: ['#1a2426', '#2c4c52', '#4b7b82', '#9fb3b5'],
      light: 0.08,
      layer: 'ink'
    },
    poison: {
      palette: ['#182418', '#2d4a2b', '#4d7845', '#9ab88a'],
      light: 0.1,
      layer: 'accent'
    },
    defenseLine: {
      palette: ['#1f1412', '#6e2219', '#b83b28', '#c9b37e'],
      light: 0.18,
      layer: 'accent'
    }
  });

  // 深墨案几預設集（暗底專屬水墨礦物階調，mix-blend-mode: normal，避免過度刺眼泛白）
  const DARK_THEME = Object.freeze({
    slash: {
      palette: ['#26221e', '#5a5046', '#9e9282', '#e8dec8'],
      sparks: ['#5a5046', '#9e9282', '#c9b37e', '#e8dec8'],
      light: 0.12,
      layer: 'ink'
    },
    thrust: {
      palette: ['#26221e', '#5a5046', '#9e9282', '#e8dec8'],
      sparks: ['#6e2219', '#b83b28', '#d98a3c', '#e8dec8'],
      light: 0.16,
      layer: 'ink'
    },
    pierceSlash: {
      palette: ['#261816', '#6e2219', '#b83b28', '#e8dec8'],
      sparks: ['#6e2219', '#b83b28', '#d98a3c', '#e8dec8'],
      light: 0.18,
      layer: 'ink'
    },
    heroImpact: {
      palette: ['#2b1310', '#7c1f16', '#c84b3c', '#e8a856'],
      light: 0.24,
      layer: 'accent'
    },
    hitSpark: {
      palette: ['#2a1f18', '#6e472c', '#b87644', '#e8dec8'],
      light: 0.16,
      layer: 'ink'
    },
    fire: {
      palette: ['#2b1410', '#7c2216', '#c84326', '#e09440'],
      stone: '#4a3d33',
      light: 0.24,
      layer: 'accent'
    },
    smoke: {
      palette: ['#26221e', '#4c443c', '#7c7266', '#bfb5a4'],
      stone: '#4c443c',
      dust: '#7c7266',
      clod: '#4c443c',
      stars: ['#8c8275', '#c9b37e', '#e8dec8'],
      light: 0.08,
      layer: 'ink'
    },
    tactic: {
      palette: ['#1a292c', '#2e555d', '#548c94', '#d2b676'],
      light: 0.26,
      layer: 'accent'
    },
    deploy: {
      palette: ['#26221e', '#4c443c', '#7c7266', '#c9baa2'],
      stone: '#4c443c',
      dust: '#7c7266',
      clod: '#4c443c',
      light: 0.08,
      layer: 'ink'
    },
    death: {
      palette: ['#26221e', '#4c443c', '#7c7266', '#bfb5a4'],
      stars: ['#8c8275', '#c9b37e', '#e8dec8'],
      light: 0.08,
      layer: 'ink'
    },
    shieldBlock: {
      palette: ['#2d200c', '#694b1a', '#a87d2e', '#e2c278'],
      sparks: ['#694b1a', '#a87d2e', '#d2b676', '#e8dec8'],
      light: 0.22,
      layer: 'accent'
    },
    shieldBreak: {
      palette: ['#221e1a', '#4a4136', '#7c7060', '#cfc2ac'],
      light: 0.12,
      layer: 'ink'
    },
    heal: {
      palette: ['#132920', '#23523e', '#3e8868', '#98cfb0'],
      light: 0.22,
      layer: 'accent'
    },
    buff: {
      palette: ['#2b1f0c', '#664816', '#a87928', '#dfc074'],
      light: 0.24,
      layer: 'accent'
    },
    killBonus: {
      palette: ['#2b1310', '#7c2216', '#c84b3c', '#dfc074'],
      light: 0.24,
      layer: 'accent'
    },
    inkSplash: {
      palette: ['#141218', '#2a2434', '#4d435c', '#8c80a2'],
      light: 0.08,
      layer: 'ink'
    },
    silence: {
      palette: ['#14202b', '#264258', '#426e8e', '#92b4c8'],
      light: 0.16,
      layer: 'ink'
    },
    poison: {
      palette: ['#142618', '#264d2b', '#458245', '#92c47c'],
      light: 0.18,
      layer: 'accent'
    },
    defenseLine: {
      palette: ['#2b1310', '#7c2216', '#c84b3c', '#dfc074'],
      light: 0.26,
      layer: 'accent'
    }
  });

  // 單軸方向性螢幕震動參數（easeOutExpo 衰減）
  const SHAKE = Object.freeze({
    normal: Object.freeze({ amplitude: 4, crossJitter: 1, durationMs: 130 }),
    heavy: Object.freeze({ amplitude: 6.5, crossJitter: 1, durationMs: 145 }),
    crit: Object.freeze({ amplitude: 8, crossJitter: 1, durationMs: 160 }),
    oscillations: 2.25
  });

  // 受擊頓幀（Hit-Stop）與木刻拓印閃幀參數
  const HITSTOP = Object.freeze({
    normalMs: 65,
    heavyMs: 85,
    stampFallbackMs: 28
  });

  // 結算前端視覺鎖安全上限
  const QUEUE = Object.freeze({
    attackLockMs: 180,
    heavyLockMs: 230,
    fireLockMs: 210,
    tacticLockMs: 185,
    maxLockCeilingMs: 450
  });

  global.Sanguo.VFX_CONFIG = Object.freeze({
    CANVAS,
    EFFECT_MAP,
    VISUAL_CENTERS,
    THEMES: Object.freeze({
      light: LIGHT_THEME,
      dark: DARK_THEME
    }),
    SHAKE,
    HITSTOP,
    QUEUE
  });
})(typeof window !== 'undefined' ? window : globalThis);
