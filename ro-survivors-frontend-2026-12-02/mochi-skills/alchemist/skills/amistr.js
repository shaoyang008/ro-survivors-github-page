export const amistr = {
  id: "homun_amistr", name: "Amistr", zhName: "艾咪斯可魯",
  description: "Draws up to 40 monsters to itself, then releases a damaging shockwave. Area affects the call and burst.",
  zhDescription: "停下吸引最多 40 隻附近怪物，嘲諷結束時釋放震擊。範圍同時影響嘲諷與震擊。",
  type: "zone", cd: 10, tags: ["ground", "area", "physical", "neutral"], cards: ["dmg", "cd", "area", "duration"],
  evolution: {
    text: "Evolution: charges toward a nearby group, knocks enemies back, then taunts.",
    zhText: "進化：衝向附近怪群，沿途擊退敵人，抵達後開始嘲諷。"
  },
  act({game, pet, weapon, engine, nearby, active, deityRank}) {
    const mod = weapon.mod(game);
    const radius = 241.5 * game.stats.areaMult * (1 + mod.area);
    if (pet.holdUntil > game.time || game.lure || !nearby(radius).length) return false;
    const duration = 3.5 * (1 + mod.duration);
    const startLure = () => {
      if (!active() || game.lure) { pet.holdUntil = game.time; return; }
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
    };
    if (!deityRank) { startLure(); return true; }
    // Choose a nearby cluster, not the owner's facing. Use the existing
    // controlled creature motion and native knockback; do not touch enemy AI.
    const candidates = nearby(radius);
    const reach = 150 + deityRank * 15;
    const distance = e => Math.hypot(e.x - pet.x, e.y - pet.y);
    let best = candidates[0], score = -1;
    for (const enemy of [...candidates].sort((a,b) => distance(a)-distance(b)).slice(0,12)) {
      const count = candidates.filter(e => Math.hypot(e.x-enemy.x,e.y-enemy.y) <= radius*.5).length;
      if (count > score) { best = enemy; score = count; }
    }
    const from = {x:pet.x,y:pet.y}, d = Math.max(1,distance(best)), travel = Math.min(reach,d);
    const to = {x:from.x+(best.x-from.x)*travel/d,y:from.y+(best.y-from.y)*travel/d};
    const vx = to.x-from.x, vy = to.y-from.y, len2 = vx*vx+vy*vy;
    const width = 45 * game.stats.areaMult * (1 + mod.area);
    pet.attack(to,true); pet.holdUntil = game.time + .3 + duration;
    engine.sound.play("ef_bash", .5, 2);
    game.schedule(.3, () => {
      if (!active()) return;
      if (game.lure) { pet.holdUntil = game.time; return; }
      for (const enemy of game.enemiesInRadius((from.x+to.x)/2,(from.y+to.y)/2,travel/2+width)) {
        if (enemy.dead || enemy.removed) continue;
        const u = len2 ? Math.max(0,Math.min(1,((enemy.x-from.x)*vx+(enemy.y-from.y)*vy)/len2)) : 0;
        if (Math.hypot(enemy.x-from.x-u*vx,enemy.y-from.y-u*vy)>width) continue;
        game.damageEnemy(enemy,engine.skillDamage(game,weapon,65+5*deityRank),
          engine.skillHit(game,weapon,{knock:70+10*deityRank,fromX:from.x,fromY:from.y}));
      }
      startLure();
    });
    return true;
  }
};
