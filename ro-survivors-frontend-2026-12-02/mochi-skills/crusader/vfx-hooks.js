// Independent visual hooks for every Crusader skill.
// Visual failures never reach combat code.
import { createSharedFxRuntime, canUseSharedFxAssets } from "../ninja/fx.js";
import { SPEAR_WEAPONS, grandCrossConfig } from "./config.js";

// ============================================================================
// 特效時長統一設定區（單位：秒），方便直接微調每個技能的視覺節奏
// ============================================================================
export const DURATIONS = {
  grandCrossGround: 2.00,      // 三段審判共用同一片聖光
  grandCrossPillar: 2.00,      // 光幕與地面同步淡出
  goldenCrossGround: 2.00,
  goldenCrossPillar: 2.00,
  grandCrossWindup: grandCrossConfig.hitDelay, // 地面與光幕在第一擊時同步全亮
  grandCrossPillarDelay: 0.05, // 光幕比地面晚 0.05 秒開始
  grandCrossFade: 0.50,        // 銀白與黃金共用，僅在結尾淡出
  consecratedGround: 0.55,      // 聖化之地：每次跳傷聖光波紋
  holyCrossHit: 0.42,           // 聖十字攻擊：單次交叉斬擊
  holyCrossFinisher: 0.55,      // 聖十字攻擊：五連擊終結爆發
  shieldCharge: 0.45,           // 盾擊：前方衝擊
  spearLineThrust: 0.28,        // 敏槍：直線長方形貫穿刺擊
  quickenAfterimageInterval: 0.065, // 長矛加速術：殘影生成間隔
  quickenAfterimageLife: 0.26   // 長矛加速術：單張殘影淡出時間
};

let primitives = null, visualNative = null;
const atlasState = new WeakMap();
const installed = new WeakSet();
const spearQuickenTint = new WeakMap();
const onError = error => console.warn("[crusader-fx]", error);

const GOLD = 0xffda25;

const sheet = (name, frameCount, originX, originY) => ({
  texture: `assets/crusader-fx/${name}.png`,
  frameWidth: 256, frameHeight: 256, columns: 4, rows: Math.ceil(frameCount / 4),
  originX, originY, frameCount, layers: [{ row: 0, alpha: 1 }], onError
});

// 1024x768 (4x3, 256x256/cell) transparent RGBA PNG atlases
const grandCrossAtlas = sheet("grand_cross", 12, 128, 128);
const grandCrossPillarAtlas = sheet("grand_cross_pillar", 12, 128, 184);
const goldenCrossAtlas = sheet("golden_cross", 12, 128, 128);
const goldenCrossPillarAtlas = sheet("golden_cross_pillar", 12, 128, 184);
const holyCrossAtlas = sheet("holy_cross", 12, 128, 128);
const shieldChargeAtlas = sheet("shield_charge", 12, 64, 128);

function preloadCrusaderFx(game) {
  if (atlasState.has(game)) return atlasState.get(game);
  if (!visualNative || typeof document === "undefined" || !canUseSharedFxAssets()) return;
  try { prepareCrossSheets(); } catch (error) { onError(error); }
  const fx = createSharedFxRuntime(game, visualNative);
  atlasState.set(game, fx);
  for (const atlas of [grandCrossAtlas, grandCrossPillarAtlas, goldenCrossAtlas, goldenCrossPillarAtlas, holyCrossAtlas, shieldChargeAtlas]) {
    void Promise.resolve().then(() => fx.preloadGridAtlas(atlas)).catch(onError);
  }
  return fx;
}

function playAtlas(game, atlas, opts, configure, priority = false) {
  if (game.mochiVisualOnly) return false;
  try {
    const fx = preloadCrusaderFx(game);
    if (!fx) return false;
    if (!priority && typeof game.fxRoom === "function" && !game.fxRoom()) return true;
    const effect = fx.gridAtlas({ ...atlas, ...opts });
    if (effect) {
      effect.upright = true;
      configure?.(effect);
    }
    return Boolean(effect);
  } catch (error) {
    onError(error);
    return false;
  }
}

