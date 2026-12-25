// Independent visual hooks for every Knight skill, final talent and deity.
// Original atlas effects and a reversible character tint.
// Visual failures never reach combat code.
import { showBashLaunch } from "../swordsman/vfx-hooks.js";

import { createSharedFxRuntime, canUseSharedFxAssets } from "../ninja/fx.js";
import { TWO_HAND_SWORD } from "./config.js";

let primitives = null, visualNative = null;
const atlasState = new WeakMap();
const installed = new WeakSet();
const quickenTint = new WeakMap();
const ridingAuraState = new WeakMap();
const wingPhantomSlots = new WeakMap();
const lineImageCache = new Map();
let telegraphTexCache = null;
const boundaryTexCache = new Map();
let rangeBoundaryEnabled = true;

export function setKnightRangeBoundary(enabled) {
  rangeBoundaryEnabled = Boolean(enabled);
}
const onError = error => console.warn("[knight-fx]", error);

// 測試用開關：true 時不限制雙手劍，任何武器都可顯示金色加速與殘影。
const ALLOW_ANY_WEAPON_FOR_TEST = true;

const sheet = (name, frameCount, originX, originY) => ({
  texture: `assets/knight-fx/${name}.png`,
  frameWidth: 256, frameHeight: 256, columns: 4, rows: Math.ceil(frameCount / 4),
  originX, originY, frameCount, layers: [{ row: 0, alpha: 1 }], onError
});
const sixSlashes = sheet("bowling_bash_six_slashes", 18, 42, 128);
const riposte = sheet("riposte_counter", 12, 128, 128);
const riposteAoe = sheet("riposte_counter_aoe", 12, 128, 128);
// Taller frames preserve the full 108-unit strokes without clipping their long exterior extensions.
const clashSlashes = { ...sheet("bowling_bash_clash_slashes", 18, 42, 160), frameHeight: 320 };
const bowlingImpact = sheet("bowling_bash_collision", 12, 128, 128);
// The authored ground-plane ring has a nominal outer centerline radius of
// 80 * 1.48 = 118.4 pixels. The actual combat radius scales that circle;
// the engine projects it onto the ground instead of flattening twice.
const clashShockwave = { ...sheet("bowling_bash_clash_shockwave", 20, 160, 160), frameWidth: 320, frameHeight: 320 };

// Spear Boomerang RO-style VFX atlases (4x3, 256x256 per cell -> 1024x768 transparent PNG)
const spearFlight = sheet("spear_boomerang_flight", 12, 128, 128);
const spearGrowth = sheet("spear_boomerang_growth", 12, 128, 128);
const spearMarker = sheet("spear_boomerang_marker", 12, 128, 128);
const spearFlag = sheet("spear_boomerang_flag", 12, 128, 228);
const spearLine = sheet("spear_boomerang_line", 12, 128, 128);
const spearBurst = sheet("spear_boomerang_burst", 12, 128, 128);
const spearPillarBurst = sheet("spear_boomerang_pillar_burst", 12, 128, 222);

// Spear Stab (pierce) RO-style VFX atlases (4x3, 256x256 per cell -> 1024x768 transparent PNG)
const spearStabBase = sheet("spear_stab_base", 12, 24, 128);
const spearStabLight = sheet("spear_stab_light", 12, 24, 128);
const spearStabHeavy = sheet("spear_stab_heavy", 12, 24, 128);
const spearStabSweep = sheet("spear_stab_sweep", 12, 128, 128);
const spearStabBlast = sheet("spear_stab_blast", 12, 128, 128);
const spearStabBlastRed = sheet("spear_stab_blast_red", 12, 128, 128);
const spearStabSweepRed = sheet("spear_stab_sweep_red", 12, 128, 128);
const spearStabOrb = sheet("spear_stab_orb", 12, 128, 128);
const spearStabScatterRed = sheet("spear_stab_scatter_red", 12, 32, 128);

// Riding RO-style VFX atlases (4x3, 256x256 per cell -> 1024x768 transparent PNG)
const ridingAura = sheet("riding", 12, 128, 156);
const lanceCharge = sheet("lancing_charge", 12, 64, 128);
const ironQuake = sheet("iron_quake", 12, 128, 128);
const wingCurrent = sheet("wing_current", 12, 48, 128);

// Brandish Spear RO-style VFX atlases (4x3, 256x256 per cell -> 1024x768 transparent PNG)
const brandishSlam = sheet("brandish_slam", 12, 30, 128);
const brandishDance = sheet("brandish_dance", 12, 56, 156);
const brandishSkirmish = sheet("brandish_skirmish", 12, 24, 128);
const wingRiderSwing = sheet("wing_rider_swing", 12, 64, 128);

const CLASH_ART_RADIUS = 80 * 1.48;
// Slowed playback durations for readable RO-style pacing.
const CLASH_DURATION = 0.65;
const RIPOSTE_DURATION = 0.45;
const RIPOSTE_AOE_DURATION = 0.48;
const SLASH_DURATION = 0.60;
const BOWLING_IMPACT_DURATION = 0.40;
const SPEAR_FLIGHT_LOOP_DURATION = 0.55;
const SPEAR_MARKER_LOOP_DURATION = 1.20;
const SPEAR_FLAG_LOOP_DURATION = 1.10;
const SPEAR_BURST_DURATION = 0.55;
const SPEAR_PILLAR_DURATION = 0.62;
const SPEAR_STAB_BASE_DURATION = 0.8;
const SPEAR_STAB_LIGHT_DURATION = 0.38;
const SPEAR_STAB_HEAVY_DURATION = 0.65;
const SPEAR_STAB_SWEEP_DURATION = 0.6;
const SPEAR_STAB_BLAST_DURATION = 0.46;
const SPEAR_STAB_ORB_DURATION = 0.45;
const SPEAR_STAB_SCATTER_DURATION = 0.52;
const RIDING_AURA_LOOP_DURATION = 0.90;
const LANCE_CHARGE_DURATION = 0.36;
const IRON_QUAKE_DURATION = 0.58;
const WING_CURRENT_DURATION = 0.45;
const BRANDISH_SLAM_DURATION = 0.38;
const BRANDISH_DANCE_DURATION = 0.34;
const BRANDISH_SKIRMISH_DURATION = 0.38;
const WING_RIDER_SWING_DURATION = 0.38;

const QUICKEN_AFTERIMAGE_INTERVAL_MS = 65;
const QUICKEN_AFTERIMAGE_LIFE_MS = 260;
const WING_PHANTOM_TINT = 0x8fe6ff;
const WING_PHANTOM_LIFE_MS = 480;
const WING_PHANTOM_ALPHA = 0.62;

function getLineTexture(url) {
  if (typeof document === "undefined" || !visualNative?.Sprite) return null;
  let entry = lineImageCache.get(url);
  if (!entry) {
    entry = { img: new Image(), tex: null, loaded: false, failed: false };
    entry.img.onload = () => {
      entry.loaded = true;
      try {
        const tmp = visualNative.Sprite.from(entry.img);
        entry.tex = tmp.texture;
        tmp.destroy();
      } catch (error) {
        entry.failed = true;
        onError(error);
      }
    };
    entry.img.onerror = () => { entry.failed = true; };
    entry.img.src = url;
    lineImageCache.set(url, entry);
  }
  return entry.loaded && !entry.failed && entry.tex ? entry : null;
}

function makeCanvasTexture(canvas) {
  const tmp = visualNative.Sprite.from(canvas);
  const tex = tmp.texture;
  tmp.destroy();
  tex?.source?.update?.();
  return tex;
}

function liftGroundSurface(surface, heightOffset) {
  if (heightOffset > 0 && typeof surface?.mesh?.geometry?.translate === "function") {
    surface.mesh.geometry.translate(0, heightOffset, 0);
  }
}

// Unified lightweight ground-boundary visual layer shared by all Knight skills.
// Uses cached procedural Canvas textures projected onto the ground plane via `game.groundSprite`
// so players can read exact hitbox edges (circle / line / cone) without overpowering RO-style VFX.
function hexToRgb(hex) {
  const n = typeof hex === "number" ? hex : parseInt(String(hex).replace("#", ""), 16) || 0xffe082;
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

function getBoundaryTexture(kind, color, halfAngleRad = 0) {
  if (typeof document === "undefined" || !visualNative?.Sprite) return null;
  const deg = kind === "cone" ? Math.max(5, Math.min(180, Math.round(halfAngleRad * 180 / Math.PI))) : 0;
  const key = `${kind}:${color}:${deg}`;
  if (boundaryTexCache.has(key)) return boundaryTexCache.get(key);

  const rgb = hexToRgb(color);
  const canvas = document.createElement("canvas");
  if (kind === "line") {
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const pad = 4;
      const w = canvas.width - pad * 2;
      const h = canvas.height - pad * 2;
      const r = Math.min(22, h / 2);
      ctx.beginPath();
      ctx.roundRect(pad, pad, w, h, r);
      ctx.fillStyle = `rgba(${rgb}, 0.22)`;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = `rgba(${rgb}, 0.96)`;
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
      ctx.stroke();
    }
  } else {
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const cx = 128, cy = 128, rad = 122;
      ctx.beginPath();
      if (kind === "circle") {
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      } else {
        const half = deg * Math.PI / 180;
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, rad, -half, half);
        ctx.closePath();
      }
      const grad = ctx.createRadialGradient(cx, cy, rad * 0.15, cx, cy, rad);
      grad.addColorStop(0.0, `rgba(${rgb}, 0.04)`);
      grad.addColorStop(0.78, `rgba(${rgb}, 0.12)`);
      grad.addColorStop(1.0, `rgba(${rgb}, 0.24)`);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineJoin = "round";
      ctx.lineWidth = 4;
      ctx.strokeStyle = `rgba(${rgb}, 0.9)`;
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.stroke();
    }
  }

  try {
    const tex = makeCanvasTexture(canvas);
    boundaryTexCache.set(key, tex);
    return tex;
  } catch (error) {
    onError(error);
    return null;
  }
}

