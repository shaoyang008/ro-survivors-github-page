const elements = ["fire", "water", "wind"];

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
  description: "Casts random elemental bolts from above on distinct targets. Every four skill upgrades add one hit per target.",
  zhDescription: "對不同敵人施放由上方落下的隨機元素箭。每四次技能升級增加每個目標一段攻擊；目標數卡只增加攻擊對象。",
  type: "multi", cd: 2.4, tags: ["multi", "magic"], cards: ["dmg", "cd", "count"], unit: "objetivo",
  act({game, pet, weapon, engine, nearby, targetCount, active}) {
    const pool = nearby(380);
    const targets = [];
    while (pool.length && targets.length < targetCount) {
      targets.push(pool.splice(Math.floor(engine.combatRandom(game) * pool.length), 1)[0]);
    }
    if (!targets.length) return false;
    pet.attack(targets[0]);
    const hits = 1 + Math.floor((Math.max(weapon.rank ?? 1, weapon.level ?? 1) - 1) / 4);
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