export function installCrusaderFx(native, coneEffect) {
  visualNative = native;
  if (native.hooks?.start && !installed.has(native.hooks)) {
    installed.add(native.hooks);
    native.hooks.start.push(game => {
      try {
        if (native.getJobLineage?.(game.classDef?.id)?.includes("crusader")) preloadCrusaderFx(game);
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
    onError(error);
  }
}

const angle = direction => Math.atan2(direction.y, direction.x);
const cone = (game, { x, y, direction, radius, halfAngle }) =>
  draw(game, fx => fx.cone(game, x, y, angle(direction), radius, halfAngle));
const ring = (game, { x, y, radius }, color) => draw(game, fx => fx.ring(x, y, radius, color));

// --- 長矛加速術：金色染色＋殘影（同騎士雙手劍加速） ---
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

  const totalLifeMs = DURATIONS.quickenAfterimageLife * 1000;
  let life = totalLifeMs;
  const ax = player.x, ay = player.y;
  game.addFx({
    view,
    __mochiNinjaFx: true,
    upright: true,
    anchor: { x: ax, y: ay },
    lift: 0,
    update(delta) {
      life -= Math.max(0, Number(delta) || 0);
      const t = Math.max(0, life / totalLifeMs);
      view.alpha = t * 0.55;
      return life <= 0 || game.state === "over";
    },
    destroy() {
      view.destroy({ children: true });
    }
  });
}

function showSpearGold(game) {
  if (game.mochiVisualOnly || !visualNative?.Container || typeof game.addFx !== "function") return;
  const canShow = () => SPEAR_WEAPONS.includes(game.loadout?.weapon?.wtype);
  const existing = spearQuickenTint.get(game);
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
        if (game.player?.dead || game.state === "over" || !(game.buffValue("crusaderSpearQuicken") > 0)) return true;
        if (canShow()) {
          applyGold(game, state);
          state.afterimageCd -= Math.max(0, Number(delta) || 0);
          if (state.afterimageCd <= 0) {
            state.afterimageCd = DURATIONS.quickenAfterimageInterval * 1000;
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
        if (spearQuickenTint.get(game) === state) spearQuickenTint.delete(game);
        view.destroy({ children: true });
      }
    }
  };
  spearQuickenTint.set(game, state);
  try {
    game.addFx(effect);
    if (canShow()) applyGold(game, state);
  } catch (error) { effect.destroy(); throw error; }
}

// 貼地長方形攻擊範圍顯示（Pixi v8 Graphics 優先，備援 Sprite+Canvas，最後才退回窄扇形）
let rectTextureCanvas = null;
function getRectCanvas() {
  if (rectTextureCanvas || typeof document === "undefined") return rectTextureCanvas;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgba(255, 232, 133, 0.24)";
    ctx.fillRect(1, 1, 126, 30);
    ctx.strokeStyle = "rgba(255, 243, 176, 0.9)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 126, 30);
  }
  rectTextureCanvas = canvas;
  return rectTextureCanvas;
}

function drawGroundRect(game, { x, y, direction, length, halfWidth, color = 0xffe885, border = 0xfff3b0, duration = DURATIONS.spearLineThrust }) {
  if (game.mochiVisualOnly || typeof game.addFx !== "function") return false;
  if (typeof game.fxRoom === "function" && !game.fxRoom()) return true;
  try {
    const GraphicsCtor = visualNative?.Graphics ?? visualNative?.PIXI?.Graphics;
    const SpriteCtor = visualNative?.Sprite ?? visualNative?.Pt ?? visualNative?.PIXI?.Sprite;
    let view = null;

    if (GraphicsCtor) {
      const g = new GraphicsCtor();
      g.rect(0, -halfWidth, length, halfWidth * 2)
        .fill({ color, alpha: 0.24 })
        .stroke({ width: 2, color: border, alpha: 0.9 });
      g.rotation = angle(direction);
      view = g;
    } else if (SpriteCtor && typeof SpriteCtor.from === "function") {
      const canvas = getRectCanvas();
      if (canvas) {
        const sprite = SpriteCtor.from(canvas);
        sprite.anchor?.set?.(0, 0.5);
        sprite.width = length;
        sprite.height = halfWidth * 2;
        sprite.rotation = angle(direction);
        view = sprite;
      }
    }

    if (!view) return false;

    let elapsed = 0;
    game.addFx({
      view,
      anchor: { x, y },
      upright: false,
      update(dtMs) {
        elapsed += dtMs / 1000;
        const progress = Math.min(1, elapsed / duration);
        view.alpha = 1 - progress;
        if (elapsed >= duration) {
          view.destroy?.();
          return true;
        }
        return false;
      }
    });
    return true;
  } catch (error) {
    onError(error);
    return false;
  }
}