function showGroundBoundary(game, spec) {
  if (!rangeBoundaryEnabled || game.mochiVisualOnly) return;
  if (typeof game.groundSprite !== "function" || typeof game.addFx !== "function" || !visualNative?.Container) return;

  const {
    kind,
    x,
    y,
    points = null,
    radius = 120,
    length = 160,
    halfWidth = 36,
    halfAngle = Math.PI / 4,
    direction = null,
    color = 0xffe082,
    alpha = 0.28,
    duration = 0.34
  } = spec ?? {};

  let tex = null;
  let ownsTex = false;
  let cx = x, cy = y, sizeX = radius * 2, sizeY = radius * 2, rot = 0;

  if ((kind === "triangle" || kind === "polygon") && Array.isArray(points) && points.length >= 3 && typeof document !== "undefined") {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const pt of points) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const pad = 16;
    minX -= pad; maxX += pad; minY -= pad; maxY += pad;
    cx = (minX + maxX) / 2;
    cy = (minY + maxY) / 2;
    const boxSize = Math.max(8, maxX - minX, maxY - minY);
    sizeX = sizeY = boxSize;
    rot = 0;
    const originX = cx - boxSize / 2;
    const originY = cy - boxSize / 2;
    const cw = 256, ch = 256;
    const pxScale = cw / boxSize;
    // Match groundSprite UV Y-orientation (same as showTriangleTelegraph).
    const toCanvas = pt => ({
      x: (pt.x - originX) * pxScale,
      y: ch - (pt.y - originY) * pxScale
    });
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const rgb = hexToRgb(color);
      ctx.beginPath();
      points.forEach((pt, idx) => {
        const c = toCanvas(pt);
        if (idx === 0) ctx.moveTo(c.x, c.y);
        else ctx.lineTo(c.x, c.y);
      });
      ctx.closePath();
      ctx.fillStyle = `rgba(${rgb}, 0.20)`;
      ctx.fill();
      ctx.lineJoin = "round";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = `rgba(${rgb}, 0.94)`;
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.80)";
      ctx.stroke();
    }
    try {
      tex = makeCanvasTexture(canvas);
      ownsTex = true;
    } catch (error) {
      onError(error);
      return;
    }
  } else {
    tex = getBoundaryTexture(kind, color, halfAngle);
  }
  if (!tex) return;

  if (kind === "line") {
    const dLen = Math.hypot(direction?.x ?? 1, direction?.y ?? 0) || 1;
    const dx = (direction?.x ?? 1) / dLen;
    const dy = (direction?.y ?? 0) / dLen;
    cx = x + dx * (length / 2);
    cy = y + dy * (length / 2);
    sizeX = Math.max(8, length);
    sizeY = Math.max(8, halfWidth * 2);
    rot = Math.atan2(dy, dx);
  } else if (kind === "cone") {
    const dLen = Math.hypot(direction?.x ?? 1, direction?.y ?? 0) || 1;
    const dx = (direction?.x ?? 1) / dLen;
    const dy = (direction?.y ?? 0) / dLen;
    rot = Math.atan2(dy, dx);
  }

  let surface;
  try {
    surface = game.groundSprite(tex, false);
    if (!surface) return;
    liftGroundSurface(surface, 1.4);
    surface.x = cx;
    surface.y = cy;
    surface.size = sizeX;
    surface.sizeY = sizeY;
    surface.rotation = rot;
    surface.alpha = 0;
    surface.visible = true;
  } catch (error) {
    try { surface?.dispose?.(); } catch {}
    onError(error);
    return;
  }

  const totalSec = Math.max(0.14, duration);
  const stage = game.stageId;
  let elapsedSec = 0;
  let disposed = false;
  const view = new visualNative.Container();
  game.addFx({
    view,
    __mochiNinjaFx: true,
    upright: false,
    lift: 0,
    anchor: { x: cx, y: cy },
    update(delta) {
      if (disposed || game.state === "over" || (stage && game.stageId !== stage)) return true;
      elapsedSec += Math.max(0, Number(delta) || 0) / 1000;
      if (elapsedSec >= totalSec) return true;
      const t = elapsedSec / totalSec;
      const fadeIn = Math.min(1, t / 0.14);
      const fadeOut = t <= 0.38 ? 1 : 1 - Math.pow((t - 0.38) / 0.62, 1.4);
      surface.alpha = Math.max(0, Math.min(1, alpha * fadeIn * fadeOut));
      return false;
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      try { surface?.dispose?.(); } catch {}
      if (ownsTex) { try { tex?.destroy?.(true); } catch {} }
      view.destroy({ children: true });
    }
  });
}

function getTelegraphTextures() {
  if (telegraphTexCache) return telegraphTexCache;
  if (typeof document === "undefined" || !visualNative?.Sprite) return null;

  const edgeCanvas = document.createElement("canvas");
  edgeCanvas.width = 256;
  edgeCanvas.height = 64;
  const ectx = edgeCanvas.getContext("2d");
  if (ectx) {
    const grad = ectx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0.00, "rgba(130, 58, 8, 0)");
    grad.addColorStop(0.14, "rgba(135, 62, 10, 0.42)");
    grad.addColorStop(0.28, "rgba(218, 120, 18, 0.82)");
    grad.addColorStop(0.40, "rgba(255, 192, 64, 0.96)");
    grad.addColorStop(0.46, "rgba(255, 248, 212, 1)");
    grad.addColorStop(0.54, "rgba(255, 248, 212, 1)");
    grad.addColorStop(0.60, "rgba(255, 192, 64, 0.96)");
    grad.addColorStop(0.72, "rgba(218, 120, 18, 0.82)");
    grad.addColorStop(0.86, "rgba(135, 62, 10, 0.42)");
    grad.addColorStop(1.00, "rgba(130, 58, 8, 0)");
    ectx.fillStyle = grad;
    ectx.fillRect(0, 0, 256, 64);
  }

  const sparkCanvas = document.createElement("canvas");
  sparkCanvas.width = 128;
  sparkCanvas.height = 128;
  const sctx = sparkCanvas.getContext("2d");
  if (sctx) {
    const glow = sctx.createRadialGradient(64, 64, 2, 64, 64, 60);
    glow.addColorStop(0.00, "rgba(255, 254, 242, 1)");
    glow.addColorStop(0.18, "rgba(255, 224, 130, 0.92)");
    glow.addColorStop(0.45, "rgba(248, 168, 48, 0.42)");
    glow.addColorStop(1.00, "rgba(248, 168, 48, 0)");
    sctx.fillStyle = glow;
    sctx.fillRect(0, 0, 128, 128);

    sctx.fillStyle = "rgba(255, 252, 238, 0.96)";
    sctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = i * Math.PI / 4;
      const r = i % 2 === 0 ? 52 : 9;
      const px = 64 + Math.cos(ang) * r;
      const py = 64 + Math.sin(ang) * r;
      if (i === 0) sctx.moveTo(px, py);
      else sctx.lineTo(px, py);
    }
    sctx.closePath();
    sctx.fill();
  }

  telegraphTexCache = {
    edgeBase: makeCanvasTexture(edgeCanvas),
    spark: makeCanvasTexture(sparkCanvas)
  };
  return telegraphTexCache;
}

function preloadKnightFx(game) {
  if (atlasState.has(game)) return atlasState.get(game);
  if (!visualNative || typeof document === "undefined" || !canUseSharedFxAssets()) return;
  const fx = createSharedFxRuntime(game, visualNative);
  atlasState.set(game, fx);
  for (const atlas of [
    sixSlashes, riposte, riposteAoe, clashSlashes, bowlingImpact, clashShockwave,
    spearFlight, spearGrowth, spearMarker, spearFlag, spearLine, spearBurst, spearPillarBurst,
    spearStabBase, spearStabLight, spearStabHeavy, spearStabSweep,
    spearStabBlast, spearStabBlastRed, spearStabSweepRed, spearStabOrb, spearStabScatterRed,
    ridingAura, lanceCharge, ironQuake, wingCurrent,
    brandishSlam, brandishDance, brandishSkirmish, wingRiderSwing
  ]) {
    void Promise.resolve().then(() => fx.preloadGridAtlas(atlas)).catch(onError);
  }
  getLineTexture(spearLine.texture);
  try { getTelegraphTextures(); } catch (error) { onError(error); }
  return fx;
}

function playAtlas(game, atlas, opts, configure, priority = false) {
  if (game.mochiVisualOnly) return false;
  try {
    const fx = preloadKnightFx(game);
    if (!fx) return false;
    if (!priority && typeof game.fxRoom === "function" && !game.fxRoom()) return true;
    const effect = fx.gridAtlas({ ...atlas, ...opts });
    if (effect) {
      effect.upright = true;
      configure?.(effect);
    }
    return Boolean(effect);
  } catch (error) { onError(error); return false; }
}

// Multiply existing layer colors, never change shared textures or the native
// parent tint (the latter is used by hurt flashes).
const GOLD = 0xffda25;
function goldTint(base) {
  const r = (base >> 16) & 255, g = (base >> 8) & 255, b = base & 255;
  return (r << 16) | (Math.round(g * 218 / 255) << 8) | Math.round(b * 37 / 255);
}

function restoreGold(state) {
  for (const [sprite, record] of state.layers) {
    if (!sprite.destroyed && sprite.tint === record.applied) sprite.tint = record.base;
  }
  state.layers.clear();
}

function applyGold(game, state) {
  const sprites = game.player?.sprite?.sprites;
  const current = new Set(typeof sprites?.values === "function" ? sprites.values() : []);
  for (const [sprite, record] of state.layers) {
    if (current.has(sprite)) continue;
    if (!sprite.destroyed && sprite.tint === record.applied) sprite.tint = record.base;
    state.layers.delete(sprite);
  }
  for (const sprite of current) {
    if (!sprite || sprite.destroyed || typeof sprite.tint !== "number") continue;
    let record = state.layers.get(sprite);
    if (record && sprite.tint === record.applied) continue;
    const base = sprite.tint & 0xffffff;
    record = { base, applied: base === 0xffffff ? GOLD : goldTint(base) };
    sprite.tint = record.applied;
    state.layers.set(sprite, record);
  }
}

