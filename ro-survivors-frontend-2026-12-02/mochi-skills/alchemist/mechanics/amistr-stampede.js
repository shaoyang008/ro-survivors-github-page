import {miniAmistr,amistrImpact,amistrDust} from "../amistr-fx.js";

export const STAMPEDE_COUNT=8, STAMPEDE_SECONDS=1.5;
export const stampedeDamage=rank=>40+8*rank;
const waves=new WeakMap();
const valid=(game,e)=>e&&!e.dead&&!e.removed&&!(e.hp<=0)&&!(e.hiddenUntil>game.time);
const clamp=t=>Math.max(0,Math.min(1,t));
const retire=w=>{for(const lane of w.lanes)if(lane.actor)lane.actor.alive=false;};
export function beginStampede(game,engine,weapon,point,radius,rank){
  if(!rank||!weapon.pet?.alive)return;
  const stage=game.stageId,origin={x:point.x,y:point.y},distance=radius*.8,width=radius/241.5*36;
  let list=waves.get(game);if(!list)waves.set(game,list=[]);
  const lanes=Array.from({length:STAMPEDE_COUNT},(_,i)=>{
    const angle=i*Math.PI/4,dx=Math.cos(angle),dy=Math.sin(angle);
    const end={x:origin.x+dx*distance,y:origin.y+dy*distance};
    return {dx,dy,actor:miniAmistr(game,engine,origin,end,STAMPEDE_SECONDS)};
  });
  list.push({stage,weapon,pet:weapon.pet,origin,distance,width,rank,lanes,start:game.time,last:0,hits:new WeakSet(),nextDust:.28});
  engine.sound.play("ef_bash",.45,2);
}
export function tickStampedes(game,engine){
  const list=waves.get(game);if(!list)return;
  for(let i=list.length-1;i>=0;i--){
    const w=list[i],{weapon,origin,width,distance,lanes}=w;
    if(game.stageId!==w.stage||game.state==="over"||game.player.dead||!w.pet.alive||
      weapon.pet!==w.pet||!game.weapons.includes(weapon)||!game.runItems.deityLevel(weapon.id)){
      retire(w);list.splice(i,1);continue;
    }
    const progress=clamp((game.time-w.start)/STAMPEDE_SECONDS);
    if(progress<=w.last)continue;
    const lo=w.last*distance,hi=progress*distance;
    // One radial query per active volley, not eight global monster scans.
    // Sweep actual moving segments, so a coarse frame cannot tunnel.
    for(const e of game.enemiesInRadius(origin.x,origin.y,hi+width)){
      if(!valid(game,e)||w.hits.has(e))continue;
      const x=e.x-origin.x,y=e.y-origin.y;
      let best=null,nearest=Infinity;
      for(const lane of lanes){
        const d=Math.max(lo,Math.min(hi,x*lane.dx+y*lane.dy));
        const separation=Math.hypot(x-d*lane.dx,y-d*lane.dy);
        if(separation<=width&&separation<nearest){nearest=separation;best=lane;}
      }
      if(!best)continue;
      // Eight overlapping paths are one radial attack, not eight stacked
      // damage multipliers at the origin. All distinct enemies can be hit.
      w.hits.add(e);
      amistrImpact(game,engine,e);
      game.damageEnemy(e,engine.skillDamage(game,weapon,stampedeDamage(w.rank)),
        engine.skillHit(game,weapon,{fromX:e.x-best.dx*10,fromY:e.y-best.dy*10,knock:50,
          mochiHomunSecondary:true,part:"Sheep Stampede"}));
    }
    const emitDust=progress>=w.nextDust&&progress<1;
    for(const lane of lanes){
      const p={x:origin.x+lane.dx*hi,y:origin.y+lane.dy*hi};
      if(lane.actor?.alive){lane.actor.x=p.x;lane.actor.y=p.y;}
      if(emitDust)amistrDust(game,engine,p,.27);
    }
    if(emitDust)w.nextDust=progress+.28;
    w.last=progress;
    if(progress>=1){retire(w);list.splice(i,1);}
  }
  if(!list.length)waves.delete(game);
}