// Trust
export function showTrustCast(game, { x, y }) {
  ring(game, { x, y, radius: 75 }, 0xffe885);
}

// One buildup per cast. Damage events never restart the light.
function crossEase(t, length) {
  const u = Math.max(0, Math.min(1, t / Math.max(.001, length)));
  return u * u * (3 - 2 * u);
}

function crossRise(t) {
  return crossEase(t - DURATIONS.grandCrossPillarDelay, DURATIONS.grandCrossWindup - DURATIONS.grandCrossPillarDelay);
}

function crossOpacity(t, duration, upright) {
  const fade = Math.min(duration, Math.max(.001, DURATIONS.grandCrossFade));
  const onset = upright ? crossRise(t) : .08 + .92 * crossEase(t, DURATIONS.grandCrossWindup);
  return onset * (1 - crossEase(t - (duration - fade), fade));
}

// The foot brightens from pale gold to white once, then warms as the light dies away.
// The ground layer retains its original color ramp.
function crossColor(t, duration) {
  const fade = Math.min(duration, Math.max(.001, DURATIONS.grandCrossFade));
  const intro = DURATIONS.grandCrossWindup;
  return crossEase(t - (duration - fade), fade * .58)
    - (1 - crossEase(t - intro * .33, intro * .67));
}

// Fully lit pillar poses occupy cells 3–8. Their local tips move independently.
// Traverse the strip once, anchored to cast time, without restarting at hits.
function curtainPose(t, duration) {
  const start = DURATIONS.grandCrossWindup * .6;
  const end = duration - DURATIONS.grandCrossFade * .5;
  return 3 + 5 * Math.max(0, Math.min(1, (t - start) / Math.max(.001, end - start)));
}

function paintCross(ctx, image, rise, color = 0, pose = null) {
  ctx.clearRect(0, 0, 256, 256);
  const first = pose == null ? 4 : Math.floor(pose);
  const second = pose == null ? (color < 0 ? 3 : 8) : Math.min(8, first + 1);
  const weight = pose == null ? Math.abs(color) : pose - first;
  if (weight < 1) {
    ctx.globalAlpha = 1 - weight;
    ctx.drawImage(image, (first % 4) * 256, (first >> 2) * 256, 256, 256, 0, 0, 256, 256);
  }
  if (weight > 0) {
    // Premultiplied interpolation keeps shared white pixels at constant opacity.
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = weight;
    ctx.drawImage(image, (second % 4) * 256, (second >> 2) * 256, 256, 256, 0, 0, 256, 256);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = 1;
  if (rise >= 1) return;
  const bottom = 186 * (1 - rise);
  const mask = ctx.createLinearGradient(0, bottom - 96, 0, bottom);
  mask.addColorStop(0, "rgba(255,255,255,0)");
  mask.addColorStop(1, "white");
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 256, 256);
  ctx.restore();
}


let crossSheets;
function prepareCrossSheets() {
  if (crossSheets || typeof Image !== "function") return;
  crossSheets = [grandCrossAtlas, grandCrossPillarAtlas, goldenCrossAtlas, goldenCrossPillarAtlas].map(atlas => {
    const image = new Image();
    image.src = new URL("../../" + atlas.texture, import.meta.url).href;
    return image;
  });
}

