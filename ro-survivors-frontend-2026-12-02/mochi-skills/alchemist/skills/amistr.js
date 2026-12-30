import {amistrWave} from "../mechanics/deities.js";

export const amistr = {
  id: "homun_amistr", name: "Amistr", zhName: "艾咪斯可魯",
  description: "Draws up to 40 monsters to itself, then releases a damaging shockwave. Area affects the call and burst.",
  zhDescription: "停下吸引最多 40 隻附近怪物，嘲諷結束時釋放震擊。範圍同時影響嘲諷與震擊。",
  type: "zone", cd: 15, tags: ["ground", "area", "physical", "neutral"], cards: ["dmg", "cd", "area", "duration"],
  evolution: {
    text: "Evolution: charges toward a nearby group, knocks enemies back, then taunts.",
    zhText: "進化：衝向附近怪群，沿途擊退敵人，抵達後開始嘲諷。"
  },
  act({game, pet, weapon, engine, nearby, active, evolutionRank}) {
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
        amistrWave(game,weapon,engine,lure,radius);
        for (const enemy of game.enemiesInRadius(lure.x, lure.y, radius)) {
          if (!enemy.dead && !enemy.removed) {
            const falloff = Math.min(1, Math.max(0, (Math.hypot(enemy.x - lure.x, enemy.y - lure.y) / radius - .33) / .67));
            game.damageEnemy(enemy, engine.skillDamage(game, weapon, 115 * (1 + .04 * duration) * (1 - .5 * falloff)),
              engine.skillHit(game, weapon, {fromX: lure.x, fromY: lure.y}));
          }
        }
      });
    };
    if (!evolutionRank) { startLure(); return true; }
    // Choose a nearby cluster, not the owner's facing. Use the existing
    // controlled creature motion and native knockback; do not touch enemy AI.
    const candidates = nearby(radius);
    const reach = 165;
    const distance = e => Math.hypot(e.x - pet.x, e.y - pet.y);
    let best = candidates[0], score = -1;
    for (const enemy of [...candidates].sort((a,b) => distance(a)-distance(b)).slice(0,12)) {
      const count = candidates.filter(e => Math.hypot(e.x-enemy.x,e.y-enemy.y) <= radius*.5).length;
      if (count > score) { best = enemy; score = count; }
    }
    const from = {x:pet.x,y:pet.y}, d = Math.max(1,distance(best)), travel = Math.min(reach,d);
    const to = {x:from.x+(best.x-from.x)*travel/d,y:from.y+(best.y-from.y)*travel/d};
    const width = 45 * game.stats.areaMult * (1 + mod.area);
    pet.attack(to,true); pet.holdUntil = game.time + .3 + duration;
    engine.sound.play("ef_bash", .5, 2);
    game.schedule(.3, () => {
      if (!active()) return;
      if (game.lure) { pet.holdUntil = game.time; return; }
      // Resolve the swept path once, at arrival, using the companion's actual
      // dash endpoint. Knock to the sides (native Cart Rush convention).
      const end = {x: pet.x, y: pet.y};
      const dx = end.x-from.x, dy = end.y-from.y, length = Math.hypot(dx,dy);
      const squared = length*length;
      for (const enemy of game.enemiesInRadius((from.x+end.x)/2,(from.y+end.y)/2,length/2+width)) {
        if (enemy.dead || enemy.removed) continue;
        const u = squared ? Math.max(0,Math.min(1,((enemy.x-from.x)*dx+(enemy.y-from.y)*dy)/squared)) : 0;
        if (Math.hypot(enemy.x-from.x-u*dx,enemy.y-from.y-u*dy)>width) continue;
        const side = Math.sign(dx*(enemy.y-from.y)-dy*(enemy.x-from.x)) || 1;
        const ux = length ? -dy*side/length : 1, uy = length ? dx*side/length : 0;
        game.damageEnemy(enemy,engine.skillDamage(game,weapon,70),
          engine.skillHit(game,weapon,{knock:80,fromX:enemy.x-ux*10,fromY:enemy.y-uy*10}));
      }
      startLure();
    });
    return true;
  }
};
