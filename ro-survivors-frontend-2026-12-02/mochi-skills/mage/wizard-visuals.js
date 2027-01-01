// Wizard cosmetic-only effects. Native constructors are injected; no engine import.
export const JUPITEL_ORB_VISUAL_MULTIPLIER = 1.7;

const textureCache = new WeakMap();
const TAU = 2 * Math.PI;
const clamp = n => Math.max(0, Math.min(1, n));
let warned = false;
function report(error) {
  if (!warned) { warned = true; console.warn("[wizard armed pillar FX]", error); }
}
function canvas(size, draw) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) throw new Error("Canvas 2D unavailable");
  draw(g, size / 2);
  return c;
}
function circle(g, r) { g.beginPath(); g.arc(0, 0, r, 0, TAU); }
function stroke(g, width, color, glow = 0) {
  g.strokeStyle = color; g.lineWidth = width;
  g.shadowColor = "#ff590b"; g.shadowBlur = glow; g.stroke(); g.shadowBlur = 0;
}
function path(g, points, close = false) {
  g.beginPath(); g.moveTo(...points[0]);
  for (const p of points.slice(1)) g.lineTo(...p);
  if (close) g.closePath();
}
function polar(r, a) { return [r * Math.cos(a), r * Math.sin(a)]; }

function floorArt(g, c) {
  g.translate(c, c);
  const halo = g.createRadialGradient(0, 0, 1, 0, 0, c);
  [[0,"rgba(255,101,22,.30)"],[.25,"rgba(128,35,8,.16)"],
   [.60,"rgba(44,11,4,.28)"],[.83,"rgba(144,43,9,.14)"],
   [.92,"rgba(254,123,25,.24)"],[1,"rgba(255,65,0,0)"]].forEach(([p,col])=>halo.addColorStop(p,col));
  g.fillStyle=halo; g.fillRect(-c,-c,2*c,2*c);
  // The outer luminous centerline is at .92 of the half-texture, the trigger boundary.
  for (const [r,w,col,blur] of [[.92,7,"rgba(255,67,8,.52)",16],[.92,2.4,"#ffb256",4],
      [.81,3,"rgba(255,116,37,.85)",7],[.60,2,"rgba(255,160,68,.65)",7],
      [.34,2,"rgba(255,130,53,.72)",5]]) {
    circle(g,c*r); stroke(g,w,col,blur);
  }
  // Six etched channels connect the inner seal to the outer wards.
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    path(g,[polar(c*.60,a-.17),polar(c*.76,a),polar(c*.60,a+.17)],true);
    stroke(g,2.3,"#ff8f3a",7);
    path(g,[polar(c*.36,a),polar(c*.57,a)]);
    stroke(g,1.8,"rgba(255,203,116,.82)",4);
  }
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    path(g,[polar(c*.84,a-.022),polar(c*.88,a),polar(c*.84,a+.022)]);
    stroke(g,2.5,"rgba(255,229,164,.92)",5);
  }
  // Abstract flame seal, rather than a solid orange disc.
  g.beginPath();g.moveTo(0,-c*.28);
  g.bezierCurveTo(c*.02,-c*.12,c*.21,-c*.06,c*.18,c*.09);
  g.bezierCurveTo(c*.15,c*.24,-c*.17,c*.24,-c*.18,c*.08);
  g.bezierCurveTo(-c*.20,-c*.04,-c*.04,-c*.09,0,-c*.28);
  g.closePath();stroke(g,3,"#ffd189",10);
}
function rotorArt(g,c){
  g.translate(c,c);
  for(let i=0;i<4;i++){
    const a=TAU*i/4;
    g.beginPath();g.arc(0,0,c*.72,a,a+.66);
    stroke(g,8,"rgba(255,77,10,.38)",15);
    stroke(g,2.6,"#ffcb75",4);
    path(g,[polar(c*.72,a+.66),polar(c*.68,a+.59),polar(c*.76,a+.59)],true);
    g.fillStyle="#ffb557";g.fill();
  }
}
function flameArt(g,c){
  g.translate(c,c);
  const glow=g.createRadialGradient(0,c*.19,c*.02,0,c*.19,c*.71);
  glow.addColorStop(0,"rgba(255,199,91,.78)");
  glow.addColorStop(.32,"rgba(255,100,13,.48)");
  glow.addColorStop(1,"rgba(255,56,0,0)");
  g.fillStyle=glow;g.fillRect(-c,-c,2*c,2*c);
  g.beginPath();g.moveTo(0,-c*.83);
  g.bezierCurveTo(c*.21,-c*.38,c*.10,-c*.29,c*.35,-c*.03);
  g.bezierCurveTo(c*.65,c*.43,c*.32,c*.73,0,c*.76);
  g.bezierCurveTo(-c*.38,c*.76,-c*.55,c*.37,-c*.37,.05*c);
  g.bezierCurveTo(-c*.29,-c*.14,-c*.04,-c*.32,0,-c*.83);
  const fire=g.createLinearGradient(0,-c*.83,0,c*.76);
  fire.addColorStop(0,"rgba(255,76,9,.08)");fire.addColorStop(.38,"#ff6317");
  fire.addColorStop(.68,"#ffb23e");fire.addColorStop(1,"#fff1b1");
  g.fillStyle=fire;g.shadowColor="#ff5c0c";g.shadowBlur=13;g.fill();g.shadowBlur=0;
  g.beginPath();g.moveTo(c*.02,-c*.34);
  g.bezierCurveTo(c*.06,-c*.02,c*.22,c*.14,c*.17,c*.43);
  g.bezierCurveTo(c*.10,c*.70,-c*.23,c*.67,-c*.20,c*.40);
  g.bezierCurveTo(-c*.18,c*.16,-c*.02,c*.03,c*.02,-c*.34);
  g.fillStyle="#fff4bf";g.fill();
}
function sparkArt(g,c){
  const glow=g.createRadialGradient(c,c,0,c,c,c);
  [[0,"#fff6ca"],[.16,"#ffde81"],[.42,"rgba(255,100,15,.64)"],[1,"rgba(255,55,0,0)"]].forEach(([p,col])=>glow.addColorStop(p,col));
  g.fillStyle=glow;g.fillRect(0,0,2*c,2*c);
}
function textures(Texture){
  let t=textureCache.get(Texture);
  if(!t){
    t={floor:Texture.from(canvas(384,floorArt)),rotor:Texture.from(canvas(256,rotorArt)),
      flame:Texture.from(canvas(128,flameArt)),spark:Texture.from(canvas(48,sparkArt))};
    textureCache.set(Texture,t);
  }
  return t;
}

