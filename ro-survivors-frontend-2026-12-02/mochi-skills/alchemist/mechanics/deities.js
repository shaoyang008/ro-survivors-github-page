import {tickStampedes,stampedeDamage} from "./amistr-stampede.js";
import {orbitBall,orbitHit} from "../vanilmirth-fx.js";
import {filirClaw,filirDeathMark} from "../fx.js";
import {isPet} from "../loadout.js";
import {lifRegenerationFX,lifEmergencyFX,lifLeafFX} from "../lif-fx.js";
import {nearbyMates} from "../../../standalone-party-healing.js";
import {erosionMultiplier,recordErosion} from "./synergy.js";

export const FILIR_MARK_RATIO=.30;
export const DEITY_CYCLE=20;
export const DEITY_WINDOW=10;
export const LIF_STEALTH_SECONDS=2;
export const LIF_HEAL_PER_RANK=.10;
const states=new WeakMap();
const installed=new WeakSet();
const markEngines=new WeakMap();
// One native runtime registers once. The receiver need not own a homunculus.
let lifPartyEngine;
const valid=(game,e)=>e&&!e.dead&&!e.removed&&!(e.hp<=0)&&!(e.hiddenUntil>game.time);
const level=(game,id)=>game.runItems.deityLevel(id);
function state(game) {
  let s=states.get(game);
  if (!s||s.stage!==game.stageId) states.set(game,s={stage:game.stageId,next:0});
  return s;
}
const tier=e=>e.def?.boss==="mvp"?3:e.def?.boss?2:e.elite?1:0;
export function markTarget(game,pet) {
  return game.enemiesInRadius(pet.x,pet.y,300).filter(e=>valid(game,e))
    .sort((a,b)=>tier(b)-tier(a))[0]??null;
}
export function lifHealMultiplier(game) {return 1+LIF_HEAL_PER_RANK*level(game,"homun_lif");}
export function applyLeafVeil(game,seconds=LIF_STEALTH_SECONDS) {
  if(game.player.dead || game.state==="over")return false;
  // Native hiding already gives +30% movement speed and hides the player from enemy pursuit.
  game.hiddenUntil=Math.max(game.hiddenUntil??0,game.time+seconds);
  return true;
}
// Existing native receiveParty hook runs after range/dead checks and
// consumePartySupport's target/receipt validation. Native receiveParty still
// owns healPlayer/addBuff; only the unique hiding state and presentation live here.
export function receiveLeafVeil(game,effect,engine=lifPartyEngine) {
  if(effect?.src!=="homun_lif"||(!game.standaloneParty&&!game.guildWar)||game.player.dead||game.state==="over")return;
  const validArea=Array.isArray(effect.area)&&effect.area.length===3&&effect.area.every(Number.isFinite)&&effect.area[2]===280
    &&Math.hypot(game.player.x-effect.area[0],game.player.y-effect.area[1])<=280;
  if(effect.homunLeafVeil!==undefined){
    if(effect.homunLeafVeil!==LIF_STEALTH_SECONDS||!validArea)return;
    if(applyLeafVeil(game)&&engine)lifLeafFX(game,engine,game.player);
    return;
  }
  if(!engine)return;
  if(Number.isFinite(effect.heal)&&effect.heal>0){
    lifEmergencyFX(game,engine,game.player);
  }else if(validArea&&effect.buffs?.some?.(b=>Array.isArray(b)&&b[0]==="regen"&&Number.isFinite(b[1])&&b[1]>0&&Number.isFinite(b[2])&&b[2]>0)){
    lifRegenerationFX(game,engine,game.player);
  }
}
export function amistrWave(game,weapon,engine,point,radius) {
  const rank=level(game,weapon.id);
  if(!rank)return;
  const amount=.12+.03*rank;
  for(const e of game.enemiesInRadius(point.x,point.y,radius)) {
    if(valid(game,e))e.addMark("homun_amistr",amount,game.time+5,game.time);
  }
  return rank;
}

