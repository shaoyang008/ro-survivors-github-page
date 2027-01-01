import {magicCircle,bombFlight,bombPulse} from "../vanilmirth-fx.js";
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
  description: "Casts random elemental bolts from above on up to three distinct targets after a base 0.6 s cast. Every four skill upgrades add one hit per target.",
  zhDescription: "基礎詠唱0.6秒，對最多三個不同敵人施放由上方落下的隨機元素箭。每四次技能升級增加每個目標一段攻擊；目標數卡只增加攻擊對象。",
  type: "multi", cd: 2.4, castTime: .6, castRange: 380, tags: ["multi", "magic", "cast"], cards: ["dmg", "cd", "count"], unit: "objetivo", baseTargets: 3,
  evolution: {
    replace: true, cd: 3.2, castTime: .8, castKind: "area", unit: "pulso", type: "aoe", cards: ["dmg","cd","count","area"], baseTargets: 1,
    text: "Evolution: base 0.8 s cast, one elemental bomb at a fixed location. Pulse cards and every four skill upgrades add explosion pulses. Area upgrades expand the blast.",
    zhText: "進化：基礎詠唱0.8秒，在單一落點投擲元素炸彈。脈衝卡與每四次技能升級增加爆炸段數；範圍強化擴大爆炸範圍。",
    act({game, pet, weapon, engine, nearby, active}) {
      const pool=nearby(380);
      if(!pool.length)return false;
      const target=pool[Math.floor(engine.combatRandom(game)*pool.length)];
      const {x,y}=target,mod=weapon.mod(game);
      const radius=97*game.stats.areaMult*(1+mod.area);
      const hits=pulseCount(weapon)+Math.max(0,Math.round(mod.count??0));
      // Pulses retain separate collision checks; no damage multiplier from
      // the pulse count. Compress the chain at high haste, as on Filir.
      const interval=hits>1?Math.min(.20,weapon.finalCooldown(game)*.75/(hits-1)):0;
      const elementOverride=elements[Math.floor(engine.combatRandom(game)*elements.length)];
      const colors={fire:0xf18b57,water:0x83c9ff,wind:0xe9da61};
      pet.attack(target);
      const point={x,y};
      if(!magicCircle(game,engine,point,radius,.45+(hits-1)*interval+.16,active,elementOverride))
        engine.groundRing(game,point,radius,colors[elementOverride]);
      bombFlight(game,engine,pet,point,elementOverride,active);
      for(let i=0;i<hits;i++)game.schedule(.45+i*interval,()=>{
        if(!active())return;
        bombPulse(game,engine,point,radius,elementOverride,active);
        engine.sound.play("ef_magnumbreak",.4,3);
        for(const enemy of game.enemiesInRadius(x,y,radius)) {
          if(enemy.dead||enemy.removed||enemy.hiddenUntil>game.time)continue;
          game.damageEnemy(enemy,engine.skillDamage(game,weapon,64),
            engine.skillHit(game,weapon,{elementOverride,fromX:x,fromY:y}));
        }
      });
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
      magicCircle(game,engine,target,39*(target.def?.scale??1),.45+(hits-1)*.15+.10,
        ()=>active()&&!target.dead&&!target.removed,elementOverride);
      for (let i = 0; i < hits; i++) {
        const cast = () => {
          if (!active() || target.dead || target.removed) return;
          if (elementOverride !== "wind") elementalArrow(game, engine, target, elementOverride);
          game.schedule(.45, () => {
            if (!active() || target.dead || target.removed) return;
            if (elementOverride === "wind") elementalArrow(game, engine, target, elementOverride);
            game.damageEnemy(target, engine.skillDamage(game, weapon, 36), engine.skillHit(game, weapon, {elementOverride}));
          });
        };
        if (i === 0) cast();
        else game.schedule(i * .15, cast);
      }
    }
    return true;
  }
};
