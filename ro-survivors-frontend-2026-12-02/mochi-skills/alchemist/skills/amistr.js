export const amistr = {
  id: "homun_amistr", name: "Amistr", zhName: "艾咪斯可魯",
  description: "Stops and draws nearby monsters toward itself, then bursts. Area affects the call and the burst.",
  zhDescription: "停下吸引附近怪物，嘲諷結束時震擊周圍。範圍同時影響嘲諷與震擊。",
  type: "zone", cd: 8, tags: ["ground", "area", "physical", "neutral"], cards: ["dmg", "cd", "area", "duration"],
  act({game, pet, weapon, engine, nearby, active}) {
    const mod = weapon.mod(game);
    const radius = 155 * game.stats.areaMult * (1 + mod.area);
    if (pet.holdUntil > game.time || game.lure || !nearby(radius).length) return false;
    const duration = 2 * (1 + mod.duration);
    const lure = {x: pet.x, y: pet.y, r: radius};
    pet.attack(); pet.holdUntil = game.time + duration;
    pet.lure = game.lure = lure;
    engine.groundRing(game, pet, radius, 0xedcc78);
    game.schedule(duration, () => {
      if (game.lure === lure) game.lure = null;
      if (!active()) return;
      game.addFx(engine.groundBurst(game, lure.x, lure.y, radius));
      for (const enemy of game.enemiesInRadius(lure.x, lure.y, radius)) {
        if (!enemy.dead) game.damageEnemy(enemy, engine.skillDamage(game, weapon, 30), engine.skillHit(game, weapon));
      }
    });
    return true;
  }
};
