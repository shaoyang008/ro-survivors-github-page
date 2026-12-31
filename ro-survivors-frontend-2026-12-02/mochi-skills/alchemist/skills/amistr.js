import {amistrWave} from "../mechanics/deities.js";
import {beginStampede} from "../mechanics/amistr-stampede.js";
import {amistrCall,amistrBurst,amistrDust,amistrImpact} from "../amistr-fx.js";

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
      engine.sound.play("swordman_provoke", .55, 2);
      amistrCall(game,engine,lure,radius,duration,()=>active()&&game.lure===lure);
      game.schedule(duration, () => {
        if (game.lure === lure) game.lure = null;
        if (!active()) return;
        engine.sound.play("ef_magnumbreak", .65, 2);
        const deityRank=amistrWave(game,weapon,engine,lure,radius);
        amistrBurst(game,engine,lure,radius,active,!!deityRank);
        game.shake(.12, 4);
        for (const enemy of game.enemiesInRadius(lure.x, lure.y, radius)) {
          if (!enemy.dead && !enemy.removed) {
            const falloff = Math.min(1, Math.max(0, (Math.hypot(enemy.x - lure.x, enemy.y - lure.y) / radius - .33) / .67));
            game.damageEnemy(enemy, engine.skillDamage(game, weapon, 115 * (1 + .04 * duration) * (1 - .5 * falloff)),
              engine.skillHit(game, weapon, {fromX: lure.x, fromY: lure.y}));
          }
        }
        // The deity volley starts only after the original burst has resolved.
        if(deityRank)beginStampede(game,engine,weapon,lure,radius,deityRank);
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
    // Use the same native controlled-creature dash and one hit per enemy,
    // but resolve swept segments along the moving body instead of waiting
    // until arrival. Never derive collision from cosmetic dust.
    let last=from;
    const hit=new WeakSet();
    const sweep=final=>{
      if(!active()||game.lure)return;
      const end={x:pet.x,y:pet.y};
      const dx=end.x-last.x,dy=end.y-last.y,length=Math.hypot(dx,dy),squared=length*length;
      if(length>0||final){
        for(const enemy of game.enemiesInRadius((last.x+end.x)/2,(last.y+end.y)/2,length/2+width)){
          if(enemy.dead||enemy.removed||enemy.hiddenUntil>game.time||hit.has(enemy))continue;
          const u=squared?Math.max(0,Math.min(1,((enemy.x-last.x)*dx+(enemy.y-last.y)*dy)/squared)):0;
          if(Math.hypot(enemy.x-last.x-u*dx,enemy.y-last.y-u*dy)>width)continue;
          hit.add(enemy);
          const vx=to.x-from.x,vy=to.y-from.y,d=Math.hypot(vx,vy)||1;
          const side=Math.sign(vx*(enemy.y-from.y)-vy*(enemy.x-from.x))||1;
          const ux=-vy*side/d,uy=vx*side/d;
          amistrImpact(game,engine,enemy);
          game.damageEnemy(enemy,engine.skillDamage(game,weapon,70),
            engine.skillHit(game,weapon,{knock:80,fromX:enemy.x-ux*10,fromY:enemy.y-uy*10}));
        }
        if(length>0)amistrDust(game,engine,end);
      }
      last=end;
    };
    for(let i=1;i<5;i++)game.schedule(i*.06,()=>sweep(false));
    game.schedule(.3,()=>{
      if(!active())return;
      if(game.lure){pet.holdUntil=game.time;return;}
      sweep(true);
      startLure();
    });
    return true;
  }
};
