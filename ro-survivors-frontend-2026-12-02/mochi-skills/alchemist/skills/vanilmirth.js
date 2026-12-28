const elements = ["fire", "water", "wind"];
const pulseCount = weapon => 1 + Math.floor((Math.max(weapon.rank ?? 1, weapon.level ?? 1) - 1) / 4);

// Native Fire Bolt / Cold Bolt / Lightning Bolt presentation, without their status effects.
export function elementalArrow(game, engine, target, element) {
  if (element === "wind") {
    engine.sound.play("ef_lightbolt", .3, 3);
    const fx = engine.spriteEffect("str_lightning", target.x, target.y, .75, 0);
    if (fx) game.addFx(fx);
  } else {
    engine.sound.play(element === "fire" ? "ef_firearrow" : "ef_icearrow1", .3, 3);
    const textures = element === "fire"
      ? [1, 2, 3, 4, 5, 6].map(i => engine.effectTexture("tex_firebolt" + i))
      : [engine.effectTexture("tex_icearrow")];
    if (textures[0]) game.addFx(engine.fallingBoltEffect(target.x, target.y, textures, 450, .55));
  }
}

export const vanilmirth = {
  id: "homun_vanilmirth", name: "Vanilmirth", zhName: "巴尼米勒斯",
  description: "Casts random elemental bolts from above on up to three distinct targets. Every four skill upgrades add one hit per target.",
  zhDescription: "對最多三個不同敵人施放由上方落下的隨機元素箭。每四次技能升級增加每個目標一段攻擊；目標數卡只增加攻擊對象。",
  type: "multi", cd: 2.4, tags: ["multi", "magic"], cards: ["dmg", "cd", "count"], unit: "objetivo", baseTargets: 3,
  evolution: {
    replace: true, cd: 3.2, baseTargets: 1,
    text: "Evolution: one elemental bomb replaces ordinary bolts; target upgrades add bombs, skill ranks increase damage and deity ranks expand the blast.",
    zhText: "進化：以一顆元素炸彈取代元素箭；目標數強化增加炸彈數，技能等級提高傷害，神祇等級擴大爆炸範圍。",
    act({game, pet, weapon, engine, nearby, targetCount, active, deityRank}) {
      const pool = nearby(380), targets = [];
      while (pool.length && targets.length < targetCount) {
        targets.push(pool.splice(Math.floor(engine.combatRandom(game) * pool.length), 1)[0]);
      }
      if (!targets.length) return false;
      const radius = (85 + 12 * deityRank) * game.stats.areaMult * (1 + weapon.mod(game).area);
      const colors = {fire: 0xf18b57, water: 0x83c9ff, wind: 0xe9da61};
      pet.attack(targets[0]);
      for (const {x, y} of targets) {
        const elementOverride = elements[Math.floor(engine.combatRandom(game) * elements.length)];
        engine.groundRing(game, {x, y}, radius, colors[elementOverride]);
        game.schedule(.45, () => {
          if (!active()) return;
          game.addFx(engine.groundBurst(game, x, y, radius));
          engine.sound.play("ef_magnumbreak", .4, 3);
          for (const enemy of game.enemiesInRadius(x, y, radius)) {
            if (enemy.dead || enemy.removed) continue;
            game.damageEnemy(enemy, engine.skillDamage(game, weapon, 80 * pulseCount(weapon)),
              engine.skillHit(game, weapon, {elementOverride, fromX: x, fromY: y}));
          }
        });
      }
      return true;
    }
  },
  act({game, pet, weapon, engine, nearby, targetCount, active}) {
    const pool = nearby(380);
    const targets = [];
    while (pool.length && targets.length < targetCount) {
      targets.push(pool.splice(Math.floor(engine.combatRandom(game) * pool.length), 1)[0]);
    }
    if (!targets.length) return false;
    pet.attack(targets[0]);
    const hits = pulseCount(weapon);
    for (const target of targets) {
      const elementOverride = elements[Math.floor(engine.combatRandom(game) * elements.length)];
      for (let i = 0; i < hits; i++) {
        const cast = () => {
          if (!active() || target.dead || target.removed) return;
          if (elementOverride !== "wind") elementalArrow(game, engine, target, elementOverride);
          game.schedule(.45, () => {
            if (!active() || target.dead || target.removed) return;
            if (elementOverride === "wind") elementalArrow(game, engine, target, elementOverride);
            game.damageEnemy(target, engine.skillDamage(game, weapon, 42), engine.skillHit(game, weapon, {elementOverride}));
          });
        };
        if (i === 0) cast();
        else game.schedule(i * .15, cast);
      }
    }
    return true;
  }
};
