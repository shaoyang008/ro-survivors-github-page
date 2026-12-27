import test from "node:test";
import assert from "node:assert/strict";
import {registerPets, petId, isPet, restorePetIds, chooseHomunculusForm} from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/bridge.js";
import {spawnMochiProjectile} from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/projectile.js";

function fixture(id) {
  const definitions=new Map(), enemies=[{x:100,y:50},{x:1,y:0}], tasks=[], hits=[], projectiles=[];
  const game={time:0, player:{x:0,y:0}, weapons:[], fx:[], stats:{matk:150,areaMult:1},
    enemiesInRadius:()=>enemies, schedule:(delay,fn)=>tasks.push({delay,fn}),
    addFx(){}, damageEnemy:(enemy,n,options)=>hits.push({enemy,n,options}),
    addBuff(...buff){this.buff=buff;},shareParty(message){this.message=message;},
    queueMochiProjectile:factory=>projectiles.push(factory())};
  class Weapon {
    constructor(id,cd,fire,cards){Object.assign(this,{id,cards});}
    mod(){return {count:2,duration:.5,area:0};}
    eff(){return 6;}
    destroy(){}
  }
  class Projectile {constructor(view,x,y,vx,vy,damage,config){this.config=config;}}
  const engine={translations:{"zh-TW":{}},BuffSkill:Weapon,constant:x=>()=>x,combatRandom:()=>0,
    skillUpgrades:{aqua_benedicta:[{key:"heal",base:6,step:1.5}]},
    registerJobSkill:(id,name,icon,metadata,desc,make)=>definitions.set(id,{name,metadata,make}),
    summonCreature(g,options){const effect={view:{}};g.fx.push(effect);return {effect,alive:true,x:0,y:0,attack(){}};},
    skillHit:(g,w,options)=>({...options,src:w.id}),skillDamage:(g,w,n)=>n,
    hitEffect(){},groundRing(){},groundBurst(){},healEffect(){},
    spawnProjectile:(g,options)=>spawnMochiProjectile(g,options,Projectile,()=>({}))};
  registerPets(engine);
  const def=definitions.get(id),weapon=def.make();
  game.weapons.push(weapon);
  const drain=()=>{while(tasks.length)tasks.shift().fn();};
  return {game,engine,weapon,def,enemies,hits,projectiles,drain};
}
test("one selection consumes one card, preserves a new save and upgrades a legacy slot",()=>{
  let count=0,picker;const game={skillLevel:()=>0};
  const card={id:"call_homunculus"};chooseHomunculusForm(game,card,c=>{assert.equal(c,card);count++;},p=>picker=p,(a,b)=>b,()=>0);
  assert.equal(picker.cards.length,4);picker.onPick(2);picker.onPick(1);assert.equal(count,1);
  assert.equal(petId(game.mochiHomunculusSheet),"homun_amistr");
  const legacy={weapons:[{id:card.id,rank:3}],slots:[card.id],other:12};
  const converted=restorePetIds(legacy);assert.equal(converted.weapons[0].rank,3);
  assert.equal(converted.slots[0],"homun_vanilmirth");assert.equal(restorePetIds(converted),converted);
  assert.equal(legacy.slots[0],card.id);assert.equal(isPet("homun_missing"),false);
});
test("Filir keeps one native anchor and all hits target the closest enemy",()=>{
  const {game,weapon,enemies,hits,drain,engine,def}=fixture("homun_filir");
  assert.equal(engine.translations["zh-TW"][def.name],"人工生命體:飛裡勒");
  assert.deepEqual(weapon.cards,["dmg","cd","count"]);weapon.act(game);drain();
  assert.equal(hits.length,3);assert.ok(hits.every(h=>h.enemy===enemies[1]&&h.options.critBonus===.2));
  weapon.ensurePet(game);assert.equal(game.fx.length,1);weapon.act(game);weapon.destroy(game);drain();assert.equal(hits.length,3);
});
test("Vanilmirth creates native single-target projectiles with elemental hit metadata",()=>{
  const {game,weapon,enemies,projectiles,drain}=fixture("homun_vanilmirth");weapon.act(game);drain();
  assert.equal(projectiles.length,3);assert.ok(projectiles.every(p=>p.mochiLockedTarget===enemies[0]&&p.config.hitOpts.elementOverride==="fire"));
  enemies.length=0;assert.equal(weapon.act(game),false);
});
test("Amistr respects an occupied lure and only clears its own lure",()=>{
  const {game,weapon,hits,drain}=fixture("homun_amistr");const vendor={};game.lure=vendor;
  assert.equal(weapon.act(game),false);assert.equal(game.lure,vendor);game.lure=null;
  weapon.act(game);assert.equal(game.lure.r,155);assert.equal(hits.length,0);game.lure=vendor;drain();
  assert.equal(game.lure,vendor);assert.equal(hits.length,2);
});
test("Lif uses native heal upgrades, party range and regeneration duration",()=>{
  const {game,weapon,def}=fixture("homun_lif");assert.deepEqual(weapon.cards,["cd","duration"]);
  assert.equal(def.metadata.effects[0].key,"heal");weapon.act(game);
  assert.deepEqual(game.buff,["regen",12,6,"homun_lif"]);assert.deepEqual(game.message.area,[0,0,280]);assert.deepEqual(game.message.buffs,[["regen",12,6]]);
});

test("native summon controls use i5 follow, timing, animation and retirement", async () => {
  const {readFile}=await import("node:fs/promises");
  const source=await readFile(new URL("../ro-survivors-frontend-2026-12-02/build/soul_linker-JI7_ZzFw.js",import.meta.url),"utf8");
  const start=source.indexOf("function i5("),end=source.indexOf("const SC=",start);
  assert.ok(start>=0 && end>start);
  const played=[];
  class View {
    position={set(){}}; anchor=this.position; scale=this.position;
    addChild(){} update(){} play(action){played.push(action);}
  }
  const summon=Function("Go","Ma","fe","Ya","yl","es","Xa",source.slice(start,end)+";return i5;")(View,{sheet:id=>id},View,Math.hypot,()=>0,()=>({}),x=>x);
  const game={time:0,player:{x:0,y:0},fx:[],entityLayer:new View(),addFx(fx){this.fx.push(fx);},
    enemiesInRadius(){throw Error("controlled summon attempted a second attack cycle");}};
  const pet=summon(game,{controlled:true,sheet:"homun_filir",follow:true,life:Infinity,every:1,x:0,y:0});
  assert.equal(pet.effect,game.fx[0]);assert.equal(pet.x,-40);
  game.player.x=100;pet.effect.update(100);assert.ok(pet.x>-40);
  pet.holdUntil=2;const restingX=pet.x;pet.effect.update(100);assert.equal(pet.x,restingX);
  pet.attack({x:130,y:0},true);pet.effect.update(100);assert.ok(pet.x>restingX);assert.ok(played.includes("attack"));
  pet.alive=false;assert.equal(pet.effect.update(16),true);
});
