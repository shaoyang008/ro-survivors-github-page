export const filir = {
  id: "homun_filir", name: "Filir", zhName: "飛裡勒",
  description: "Strikes the closest enemy with 20% extra critical chance. Count adds hits against that enemy.",
  zhDescription: "攻擊最近的敵人，額外獲得 20% 暴擊率。增加段數可連擊同一目標。",
  type: "single", cd: 1.3, tags: ["melee", "physical", "neutral"], cards: ["dmg", "cd", "count"], unit: "golpe",
  act({game, pet, weapon, engine, nearby, repeat, active}) {
    const distance = enemy => Math.hypot(enemy.x - pet.x, enemy.y - pet.y);
    const target = nearby(300).reduce((a, b) => !a || distance(b) < distance(a) ? b : a, null);
    if (!target) return false;
    repeat(() => {
      if (target.dead || target.removed) return;
      pet.attack(target, true);
      game.schedule(.12, () => {
        if (!active() || target.dead || target.removed) return;
        game.addFx(engine.hitEffect(target.x, target.y));
        game.damageEnemy(target, engine.skillDamage(game, weapon, 20), engine.skillHit(game, weapon, {critBonus: .2}));
      });
    });
    return true;
  }
};
