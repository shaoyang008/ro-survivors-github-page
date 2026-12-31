// P7.3: native STR/creature art with original ground decals. Visual failures
// never own hit/cooldown decisions. No new registered skills or summon slots.
const warned=new Set();
const warn=(k,e)=>{if(!warned.has(k)){warned.add(k);console.warn("[Amistr FX] "+k,e);}};
const clamp=t=>Math.max(0,Math.min(1,t));
const room=game=>!game.fxRoom||game.fxRoom();
function decal(game,engine,key,point,radius,duration,active,kind){
  if(typeof game.groundSprite!=="function"||typeof engine.Container!=="function")return false;
  let d,view;
  try{
    const tex=engine.effectTexture(key);if(!tex)return false;
    d=game.groundSprite(tex,true,false);view=new engine.Container();
    const stage=game.stageId,start=game.time;let disposed=false;
    const fx={view,anchor:point,__mochiNinjaFx:true,
      update(){
        const t=game.time-start,u=clamp(t/duration);
        if(disposed||!active()||game.stageId!==stage||game.state==="over"||t>=duration)return true;
        d.x=point.x;d.y=point.y;
        if(kind==="break")d.tint=0xaac6ff;
        d.size=radius*2*(kind!=="call"?(.18+.82*(1-(1-u)**3)):1);
        d.alpha=kind==="call"?.58:.78*(1-u)**.65;
        return false;
      },
      destroy(){if(!disposed){disposed=true;d.dispose();view.destroy({children:true});}}
    };
    fx.update();game.addFx(fx);return true;
  }catch(e){d?.dispose();if(view&&!view.destroyed)view.destroy({children:true});warn(key,e);return false;}
}
export function amistrCall(game,engine,point,radius,duration,active){
  // One stable boundary; the native provoke sound already signals activation.
  if(!decal(game,engine,"tex_mochi_amistr_call",point,radius,duration,active,"call"))
    engine.persistentGroundRing(game,point,radius,0xedcc78,duration*1000);
}
export function amistrBurst(game,engine,point,radius,active,broken=false){
  // One expanding ground effect per release. Blue means the deity's armor
  // break was applied; gold means ordinary damage. No overlapping explosions.
  if(!decal(game,engine,"tex_mochi_amistr_shock",point,radius,.48,active,broken?"break":"wave")){
    const fx=engine.groundBurst(game,point.x,point.y,radius);if(fx)game.addFx(fx);
  }
}
export function amistrDust(game,engine,point,size=.38){
  // str_dust is a 120-frame explosive STR, not a dust puff. Native only()
  // keeps just the three near-centre t0 clouds: no rings, lights or dome.
  // If the native layer selector is unavailable, omit this cosmetic FX.
  let fx;
  try{
    if(!room(game))return;
    fx=engine.spriteEffect("str_dust",point.x,point.y,size,0);
    if(!fx)return;
    if(typeof fx.only!=="function"||!Array.isArray(fx.sprites)){
      fx.view?.destroy?.({children:true});return;
    }
    fx.only([8,10,12]);
    const update=fx.update.bind(fx);
    let age=0;
    fx.update=ms=>{
      age+=ms;
      const done=update(ms*1.8);
      // Native STR pose writes blendMode each frame. Dust should not emit light.
      for(const sprite of fx.sprites)if(sprite){
        sprite.blendMode="normal";sprite.tint=0xc4ad91;
      }
      fx.view.alpha=.58*Math.min(1,Math.max(0,(440-age)/140));
      return done||age>=440;
    };
    fx.update(0);game.addFx(fx);
  }catch(e){fx?.view?.destroy?.({children:true});warn("dust",e);}
}
export function amistrImpact(game,engine,point){
  // A small native hit spark, not one full Cart Revolution per enemy.
  try{if(!room(game))return;const fx=engine.hitEffect(point.x,point.y);if(fx)game.addFx(fx);}
  catch(e){warn("impact",e);}
}
// Native i5 appends its creature FX and then one eight-sprite additive
// tex_pok3 spawn flash. Suppress only that exact, freshly appended visual
// for temporary stampede sheep; ordinary summons remain untouched.
function suppressMiniSpawnFlash(game,engine,start,actor){
  try{
    const fx=game.fx;
    if(!Array.isArray(fx)||fx.length!==start+2||fx[start]!==actor.effect)return;
    const emission=fx[start+1],view=emission?.view;
    const tex=engine.effectTexture("tex_pok3");
    if(!tex||emission?.__mochiNinjaFx||emission?.upright!==true||view?.children?.length!==8||
      !view.children.every(child=>child.texture===tex&&child.blendMode==="add"))return;
    // Match native updateFxList disposal, not the creature's own lifecycle.
    fx.splice(start+1,1);view.destroy({children:true});
  }catch(e){warn("mini spawn flash",e);}
}
export function miniAmistr(game,engine,point,end,seconds){
  // Native controlled creature with follow:false: no homunculus slot,
  // no native autonomous attacks, temporary visual only.
  if(typeof engine.Container!=="function")return null;
  let actor;
  try{
    const start=game.fx?.length;
    actor=engine.summonCreature(game,{sheet:"homun_amistr",controlled:true,scale:1.2,
      x:point.x,y:point.y,life:seconds+.5,every:1,follow:false});
    suppressMiniSpawnFlash(game,engine,start,actor);
    actor.attack(end); // native camera-relative directional selection
    actor.effect?.view?.children?.[0]?.play?.("walk");
    return actor;
  }catch(e){if(actor)actor.alive=false;warn("mini creature",e);return null;}
}
