import { flamingWeaponConfig } from "./mechanics/config.js";
import { recoverOnHit, updateRecovery } from "./mechanics/recovery.js";
import { onPlayerMoved } from "../engine/movement.js";
import { berserkDamage, moveBerserk, updateBerserk } from "./skills/auto_berserk.js";
import { bashMomentumMultiplier, gainBashMomentum, onBashHit } from "./skills/bash.js";
import { showFlamingWeaponEnchant, showFlamingWeaponHit } from "./vfx-hooks.js";
export * from "./vfx-hooks.js";

const installed = new WeakSet();
const nativeSweepHits = new WeakMap();

export function damageNativeSweep(game, enemy, damage, hit) {
  if (hit.src !== game.basicAttack || hit.part !== "Cono" || hit.final || !game.buffValue("flamingWeapon")) {
    return game.damageEnemy(enemy, damage, hit);
  }
  nativeSweepHits.set(hit, enemy);
  try {
    return game.damageEnemy(enemy, damage, hit);
  } finally {
    nativeSweepHits.delete(hit);
  }
}

function flamingWeaponHit(game, enemy, damage, hit) {
  const sweepHit = hit && nativeSweepHits.get(hit) === enemy;
  if (sweepHit) nativeSweepHits.delete(hit);
  if (damage <= 0 || enemy.hp <= 0 || !hit?.src || (hit.part && !sweepHit) || hit.final ||
      hit.src === "magnum" || hit.src === "flaming_weapon" || !game.buffValue("flamingWeapon")) return;
  const fromX = game.player.x, fromY = game.player.y;
  // Native hit callbacks run before the original hit's kill check.
  game.schedule(0, () => {
    if (enemy.dead || enemy.removed || enemy.hp <= 0) return;
    game.damageEnemy(enemy, damage * flamingWeaponConfig.instantFireDamageRatio, {
      src: "flaming_weapon", part: "Flaming Weapon", final: true, mochiFinalExact: true, elementOverride: "fire",
      fromX, fromY,
      afterHit: (world, target, resolved) => {
        if (resolved > 0) showFlamingWeaponHit(world, { x: target.x, y: target.y });
      }
    });
  });
}

export function installSwordsmanHooks(native) {
  const hooks = native.hooks;
  if (installed.has(hooks)) return;
  installed.add(hooks);
  hooks.tick.push(updateRecovery, updateBerserk);
  hooks.tick.push(game => {
    if (game.buffValue("flamingWeapon")) showFlamingWeaponEnchant(game, {
      x: game.player.x, y: game.player.y
    });
  });
  onPlayerMoved(moveBerserk);
  hooks.hit.push(recoverOnHit, flamingWeaponHit, onBashHit,
    (game, enemy, damage, hit) => gainBashMomentum(native, game, enemy, damage, hit));
  hooks.damageMult.push(bashMomentumMultiplier);
  hooks.damageMult.push((game, _enemy, hit) => {
    if (hit.final || !hit.src) return 1;
    const skillDamage = game.stats.ext.swordsmanPhysicalSkillDamage ?? 0;
    const berserk = berserkDamage(game);
    if (!skillDamage && !berserk) return 1;
    if (hit.src !== "auto_berserk" && !native.skills[hit.src]?.tags?.includes("physical")) return 1;
    return (1 + berserk) * (hit.src === game.basicAttack ? 1 : 1 + skillDamage);
  });
  hooks.hurt.push((game, damage) => {
    if (damage <= 0 || !native.talentValue(game, "endureMastery")) return damage;
    const buff = game.buffs.get("reduction");
    if (buff?.skill === "endure" && buff.until > game.time && (buff.stacks ?? 0) < 3) {
      buff.stacks = (buff.stacks ?? 0) + 1;
      buff.value = Math.min(native.reductionCap, buff.value + 0.05);
    }
    return damage;
  });
}

export { installSwordsmanHooks as installEndureHook };
