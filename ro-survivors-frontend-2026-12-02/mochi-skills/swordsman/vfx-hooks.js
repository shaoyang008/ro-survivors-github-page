import { createSharedFxRuntime, canUseSharedFxAssets } from "../ninja/fx.js";

const masteryFx = new WeakMap();
const onError = error => console.warn("[sword-mastery-fx]", error);
const berserkFx = new WeakMap();
const onBerserkFxError = error => console.warn("[auto-berserk-fx]", error);
const flamingFx = new WeakMap();
const weaponGeometry = new WeakMap();
const onFlamingFxError = error => console.warn("[flaming-weapon-fx]", error);
const onCrashingBlowFxError = error => console.warn("[crashing-blow-fx]", error);

function atlas(name, frameCount, scale) {
  return {
    texture: `assets/sword-mastery-fx/mastery_${name}.png`,
    frameWidth: 256, frameHeight: 256, columns: 4, rows: Math.ceil(frameCount / 4),
    originX: 128, originY: 128, frameCount, scale, layers: [{ row: 0, alpha: 1 }], onError
  };
}

const slashes = [1, 2, 3, 4, 5].map(n => atlas(`slash_0${n}`, 10, 0.65));
const finisher = { ...atlas("finisher", 15, 0.9), frameWidth: 336, frameHeight: 336, originX: 168, originY: 189 };
// The visible foot of the standing crescent is at (188, 239), not the
// geometric center of its 336px frame. Anchor the cutting edge to the ground.
const wave = { ...atlas("wave", 18, 1), frameWidth: 336, frameHeight: 336, originX: 188, originY: 239 };

const berserkAura = {
  texture: "assets/auto-berserk-fx/auto_berserk_back.png",
  frameWidth: 256, frameHeight: 256, columns: 4, rows: 6,
  originX: 128, originY: 192, frameCount: 24, scale: 0.65,
  layers: [{ row: 0, alpha: 1 }], fps: 20, loop: true, onError: onBerserkFxError
};
const fissures = [1, 2, 3].map(n => ({
  texture: `assets/blood-fissure-fx/blood_fissure_0${n}.png`,
  frameWidth: 256, frameHeight: 256, columns: 4, rows: 3,
  originX: 128, originY: 128, frameCount: 12,
  layers: [{ row: 0, alpha: 1 }], onError: onBerserkFxError
}));
const flamingEnchant = {
  texture: "assets/flaming-weapon-fx/flaming_weapon_enchant.png",
  frameWidth: 256, frameHeight: 256, columns: 4, rows: 6,
  originX: 48, originY: 128, frameCount: 24, scale: 1,
  layers: [{ row: 0, alpha: 1 }], fps: 20, loop: true, onError: onFlamingFxError
};
const flamingHit = {
  texture: "assets/flaming-weapon-fx/flaming_weapon_hit.png",
  frameWidth: 256, frameHeight: 256, columns: 4, rows: 3,
  originX: 128, originY: 128, frameCount: 12, scale: 0.65,
  layers: [{ row: 0, alpha: 1 }], onError: onFlamingFxError
};
const flamingSweep = {
  texture: "assets/flaming-weapon-fx/flaming_weapon_sweep_edge.png",
  frameWidth: 256, frameHeight: 256, columns: 4, rows: 4,
  originX: 128, originY: 128, frameCount: 16, scale: 1,
  layers: [{ row: 0, alpha: 1 }], onError: onFlamingFxError
};

// Crashing Blow atlas files: one upright uppercut and one pre-projected ground impact.
const crashingBlowUppercut = {
  texture: "assets/crashing-blow-fx/crashing_blow_uppercut.png",
  frameWidth: 256, frameHeight: 256, columns: 4, rows: 6,
  originX: 128, originY: 210, frameCount: 24, scale: 1,
  layers: [{ row: 0, alpha: 1 }], onError: onCrashingBlowFxError
};
const crashingBlowLanding = {
  texture: "assets/crashing-blow-fx/crashing_blow_landing.png",
  frameWidth: 256, frameHeight: 256, columns: 4, rows: 4,
  originX: 128, originY: 136, frameCount: 16, scale: 1,
  layers: [{ row: 0, alpha: 1 }], onError: onCrashingBlowFxError
};

