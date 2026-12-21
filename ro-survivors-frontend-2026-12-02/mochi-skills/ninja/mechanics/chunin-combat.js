import { CHUNIN_JOB } from "../progression.js";

export function installChuninCombatHooks(hooks, skillTags) {
  hooks.damageMult.push((game, enemy, hit) => {
    if (game.classDef?.id !== CHUNIN_JOB) return 1;
    const ext = game.stats.ext ?? {};
    const tags = skillTags[hit.src] ?? [];
    const projectile = tags.includes("projectile");
    const rangedPhysical = tags.includes("ranged_strike") ||
      (projectile && tags.includes("physical"));
    let multiplier = 1;
    if (projectile) multiplier *= 1 + (ext.ninja_chunin_projectile_damage ?? 0);
    if (rangedPhysical) multiplier *= 1 + (ext.ninja_chunin_ranged_damage ?? 0);
    if (enemy.def?.boss) multiplier *= 1 + (ext.ninja_chunin_boss_damage ?? 0);
    if (!hit.final && tags.includes("magic") && !tags.includes("hybrid")) {
      const element = hit.elementOverride ?? game.hitElem.get(hit.src) ?? game.elementFor(hit.src);
      if (element === "fire") multiplier *= 1 + (ext.ninja_chunin_fire_magic ?? 0);
      if (element === "water") multiplier *= 1 + (ext.ninja_chunin_water_magic ?? 0);
      if (element === "wind") multiplier *= 1 + (ext.ninja_chunin_wind_magic ?? 0);
    }
    return multiplier;
  });
}