// 生成一張半透明金色殘影，跟隨角色當時的位置、貼圖與翻轉方向，在 0.26 秒內淡出。
function spawnQuickenAfterimage(game) {
  if (game.mochiVisualOnly || !visualNative?.Container || !visualNative?.Sprite || typeof game.addFx !== "function") return;
  const player = game.player;
  const sprites = player?.sprite?.sprites;
  const sources = typeof sprites?.values === "function" ? [...sprites.values()] : [];
  if (!sources.length) return;

  const view = new visualNative.Container();
  let copied = 0;
  for (const src of sources) {
    if (!src || src.destroyed || !src.texture || src.visible === false) continue;
    try {
      const ghost = new visualNative.Sprite(src.texture);
      if (src.anchor && ghost.anchor?.set) ghost.anchor.set(src.anchor.x ?? 0.5, src.anchor.y ?? 1);
      if (src.scale && ghost.scale?.set) ghost.scale.set(src.scale.x, src.scale.y);
      ghost.x = src.x ?? 0;
      ghost.y = src.y ?? 0;
      ghost.rotation = src.rotation ?? 0;
      ghost.tint = GOLD;
      ghost.alpha = (typeof src.alpha === "number" ? src.alpha : 1) * 0.55;
      view.addChild(ghost);
      copied++;
    } catch { /* 略過單一圖層 */ }
  }
  if (!copied) {
    view.destroy({ children: true });
    return;
  }

  let life = QUICKEN_AFTERIMAGE_LIFE_MS;
  const ax = player.x, ay = player.y;
  game.addFx({
    view,
    __mochiNinjaFx: true,
    upright: true,
    anchor: { x: ax, y: ay },
    lift: 0,
    update(delta) {
      life -= Math.max(0, Number(delta) || 0);
      const t = Math.max(0, life / QUICKEN_AFTERIMAGE_LIFE_MS);
      view.alpha = t * 0.55;
      return life <= 0 || game.state === "over";
    },
    destroy() {
      view.destroy({ children: true });
    }
  });
}

function showGold(game) {
  if (game.mochiVisualOnly || !visualNative?.Container || typeof game.addFx !== "function") return;
  const canShow = () => ALLOW_ANY_WEAPON_FOR_TEST || game.loadout?.weapon?.wtype === TWO_HAND_SWORD;
  const existing = quickenTint.get(game);
  if (existing) {
    if (canShow()) applyGold(game, existing);
    return;
  }
  const state = { layers: new Map(), afterimageCd: 0 };
  const view = new visualNative.Container();
  const effect = {
    view, __mochiNinjaFx: true, upright: true,
    anchor: { x: game.player.x, y: game.player.y }, lift: 0,
    update(delta) {
      try {
        if (game.player?.dead || game.state === "over" || !(game.buffValue("twoHandQuicken") > 0)) return true;
        if (canShow()) {
          applyGold(game, state);
          state.afterimageCd -= Math.max(0, Number(delta) || 0);
          if (state.afterimageCd <= 0) {
            state.afterimageCd = QUICKEN_AFTERIMAGE_INTERVAL_MS;
            spawnQuickenAfterimage(game);
          }
        } else {
          restoreGold(state);
        }
        return false;
      } catch (error) { onError(error); return true; }
    },
    destroy() {
      try { restoreGold(state); }
      finally {
        if (quickenTint.get(game) === state) quickenTint.delete(game);
        view.destroy({ children: true });
      }
    }
  };
  quickenTint.set(game, state);
  try {
    game.addFx(effect);
    if (canShow()) applyGold(game, state);
  } catch (error) { effect.destroy(); throw error; }
}

export function installKnightFx(native, coneEffect) {
  visualNative = native;
  if (native.hooks?.start && !installed.has(native.hooks)) {
    installed.add(native.hooks);
    native.hooks.start.push(game => {
      try {
        if (native.getJobLineage?.(game.classDef?.id)?.includes("knight")) preloadKnightFx(game);
      } catch (error) { onError(error); }
    });
  }
  primitives = {
    cone: coneEffect,
    ring: (x, y, radius, color) => native.liftEffect(native.ringBurstEffect(x, y - 25, radius, color), 25)
  };
}

function draw(game, create) {
  if (!primitives || typeof game.addFx !== "function" || (typeof game.fxRoom === "function" && !game.fxRoom())) return;
  try {
    const effect = create(primitives);
    if (effect) game.addFx(effect);
  } catch (error) {
    console.warn("[knight-fx]", error);
  }
}

const angle = direction => Math.atan2(direction.y, direction.x);
const cone = (game, { x, y, direction, radius, halfAngle }) =>
  draw(game, fx => fx.cone(game, x, y, angle(direction), radius, halfAngle));
const ring = (game, { x, y, radius }, color) => draw(game, fx => fx.ring(x, y, radius, color));

// Two-Hand Quicken
export function showQuickenCast(game, { x, y, duration }) {
  try { showGold(game); } catch (error) { onError(error); }
}
// Dominant authored riposte stroke runs from (-88,50) to (85,-57).
const RIPOSTE_ART_ANGLE = Math.atan2(-107, 173);
function projectedAtlasHeading(game, x, y, targetX, targetY, artAngle) {
  let dx = targetX - x, dy = targetY - y;
  if (typeof game.screenPos === "function") {
    try {
      const from = game.screenPos(x, y, 30);
      const to = game.screenPos(targetX, targetY, 30);
      const sx = to.x - from.x, sy = to.y - from.y;
      if (Number.isFinite(sx) && Number.isFinite(sy) && Math.hypot(sx, sy) > 1e-6) {
        dx = sx; dy = sy;
      }
    } catch { /* World-space fallback for headless/early renderer states. */ }
  }
  return Number.isFinite(dx) && Number.isFinite(dy) && Math.hypot(dx, dy) > 1e-6
    ? Math.atan2(dy, dx) - artAngle : 0;
}
// Computes screen-space foreshortening ratio for upright billboard atlases so a
// directional spear VFX's visual tip lands on the exact world endpoint (x + dx*len, y + dy*len)
// in every direction (including vertical north/south where the 3D camera foreshortens Y).
function projectedLengthRatio(game, x, y, dx, dy, dist, lift = 26) {
  if (typeof game.screenPos !== "function" || !(dist > 1e-3)) return 1;
  try {
    const o = game.screenPos(x, y, lift);
    const t = game.screenPos(x + dx * dist, y + dy * dist, lift);
    const ref = game.screenPos(x + dist, y, lift);
    const refLen = Math.hypot(ref.x - o.x, ref.y - o.y);
    const projLen = Math.hypot(t.x - o.x, t.y - o.y);
    if (Number.isFinite(refLen) && refLen > 1e-3 && Number.isFinite(projLen) && projLen > 1e-3) {
      return Math.max(0.55, Math.min(1.15, projLen / refLen));
    }
  } catch {}
  return 1;
}

function orientProjectedAtlas(game, effect, x, y, targetX, targetY, artAngle) {
  const apply = () => {
    if (!effect.view) return;
    effect.view.rotation = projectedAtlasHeading(game, x, y, targetX, targetY, artAngle);
    const plane = effect.view.children?.[0];
    if (plane) plane.rotation = 0;
  };
  apply();
  if (typeof effect.update === "function") {
    const original = effect.update.bind(effect);
    effect.update = delta => {
      const done = original(delta);
      if (!done) {
        try { apply(); } catch (error) { onError(error); }
      }
      return done;
    };
  }
}
export function showRiposte(game, { x, y, targetX, targetY, radius }) {
  if (game.mochiVisualOnly) return;
  const aoeRadius = Math.max(80, radius || 120);
  showGroundBoundary(game, {
    kind: "circle", x, y, radius: aoeRadius, color: 0xffdf78, alpha: 0.26, duration: RIPOSTE_AOE_DURATION
  });
  // 優先播放 360° 必爆範圍斬擊特效（以玩家為中心覆蓋反擊範圍）
  if (playAtlas(game, riposteAoe, {
    anchor: { x, y }, lift: 24, scale: aoeRadius / 96,
    fps: riposteAoe.frameCount / RIPOSTE_AOE_DURATION
  }, effect => {
    effect.upright = false;
  }, true)) {
    return;
  }
  if (!playAtlas(game, riposte, {
    anchor: { x: targetX, y: targetY }, lift: 30, scale: 0.96,
    fps: riposte.frameCount / RIPOSTE_DURATION
  }, effect => orientProjectedAtlas(game, effect, x, y, targetX, targetY, RIPOSTE_ART_ANGLE))) {
    ring(game, { x, y, radius: aoeRadius }, 0xffdf78);
  }
}
export function showFocusSlash(game, { x, y, index }) {}
export function showRiftScar(game, { x, y, direction, radius, halfAngle, lifetime }) {}
export function showRiftBurst(game, scar) {
  if (scar.kind === "point") {
    showGroundBoundary(game, { kind: "circle", x: scar.x, y: scar.y, radius: scar.radius, color: 0x9fd0ff, alpha: 0.28, duration: 0.35 });
    ring(game, scar, 0x9fd0ff);
  } else {
    showGroundBoundary(game, { kind: "cone", x: scar.x, y: scar.y, direction: scar.direction, radius: scar.radius, halfAngle: scar.halfAngle, color: 0x9fd0ff, alpha: 0.26, duration: 0.35 });
    cone(game, scar);
  }
}

// Bowling Bash
export function showBowlingBashSwing(game, swing) {
  if (game.mochiVisualOnly) return;
  showGroundBoundary(game, {
    kind: "cone", x: swing.x, y: swing.y, direction: swing.direction,
    radius: swing.radius, halfAngle: swing.halfAngle, color: 0xffe082, alpha: 0.24, duration: SLASH_DURATION * 0.72
  });
  let hasClash = false;
  try { hasClash = (game.runItems?.deityLevel?.("bowling_bash") ?? 0) > 0; }
  catch (error) { onError(error); }
  if (hasClash) {
    if (!playAtlas(game, clashSlashes, {
      anchor: { x: swing.x, y: swing.y }, lift: 25,
      scale: swing.radius / 150, fps: clashSlashes.frameCount / SLASH_DURATION
    }, effect => orientProjectedAtlas(game, effect, swing.x, swing.y,
      swing.x + swing.direction.x * swing.radius,
      swing.y + swing.direction.y * swing.radius, 0))) cone(game, swing);
    return;
  }
  if (!playAtlas(game, sixSlashes, {
    anchor: { x: swing.x, y: swing.y }, lift: 25,
    direction: swing.direction, scale: swing.radius / 150, fps: sixSlashes.frameCount / SLASH_DURATION
  })) cone(game, swing);
}
export function showBowlingBashLaunch(game, { x, y, direction, distance, duration }) {
  showBashLaunch(game, { x, y, facingX: direction.x, facingY: direction.y, distance, duration });
}
export function showBowlingBashCollision(game, { x, y, radius }) {
  if (game.mochiVisualOnly) return;
  showGroundBoundary(game, {
    kind: "circle", x, y, radius, color: 0xffe6c7, alpha: 0.24, duration: BOWLING_IMPACT_DURATION
  });
  if (!playAtlas(game, bowlingImpact, {
    anchor: { x, y }, lift: 25, scale: radius / 30, fps: bowlingImpact.frameCount / BOWLING_IMPACT_DURATION
  })) ring(game, { x, y, radius }, 0xffe6c7);
}
export function showInertiaTransfer(game, { x, y, direction, distance }) {}