export function preloadSwordMasteryFx(game, native) {
  if (masteryFx.has(game) || typeof document === "undefined" || !canUseSharedFxAssets()) return;
  const fx = createSharedFxRuntime(game, native);
  masteryFx.set(game, { fx, lastSlash: -1 });
  for (const sheet of [...slashes, finisher, wave]) void fx.preloadGridAtlas(sheet).catch(onError);
  // This preload already runs at the start of every Swordsman-line character,
  // including Knights, regardless of whether Sword Mastery is equipped.
  for (const sheet of [crashingBlowUppercut, crashingBlowLanding]) {
    void Promise.resolve().then(() => fx.preloadGridAtlas(sheet)).catch(onCrashingBlowFxError);
  }
}

export function showSwordMasteryCombo(game, { x, y, facingX, facingY, duration = 0.15 }) {
  const state = masteryFx.get(game);
  if (!state) return;
  // Visual randomness must not advance the combat RNG.
  const choices = slashes.length - (state.lastSlash < 0 ? 0 : 1);
  let index = Math.floor(Math.random() * choices);
  if (state.lastSlash >= 0 && index >= state.lastSlash) index++;
  state.lastSlash = index;
  const slash = slashes[index];
  state.fx.gridAtlas({
    ...slash, anchor: { x, y }, lift: 30, direction: { x: facingX, y: facingY },
    fps: slash.frameCount / duration
  });
}

export function showSwordMasteryFinisher(game, { x, y, facingX = 1, facingY = 0, duration = 0.35 }) {
  masteryFx.get(game)?.fx.gridAtlas({
    ...finisher, anchor: { x, y }, lift: 30, direction: { x: facingX, y: facingY },
    fps: finisher.frameCount / duration
  });
}

export function showSwordMasterySwordWave(game, {
  x, y, projectile, facingX = 1, facingY = 0, duration = 0.90
}) {
  const state = masteryFx.get(game);
  if (!state || !Number.isFinite(duration) || duration <= 0) return;

  // Native projectiles are positioned 30 world units above their ground
  // collision point. Keep the actual ground position as the atlas anchor.
  const ground = { x, y };
  if (Number.isFinite(projectile?.x) && Number.isFinite(projectile?.y)) {
    ground.x = projectile.x;
    ground.y = projectile.y + 30;
  }
  const effect = state.fx.gridAtlas({
    ...wave, anchor: ground, lift: 0, projectile, fps: wave.frameCount / duration
  });
  if (!effect) return;
  const plane = effect.view?.children?.[0];
  const originalUpdate = effect.update.bind(effect);
  let side = facingX < 0 ? -1 : 1;

  function orientUpright() {
    if (Number.isFinite(projectile?.x) && Number.isFinite(projectile?.y)) {
      ground.x = projectile.x;
      ground.y = projectile.y + 30;
    }
    effect.anchor = ground;
    effect.lift = 0;
    effect.upright = true;
    // The shared projectile atlas may rotate its parent or child to the
    // flight direction. Neither may rotate the blade's vertical axis.
    effect.view.rotation = 0;
    if (!plane) return;
    plane.rotation = 0;

    let vx = projectile?.vx ?? facingX, vy = projectile?.vy ?? facingY;
    const length = Math.hypot(vx, vy);
    if (!Number.isFinite(length) || length <= 0) { vx = facingX; vy = facingY; }
    const speed = Math.hypot(vx, vy);
    let horizontal = side, vertical = 0;
    if (speed > 0 && typeof game.screenPos === "function" && typeof game.pixelScale === "function") {
      // Project a short horizontal world-space vector at the wave's feet.
      // This accounts for the isometric camera, not just raw world atan2.
      const step = 32;
      const start = game.screenPos(ground.x, ground.y, 0);
      const end = game.screenPos(ground.x + vx / speed * step, ground.y + vy / speed * step, 0);
      const unit = game.pixelScale(ground.x, ground.y) * step;
      if (unit > 0 && Number.isFinite(unit)) {
        const dx = (end.x - start.x) / unit, dy = (end.y - start.y) / unit;
        if (Number.isFinite(dx) && Number.isFinite(dy)) {
          if (Math.abs(dx) > 0.04) side = Math.sign(dx);
          // Preserve minimum silhouette width for almost edge-on directions.
          horizontal = side * Math.max(0.28, Math.min(1.5, Math.abs(dx)));
          vertical = Math.max(-1, Math.min(1, dy));
        }
      }
    } else if (Number.isFinite(vx) && Math.abs(vx) > 0.04) {
      side = Math.sign(vx);
      horizontal = side;
    }

    // PIXI skew.y changes the projected X basis only. skew.x = 0 and
    // rotation = 0 preserve a truly vertical Y basis, unlike atan2 rotation.
    // Positive X or negative X naturally gives the correct left/right mirror.
    if (plane.skew?.set && plane.scale?.set) {
      plane.skew.set(0, Math.atan2(vertical, horizontal));
      plane.scale.set(Math.hypot(horizontal, vertical), 1);
    } else {
      // Fallback for renderers without skew: upright horizontal mirror.
      plane.scale?.set?.(side, 1);
    }
  }

  // Apply once immediately, and again after each native atlas update since
  // projectile-following animation handlers may rewrite rotation or anchors.
  orientUpright();
  effect.update = deltaMs => {
    if (originalUpdate(deltaMs)) return true;
    orientUpright();
    return false;
  };
}

