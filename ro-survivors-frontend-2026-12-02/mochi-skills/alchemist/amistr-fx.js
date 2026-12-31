// P7.3: native STR/creature art with original ground decals. Visual failures
// never own hit/cooldown decisions. No new registered skills or summon slots.
const warned=new Set();
const warn=(k,e)=>{if(!warned.has(k)){warned.add(k);console.warn("[Amistr FX] "+k,e);}};
const clamp=t=>Math.max(0,Math.min(1,t));
const room=game=>!game.fxRoom||game.fxRoom();
function str(game,engine,id,point,size,lift=0){
  try{if(!room(game))return;const fx=engine.spriteEffect(id,point.x,point.y,size,lift);if(fx)game.addFx(fx);}
  catch(e){warn(id,e);}
}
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
        d.alpha=kind!=="call"?.94*(1-u)**.65:Math.min(1,.42+t*4)*(.78+.12*Math.sin(t*5));
        return false;
      },
      destroy(){if(!disposed){disposed=true;d.dispose();view.destroy({children:true});}}
    };
    fx.update();game.addFx(fx);return true;
  }catch(e){d?.dispose();if(view&&!view.destroyed)view.destroy({children:true});warn(key,e);return false;}
}
export function amistrCall(game,engine,point,radius,duration,active){
  str(game,engine,"str_provoke",point,1.2,30);
  engine.groundRing(game,point,radius,0xedcc78);
  if(!decal(game,engine,"tex_mochi_amistr_call",point,radius,duration,active,"call"))
    engine.persistentGroundRing(game,point,radius,0xedcc78,duration*1000);
}
export function amistrBurst(game,engine,point,radius,active){
  // Native Cart Revolution dust / Magnum-style burst with true ground extent.
  str(game,engine,"str_cartrevolution",point,Math.max(.9,radius/180),12);
  const fx=engine.groundBurst(game,point.x,point.y,radius);if(fx)game.addFx(fx);
  decal(game,engine,"tex_mochi_amistr_shock",point,radius,.48,active,"wave");
}
export function amistrBreakVisual(game,engine,point,radius,active){
  if(!decal(game,engine,"tex_mochi_amistr_shock",point,radius,.68,active,"break"))
    engine.groundRing(game,point,radius,0xb5c8f1);
}
export function amistrBroken(game,engine,e,active){
  if(!room(game)||typeof engine.Container!=="function"||typeof engine.Sprite!=="function")return;
  let view;
  try{
    const tex=engine.effectTexture("tex_mochi_amistr_broken");if(!tex)return;
    view=new engine.Container();const sprite=new engine.Sprite(tex);sprite.anchor.set(.5);sprite.scale.set(.42);view.addChild(sprite);
    const start=game.time,stage=game.stageId;let disposed=false;
    game.addFx({view,anchor:e,upright:true,lift:61,__mochiNinjaFx:true,
      update(){const t=game.time-start;if(disposed||!active()||e.dead||e.removed||game.stageId!==stage||t>=.52)return true;
        sprite.alpha=Math.min(1,t/.06)*(1-clamp((t-.22)/.30));sprite.scale.set(.42+.13*clamp(t/.52));return false;},
      destroy(){if(!disposed){disposed=true;view.destroy({children:true});}}});
  }catch(e){if(view&&!view.destroyed)view.destroy({children:true});warn("break",e);}
}
export function amistrDust(game,engine,point){str(game,engine,"str_dust",point,.62,0);}
export function amistrImpact(game,engine,point){str(game,engine,"str_cartrevolution",point,.43,6);}
export function miniAmistr(game,engine,point,end){
  // Native controlled creature with follow:false: no homunculus slot,
  // no native autonomous attacks, temporary visual only.
  if(typeof engine.Container!=="function")return null;
  let actor;
  try{
    actor=engine.summonCreature(game,{sheet:"homun_amistr",controlled:true,scale:.72,
      x:point.x,y:point.y,life:1.0,every:1,follow:false});
    actor.attack(end); // native camera-relative directional selection
    actor.effect?.view?.children?.[0]?.play?.("walk");
    return actor;
  }catch(e){if(actor)actor.alive=false;warn("mini creature",e);return null;}
}