function addClashRangeRing(game, effect, { x, y, radius }) {
  if (typeof game.zoneDecal !== "function" || typeof effect?.update !== "function") return false;
  let decal, disposed = false, elapsed = 0;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    try { decal?.dispose?.(); } catch (error) { onError(error); }
  };
  const paint = () => {
    const t = Math.min(1, Math.max(0, elapsed / (CLASH_DURATION * 1000)));
    const q = Math.min(1, t / 0.62), growth = 1 - (1 - q) ** 3;
    const fade = Math.min(1, Math.max(0, (t - 0.55) / 0.45));
    const opacity = 1 - fade * fade * (3 - 2 * fade);
    decal.w = decal.h = 2 * radius * (5 + 75 * growth) / 80;
    decal.alpha = opacity * 0.72;
  };
  try {
    decal = game.zoneDecal("ring", 0.94);
    if (!decal) return false;
    decal.x = x;
    decal.y = y;
    decal.progress = 1;
    decal.setTint?.(0.94, 0.88, 1);
    paint();
    const update = effect.update.bind(effect);
    const destroy = effect.destroy?.bind(effect);
    effect.update = delta => {
      const done = update(delta);
      if (done) { dispose(); return true; }
      try {
        elapsed += Math.max(0, Number(delta) || 0);
        paint();
      } catch (error) { onError(error); dispose(); }
      return done;
    };
    effect.destroy = () => {
      dispose();
      if (destroy) destroy();
      else effect.view?.destroy?.({ children: true });
    };
    return true;
  } catch (error) { dispose(); onError(error); return false; }
}

function fallbackClashRing(game, burst) {
  if (visualNative?.Container && typeof game.addFx === "function" && typeof game.zoneDecal === "function") {
    let effect;
    try {
      const view = new visualNative.Container();
      let elapsed = 0;
      effect = {
        view, __mochiNinjaFx: true, upright: false, lift: 0,
        anchor: { x: burst.x, y: burst.y },
        update(delta) { elapsed += delta; return elapsed >= CLASH_DURATION * 1000; },
        destroy() { view.destroy({ children: true }); }
      };
      if (addClashRangeRing(game, effect, burst)) {
        game.addFx(effect);
        return;
      }
      effect.destroy();
    } catch (error) {
      try { effect?.destroy?.(); } catch {}
      onError(error);
    }
  }
  ring(game, burst, 0xc9b6ff);
}

export function showClashShockwave(game, burst) {
  if (game.mochiVisualOnly || !Number.isFinite(burst.radius) || burst.radius <= 0) return;
  if (!playAtlas(game, clashShockwave, {
    anchor: { x: burst.x, y: burst.y }, lift: 0,
    scale: burst.radius / CLASH_ART_RADIUS,
    fps: clashShockwave.frameCount / CLASH_DURATION
  }, effect => {
    effect.upright = false;
    addClashRangeRing(game, effect, burst);
  }, true)) fallbackClashRing(game, burst);
}

// Spear Stab
// Art tip distance (pixels from originX=24 in a 256px cell) for base/light/heavy thrust sheets.
const SPEAR_STAB_ART_TIP = 216;

export function showSpearStabThrust(game, { x, y, direction, length, halfWidth, index, totalHits = 3 }) {
  if (game.mochiVisualOnly) return;
  const dLen = Math.hypot(direction?.x ?? 1, direction?.y ?? 0) || 1;
  const dx = (direction?.x ?? 1) / dLen;
  const dy = (direction?.y ?? 0) / dLen;
  const len = length || 190;
  const multi = (game.stats?.ext?.knightMultiPierce ?? 0) > 0;
  let atlas = spearStabBase;
  let duration = SPEAR_STAB_BASE_DURATION;
  if (multi) {
    const isHeavy = index >= Math.max(1, totalHits - 1);
    atlas = isHeavy ? spearStabHeavy : spearStabLight;
    duration = isHeavy ? SPEAR_STAB_HEAVY_DURATION : SPEAR_STAB_LIGHT_DURATION;
  }
  // Exact 1:1 visual-to-hitbox length match across all 360 degrees (accounts for camera foreshortening),
  // so the spear tip lands directly on `tipPos` where the charging orb spawns.
  const projRatio = projectedLengthRatio(game, x, y, dx, dy, len, 26);
  const scale = Math.max(0.55, (len / SPEAR_STAB_ART_TIP) * projRatio);

  showGroundBoundary(game, {
    kind: "line", x, y, direction: { x: dx, y: dy }, length: len, halfWidth: halfWidth || 34,
    color: 0xfff0b3, alpha: 0.44, duration: Math.max(0.55, duration)
  });
  playAtlas(game, atlas, {
    anchor: { x, y },
    lift: 26,
    scale,
    fps: atlas.frameCount / duration
  }, effect => {
    effect.upright = true;
    orientProjectedAtlas(game, effect, x, y, x + dx * len, y + dy * len, 0);
  }, true);
}

export function showSpearSweep(game, sweep) {
  if (game.mochiVisualOnly) return;
  const { x, y, direction, radius, halfAngle } = sweep;
  const dLen = Math.hypot(direction?.x ?? 1, direction?.y ?? 0) || 1;
  const dx = (direction?.x ?? 1) / dLen;
  const dy = (direction?.y ?? 0) / dLen;
  const r = radius || 142;
  showGroundBoundary(game, {
    kind: "cone", x, y, direction: { x: dx, y: dy }, radius: r, halfAngle: halfAngle ?? Math.PI / 2,
    color: 0xf4f7ff, alpha: 0.24, duration: SPEAR_STAB_SWEEP_DURATION
  });
  const scale = Math.max(0.75, r / 112);
  if (!playAtlas(game, spearStabSweep, {
    anchor: { x, y },
    lift: 0,
    scale,
    fps: spearStabSweep.frameCount / SPEAR_STAB_SWEEP_DURATION
  }, effect => {
    effect.upright = false;
    orientProjectedAtlas(game, effect, x, y, x + dx * r, y + dy * r, 0);
  }, true)) {
    cone(game, sweep);
  }
}

export function showPiercingBlast(game, burst) {
  if (game.mochiVisualOnly) return;
  const { x, y, radius, direction, length, halfWidth, halfAngle } = burst;
  const dLen = Math.hypot(direction?.x ?? 1, direction?.y ?? 0) || 1;
  const dx = (direction?.x ?? 1) / dLen;
  const dy = (direction?.y ?? 0) / dLen;
  const isSweepBlast = !length;
  if (isSweepBlast) {
    showGroundBoundary(game, {
      kind: "cone", x, y, direction: { x: dx, y: dy }, radius: radius || 178,
      halfAngle: halfAngle ?? Math.PI / 2, color: 0xff6b6b, alpha: 0.26, duration: SPEAR_STAB_BLAST_DURATION
    });
  } else {
    showGroundBoundary(game, {
      kind: "circle", x, y, radius: radius || 70, color: 0xff6b6b, alpha: 0.24, duration: SPEAR_STAB_BLAST_DURATION
    });
    showGroundBoundary(game, {
      kind: "line", x, y, direction: { x: dx, y: dy }, length: length || 120,
      halfWidth: halfWidth || Math.max(24, (radius || 70) * 0.45), color: 0xff6b6b, alpha: 0.22, duration: SPEAR_STAB_BLAST_DURATION
    });
  }
  const spawn = () => {
    if (isSweepBlast) {
      const sweepR = radius || 178;
      const scale = Math.max(0.95, sweepR / 112);
      if (!playAtlas(game, spearStabSweepRed, {
        anchor: { x, y },
        lift: 0,
        scale,
        fps: spearStabSweepRed.frameCount / SPEAR_STAB_BLAST_DURATION
      }, effect => {
        effect.upright = false;
        orientProjectedAtlas(game, effect, x, y, x + dx * sweepR, y + dy * sweepR, 0);
      }, true)) {
        ring(game, burst, 0xff5a5a);
      }
      return;
    }
    const blastR = radius || 70;
    const trailL = length || 120;
    const projRatio = projectedLengthRatio(game, x, y, dx, dy, trailL, 26);
    const scale = Math.max(0.8, (blastR / 62) * projRatio);
    // Center the red blast trail along the actual line hitbox [x..x+dx*trailL].
    const midX = x + dx * (trailL * 0.42);
    const midY = y + dy * (trailL * 0.42);
    const trailScale = Math.max(0.85, (trailL / 180) * projRatio);
    if (!playAtlas(game, spearStabBlastRed, {
      anchor: { x: midX, y: midY },
      lift: 26,
      scale: trailScale,
      fps: spearStabBlastRed.frameCount / SPEAR_STAB_BLAST_DURATION
    }, effect => {
      effect.upright = true;
      orientProjectedAtlas(game, effect, midX, midY, midX + dx * trailL, midY + dy * trailL, 0);
    }, true)) {
      if (!playAtlas(game, spearStabBlast, {
        anchor: { x, y },
        lift: 26,
        scale,
        fps: spearStabBlast.frameCount / SPEAR_STAB_BLAST_DURATION
      }, effect => {
        effect.upright = true;
        orientProjectedAtlas(game, effect, x, y, x + dx * trailL, y + dy * trailL, 0);
      }, true)) {
        ring(game, burst, 0xff6b5a);
      }
    }
  };
  spawn();
}

export function showSpearStabOrb(game, { x, y, hitIndex, totalHits, duration = 0.28 }) {
  if (game.mochiVisualOnly) return;
  const scale = 0.26 + Math.max(0, hitIndex) * 0.12;
  const isFinal = hitIndex >= totalHits - 1;
  playAtlas(game, spearStabOrb, {
    anchor: { x, y },
    lift: 26,
    scale,
    fps: spearStabOrb.frameCount / Math.max(0.18, isFinal ? SPEAR_STAB_ORB_DURATION : duration),
    loop: false
  }, effect => {
    effect.upright = true;
    if (effect.view && !effect.view.destroyed) {
      effect.view.alpha = Math.min(1, 0.75 + hitIndex * 0.08);
    }
  }, true);
}