export function preloadAutoBerserkFx(game, native) {
  if (berserkFx.has(game) || typeof document === "undefined" || !canUseSharedFxAssets()) return;
  const fx = createSharedFxRuntime(game, native);
  berserkFx.set(game, { fx, aura: null, lastFissure: -1 });
  for (const sheet of [berserkAura, ...fissures]) void fx.preloadGridAtlas(sheet).catch(onBerserkFxError);
}

export function showAutoBerserkStatus(game, { x, y, duration, hpRatio }) {
  const state = berserkFx.get(game);
  const buff = game.buffs.get("autoBerserk");
  if (!state || !buff || game.player.dead || buff.until <= game.time) return;
  if (state.aura?.buff === buff) return;
  const effect = state.fx.gridAtlas({ ...berserkAura, anchor: { x, y } });
  if (!effect) return;
  const update = effect.update.bind(effect);
  const destroy = effect.destroy.bind(effect);
  effect.update = deltaMs => {
    if (game.player.dead || game.buffs.get("autoBerserk") !== buff || buff.until <= game.time) return true;
    effect.anchor.x = game.player.x;
    effect.anchor.y = game.player.y;
    return update(deltaMs);
  };
  effect.destroy = () => {
    destroy();
    if (state.aura?.effect === effect) state.aura = null;
  };
  state.aura = { buff, effect };
}

