export const filir = {
  id: "homun_filir", name: "Filir", zhName: "飛裡勒",
  description: "Strikes nearby enemies once each with +20% critical chance. Target upgrades add distinct enemies.",
  zhDescription: "優先攻擊最近的敵人，每個目標攻擊一次，額外獲得 20% 暴擊率。目標數強化增加不同攻擊對象。",
  type: "single", cd: 1.5, tags: ["melee", "physical", "neutral"], cards: ["dmg", "cd", "count"], unit: "objetivo",
  act({game, pet, weapon, engine, nearby, targetCount, active}) {
    const distance = enemy => Math.hypot(enemy.x - pet.x, enemy.y - pet.y);
    const targets = nearby(300).sort((a, b) => distance(a) - distance(b)).slice(0, targetCount);
    if (!targets.length) return false;
    pet.attack(targets[0], true);
    engine.sound.play("ef_bash", .45, 3);
    game.schedule(.18, () => {
      if (!active()) return;
      for (const target of targets) {
        if (target.dead || target.removed) continue;
        game.addFx(engine.hitEffect(target.x, target.y));
        game.damageEnemy(target, engine.skillDamage(game, weapon, 90), engine.skillHit(game, weapon, {critBonus: .2}));
      }
    });
    return true;
  }
};
