import {beginFilirFlight,filirClaw,filirTiming} from "../fx.js";
import {companionOffset} from "../mechanics/synergy.js";

const home=(game,weapon)=>()=>{const [x,y]=companionOffset(game,weapon.id);return {x:game.player.x+x,y:game.player.y+y};};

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
      const hits = 7;
      const timing=filirTiming(weapon.finalCooldown(game),true);
      beginFilirFlight(game,engine,pet,targets,home(game,weapon),active,timing);
      // Fit the entire hit chain inside this cast's native cooldown;
      // high haste must not leave previous volleys running.
      const interval = timing.interval;
      for (let i = 0; i < hits; i++) game.schedule(timing.travel + i * interval, () => {
        if (!active()) return;
        engine.sound.play(i===6?"hit_sword":"sonicblow",i===6?.48:.23,2);
        for (const target of targets) {
          if (target.dead || target.removed) continue;
          filirClaw(game,engine,target,active,{evolved:true,hit:i,interval});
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
    const timing=filirTiming(weapon.finalCooldown(game),false);
    beginFilirFlight(game,engine,pet,targets,home(game,weapon),active,timing);
    game.schedule(timing.travel, () => {
      if (!active()) return;
      engine.sound.play("hit_sword", .48, 3);
      for (const target of targets) {
        if (target.dead || target.removed) continue;
        filirClaw(game,engine,target,active);
        game.damageEnemy(target, engine.skillDamage(game, weapon, 90), engine.skillHit(game, weapon, {critBonus: .2, mochiFilirDirect:true}));
      }
    });
    return true;
  }
};
