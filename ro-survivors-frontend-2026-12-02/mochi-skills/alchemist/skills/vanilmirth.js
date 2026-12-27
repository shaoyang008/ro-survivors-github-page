const elements = [["fire", 0xff7338], ["water", 0x77ceff], ["wind", 0xf4e571]];
export const vanilmirth = {
  id: "homun_vanilmirth", name: "Vanilmirth", zhName: "巴尼米勒斯",
  description: "Fires a random elemental bolt at a random nearby enemy. Count adds spell pulses.",
  zhDescription: "向範圍內隨機敵人發射火、水或風屬性元素箭。數量增加法術脈衝。",
  type: "multi", cd: 2.4, tags: ["multi", "magic"], cards: ["dmg", "cd", "count"], unit: "pulso",
  act({game, pet, weapon, engine, nearby, repeat}) {
    if (!nearby(300).length) return false;
    repeat(() => {
      const enemies = nearby(300);
      if (!enemies.length) return;
      const target = enemies[Math.floor(engine.combatRandom(game) * enemies.length)];
      const [elementOverride, tint] = elements[Math.floor(engine.combatRandom(game) * elements.length)];
      const dx = target.x - pet.x, dy = target.y - pet.y;
      pet.attack(target);
      engine.spawnProjectile(game, {
        position: pet, direction: {x: dx || (dy ? 0 : 1), y: dy},
        source: weapon.id, sprite: "tex_lens1", speed: 650, lifetime: 1.5, radius: 8,
        pierce: 0, lockedTarget: target, tint, scale: .3,
        damageCoefficient: engine.skillDamage(game, weapon, 28),
        hit: engine.skillHit(game, weapon, {elementOverride})
      });
    });
    return true;
  }
};
