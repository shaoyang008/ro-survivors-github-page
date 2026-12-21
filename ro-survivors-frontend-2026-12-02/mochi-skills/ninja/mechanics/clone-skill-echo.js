import { CHUNIN_JOB } from "../progression.js";
import { CHUNIN_TALENT_BALANCE } from "../chunin-balance.js";

const cloneList = player => Array.isArray(player?.mirrorDecoys)
  ? player.mirrorDecoys
  : [player?.mirrorDecoy];

export function triggerCloneSkillEcho(game, {
  weapon, skillId, shape, radius, range, part, visual, acceptsTarget
}) {
  const ext = game.stats.ext ?? {};
  if (game.classDef?.id !== CHUNIN_JOB ||
      !(ext.ninja_chunin_phantom_resonance_final > 0) ||
      game.state === "over" || game.player.dead) return;

  const decoys = cloneList(game.player).filter(decoy => decoy && !decoy.dead);
  if (!decoys.length) return;
  const modifiers = weapon.mod(game);
  const ratio = CHUNIN_TALENT_BALANCE.clone.mimicBaseDamageRatio +
    Math.max(0, ext.ninja_chunin_clone_mimic_damage ?? 0);
  const damage = weapon.cfg.dmg(weapon.level) * (1 + modifiers.dmg) *
    weapon.power(game) * ratio;
  const hit = { ...modifiers.hit };
  for (const key of [
    "afterHit", "src", "part", "fromX", "fromY", "final", "finalExact",
    "mochiFlatDamage", "mochiFlatTarget", "soulSplit", "chain", "burn"
  ]) delete hit[key];

  for (const decoy of decoys) {
    const candidates = game.enemiesInRadius(decoy.x, decoy.y, shape === "area" ? radius : range)
      .filter(enemy => !enemy.dead && !enemy.removed && enemy.hp > 0 &&
        !(enemy.hiddenUntil > game.time) && (!acceptsTarget || acceptsTarget(decoy, enemy)));
    const targets = shape === "area"
      ? candidates
      : candidates.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 1);
    visual?.(decoy, targets);
    for (const enemy of targets) {
      game.damageEnemy(enemy, damage, {
        ...hit,
        src: "illusionary_clone",
        attacker: decoy,
        part: `${part} Echo`,
        fromX: decoy.x,
        fromY: decoy.y,
        ninjaCloneEchoOf: skillId
      });
    }
  }
}
