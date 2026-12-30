// P7.1 — original Filir atlas; the native texture registry owns the image.
// Subtextures are shared, never destroyed per effect. No second renderer.
const key = "tex_mochi_filir_combat", cell=128;
const atlases=new WeakMap(), flights=new WeakMap(), warned=new Set();
const alive=(game,e)=>e&&!e.dead&&!e.removed&&game.state!=="over";
const point=e=>({x:e.x,y:e.y});
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>1-(1-clamp(x))**2;
const mix=(a,b,t)=>a+(b-a)*t;
const warn=(where,error)=>{if(!warned.has(where)){warned.add(where);console.warn("[Filir FX] "+where,error);}};
function usable(game,engine) {
  return typeof engine.Container==="function"&&typeof engine.Sprite==="function"&&typeof game.addFx==="function";
}
function frames(engine) {
  const tex=engine.effectTexture(key);
  if(!tex||typeof tex!=="object"||!tex.frame||!tex.source)return null;
  let result=atlases.get(tex);
  if(!result){
    const Texture=tex.constructor, Rectangle=tex.frame.constructor;
    result=Array.from({length:44},(_,i)=>{
      const frame=new Rectangle((i%4)*cell,Math.floor(i/4)*cell,cell,cell);
      return new Texture({source:tex.source,frame,orig:frame});
    });
    atlases.set(tex,result);
  }
  return result;
}
function atlas(game,engine,anchor,{start,n,seconds,size,lift=24,rotation=0,loop=false,valid=()=>true,alpha=1}) {
  if(!usable(game,engine))return false;
  let view;
  try {
    if(!loop&&typeof game.fxRoom==="function"&&!game.fxRoom())return false;
    const tex=frames(engine);if(!tex)return false;
    view=new engine.Container();const sprite=new engine.Sprite(tex[start]);
    sprite.anchor.set(.5);sprite.scale.set(size/cell);sprite.rotation=rotation;
    sprite.alpha=alpha;view.addChild(sprite);
    const stage=game.stageId;let elapsed=0,disposed=false;
    const fx={view,anchor,upright:true,lift,__mochiNinjaFx:true,
      update(dt){
        if(disposed||game.stageId!==stage||!valid()||game.state==="over")return true;
        elapsed+=dt/1000;
        if(!loop&&elapsed>=seconds)return true;
        sprite.texture=tex[start+Math.min(n-1,Math.floor((loop?elapsed%seconds:elapsed)/seconds*n))];
        return false;
      },
      destroy(){if(!disposed){disposed=true;view.destroy({children:true});}}
    };
    game.addFx(fx);return true;
  }catch(error){if(view&&!view.destroyed)view.destroy({children:true});warn("atlas",error);return false;}
}
export function filirClaw(game,engine,target,active,{evolved=false,hit=0,interval=.1,echo=false}={}) {
  const final=evolved&&hit===6;
  const start=echo||final?12:evolved?32:0;
  const seconds=echo ? .17:evolved ? (final ? .23:Math.max(.075,Math.min(.15,interval*1.3))):.24;
  const size=echo?62:final?112:evolved?86:99;
  const rotation=evolved ? (hit%2?-.8:.28)+.14*(hit%3):-.10;
  const valid=()=>active()&&alive(game,target);
  // Damage is independent of whether the visual budget or texture is available.
  // The hit anchor is snapshotted so a lethal hit still shows its slash.
  const ok=atlas(game,engine,point(target),{start,n:12,seconds,size,rotation,valid:active,alpha:echo ? .8:1});
  if(!ok&&!echo&&valid()){try{const fx=engine.hitEffect(target.x,target.y);if(fx)game.addFx(fx);}catch(error){warn("fallback hit",error);}}
  if(final)atlas(game,engine,point(target),{start:12,n:12,seconds:.20,size:104,rotation:rotation+Math.PI/2,valid:active,alpha:.85});
}
export function filirDeathMark(game,engine,target,valid) {
  if(!atlas(game,engine,target,{start:24,n:8,seconds:.8,size:72,lift:76,loop:true,valid}))
    try{engine.groundRing(game,target,50,0xc63b69,600);}catch(error){warn("fallback mark",error);}
}
// A real flight is bounded by the existing cast cooldown (no extra action clock).
// All selected targets are snapshotted before moving the companion; additional
// targets are visual-only afterimages, never registered as summons or hits.
export function filirTiming(cd,evolved) {
  const budget=Math.max(.001,cd);
  const travel=Math.min(.18,budget*(evolved ? .20:.40));
  const interval=evolved?Math.min(.10,budget*.60/6):0;
  const last=travel+interval*(evolved?6:0);
  const back=Math.min(.20,budget*.18);
  return {travel,interval,last,finish:last+back,back};
}
export function beginFilirFlight(game,engine,pet,targets,home,active,timing) {
  const origin=point(pet), main=targets[0], mainPoint=point(main);
  // Set native attack direction, retain the original body sprite and frames.
  pet.attack(main);
  if(!usable(game,engine)||!pet.effect?.view?.children?.[0]?.texture)return;
  const start=game.time,stage=game.stageId, token={};let view;
  const body=pet.effect.view.children[0];
  let previous=flights.get(pet);if(previous)previous.cancelled=true;
  flights.set(pet,token);
  const oldSpeed=previous?.oldSpeed??body.speed;
  token.oldSpeed=oldSpeed;
  if(Number.isFinite(oldSpeed)&&Number.isFinite(body.duration))
    body.speed=Math.max(1,body.duration/(Math.max(.06,timing.travel)*1000));
  const stop=()=>token.cancelled||!active()||game.stageId!==stage||game.state==="over";
  pet.holdUntil=Math.max(pet.holdUntil??0,start+timing.finish);
    try {
    // Each ghost uses native projection independently (world anchor, not screen-space offsets).
    // Limit trails to three images per target; impacts remain visible for all targets.
    for(const target of targets){
      const count=target===main?2:3;
      for(let index=0;index<count;index++){
        if(typeof game.fxRoom==="function"&&!game.fxRoom())break;
        const anchor=point(origin), sprite=new engine.Sprite(body.texture), ghostView=new engine.Container();
        // Reuse the supplied directional attack sheet, never manufacture a body pose.
        const angle=e=>Math.atan2(e.y-origin.y,e.x-origin.x);
        const dir=((Math.round((angle(target)-angle(main))/(Math.PI/4))+(body.dir??0))%8+8)%8;
        const dirs=body.sheet?.action?.("attack")?.dirs;
        const poses=dirs?.[dir]??dirs?.[0];
        sprite.anchor.set(body.anchor.x,body.anchor.y);sprite.tint=0xffd69a;
        sprite.scale.set(body.scale.x,body.scale.y);ghostView.addChild(sprite);

        let disposed=false;
        game.addFx({view:ghostView,anchor,upright:true,__mochiNinjaFx:true,
          destroy(){if(!disposed){disposed=true;ghostView.destroy({children:true});}},
          update(){
            if(disposed||stop())return true;
            const t=game.time-start,lag=index*.022, u=ease((t-lag)/timing.travel);
            if(t>timing.travel+lag+.06||!alive(game,target))return true;
            anchor.x=mix(origin.x,target.x,u);anchor.y=mix(origin.y,target.y,u);
            const pose=poses?.[Math.min(poses.length-1,Math.floor(u*poses.length))]??body.texture;
            sprite.texture=pose;
            const a=pose?.defaultAnchor??body.anchor;if(a)sprite.anchor.set(a.x,a.y);
            sprite.alpha=Math.max(0,(.64-index*.15)*(1-clamp((t-timing.travel)/.06)));
            ghostView.visible=t>=lag;return false;
          }});
      }
    }
    view=new engine.Container();
    let disposed=false, from=null, struck=false;
    const strike=target=>{struck=true;pet.attack(target);
      if(Number.isFinite(oldSpeed)&&Number.isFinite(body.duration))body.speed=Math.max(1,body.duration/(Math.max(.07,timing.last-timing.travel+.12)*1000));};
    const restore=()=>{if(flights.get(pet)===token){flights.delete(pet);if(Number.isFinite(oldSpeed)&&!body.destroyed)body.speed=oldSpeed;pet.holdUntil=game.time;}};
    game.addFx({view,__mochiNinjaFx:true,
      destroy(){if(!disposed){disposed=true;restore();view.destroy({children:true});}},
      update(){
        if(disposed||stop())return true;
        const t=game.time-start,target=alive(game,main)?main:mainPoint;
        if(t<timing.travel){const u=ease(t/timing.travel);pet.x=mix(origin.x,target.x,u);pet.y=mix(origin.y,target.y,u);}
        else if(t<=timing.last){pet.x=target.x;pet.y=target.y;
          if(!struck)strike(target);}
        else {
          if(!from){from=point(pet);if(!struck)strike(target);}
          const end=home(),u=ease((t-timing.last)/timing.back);
          pet.x=mix(from.x,end.x,u);pet.y=mix(from.y,end.y,u);
          if(t>=timing.finish)return true;
        }
        return false;
      }});
  }catch(error){token.cancelled=true;if(view&&!view.destroyed)view.destroy({children:true});if(Number.isFinite(oldSpeed)&&!body.destroyed)body.speed=oldSpeed;pet.holdUntil=game.time;warn("flight",error);}
}