export function showBloodFissure(game, { x, y, radius, rank, duration = 0.25 }) {
  const state = berserkFx.get(game);
  if (!state) return;
  const choices = fissures.length - (state.lastFissure < 0 ? 0 : 1);
  let index = Math.floor(Math.random() * choices);
  if (state.lastFissure >= 0 && index >= state.lastFissure) index++;
  const sheet = fissures[index];
  const effect = state.fx.gridAtlas({
    ...sheet, anchor: { x, y }, scale: radius / 120, fps: sheet.frameCount / duration
  });
  if (effect) {
    effect.upright = false;
    state.lastFissure = index;
  }
}
// Horizontal launch and collision hooks now serve Knight Bowling Bash.
export function showBashLaunch(game, { x, y, facingX, facingY, distance, duration = 0.55 }) {}
export function showBashCollision(game, { x, y, radius = 28, duration = 0.20 }) {}
export function showBashMomentum(game, { stacks, max }) {}
// Use the existing Swordsman shared atlas runtime. Visual problems must not
// interrupt Bash's scheduled landing damage or the original sprite lift.
function playCrashingBlowFx(game, sheet, x, y, duration, scale = 1) {
  const state = masteryFx.get(game);
  if (!state || !Number.isFinite(x) || !Number.isFinite(y) ||
      !Number.isFinite(duration) || duration <= 0 || !Number.isFinite(scale) || scale <= 0) return;
  try {
    const effect = state.fx.gridAtlas({
      ...sheet, anchor: { x, y }, lift: 0, scale, fps: sheet.frameCount / duration
    });
    // The ground ellipse is already projected in the landing texture.
    // Keep both atlases camera-facing instead of flattening it a second time.
    if (effect) effect.upright = true;
  } catch (error) {
    onCrashingBlowFxError(error);
  }
}

export function showBashCrash(game, { x, y, radius = 90, duration = 0.30 }) {
  // The atlas was drawn to reach a nominal radius of 90 world units.
  playCrashingBlowFx(game, crashingBlowLanding, x, y, duration, radius / 90);
}

// Keep the existing enemy-sprite lift: it is visual only and does not change XY.
export function showBashUppercut(game, { enemy, x = enemy?.x, y = enemy?.y, duration, height }) {
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(height)) return;
  playCrashingBlowFx(game, crashingBlowUppercut, x, y, duration);
  const sprite = enemy?.sprite, View = enemy?.view?.constructor;
  if (typeof game.addFx !== "function" || !sprite || typeof View !== "function" ||
      !Number.isFinite(sprite.y)) return;
  const base = sprite.y, total = duration * 1000;
  let elapsed = 0;
  game.addFx({
    view: new View(),
    update(deltaMs) {
      // A vanished enemy destroys its sprite while the effect is still queued.
      if (enemy.removed || sprite.destroyed) return true;
      elapsed += deltaMs;
      const progress = Math.min(1, elapsed / total);
      sprite.y = base - 4 * height * progress * (1 - progress);
      return progress >= 1;
    }
  });
}

export function preloadFlamingWeaponFx(game, native) {
  if (flamingFx.has(game) || typeof document === "undefined" || !canUseSharedFxAssets()) return;
  const fx = createSharedFxRuntime(game, native);
  flamingFx.set(game, { fx, enchant: null, sweeps: new WeakSet() });
  for (const sheet of [flamingEnchant, flamingHit, flamingSweep]) void fx.preloadGridAtlas(sheet).catch(onFlamingFxError);
}

function weaponFrameGeometry(character) {
  const weapon = character.sprites.get("weapon"), sheet = character.sheets.weapon;
  if (!weapon?.visible || !sheet) return null;
  const texture = weapon.texture;
  if (weaponGeometry.has(texture)) return weaponGeometry.get(texture);
  const frame = sheet.frames[sheet.textures.indexOf(texture)];
  if (!frame || !frame.w || !frame.h) return null;
  const context = sheet.canvas.getContext("2d");
  if (!context) throw new Error("Weapon sprite canvas is unavailable");
  const pixels = context.getImageData(frame.x, frame.y, frame.w, frame.h).data;
  let hilt, tip, nearest = Infinity, furthest = 0;
  // The native frame has no hilt metadata; estimate it from the weapon silhouette.
  for (let y = 0; y < frame.h; y++) for (let x = 0; x < frame.w; x++) {
    if (pixels[(y * frame.w + x) * 4 + 3] < 80) continue;
    const px = x - frame.ox, py = y - frame.oy;
    const distance = px * px + (py + 35) ** 2;
    if (distance < nearest) { nearest = distance; hilt = { x: px, y: py }; }
  }
  if (hilt) for (let y = 0; y < frame.h; y++) for (let x = 0; x < frame.w; x++) {
    if (pixels[(y * frame.w + x) * 4 + 3] < 80) continue;
    const px = x - frame.ox, py = y - frame.oy;
    const distance = (px - hilt.x) ** 2 + (py - hilt.y) ** 2;
    if (distance > furthest) { furthest = distance; tip = { x: px, y: py }; }
  }
  const geometry = tip ? { hilt, angle: Math.atan2(tip.y - hilt.y, tip.x - hilt.x), scale: Math.sqrt(furthest) / 150 } : null;
  weaponGeometry.set(texture, geometry);
  return geometry;
}