export function showSpearStabScatter(game, { x, y, direction, radius, totalHits = 3 }) {
  if (game.mochiVisualOnly) return;
  const r = radius || 160;
  const dLen = Math.hypot(direction?.x ?? 1, direction?.y ?? 0) || 1;
  const dx = (direction?.x ?? 1) / dLen;
  const dy = (direction?.y ?? 0) / dLen;
  showGroundBoundary(game, {
    kind: "cone", x, y, direction: { x: dx, y: dy }, radius: r, halfAngle: Math.PI / 4,
    color: 0xff6b6b, alpha: 0.26, duration: SPEAR_STAB_SCATTER_DURATION
  });
  const projRatio = projectedLengthRatio(game, x, y, dx, dy, r, 26);
  const scale = Math.max(0.75, (r / 204) * projRatio);
  if (!playAtlas(game, spearStabScatterRed, {
    anchor: { x, y },
    lift: 26,
    scale,
    fps: spearStabScatterRed.frameCount / SPEAR_STAB_SCATTER_DURATION
  }, effect => {
    effect.upright = true;
    orientProjectedAtlas(game, effect, x, y, x + dx * r, y + dy * r, 0);
  }, true)) {
    ring(game, { x, y, radius: r }, 0xff5a5a);
  }
}

// Spear Boomerang
const nativeViewBackup = new WeakMap();
function forceHideNative(projectile) {
  const pv = projectile?.view;
  if (!pv || pv.destroyed) return;
  if (!nativeViewBackup.has(projectile)) {
    nativeViewBackup.set(projectile, {
      visible: pv.visible,
      alpha: pv.alpha,
      renderable: pv.renderable
    });
  }
  pv.visible = false;
  pv.alpha = 0;
  pv.renderable = false;
}
function restoreNative(projectile) {
  const pv = projectile?.view;
  const saved = nativeViewBackup.get(projectile);
  if (!pv || pv.destroyed || !saved) return;
  pv.visible = saved.visible;
  pv.alpha = saved.alpha;
  pv.renderable = saved.renderable;
  nativeViewBackup.delete(projectile);
}

export function showSpearFlight(game, projectile, baseRadiusOverride) {
  if (game.mochiVisualOnly || !projectile) return false;
  const baseRadius = Math.max(1, baseRadiusOverride || projectile.radius || 22);
  let mounted = false;
  const ok = playAtlas(game, spearFlight, {
    anchor: { x: projectile.x, y: projectile.y + 30 },
    lift: 30,
    scale: 0.72,
    fps: spearFlight.frameCount / SPEAR_FLIGHT_LOOP_DURATION,
    loop: true
  }, effect => {
    mounted = true;
    const view = effect.view;
    const initScaleX = view?.scale?.x || 1;
    const initScaleY = view?.scale?.y || 1;
    let elapsedMs = 0;
    forceHideNative(projectile);

    const sync = () => {
      forceHideNative(projectile);
      effect.anchor.x = projectile.x;
      effect.anchor.y = projectile.y + 30;
      if (view && !view.destroyed) {
        view.scale.set(initScaleX, initScaleY);
        view.rotation = projectedAtlasHeading(
          game, projectile.x, projectile.y + 30,
          projectile.x + projectile.vx, projectile.y + 30 + projectile.vy, 0
        );
        const plane = view.children?.[0];
        if (plane) plane.rotation = 0;
      }
    };
    sync();
    const original = typeof effect.update === "function" ? effect.update.bind(effect) : null;
    effect.update = delta => {
      if (projectile.dead || projectile.life <= 0 || game.state === "over") return true;
      elapsedMs += Math.max(0, Number(delta) || 0);
      try { sync(); } catch (error) { onError(error); }
      const done = original ? original(delta) : false;
      if (done && !projectile.dead && projectile.life > 0 && game.state !== "over") {
        if (elapsedMs >= 100) showSpearFlight(game, projectile, baseRadius);
        else restoreNative(projectile);
      }
      return done;
    };
  }, true);
  if (!ok || !mounted) {
    restoreNative(projectile);
    return false;
  }
  showSpearGrowthAura(game, projectile, baseRadius);
  return true;
}

export function showSpearGrowthAura(game, projectile, baseRadiusOverride) {
  if (game.mochiVisualOnly || !projectile) return false;
  const baseRadius = Math.max(1, baseRadiusOverride || projectile.radius || 22);
  const totalLife = Math.max(0.2, projectile.life || 0.8);
  return playAtlas(game, spearGrowth, {
    anchor: { x: projectile.x, y: projectile.y + 30 },
    lift: 28,
    scale: 0.72,
    fps: spearGrowth.frameCount / totalLife,
    loop: false
  }, effect => {
    const view = effect.view;
    const initScaleX = view?.scale?.x || 1;
    const initScaleY = view?.scale?.y || 1;

    const sync = () => {
      effect.anchor.x = projectile.x;
      effect.anchor.y = projectile.y + 30;
      const ratio = Math.max(0.5, (projectile.radius || baseRadius) / baseRadius);
      const growing = ratio > 1.02;
      const auraScale = growing ? Math.max(0.9, ratio * 1.15) : 0.45;
      if (view && !view.destroyed) {
        view.scale.set(initScaleX * auraScale, initScaleY * auraScale);
        view.alpha = growing ? Math.min(1, 0.58 + (ratio - 1) * 0.55) : 0.22;
        view.rotation = projectedAtlasHeading(
          game, projectile.x, projectile.y + 30,
          projectile.x + projectile.vx, projectile.y + 30 + projectile.vy, 0
        );
        const plane = view.children?.[0];
        if (plane) plane.rotation = 0;
      }
    };
    sync();
    const original = typeof effect.update === "function" ? effect.update.bind(effect) : null;
    effect.update = delta => {
      if (projectile.dead || projectile.life <= 0 || game.state === "over") return true;
      try { sync(); } catch (error) { onError(error); }
      return original ? original(delta) : false;
    };
  }, true);
}

export function showSpearRecall(game, { x, y }) {}
export function showCloudPiercerGrowth(game, { projectile, scale }) {
  if (game.mochiVisualOnly || !projectile) return;
  showGroundBoundary(game, {
    kind: "circle",
    x: projectile.x,
    y: projectile.y + 30,
    radius: Math.max(24, (projectile.radius || 22) * 1.15),
    color: 0xffe49c,
    alpha: 0.36,
    duration: 0.24
  });
}

function attachLoopingMarkerAtlas(game, atlas, marker, { lift, scale, loopDuration, upright }) {
  return playAtlas(game, atlas, {
    anchor: { x: marker.x, y: marker.y },
    lift,
    scale,
    fps: atlas.frameCount / loopDuration,
    loop: true
  }, effect => {
    effect.upright = upright;
    let elapsedMs = 0;
    const isAlive = () =>
      !marker.consumed && game.time < marker.until && game.stageId === marker.stage && game.state !== "over";
    const original = typeof effect.update === "function" ? effect.update.bind(effect) : null;
    effect.update = delta => {
      if (!isAlive()) return true;
      elapsedMs += Math.max(0, Number(delta) || 0);
      const done = original ? original(delta) : false;
      if (done && isAlive() && elapsedMs >= 150) {
        attachLoopingMarkerAtlas(game, atlas, marker, { lift, scale, loopDuration, upright });
      }
      return done;
    };
  }, true);
}

export function showSpearMarker(game, marker) {
  if (game.mochiVisualOnly) return;
  const runeOk = attachLoopingMarkerAtlas(game, spearMarker, marker, {
    lift: 0,
    scale: 0.65,
    loopDuration: SPEAR_MARKER_LOOP_DURATION,
    upright: false
  });
  attachLoopingMarkerAtlas(game, spearFlag, marker, {
    lift: 0,
    scale: 0.72,
    loopDuration: SPEAR_FLAG_LOOP_DURATION,
    upright: true
  });
  if (!runeOk) {
    ring(game, { ...marker, radius: 36 }, 0xffe4a0);
  }
}

export function showBattlefieldLine(game, { fromX, fromY, toX, toY, halfWidth }) {
  ring(game, { x: fromX, y: fromY, radius: halfWidth }, 0xffe4a0);
  ring(game, { x: toX, y: toY, radius: halfWidth }, 0xffe4a0);
}