function smoothGrandCross(game, x, y, scale, atlases, durations, isGolden) {
  const Sprite = visualNative?.Sprite ?? visualNative?.PIXI?.Sprite;
  const Container = visualNative?.Container ?? visualNative?.PIXI?.Container;
  if (!Container || !Sprite?.from || !game.addFx || typeof document === "undefined") return false;
  prepareCrossSheets();
  const pair = isGolden ? crossSheets?.slice(2) : crossSheets?.slice(0, 2);
  if (!pair?.every(img => img.complete && img.naturalWidth === 1024 && img.naturalHeight === 768)) return false;

  const layers = [];
  try {
    for (const [index, atlas] of atlases.entries()) {
      const upright = index === 1;
      const image = pair[index];
      const total = durations[index] * 1000;
      const surface = document.createElement("canvas");
      surface.width = surface.height = 256;
      const ctx = surface.getContext("2d");
      if (!ctx) throw new Error("Grand Cross needs Canvas 2D");
      paintCross(ctx, image, 1);
      const sprite = Sprite.from(surface);
      const texture = sprite.texture;
      const source = texture.source ?? texture.baseTexture;
      const dynamic = typeof source?.update === "function" && (upright || !isGolden);
      let lastRise = 1, lastColor = 0, lastPose = null;
      function refresh(t) {
        if (!dynamic) return;
        const rise = upright ? crossRise(t) : 1;
        const color = isGolden || upright ? 0 : crossColor(t, durations[index]);
        const pose = upright ? curtainPose(t, durations[index]) : null;
        if (rise === lastRise && color === lastColor && pose === lastPose) return;
        paintCross(ctx, image, rise, color, pose);
        lastPose = pose;
        source.update();
        lastRise = rise;
        lastColor = color;
      }
      refresh(0);
      sprite.alpha = crossOpacity(0, durations[index], upright);
      const view = new Container();
      let elapsed = 0, disposed = false;
      function release() {
        if (disposed) return;
        disposed = true;
        if (!texture.destroyed) texture.destroy(true);
      }
      const effect = {
        view, anchor: { x, y }, upright, lift: 0, __mochiNinjaFx: true, sharedFx: true,
        update(deltaMs) {
          if (disposed || game.state === "over" || view.destroyed) return true;
          elapsed += Math.max(0, Number(deltaMs) || 0);
          const t = elapsed / 1000;
          sprite.alpha = crossOpacity(t, durations[index], upright);
          if (elapsed < total) refresh(t);
          if (elapsed >= total) { view.visible = false; return true; }
          return false;
        },
        destroy() {
          if (!view.destroyed) view.destroy({ children: true });
          release();
        }
      };
      layers.push(effect);
      if (!view.once) throw new Error("Missing texture cleanup hook");
      sprite.anchor.set(atlas.originX / 256, atlas.originY / 256);
      sprite.scale.set(scale, scale);
      view.addChild(sprite);
      // The engine may destroy the view directly when update() returns true.
      view.once("destroyed", release);
    }
    for (const layer of layers) game.addFx(layer);
    return true;
  } catch (err) {
    for (const layer of layers) layer.destroy();
    onError(err);
    return false;
  }
}

