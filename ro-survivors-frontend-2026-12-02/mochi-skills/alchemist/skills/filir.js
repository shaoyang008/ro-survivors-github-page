export const filir = {
  id: "homun_filir", name: "Filir", zhName: "飛裡勒",
  description: "Strikes nearby enemies once each with +20% critical chance. Target upgrades add distinct enemies.",
  zhDescription: "優先攻擊最近的敵人，每個目標攻擊一次，額外獲得 20% 暴擊率。目標數強化增加不同攻擊對象。",
  type: "single", cd: 1.5, tags: ["melee", "physical", "neutral"], cards: ["dmg", "cd", "count"], unit: "objetivo",
  evolution: {
    replace: true, cd: 2.4,
    text: "Evolution: replaces ordinary strikes with priority claw strikes (7 hits), with bleeding.",
    zhText: "進化：取代普通攻擊，優先獵殺高位階敵人，7 段攻擊，附帶流血。",
    act({game, pet, weapon, engine, nearby, targetCount, active, evolutionRank}) {
      const tier = e => e.def?.boss === "mvp" ? 3 : e.def?.boss ? 2 : e.elite ? 1 : 0;
      const targets = nearby(300).sort((a, b) => tier(b) - tier(a)).slice(0, targetCount);
      if (!targets.length) return false;
      pet.attack(targets[0]);
      const hits = 7;
      // Fit the entire hit chain inside this cast's native cooldown;
      // high haste must not leave previous volleys running.
      const interval = Math.min(.10, weapon.finalCooldown(game) * .75 / (hits - 1));
      for (let i = 0; i < hits; i++) game.schedule(i * interval, () => {
        if (!active()) return;
        for (const target of targets) {
          if (target.dead || target.removed) continue;
          game.addFx(engine.hitEffect(target.x, target.y));
          game.damageEnemy(target, engine.skillDamage(game, weapon, 34),
            engine.skillHit(game, weapon, {critBonus: .2, bleed: .15, mochiFilirDirect:true}));
        }
      });
      return true;
    }
  },
  act({game, pet, weapon, engine, nearby, targetCount, active}) {
    const distance = enemy => Math.hypot(enemy.x - pet.x, enemy.y - pet.y);
    const targets = nearby(300).sort((a, b) => distance(a) - distance(b)).slice(0, targetCount);
    if (!targets.length) return false;
    pet.attack(targets[0]);
    engine.sound.play("ef_bash", .45, 3);
    game.schedule(.18, () => {
      if (!active()) return;
      for (const target of targets) {
        if (target.dead || target.removed) continue;
        game.addFx(engine.hitEffect(target.x, target.y));
        game.damageEnemy(target, engine.skillDamage(game, weapon, 90), engine.skillHit(game, weapon, {critBonus: .2, mochiFilirDirect:true}));
      }
    });
    return true;
  }
};