const elements=["fire","water","wind","earth"];
const orbitPoint=(game,player,start,i,r)=>{const a=(game.time-start)*Math.PI*1.5+i*Math.PI/2;return {x:player.x+Math.cos(a)*r,y:player.y+Math.sin(a)*r};};
const orbitRadius=(game,weapon)=>90*game.stats.areaMult*(1+weapon.mod(game).area);
const orbitHitRadius=(game,weapon)=>40*game.stats.areaMult*(1+weapon.mod(game).area);
function orbitFX(game,engine,weapon,s,i) {
  const until=s.until;
  orbitBall(game,engine,()=>orbitPoint(game,game.player,s.start,i,orbitRadius(game,weapon)),
    ()=>orbitHitRadius(game,weapon),s.elements[i],
    ()=>state(game)===s&&weapon.pet?.alive&&game.weapons.includes(weapon)&&game.time<until&&level(game,weapon.id)>0);
}
function orbitTick(game,engine,weapon,s) {
  // Native Sight uses hitCd * sf(mod.cd): one shared contact timer per enemy.
  const mod=weapon.mod(game),delay=.6/(1+Math.max(0,mod.cd??0));
  const player=game.player,r=orbitRadius(game,weapon),hitRadius=orbitHitRadius(game,weapon);
  for(let i=0;i<4;i++) {
    const p=orbitPoint(game,player,s.start,i,r);
    for(const e of game.enemiesInRadius(p.x,p.y,hitRadius)) {
      if(!valid(game,e)||game.time<(s.hits.get(e)??-Infinity))continue;
      s.hits.set(e,game.time+delay);
      orbitHit(game,engine,e,s.elements[i],()=>game.state!=="over");
      game.damageEnemy(e,engine.skillDamage(game,weapon,18+4*level(game,weapon.id)),
        engine.skillHit(game,weapon,{elementOverride:s.elements[i],fromX:p.x,fromY:p.y,mochiHomunSecondary:true,part:"Elemental Orbit"}));
    }
  }
}
export function tickDeities(game,engine) {
  tickStampedes(game,engine);
  if(game.player.dead||game.state==="over")return;
  const weapon=game.weapons.find(w=>isPet(w.id)&&level(game,w.id)>0);
  if(!weapon?.pet?.alive)return;
  const s=state(game);
  if(s.id!==weapon.id){s.id=weapon.id;s.next=game.time;s.until=0;s.target=null;}
  if(weapon.id==="homun_amistr")return; // tied to the taunt's release, not another clock
  if(weapon.id==="homun_vanilmirth"&&game.time<s.until){orbitTick(game,engine,weapon,s);return;}
  if(game.time<s.next)return;
  if(weapon.id==="homun_filir") {
    const target=markTarget(game,weapon.pet);if(!target)return;
    s.target=target;s.until=game.time+DEITY_WINDOW;s.next=game.time+DEITY_CYCLE;
    markEngines.set(game,engine);
    const stage=game.stageId,until=s.until;
    filirDeathMark(game,engine,target,()=>game.stageId===stage&&state(game)===s&&s.target===target&&game.time<until&&valid(game,target)&&weapon.pet?.alive&&level(game,weapon.id)>0);
  } else if(weapon.id==="homun_vanilmirth") {
    if(!game.enemiesInRadius(game.player.x,game.player.y,orbitRadius(game,weapon)+100).some(e=>valid(game,e)))return;
    s.start=game.time;s.until=game.time+DEITY_WINDOW;s.next=game.time+DEITY_CYCLE;s.hits=new WeakMap();
    s.elements=[...elements];
    for(let i=0;i<4;i++)orbitFX(game,engine,weapon,s,i);
    orbitTick(game,engine,weapon,s);
  } else if(weapon.id==="homun_lif") {
    applyLeafVeil(game);
    const p=game.player;game.shareParty({src:weapon.id,area:[p.x,p.y,280],homunLeafVeil:LIF_STEALTH_SECONDS});
    lifLeafFX(game,engine,p);
    for(const [,mate] of nearbyMates(game,280))lifLeafFX(game,engine,mate.avatar);
    s.next=game.time+DEITY_CYCLE;
  }
}
export function filirMarkHit(game,enemy,damage,hit) {
  if(hit.src!=="homun_filir"||!hit.mochiFilirDirect||hit.mochiHomunSecondary||hit.final||!(damage>0)||!level(game,hit.src))return;
  const s=state(game),target=s.target;
  if(s.id!==hit.src||game.time>=s.until||!valid(game,target))return;
  // Damage input already resolved (crit/element/armor/erosion included).
  // Native exact-hit route avoids rolling those modifiers a second time.
  const stage=game.stageId;
  game.schedule(0,()=>{
    if(game.stageId!==stage||game.player.dead||game.state==="over"||!valid(game,target)||!level(game,hit.src))return;
    // Echo uses a separate small crimson claw, not a new attack.
    const engine=markEngines.get(game);
    if(engine)filirClaw(game,engine,target,()=>game.stageId===stage&&!game.player.dead&&game.state!=="over",{echo:true});
    game.damageEnemy(target,damage*FILIR_MARK_RATIO,{
      src:hit.src,final:true,mochiFinalExact:true,mochiHomunSecondary:true,part:"Death Mark",bossTaken:true
    });
  });
}
export function installHomunculusHooks(engine) {
  const hooks=engine.hooks;
  if(installed.has(hooks))return;
  installed.add(hooks);
  lifPartyEngine=engine;
  hooks.damageMult.push(erosionMultiplier);
  hooks.hit.push(recordErosion,filirMarkHit);
  hooks.tick.push(game=>tickDeities(game,engine));
}
export function deityEffects(engine,id) {
  const tr=(en,zh)=>(engine.translations["zh-TW"][en]=zh,en);
  const special=text=>({text,mod:()=>{}});
  const damage=()=>engine.deityDamage(.15);
  switch(id) {
    case "homun_filir":return [damage(),engine.deityCount("objetivo"),special(()=>tr(
      "Death Mark: every 20 s marks the highest-ranked enemy for 10 s; Filir direct strikes echo 30% damage to it.",
      "死亡標記：每20秒標記範圍內最高位階的敵人10秒；飛裡勒直接攻擊對標記目標附加30%傷害。"))];
    case "homun_vanilmirth":return [damage(),engine.deityArea(.10,.02),special(r=>tr(
      `Elemental Orbit: four fire, water, wind and earth spheres orbit the player for 10 s every 20 s; ${18+4*r} base damage, contact interval 0.6 s per enemy (affected by cooldown haste).`,
      `元素環繞：每20秒召喚火、水、風、地各一顆環繞玩家的元素球10秒，基礎傷害${18+4*r}，同一敵人的基礎接觸命中間隔為0.6秒，受冷卻強化影響。`))];
    case "homun_amistr":return [damage(),engine.deityArea(.10,.02),special(r=>tr(
      `Sheep Stampede: after taunt, enemies in range take ${12+3*r}% more damage for 5 s. Eight mini Amistr charge outward, dealing ${stampedeDamage(r)} base damage and knocking enemies back. Each enemy is hit once per stampede.`,
      `羊群暴走：嘲諷結束時，範圍內敵人受到的傷害增加${12+3*r}%，持續5秒。八隻小艾咪向外衝鋒，造成基礎傷害${stampedeDamage(r)}及擊退，每個敵人每波至多受擊一次。`))];
    case "homun_lif":return [engine.deityHaste(.06),special(r=>tr(`Healing +${10*r}%.`,`治療量 +${10*r}%。`)),special(()=>tr(
      "Leaf Veil: every 20 s grants 2 s native hiding and its movement speed bonus to self and nearby allies.",
      "樹葉隱身：每20秒為自身及附近隊友提供2秒隱身與原生隱匿跑速加成。"))];
  }
}
