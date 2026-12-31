// P7.2 — Vanilmirth only. Native projection, game clock and cleanup.
const CELL=128, KEY="tex_mochi_vanilmirth_combat";
const offsets={fire:0,water:20,wind:40,earth:60};
const colors={fire:0xffb26e,water:0x9ddfff,wind:0xffed94,earth:0xc9ae69};
const cache=new WeakMap(), warned=new Set();
const clamp=t=>Math.max(0,Math.min(1,t));
function warn(k,e){if(!warned.has(k)){warned.add(k);console.warn("[Vanilmirth FX] "+k,e);}}
function frames(engine){
  const tex=engine.effectTexture(KEY);
  if(!tex?.frame||!tex.source)return null;
  if(!cache.has(tex)){
    const Texture=tex.constructor,Rect=tex.frame.constructor;
    cache.set(tex,Array.from({length:80},(_,i)=>{
      const frame=new Rect(i%4*CELL,Math.floor(i/4)*CELL,CELL,CELL);
      return new Texture({source:tex.source,frame,orig:frame});
    }));
  }
  return cache.get(tex);
}
function usable(game,engine){return typeof engine.Container==="function"&&typeof engine.Sprite==="function"&&typeof game.addFx==="function";}
function spriteFx(game,engine,anchor,element,{pulse=false,seconds=.5,size,lift=0,active=()=>true,loop=false,alpha=1,move,essential=false}){
  if(!usable(game,engine))return false;
  let view;
  try{
    if(!essential&&game.fxRoom&&!game.fxRoom())return false;
    const f=frames(engine);if(!f)return false;
    const base=offsets[element]+(pulse?8:0),n=pulse?12:8;
    view=new engine.Container();
    const sprite=new engine.Sprite(f[base]);sprite.anchor.set(.5);view.addChild(sprite);
    const start=game.time,stage=game.stageId;let disposed=false;
    const fx={view,anchor, upright:true,lift,__mochiNinjaFx:true,
      update(){
        const t=game.time-start;
        if(disposed||!active()||game.stageId!==stage||game.state==="over"||(!loop&&t>=seconds))return true;
        const u=loop?(t%seconds)/seconds:clamp(t/seconds);
        sprite.texture=f[base+Math.min(n-1,Math.floor(u*n))];
        sprite.scale.set((typeof size==="function"?size():size)/CELL);
        sprite.alpha=alpha;
        if(move)move(fx,sprite,t,u);
        return false;
      },
      destroy(){if(!disposed){disposed=true;view.destroy({children:true});}}
    };
    fx.update();game.addFx(fx);return true;
  }catch(e){if(view&&!view.destroyed)view.destroy({children:true});warn("sprite",e);return false;}
}
// Same ground decal as the native casting indicator. Radius is world-space.
export function magicCircle(game,engine,anchor,radius,seconds,active=()=>true,element){
  if(typeof game.groundSprite!=="function"||!usable(game,engine))return false;
  let decal,view;
  try{
    const tex=engine.effectTexture("tex_magic_target");if(!tex)return false;
    decal=game.groundSprite(tex,true,false);view=new engine.Container();
    const start=game.time,stage=game.stageId;let disposed=false;
    const fx={view,anchor,__mochiNinjaFx:true,
      update(){
        const t=game.time-start;
        if(disposed||!active()||game.stageId!==stage||game.state==="over"||t>=seconds)return true;
        decal.x=anchor.x;decal.y=anchor.y;decal.size=2*radius;
        decal.rotation=t*1.2;
        decal.alpha=.83*Math.min(1,Math.max(.3,t/.10),Math.max(0,(seconds-t)/.10));
        if(element)decal.tint=colors[element];
        return false;
      },
      destroy(){if(!disposed){disposed=true;decal.dispose();view.destroy({children:true});}}
    };
    fx.update();game.addFx(fx);return true;
  }catch(e){decal?.dispose();if(view&&!view.destroyed)view.destroy({children:true});warn("circle",e);return false;}
}
export function bombFlight(game,engine,pet,point,element,active){
  const origin={x:pet.x,y:pet.y},duration=.45;
  // Trails have their own world coordinates and heights; never create damage.
  for(let i=0;i<4;i++){
    const lag=i*.035,anchor={...origin};
    spriteFx(game,engine,anchor,element,{seconds:duration,size:76-i*11,alpha:1-i*.23,
      active,essential:i===0,move(fx,sprite,t){
        const u=clamp((t-lag)/duration);
        anchor.x=origin.x+(point.x-origin.x)*u;anchor.y=origin.y+(point.y-origin.y)*u;
        fx.lift=24*(1-u)+4*u*(1-u)*90;
        sprite.alpha=t<lag?0:(1-i*.23);
      }});
  }
}
export function bombPulse(game,engine,point,radius,element,active){
  const ok=spriteFx(game,engine,point,element,{pulse:true,seconds:.36,size:radius*2.12,lift:radius*.28,active,essential:true});
  if(!ok)try{const fx=engine.groundBurst(game,point.x,point.y,radius);if(fx)game.addFx(fx);}catch(e){warn("bomb fallback",e);}
}
export function orbitBall(game,engine,point,radius,element,active){
  // Native projected world anchor follows the player every render.
  const anchor={get x(){return point().x;},get y(){return point().y;}};
  spriteFx(game,engine,anchor,element,{seconds:.48,size:()=>radius()*2.15,lift:18,active,loop:true,essential:true});
}
export function orbitHit(game,engine,enemy,element,active){
  spriteFx(game,engine,{x:enemy.x,y:enemy.y},element,{pulse:true,seconds:.23,size:52,lift:20,active});
}