export function showTriangleTelegraph(game, { points, drawDuration = 0.22, pauseDuration = 0.75, stage }) {
  if (game.mochiVisualOnly || !Array.isArray(points) || points.length !== 3) return;
  if (typeof document === "undefined" || typeof game.groundSprite !== "function" ||
      !visualNative?.Container || !visualNative?.Sprite) return;

  const [a, b, c] = points;
  const edges = [
    [a, b],
    [b, c],
    [c, a]
  ];
  const rawMinX = Math.min(a.x, b.x, c.x) - 24;
  const rawMaxX = Math.max(a.x, b.x, c.x) + 24;
  const rawMinY = Math.min(a.y, b.y, c.y) - 24;
  const rawMaxY = Math.max(a.y, b.y, c.y) + 24;
  const boxCX = (rawMinX + rawMaxX) / 2;
  const boxCY = (rawMinY + rawMaxY) / 2;
  const boxSize = Math.max(4, rawMaxX - rawMinX, rawMaxY - rawMinY);
  const boxW = boxSize;
  const boxH = boxSize;
  const minX = boxCX - boxSize / 2;
  const minY = boxCY - boxSize / 2;
  const maxCanvas = 512;
  const cw = maxCanvas;
  const ch = maxCanvas;
  const pxScale = maxCanvas / boxSize;

  const FLIP_FILL_X = false;
  const FLIP_FILL_Y = true;
  const toCanvas = pt => {
    const cx = (pt.x - minX) * pxScale;
    const cy = (pt.y - minY) * pxScale;
    return {
      x: FLIP_FILL_X ? cw - cx : cx,
      y: FLIP_FILL_Y ? ch - cy : cy
    };
  };
  const ca = toCanvas(a), cb = toCanvas(b), cc = toCanvas(c);
  const centroid = { x: (ca.x + cb.x + cc.x) / 3, y: (ca.y + cb.y + cc.y) / 3 };
  const lerpPt = (u, v, t) => ({ x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t });

  const fillCanvas = document.createElement("canvas");
  fillCanvas.width = cw;
  fillCanvas.height = ch;
  const ctx = fillCanvas.getContext("2d");
  if (ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ca.x, ca.y);
    ctx.lineTo(cb.x, cb.y);
    ctx.lineTo(cc.x, cc.y);
    ctx.closePath();
    ctx.fillStyle = "rgba(232, 162, 46, 0.34)";
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(138, 68, 12, 0.42)";
    ctx.lineWidth = Math.max(3, 8 * pxScale);
    ctx.stroke();

    ctx.lineCap = "round";
    for (const ratio of [0.72, 0.44]) {
      const ia = lerpPt(centroid, ca, ratio);
      const ib = lerpPt(centroid, cb, ratio);
      const ic = lerpPt(centroid, cc, ratio);
      ctx.beginPath();
      ctx.moveTo(ia.x, ia.y);
      ctx.lineTo(ib.x, ib.y);
      ctx.lineTo(ic.x, ic.y);
      ctx.closePath();
      ctx.strokeStyle = "rgba(176, 104, 22, 0.38)";
      ctx.lineWidth = Math.max(2, 4.4 * pxScale);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 240, 188, 0.88)";
      ctx.lineWidth = Math.max(1.2, 2.2 * pxScale);
      ctx.stroke();
    }

    for (const [u, v] of [[ca, cb], [cb, cc], [cc, ca]]) {
      const len = Math.hypot(v.x - u.x, v.y - u.y);
      const count = Math.max(3, Math.floor(len / (22 * pxScale)));
      for (let k = 1; k < count; k++) {
        const frac = k / count;
        const px = u.x + (v.x - u.x) * frac;
        const py = u.y + (v.y - u.y) * frac;
        ctx.fillStyle = "rgba(148, 76, 14, 0.55)";
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1.8, 3.6 * pxScale), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 252, 232, 0.98)";
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1.1, 2.0 * pxScale), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  let fillTex, fillSurface;
  const edgeBaseSurfaces = [];
  const beamSurfaces = [];
  const tipSparkSurfaces = [];
  const vertexSparkSurfaces = [];
  const lineEntry = getLineTexture(spearLine.texture);
  let shared = null;
  try { shared = getTelegraphTextures(); } catch (error) { onError(error); }

  const disposeAll = () => {
    try { fillSurface?.dispose?.(); } catch {}
    try { fillTex?.destroy?.(true); } catch {}
    for (const list of [edgeBaseSurfaces, beamSurfaces, tipSparkSurfaces, vertexSparkSurfaces]) {
      for (const s of list) {
        try { s?.dispose?.(); } catch {}
      }
      list.length = 0;
    }
  };

  try {
    fillTex = makeCanvasTexture(fillCanvas);
    fillSurface = game.groundSprite(fillTex, false);
    liftGroundSurface(fillSurface, 2.2);
    fillSurface.x = boxCX;
    fillSurface.y = boxCY;
    fillSurface.size = boxW;
    fillSurface.sizeY = boxH;
    fillSurface.rotation = 0;
    fillSurface.alpha = 0;
    fillSurface.visible = false;

    if (shared?.edgeBase) {
      for (let i = 0; i < 3; i++) {
        const base = game.groundSprite(shared.edgeBase, false);
        liftGroundSurface(base, 2.4);
        base.visible = false;
        edgeBaseSurfaces.push(base);
      }
    }

    if (lineEntry) {
      const iw = lineEntry.img.naturalWidth || lineEntry.img.width;
      const ih = lineEntry.img.naturalHeight || lineEntry.img.height;
      for (let i = 0; i < 3; i++) {
        const s = game.groundSprite(lineEntry.tex, true);
        if (typeof s.setAtlasRegion === "function") {
          liftGroundSurface(s, 2.6);
          s.visible = false;
          s.__srcW = iw;
          s.__srcH = ih;
          beamSurfaces.push(s);
        } else {
          s.dispose?.();
        }
      }
    }

    if (shared?.spark) {
      for (let i = 0; i < 3; i++) {
        const tip = game.groundSprite(shared.spark, true);
        liftGroundSurface(tip, 2.8);
        tip.visible = false;
        tipSparkSurfaces.push(tip);

        const corner = game.groundSprite(shared.spark, true);
        liftGroundSurface(corner, 2.8);
        corner.x = points[i].x;
        corner.y = points[i].y;
        corner.size = corner.sizeY = 64;
        corner.rotation = 0;
        corner.alpha = 0.9;
        corner.visible = true;
        vertexSparkSurfaces.push(corner);
      }
    }
  } catch (error) {
    disposeAll();
    onError(error);
    return;
  }

  const totalSec = drawDuration + pauseDuration;
  let elapsedSec = 0;
  let disposed = false;

  const paintAll = (drawP, chargeRatio) => {
    for (let i = 0; i < 3; i++) {
      const edgeStart = i * 0.16;
      const localP = Math.max(0, Math.min(1, (drawP - edgeStart) / 0.68));
      const [u, v] = edges[i];
      const dx = v.x - u.x, dy = v.y - u.y;
      const fullLen = Math.hypot(dx, dy);

      if (localP <= 0.01 || fullLen < 1) {
        if (edgeBaseSurfaces[i]) edgeBaseSurfaces[i].visible = false;
        if (beamSurfaces[i]) beamSurfaces[i].visible = false;
        if (tipSparkSurfaces[i]) tipSparkSurfaces[i].visible = false;
        continue;
      }

      const curLen = fullLen * localP;
      const ang = Math.atan2(dy, dx);
      const midX = u.x + Math.cos(ang) * curLen / 2;
      const midY = u.y + Math.sin(ang) * curLen / 2;
      const flashBoost = chargeRatio > 0.8 ? (chargeRatio - 0.8) / 0.2 : 0;

      const base = edgeBaseSurfaces[i];
      if (base) {
        base.x = midX;
        base.y = midY;
        base.size = curLen + 8;
        base.sizeY = 30 + flashBoost * 12 + Math.sin(elapsedSec * 12) * 2.5;
        base.rotation = ang;
        base.alpha = Math.min(1, 0.92 + flashBoost * 0.08);
        base.visible = true;
      }

      const beam = beamSurfaces[i];
      if (beam) {
        const frame = chargeRatio > 0.9 ? (10 + Math.floor((chargeRatio - 0.9) * 20)) % 12
          : Math.floor(elapsedSec * 22) % 10;
        const col = frame % 4;
        const row = Math.floor(frame / 4);
        const cellW = beam.__srcW / 4;
        const cellH = beam.__srcH / 3;
        const padX = cellW * 0.06;
        beam.setAtlasRegion(col * cellW + padX, row * cellH, cellW - padX * 2, cellH, beam.__srcW, beam.__srcH);
        beam.x = midX;
        beam.y = midY;
        beam.size = curLen * 1.12;
        beam.sizeY = Math.min(180, Math.max(96, fullLen * 0.34)) * (1 + flashBoost * 0.22);
        beam.rotation = ang;
        beam.alpha = Math.min(1, 0.92 + flashBoost * 0.08);
        beam.visible = true;
      }

      const tip = tipSparkSurfaces[i];
      if (tip) {
        if (localP < 1) {
          tip.x = u.x + dx * localP;
          tip.y = u.y + dy * localP;
          tip.size = tip.sizeY = 74;
          tip.rotation = elapsedSec * 5;
          tip.alpha = 1;
          tip.visible = true;
        } else {
          tip.visible = false;
        }
      }
    }

    for (let i = 0; i < vertexSparkSurfaces.length; i++) {
      const corner = vertexSparkSurfaces[i];
      const flashBoost = chargeRatio > 0.8 ? (chargeRatio - 0.8) / 0.2 : 0;
      const pulse = 58 + 14 * Math.sin(elapsedSec * 11 + i * 1.4) + flashBoost * 34;
      corner.size = corner.sizeY = pulse;
      corner.rotation = elapsedSec * 1.8 * (i % 2 === 0 ? 1 : -1);
      corner.alpha = Math.min(1, 0.82 + 0.16 * Math.sin(elapsedSec * 14) + flashBoost * 0.2);
      corner.visible = true;
    }

    if (fillSurface) {
      const fillIn = Math.max(0, Math.min(1, (elapsedSec - drawDuration * 0.35) / Math.max(0.08, drawDuration * 0.75)));
      if (fillIn <= 0) {
        fillSurface.visible = false;
      } else {
        const flashBoost = chargeRatio > 0.8 ? (chargeRatio - 0.8) / 0.2 : 0;
        const breathe = 0.76 + 0.14 * Math.sin(elapsedSec * 10) + flashBoost * 0.22;
        fillSurface.alpha = Math.min(1, fillIn * breathe);
        fillSurface.visible = true;
      }
    }
  };

  paintAll(0, 0);
  const view = new visualNative.Container();
  const effect = {
    view, __mochiNinjaFx: true, upright: false, lift: 0,
    anchor: { x: boxCX, y: boxCY },
    update(delta) {
      if (disposed || game.state === "over" || game.player?.dead || (stage && game.stageId !== stage)) return true;
      elapsedSec += Math.max(0, Number(delta) || 0) / 1000;
      if (elapsedSec >= totalSec) return true;
      const drawP = Math.min(1, elapsedSec / Math.max(0.01, drawDuration));
      const chargeRatio = elapsedSec <= drawDuration
        ? 0
        : Math.min(1, (elapsedSec - drawDuration) / Math.max(0.01, pauseDuration));
      try {
        paintAll(drawP, chargeRatio);
      } catch (error) {
        onError(error);
        return true;
      }
      return false;
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      disposeAll();
      view.destroy({ children: true });
    }
  };
  game.addFx(effect);
}

export function showTriangleBurst(game, { points, center, radius }) {
  if (game.mochiVisualOnly) return;
  const burstScale = Math.max(0.8, radius / 110);
  if (!playAtlas(game, spearBurst, {
    anchor: { x: center.x, y: center.y },
    lift: 0,
    scale: burstScale,
    fps: spearBurst.frameCount / SPEAR_BURST_DURATION
  }, effect => {
    effect.upright = false;
  }, true)) {
    ring(game, { x: center.x, y: center.y, radius }, 0xffe4a0);
  }

  const pillarPositions = [{ x: center.x, y: center.y, scale: Math.max(0.9, Math.min(1.45, radius / 130)) }];
  if (Array.isArray(points) && points.length === 3) {
    const [a, b, c] = points;
    for (const v of [a, b, c]) {
      pillarPositions.push({
        x: (center.x + v.x) / 2,
        y: (center.y + v.y) / 2,
        scale: Math.max(0.68, Math.min(1.05, radius / 170))
      });
    }
    for (const v of [a, b, c]) {
      pillarPositions.push({ x: v.x, y: v.y, scale: 0.62 });
    }
  }
  pillarPositions.forEach((spot, index) => {
    const isPriority = index === 0;
    playAtlas(game, spearPillarBurst, {
      anchor: { x: spot.x, y: spot.y },
      lift: 0,
      scale: spot.scale,
      fps: spearPillarBurst.frameCount / (SPEAR_PILLAR_DURATION * (isPriority ? 1 : 0.92))
    }, effect => {
      effect.upright = true;
    }, isPriority);
  });

  for (const p of points ?? []) {
    playAtlas(game, spearBurst, {
      anchor: { x: p.x, y: p.y },
      lift: 0,
      scale: 0.6,
      fps: spearBurst.frameCount / (SPEAR_BURST_DURATION * 0.9)
    }, effect => {
      effect.upright = false;
    });
  }
}