// Same world-space groundSprite API and cleanup contract used by Knight FX.
// The two shared canvas textures are cached; only transforms change per frame.
export function showFirePillarArmed(game, native, anchor, trigger, expires, alive) {
  if(globalThis.__roHeadless || game.mochiVisualOnly || typeof document==="undefined" ||
     !(Number.isFinite(trigger)&&trigger>0) || !Number.isFinite(expires)) return null;
  let floor, rotor, view, disposed=false, finished=false;
  const hide=()=>{
    if(finished)return;finished=true;
    for(const surface of [floor,rotor]){
      if(!surface)continue;
      try{surface.visible=false;surface.dispose();}catch(error){report(error);}
    }
    if(view)view.visible=false;
  };
  const destroy=()=>{
    if(disposed)return;disposed=true;hide();
    try{if(view&&!view.destroyed)view.destroy({children:true});}catch(error){report(error);}
  };
  try{
    if(game.fxRoom&&!game.fxRoom())return null;
    const {Texture,Sprite,Container}=native, art=textures(Texture);
    floor=game.groundSprite(art.floor,false);
    rotor=game.groundSprite(art.rotor,true);
    if(!floor||!rotor)throw new Error("Ground decal unavailable");
    const size=2*trigger/.92;
    for(const surface of [floor,rotor]){
      surface.x=anchor.x;surface.y=anchor.y;surface.size=size;surface.sizeY=size;
    }
    // Same technique as Knight ground-boundary layers; avoid coplanar flicker.
    rotor.mesh?.geometry?.translate?.(0,.15,0);
    view=new Container();
    const flame=new Sprite(art.flame);
    flame.anchor.set(.5,.85);flame.blendMode="add";view.addChild(flame);
    const sparks=Array.from({length:6},()=>{
      const sprite=new Sprite(art.spark);sprite.anchor.set(.5);sprite.blendMode="add";
      view.addChild(sprite);return sprite;
    });
    const start=game.time,stage=game.stageId,phase=(anchor.x*.017+anchor.y*.013)%TAU;
    function update(){
      if(finished||disposed)return true;
      if(game.state==="over"||game.stageId!==stage||game.time>=expires||!alive()){hide();return true;}
      const age=Math.max(0,game.time-start),t=age+phase;
      const fade=Math.min(1,.30+age*5),pulse=.5+.5*Math.sin(t*5.2);
      floor.alpha=fade*(.76+.10*pulse);rotor.alpha=fade*(.55+.26*pulse);
      rotor.rotation=age*.62+phase;
      flame.width=trigger*.90*(.88+.12*Math.sin(t*13));
      flame.height=trigger*1.45*(.87+.13*Math.cos(t*15));
      flame.alpha=fade*(.72+.25*pulse);
      for(let i=0;i<sparks.length;i++){
        const p=((age*(.75+i*.041)+i/6)%1+1)%1, a=phase+i*2.39996;
        const s=sparks[i], drift=trigger*(.12+.45*p);
        s.x=Math.cos(a+p*.9)*drift;s.y=-trigger*(.18+p*1.2)+Math.sin(a)*trigger*.16;
        s.width=s.height=trigger*(.15-.08*p);
        s.alpha=fade*Math.sin(p*Math.PI)*.88;
      }
      return false;
    }
    if(update()){destroy();return null;}
    const fx={view,anchor,upright:true,lift:0,__mochiNinjaFx:true,update,finish:hide,destroy};
    game.addFx(fx);return fx;
  }catch(error){destroy();report(error);return null;}
}