// Grand Cross（基礎：淡金起手、白光核心與暖色光絲；點出黃金十字架天賦時切換為帝王金光）
export function showGrandCrossCast(game, { x, y, range }) {
  const isGolden = Boolean(game?.stats?.ext?.crusaderGoldenCross);
  if (game.mochiVisualOnly) return;
  const groundAtlas = isGolden ? goldenCrossAtlas : grandCrossAtlas;
  const pillarAtlas = isGolden ? goldenCrossPillarAtlas : grandCrossPillarAtlas;
  const durations = isGolden
    ? [DURATIONS.goldenCrossGround, DURATIONS.goldenCrossPillar]
    : [DURATIONS.grandCrossGround, DURATIONS.grandCrossPillar];
  const scale = Math.max(1, range / 96);
  try {
    if (smoothGrandCross(game, x, y, scale, [groundAtlas, pillarAtlas], durations, isGolden)) return;
  } catch (error) { onError(error); }

  // Grid fallback builds up in 0–2, holds in 3–8 and fades in 9–11.

  // 1. 貼地十字與四角弧面
  const groundOk = playAtlas(game, groundAtlas, {
    anchor: { x, y },
    lift: 0,
    scale,
    fps: groundAtlas.frameCount / durations[0]
  }, e => { e.upright = false; }, true);

  if (!groundOk) {
    ring(game, { x, y, radius: range }, isGolden ? 0xffc83d : 0xffffff);
  }

  // 2. 垂直聖光幕，基準線與地面投影中心重合。
  playAtlas(game, pillarAtlas, {
    anchor: { x, y },
    lift: 0,
    scale,
    fps: pillarAtlas.frameCount / durations[1]
  }, e => { e.upright = true; }, true);
}

export function showConsecratedGround(game, { x, y, radius }) {
  ring(game, { x, y, radius }, 0xfff0a6);
}

// Auto Guard
export function showAutoGuardCast(game, { x, y }) {
  ring(game, { x, y, radius: 68 }, 0xdbeeff);
}
export function showAutoGuardBlock(game, { x, y }) {
  ring(game, { x, y, radius: 52 }, 0xfff3b0);
}

// Shield Charge & Boomerang
export function showShieldCharge(game, swing) {
  const fps = shieldChargeAtlas.frameCount / Math.max(0.15, DURATIONS.shieldCharge);
  if (!playAtlas(game, shieldChargeAtlas, { anchor: { x: swing.x, y: swing.y }, lift: 20, direction: swing.direction, scale: swing.radius / 130, fps })) {
    cone(game, swing);
  }
}

export function showShieldBoomerangStep(game, { x, y, radius }) {
  ring(game, { x, y, radius }, 0xfff3b0);
}

// Spear Quicken：金色染色＋殘影特效
export function showSpearQuickenCast(game, opts) {
  try {
    showSpearGold(game);
  } catch (error) {
    onError(error);
    ring(game, { x: opts.x, y: opts.y, radius: 64 }, 0xfff0a6);
  }
}

// Linear Thrust / Flurry Sweep / Flurry Spin / Peco Wing / Cyclone
export function showSpearLineThrust(game, { x, y, direction, length, halfWidth }) {
  if (!drawGroundRect(game, { x, y, direction, length, halfWidth, duration: DURATIONS.spearLineThrust })) {
    const halfAngle = Math.atan2(halfWidth, Math.max(1, length));
    cone(game, { x, y, direction, radius: length, halfAngle });
  }
}

export function showFlurrySweep(game, { x, y, direction, radius, halfAngle }) {
  cone(game, { x, y, direction, radius, halfAngle });
}

export function showFlurrySpin(game, { x, y, radius }) {
  ring(game, { x, y, radius }, 0xffe47a);
  ring(game, { x, y, radius: radius * 0.72 }, 0xfff6cc);
}

export function showPecoWing(game, { x, y, radius }) {
  ring(game, { x, y, radius }, 0xffe885);
}

export function showCyclone(game, { x, y, radius }) {
  ring(game, { x, y, radius }, 0xfff2a8);
}

// Holy Cross
export function showHolyCrossHit(game, { x, y, index, finisher = false }) {
  const dur = finisher ? DURATIONS.holyCrossFinisher : DURATIONS.holyCrossHit;
  const fps = holyCrossAtlas.frameCount / Math.max(0.15, dur);
  if (!playAtlas(game, holyCrossAtlas, { anchor: { x, y }, lift: 24, scale: finisher ? 1.1 : 0.78, fps })) {
    ring(game, { x, y, radius: finisher ? 92 : 42 + index * 10 }, 0xffe47a);
  }
}