// Riding
function attachRidingAura(game, token) {
  const isAlive = () =>
    ridingAuraState.get(game) === token &&
    !game.player?.dead &&
    game.state !== "over" &&
    game.buffValue("mochiRiding") > 0;

  if (!isAlive()) return false;
  return playAtlas(game, ridingAura, {
    anchor: { x: game.player.x, y: game.player.y },
    lift: 0,
    scale: 0.72,
    fps: ridingAura.frameCount / RIDING_AURA_LOOP_DURATION,
    loop: true
  }, effect => {
    effect.upright = true;
    if (effect.view && !effect.view.destroyed) effect.view.alpha = 0.85;
    let elapsedMs = 0;
    const original = typeof effect.update === "function" ? effect.update.bind(effect) : null;
    const destroy = typeof effect.destroy === "function" ? effect.destroy.bind(effect) : null;
    effect.update = delta => {
      if (!isAlive()) return true;
      effect.anchor.x = game.player.x;
      effect.anchor.y = game.player.y;
      elapsedMs += Math.max(0, Number(delta) || 0);
      const done = original ? original(delta) : false;
      // Fallback seamless loop if underlying gridAtlas ignores `loop: true`.
      if (done && isAlive() && elapsedMs >= 150) {
        attachRidingAura(game, token);
      }
      return done;
    };
    effect.destroy = () => {
      if (!isAlive() && ridingAuraState.get(game) === token) {
        ridingAuraState.delete(game);
      }
      if (destroy) destroy();
      else effect.view?.destroy?.({ children: true });
    };
  }, true);
}

export function showRidingMount(game, { x, y, duration }) {
  if (game.mochiVisualOnly || !game.player) return;
  if (ridingAuraState.has(game) && game.buffValue("mochiRiding") > 0) return;
  const token = { stage: game.stageId };
  ridingAuraState.set(game, token);
  if (!attachRidingAura(game, token)) {
    ridingAuraState.delete(game);
  }
}

export function showRidingCollision(game, { x, y }) {}

export function showLanceCharge(game, { x, y, direction, length, halfWidth }) {
  if (game.mochiVisualOnly) return;
  showGroundBoundary(game, {
    kind: "line", x, y, direction, length: length || 180, halfWidth: halfWidth || 44,
    color: 0xf4f7ff, alpha: 0.26, duration: LANCE_CHARGE_DURATION
  });
  const dLen = Math.hypot(direction?.x ?? 1, direction?.y ?? 0) || 1;
  const dx = (direction?.x ?? 1) / dLen;
  const dy = (direction?.y ?? 0) / dLen;
  const chargeLen = length || 180;
  const scale = Math.max(0.85, chargeLen / 165);
  if (!playAtlas(game, lanceCharge, {
    anchor: { x, y },
    lift: 26,
    scale,
    fps: lanceCharge.frameCount / LANCE_CHARGE_DURATION
  }, effect => {
    effect.upright = true;
    orientProjectedAtlas(game, effect, x, y, x + dx * chargeLen, y + dy * chargeLen, 0);
  }, true)) {
    ring(game, { x: x + dx * chargeLen / 2, y: y + dy * chargeLen / 2, radius: halfWidth }, 0xffffff);
  }
}

export function showIronQuake(game, burst) {
  if (game.mochiVisualOnly) return;
  const radius = burst?.radius || 110;
  showGroundBoundary(game, {
    kind: "circle", x: burst.x, y: burst.y, radius, color: 0xe6c28b, alpha: 0.28, duration: IRON_QUAKE_DURATION
  });
  const scale = Math.max(0.75, radius / 96);
  if (!playAtlas(game, ironQuake, {
    anchor: { x: burst.x, y: burst.y },
    lift: 0,
    scale,
    fps: ironQuake.frameCount / IRON_QUAKE_DURATION
  }, effect => {
    effect.upright = false;
  }, true)) {
    ring(game, burst, 0xc8b08a);
  }
}

export function showWingCurrent(game, { x, y, direction, range }) {
  if (game.mochiVisualOnly) return;
  const dLen = Math.hypot(direction?.x ?? 1, direction?.y ?? 0) || 1;
  const dx = (direction?.x ?? 1) / dLen;
  const dy = (direction?.y ?? 0) / dLen;
  const span = range || 200;
  const scale = Math.max(0.85, span / 180);
  playAtlas(game, wingCurrent, {
    anchor: { x, y },
    lift: 0,
    scale,
    fps: wingCurrent.frameCount / WING_CURRENT_DURATION
  }, effect => {
    effect.upright = false;
    orientProjectedAtlas(game, effect, x, y, x + dx * span, y + dy * span, 0);
  }, true);
}

// Brandish Spear
function applyViewTintAndAlpha(view, tint, alpha) {
  if (!view || view.destroyed) return;
  if (typeof alpha === "number") view.alpha = alpha;
  if (typeof tint !== "number") return;
  if ("tint" in view) view.tint = tint;
  for (const child of view.children ?? []) {
    if (!child || child.destroyed) continue;
    if ("tint" in child) child.tint = tint;
  }
}

function playBrandishAtlas(game, atlas, shape, duration, scaleDivisor, { allowMirror = false, tint = null, alpha = 1 } = {}) {
  if (game.mochiVisualOnly) return false;
  const { x, y, direction, radius, mirror } = shape;
  const dLen = Math.hypot(direction?.x ?? 1, direction?.y ?? 0) || 1;
  const dx = (direction?.x ?? 1) / dLen;
  const dy = (direction?.y ?? 0) / dLen;
  const span = radius || 145;
  const scale = Math.max(0.75, span / scaleDivisor);
  const flipY = Boolean(allowMirror && mirror);
  return playAtlas(game, atlas, {
    anchor: { x, y },
    lift: 0,
    scale,
    fps: atlas.frameCount / duration
  }, effect => {
    effect.upright = false;
    orientProjectedAtlas(game, effect, x, y, x + dx * span, y + dy * span, 0);
    const applyStyle = () => {
      if (!effect.view || effect.view.destroyed) return;
      if (flipY) {
        const plane = effect.view.children?.[0];
        if (plane?.scale) plane.scale.y = -Math.abs(plane.scale.y || 1);
        else if (effect.view.scale) effect.view.scale.y = -Math.abs(effect.view.scale.y || 1);
      }
      applyViewTintAndAlpha(effect.view, tint, alpha);
    };
    applyStyle();
    if (typeof effect.update === "function") {
      const original = effect.update.bind(effect);
      effect.update = delta => {
        const done = original(delta);
        if (!done) {
          try { applyStyle(); } catch (error) { onError(error); }
        }
        return done;
      };
    }
  }, true);
}

// 在玩家左右後方維持「自己的幻影騎兵」：
// 技能作用期間（until 到期前）持續跟隨不閃滅，技能結束後平滑淡出消失。
const WING_PHANTOM_FADEOUT_MS = 180;

function spawnWingRiderPhantom(game, { x, y, flank = 1, heading, lateralOffset = 115, rearOffset = 58, until = null }) {
  if (game.mochiVisualOnly || !visualNative?.Container || !visualNative?.Sprite || typeof game.addFx !== "function") return;
  const player = game.player;
  if (!player || player.dead) return;

  const targetUntil = Number.isFinite(until) ? until : (game.time + WING_PHANTOM_LIFE_MS / 1000);
  let slots = wingPhantomSlots.get(game);
  if (!slots) {
    slots = new Map();
    wingPhantomSlots.set(game, slots);
  }
  const existing = slots.get(flank);
  if (existing && !existing.destroyed) {
    existing.until = Math.max(existing.until, targetUntil);
    existing.fadeOutLeft = WING_PHANTOM_FADEOUT_MS;
    existing.lateralOffset = lateralOffset;
    existing.rearOffset = rearOffset;
    if (heading) existing.heading = heading;
    return;
  }

  const view = new visualNative.Container();
  const pairs = [];
  const syncSprites = () => {
    const sprites = player?.sprite?.sprites;
    const sources = typeof sprites?.values === "function" ? [...sprites.values()] : [];
    const visibleSources = sources.filter(s => s && !s.destroyed && s.texture && s.visible !== false);
    if (visibleSources.length !== pairs.length) {
      while (pairs.length) {
        const old = pairs.pop();
        try { old.ghost.destroy(); } catch {}
      }
      view.removeChildren();
      for (const src of visibleSources) {
        try {
          const ghost = new visualNative.Sprite(src.texture);
          view.addChild(ghost);
          pairs.push({ src, ghost });
        } catch { /* 略過單一圖層 */ }
      }
    }
    for (let i = 0; i < pairs.length; i++) {
      const src = visibleSources[i];
      const ghost = pairs[i].ghost;
      if (!src || src.destroyed || ghost.destroyed) continue;
      if (ghost.texture !== src.texture) ghost.texture = src.texture;
      if (src.anchor && ghost.anchor?.set) ghost.anchor.set(src.anchor.x ?? 0.5, src.anchor.y ?? 1);
      if (src.scale && ghost.scale?.set) ghost.scale.set(src.scale.x, src.scale.y);
      ghost.x = src.x ?? 0;
      ghost.y = src.y ?? 0;
      ghost.rotation = src.rotation ?? 0;
      ghost.tint = WING_PHANTOM_TINT;
      ghost.alpha = typeof src.alpha === "number" ? src.alpha : 1;
    }
  };

  syncSprites();
  if (!pairs.length) {
    view.destroy({ children: true });
    return;
  }

  const stage = game.stageId;
  const record = {
    elapsed: 0,
    until: targetUntil,
    fadeOutLeft: WING_PHANTOM_FADEOUT_MS,
    lateralOffset,
    rearOffset,
    heading: heading ?? { x: player.facingX || 1, y: player.facingY || 0 },
    destroyed: false
  };
  slots.set(flank, record);

  const isContextValid = () => {
    if (game.state === "over" || player.dead || game.stageId !== stage) return false;
    const hasDeity = (game.runItems?.deityLevel?.("brandish_spear") ?? 0) > 0;
    const hasSkill = Array.isArray(game.weapons) && game.weapons.some(w => w.id === "brandish_spear");
    return hasDeity && hasSkill;
  };

  const effect = {
    view,
    __mochiNinjaFx: true,
    upright: true,
    anchor: { x, y },
    lift: 0,
    update(delta) {
      try {
        if (!isContextValid()) return true;
        const dt = Math.max(0, Number(delta) || 0);
        record.elapsed += dt;

        // 持續跟隨玩家左右後方的箭矢陣站位
        const fx = Number.isFinite(player.facingX) ? player.facingX : record.heading.x;
        const fy = Number.isFinite(player.facingY) ? player.facingY : record.heading.y;
        const flen = Math.hypot(fx, fy);
        const hx = flen > 1e-6 ? fx / flen : record.heading.x;
        const hy = flen > 1e-6 ? fy / flen : record.heading.y;
        effect.anchor.x = player.x - hx * record.rearOffset - hy * record.lateralOffset * flank;
        effect.anchor.y = player.y - hy * record.rearOffset + hx * record.lateralOffset * flank;

        syncSprites();
        const fadeIn = Math.min(1, record.elapsed / 90);
        if (game.time < record.until) {
          record.fadeOutLeft = WING_PHANTOM_FADEOUT_MS;
          view.alpha = WING_PHANTOM_ALPHA * fadeIn;
          return false;
        }
        record.fadeOutLeft -= dt;
        if (record.fadeOutLeft <= 0) return true;
        view.alpha = WING_PHANTOM_ALPHA * fadeIn * (record.fadeOutLeft / WING_PHANTOM_FADEOUT_MS);
        return false;
      } catch (error) {
        onError(error);
        return true;
      }
    },
    destroy() {
      record.destroyed = true;
      if (slots.get(flank) === record) slots.delete(flank);
      view.destroy({ children: true });
    }
  };
  game.addFx(effect);
}

