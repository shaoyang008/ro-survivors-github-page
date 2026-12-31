// P7.4: reuse the native Heal pulse, Heal presentation, and existing fx_leaf
// sprite sheet. The actual effects are owned by Game.addFx and native clocks.
const reported=new Set();
function cosmetic(game,key,fn) {
  if(game.state==="over"||game.fxRoom&&!game.fxRoom())return;
  try{fn();}catch(error){if(!reported.has(key)){reported.add(key);console.warn("[Lif FX] "+key,error);}}
}
export function lifDamagePulse(game,engine,point,radius) {
  cosmetic(game,"heal pulse",()=>{
    const fx=engine.groundPulseEffect?.(game,point.x,point.y,radius,0xf2fff0,0x9dffb0,460);
    if(fx)game.addFx(fx);
  });
}
export function lifRegenerationFX(game,engine,point) {
  // One subdued recipient cue when the buff is granted, not per regen tick.
  cosmetic(game,"regeneration",()=>{
    const texture=engine.effectTexture("tex_pok3");
    if(!texture)return;
    const fx=engine.particleEffect?.(point.x,point.y,texture,5,0x90d9a5,650,52,.18);
    if(fx)game.addFx(engine.followEffect?.(fx,point)??fx);
  });
}
export function lifEmergencyFX(game,engine,point) {
  // Full native Heal presentation only for the 60-second emergency cast.
  cosmetic(game,"emergency",()=>engine.healEffect(game,point.x,point.y,()=>point));
}
export function lifLeafFX(game,engine,point) {
  // Native sprite animation has actual falling leaves, not an additive glow.
  cosmetic(game,"leaf veil",()=>{
    const fx=engine.spriteSheetEffect?.("fx_leaf",point.x,point.y,{scale:1.35,lift:12,ms:1100});
    if(!fx)return;
    const stage=game.stageId,update=fx.update.bind(fx);
    let age=0;
    fx.update=ms=>{
      if(game.stageId!==stage||game.state==="over"||point.dead)return true;
      age+=ms;
      const done=update(ms);
      fx.view.alpha=.86*Math.min(1,Math.max(0,(1100-age)/250));
      return done||age>=1100;
    };
    game.addFx(engine.followEffect?.(fx,point)??fx);
  });
}
