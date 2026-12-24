// Knight rework: native integration. Called once from the engine bundle, after the
// native Knight skills exist and before the native Knight tree is registered.
import { registerBasicAttackSpeedBonus } from "../engine/basic-attack.js";
import { onPlayerMoved } from "../engine/movement.js";
import { resetKnightState } from "./mechanics/state.js";
import { bowlingRhythmHit, registerBowlingBash } from "./skills/bowling_bash.js";
import { brandishTick, registerBrandishSpear } from "./skills/brandish_spear.js";
import { registerRiding, ridingHurt, ridingMoved, ridingStats, ridingTick } from "./skills/riding.js";
import { boomerangTick, registerSpearBoomerang } from "./skills/spear_boomerang.js";
import { registerSpearStab } from "./skills/spear_stab.js";
import { quickenAttackSpeed, quickenCast, quickenHurt, registerTwoHandQuicken } from "./skills/two_hand_quicken.js";
import { installKnightFx } from "./vfx-hooks.js";

const installed = new WeakSet();

export function installKnightHooks(native) {
  const hooks = native.hooks;
  if (installed.has(hooks)) return;
  installed.add(hooks);
  hooks.start.push(resetKnightState);
  hooks.tick.push(ridingTick, brandishTick, boomerangTick);
  hooks.hurt.push(ridingHurt, quickenHurt);
  hooks.hit.push(bowlingRhythmHit);
  hooks.cast.push(quickenCast);
  onPlayerMoved(ridingMoved);
  registerBasicAttackSpeedBonus(quickenAttackSpeed);
}

export function registerKnight(native) {
  // Borrow native visuals before their skill IDs are replaced.
  const coneEffect = native.skills.brandish_spear.create().cfg.cone.fx;
  const spear = native.skills.spear_boomerang.create().cfg;
  if (typeof coneEffect !== "function" || typeof spear.view !== "function") {
    throw new Error("Knight rework: missing native spear visuals");
  }
  installKnightFx(native, coneEffect);
  registerRiding(native);
  registerBrandishSpear(native, coneEffect);
  registerSpearStab(native, coneEffect);
  registerSpearBoomerang(native, { view: spear.view, hit: spear.hit, sound: spear.sound });
  registerTwoHandQuicken(native);
  registerBowlingBash(native, coneEffect);
  installKnightHooks(native);
}

const appliedStats = new WeakSet();
export function applyKnightStats(game, stats) {
  if (appliedStats.has(stats)) return;
  appliedStats.add(stats);
  ridingStats(game, stats);
}