export function ensureWingRiderPhantoms(game, { lateralOffset = 115, rearOffset = 58, until = null } = {}) {
  if (game.mochiVisualOnly || !game.player || game.player.dead) return;
  const player = game.player;
  const fx = Number.isFinite(player.facingX) ? player.facingX : 1;
  const fy = Number.isFinite(player.facingY) ? player.facingY : 0;
  const flen = Math.hypot(fx, fy) || 1;
  const heading = { x: fx / flen, y: fy / flen };
  for (const flank of [1, -1]) {
    const x = player.x - heading.x * rearOffset - heading.y * lateralOffset * flank;
    const y = player.y - heading.y * rearOffset + heading.x * lateralOffset * flank;
    try {
      spawnWingRiderPhantom(game, { x, y, flank, heading, lateralOffset, rearOffset, until });
    } catch (error) {
      onError(error);
    }
  }
}

export function dismissWingRiderPhantoms(game) {
  const slots = wingPhantomSlots.get(game);
  if (!slots) return;
  const now = game?.time ?? 0;
  for (const record of slots.values()) {
    if (record && !record.destroyed) {
      record.until = Math.min(record.until, now);
    }
  }
}

// 貼合左右三角形（A=後內、B=前尖、C=後外）的「由後外往前尖撈擊」特效播放器：
// 起點放在三角形後緣靠近外側（0.35*A + 0.65*C），沿斜邊掃向前尖端 B，
// 並用螢幕空間外積自動判定鏡像翻轉，確保左右兩側槍弧永遠貼合三角形外斜邊往前撈。
function playLanceScoopAtlas(game, shape, { tint = null, alpha = 1 } = {}) {
  if (game.mochiVisualOnly) return false;
  const { x, y, direction, radius, points } = shape;
  const span = radius || 165;

  let startX = x, startY = y;
  let tipX = x + (direction?.x ?? 1) * span;
  let tipY = y + (direction?.y ?? 0) * span;
  let outerX = startX, outerY = startY;
  let hasTriangle = Array.isArray(points) && points.length === 3;

  if (hasTriangle) {
    const [a, b, c] = points;
    startX = a.x * 0.35 + c.x * 0.65;
    startY = a.y * 0.35 + c.y * 0.65;
    tipX = b.x;
    tipY = b.y;
    outerX = c.x;
    outerY = c.y;
  }

  const sweepLen = Math.hypot(tipX - startX, tipY - startY) || span;
  const scale = Math.max(0.85, sweepLen / 172);

  return playAtlas(game, brandishDance, {
    anchor: { x: startX, y: startY },
    lift: 0,
    scale,
    fps: brandishDance.frameCount / BRANDISH_DANCE_DURATION
  }, effect => {
    effect.upright = false;
    const applyScoop = () => {
      if (!effect.view || effect.view.destroyed) return;
      const rot = projectedAtlasHeading(game, startX, startY, tipX, tipY, 0);
      effect.view.rotation = rot;
      const plane = effect.view.children?.[0];
      if (plane) plane.rotation = 0;

      let flipY = false;
      if (hasTriangle) {
        let vx = tipX - startX, vy = tipY - startY;
        let ox = outerX - startX, oy = outerY - startY;
        if (typeof game.screenPos === "function") {
          try {
            const spS = game.screenPos(startX, startY, 0);
            const spT = game.screenPos(tipX, tipY, 0);
            const spO = game.screenPos(outerX, outerY, 0);
            vx = spT.x - spS.x; vy = spT.y - spS.y;
            ox = spO.x - spS.x; oy = spO.y - spS.y;
          } catch {}
        }
        // In brandish_dance.png, the convex belly bows toward +Y (cross > 0 in screen coords).
        flipY = (vx * oy - vy * ox) < 0;
      } else {
        flipY = Math.cos(rot) < 0;
      }

      const target = plane?.scale ? plane : effect.view;
      if (target?.scale) {
        const mag = Math.abs(target.scale.y || 1);
        target.scale.y = flipY ? -mag : mag;
      }
      applyViewTintAndAlpha(effect.view, tint, alpha);
    };
    applyScoop();
    if (typeof effect.update === "function") {
      const original = effect.update.bind(effect);
      effect.update = delta => {
        const done = original(delta);
        if (!done) {
          try { applyScoop(); } catch (error) { onError(error); }
        }
        return done;
      };
    }
  }, true);
}

export function showBrandishSlam(game, slam) {
  showGroundBoundary(game, {
    kind: "cone", x: slam.x, y: slam.y, direction: slam.direction,
    radius: slam.radius, halfAngle: slam.halfAngle, color: 0xffe082, alpha: 0.28, duration: BRANDISH_SLAM_DURATION
  });
  if (!playBrandishAtlas(game, brandishSlam, slam, BRANDISH_SLAM_DURATION, 126, { allowMirror: false })) {
    cone(game, slam);
  }
}

export function showLanceDanceSwing(game, swing) {
  if (Array.isArray(swing?.points) && swing.points.length === 3) {
    showGroundBoundary(game, {
      kind: "triangle", x: swing.x, y: swing.y, points: swing.points,
      color: 0xffe082, alpha: 0.26, duration: BRANDISH_DANCE_DURATION
    });
  } else {
    showGroundBoundary(game, {
      kind: "cone", x: swing.x, y: swing.y, direction: swing.direction,
      radius: swing.radius, halfAngle: swing.halfAngle, color: 0xffe082, alpha: 0.24, duration: BRANDISH_DANCE_DURATION
    });
  }
  if (!playLanceScoopAtlas(game, swing)) {
    cone(game, swing);
  }
}

// Keep showBrandishSwing as an alias so any external caller still works cleanly.
export const showBrandishSwing = showBrandishSlam;

export function showWingRiderSwing(game, swing) {
  if (game.mochiVisualOnly) return;
  try { spawnWingRiderPhantom(game, swing); } catch (error) { onError(error); }

  if (Array.isArray(swing?.points) && swing.points.length >= 3) {
    showGroundBoundary(game, {
      kind: "polygon", x: swing.x, y: swing.y, points: swing.points,
      color: WING_PHANTOM_TINT, alpha: 0.18, duration: WING_RIDER_SWING_DURATION
    });
  } else {
    showGroundBoundary(game, {
      kind: "cone", x: swing.x, y: swing.y, direction: swing.direction,
      radius: swing.radius, halfAngle: swing.halfAngle, color: WING_PHANTOM_TINT, alpha: 0.16, duration: WING_RIDER_SWING_DURATION
    });
  }

  const variant = swing?.variant;
  if (variant === "slam") {
    if (playBrandishAtlas(game, brandishSlam, swing, BRANDISH_SLAM_DURATION, 126, {
      allowMirror: false, tint: WING_PHANTOM_TINT, alpha: 0.72
    })) return;
  } else if (variant === "dance") {
    if (playLanceScoopAtlas(game, swing, { tint: WING_PHANTOM_TINT, alpha: 0.72 })) return;
  } else if (variant === "skirmish") {
    if (playBrandishAtlas(game, brandishSkirmish, swing, BRANDISH_SKIRMISH_DURATION, 132, {
      allowMirror: false, tint: WING_PHANTOM_TINT, alpha: 0.72
    })) return;
  }
  if (!playBrandishAtlas(game, wingRiderSwing, swing, WING_RIDER_SWING_DURATION, 145, {
    allowMirror: false, alpha: 0.85
  })) {
    cone(game, swing);
  }
}

export function showSkirmishZone(game, zone) {
  if (Array.isArray(zone?.points) && zone.points.length >= 3) {
    showGroundBoundary(game, {
      kind: "polygon", x: zone.x, y: zone.y, points: zone.points,
      color: 0xffe082, alpha: 0.28, duration: BRANDISH_SKIRMISH_DURATION
    });
  } else {
    showGroundBoundary(game, {
      kind: "cone", x: zone.x, y: zone.y, direction: zone.direction,
      radius: zone.radius, halfAngle: zone.halfAngle, color: 0xffe082, alpha: 0.26, duration: BRANDISH_SKIRMISH_DURATION
    });
  }
  if (!playBrandishAtlas(game, brandishSkirmish, zone, BRANDISH_SKIRMISH_DURATION, 132, { allowMirror: false })) {
    cone(game, zone);
  }
}