export function showFlamingWeaponEnchant(game, { x, y, duration = 5 }) {
  const state = flamingFx.get(game);
  if (!state || state.enchant || game.player.dead || !game.buffValue("flamingWeapon")) return;
  const character = game.player.sprite;
  if (!character?.sprites || !character.sheets) return;
  const effect = state.fx.gridAtlas({ ...flamingEnchant, anchor: { x, y } });
  if (!effect) return;
  const plane = effect.view.children[0], update = effect.update.bind(effect), destroy = effect.destroy.bind(effect);
  effect.update = deltaMs => {
    if (game.player.dead || !game.buffValue("flamingWeapon") || game.player.sprite !== character) return true;
    if (update(deltaMs)) return true;
    try {
      effect.anchor.x = game.player.x;
      effect.anchor.y = game.player.y;
      const geometry = weaponFrameGeometry(character);
      plane.visible = !!geometry;
      if (geometry) {
        const weapon = character.sprites.get("weapon");
        plane.position.set(geometry.hilt.x + weapon.x, geometry.hilt.y + weapon.y);
        plane.rotation = geometry.angle;
        plane.scale.set(geometry.scale);
      }
    } catch (error) {
      onFlamingFxError(error);
      return true;
    }
    return false;
  };
  effect.destroy = () => {
    destroy();
    if (state.enchant === effect) state.enchant = null;
  };
  state.enchant = effect;
}

export function showFlamingWeaponHit(game, { x, y, duration = 0.24 }) {
  flamingFx.get(game)?.fx.gridAtlas({
    ...flamingHit, anchor: { x, y }, lift: 30, fps: flamingHit.frameCount / duration
  });
}

export function showFlamingWeaponSweep(game, { x, y, lift, durationMs, sweep, cast }) {
  const state = flamingFx.get(game);
  if (!state || !game.buffValue("flamingWeapon") || cast && state.sweeps.has(cast)) return;
  const effect = state.fx.gridAtlas({
    ...flamingSweep, anchor: { x, y }, lift, fps: flamingSweep.frameCount * 1000 / durationMs
  });
  if (!effect) return;
  if (cast) state.sweeps.add(cast);
  const plane = effect.view.children[0], update = effect.update.bind(effect);
  effect.update = deltaMs => {
    if (update(deltaMs)) return true;
    const { angle, radius, alpha, direction } = sweep();
    const start = game.screenPos(x, y, lift);
    const end = game.screenPos(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, lift);
    const pixelScale = game.pixelScale(x, y);
    if (!(pixelScale > 0)) { plane.visible = false; return false; }
    plane.visible = true;
    const next = game.screenPos(x + Math.cos(angle + direction * 0.01) * radius,
      y + Math.sin(angle + direction * 0.01) * radius, lift);
    const cross = (end.x - start.x) * (next.y - start.y) - (end.y - start.y) * (next.x - start.x);
    const scale = Math.hypot(end.x - start.x, end.y - start.y) / pixelScale / 104;
    plane.rotation = Math.atan2(end.y - start.y, end.x - start.x);
    plane.scale.set(scale, cross < 0 ? -scale : scale);
    effect.view.alpha = alpha;
    return false;
  };
}
export function showRecoverableHpLayer(game, { amount, maxAmount, expiresAt }) {}
export function showRecoverableHpFeedback(game, { x, y, recovered, duration = 0.30 }) {}
