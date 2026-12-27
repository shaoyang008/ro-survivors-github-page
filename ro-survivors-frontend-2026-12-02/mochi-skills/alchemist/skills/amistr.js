export const amistr = {
  id: "homun_amistr", name: "Amistr", zhName: "艾咪斯可魯",
  description: "Draws up to 40 monsters to itself, then releases a damaging shockwave. Area affects the call and burst.",
  zhDescription: "停下吸引最多 40 隻附近怪物，嘲諷結束時釋放震擊。範圍同時影響嘲諷與震擊。",
  type: "zone", cd: 10, tags: ["ground", "area", "physical", "neutral"], cards: ["dmg", "cd", "area", "duration"],
  act({game, pet, weapon, engine, nearby, active}) {
    const mod = weapon.mod(game);
    const radius = 241.5 * game.stats.areaMult * (1 + mod.area);
    if (pet.holdUntil > game.time || game.lure || !nearby(radius).length) return false;
    const duration = 3.5 * (1 + mod.duration);
    const lure = {x: pet.x, y: pet.y, r: radius, only: new Set()};
    pet.attack(); pet.holdUntil = game.time + duration;
    pet.lure = game.lure = lure;
    const refresh = () => {
      if (!active() || game.lure !== lure || game.time >= pet.holdUntil) return;
      engine.refreshLureTargets(game, lure.only, lure.x, lure.y, radius, 40);
      game.schedule(.25, refresh);
    };
    refresh();
    engine.sound.play("ef_beginspell", .55, 2);
    engine.groundRing(game, lure, radius, 0xedcc78);
    engine.persistentGroundRing(game, lure, radius, 0xedcc78, duration * 1000);
    game.schedule(duration, () => {
      if (game.lure === lure) game.lure = null;
      if (!active()) return;
      engine.sound.play("ef_magnumbreak", .65, 2);
      game.addFx(engine.groundBurst(game, lure.x, lure.y, radius));
      game.shake(.12, 4);
      for (const enemy of game.enemiesInRadius(lure.x, lure.y, radius)) {
        if (!enemy.dead && !enemy.removed) {
          const falloff = Math.min(1, Math.max(0, (Math.hypot(enemy.x - lure.x, enemy.y - lure.y) / radius - .33) / .67));
          game.damageEnemy(enemy, engine.skillDamage(game, weapon, 115 * (1 + .04 * duration) * (1 - .5 * falloff)),
            engine.skillHit(game, weapon, {fromX: lure.x, fromY: lure.y}));
        }
      }
    });
    return true;
  }
};
