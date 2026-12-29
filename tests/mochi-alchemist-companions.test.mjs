import test from "node:test";
import assert from "node:assert/strict";
import {registerPets, petId, isPet, restorePetIds, chooseHomunculusForm} from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/bridge.js";

function fixture(id) {
  const definitions=new Map(), enemies=[{x:100,y:50},{x:1,y:0}], tasks=[], hits=[], visuals=[], sounds=[];
  let deity=0;
  const game={time:0, hp:100, runItems:{deityLevel:skill=>skill===id?deity:0}, player:{x:0,y:0}, weapons:[], fx:[], stats:{ext:{},maxHp:100,atkRanged:75,matk:75,areaMult:1},
    enemiesInRadius:()=>enemies, schedule:(delay,fn)=>tasks.push({time:game.time+delay,fn}),
    addFx(fx){visuals.push(fx);}, shake(){}, damageEnemy:(enemy,n,options)=>hits.push({enemy,n,options}),
    healPlayer(n){this.healed=n;}, addBuff(...buff){this.buff=buff;},shareParty(message){this.message=message;}};
  class Weapon {
    constructor(id,cd,fire,cards){Object.assign(this,{id,cards,rank:1,level:1,up:{targets:0},baseCd:cd,fire,timer:0});}
    mod(){return {count:this.count ?? 2,duration:.5,area:0};}
    eff(){return 8;}
    power(){return 2;}
    finalCooldown(){return this.baseCd(1)/(1+(this.haste??0));}
    update(dt,g){this.timer-=dt;if(this.timer<=0&&this.fire(g,1,this))this.timer=this.finalCooldown(g);}
    destroy(){}
  }
  const engine={deityEffects:{},deityDamage:n=>({damage:n}),deityHaste:n=>({haste:n}),talentValue:(g,key)=>g.stats.ext[key]??0,skills:{call_homunculus:{}},translateDynamic:x=>x,translations:{"zh-TW":{}},BuffSkill:Weapon,constant:x=>()=>x,combatRandom:()=>0,
    skillUpgrades:{aqua_benedicta:[{key:"heal",base:6,step:1.5}]},
    registerJobSkill:(id,name,icon,metadata,desc,make)=>definitions.set(id,{name,metadata,make}),
    summonCreature(g,options){const effect={view:{}};g.fx.push(effect);return {effect,alive:true,x:0,y:0,scale:options.scale,sheet:options.sheet,attack(target,dash){if(dash){this.x=target.x;this.y=target.y;}}};},
    skillHit:(g,w,options)=>({...options,src:w.id}),skillDamage:(g,w,n)=>n,
    hitEffect(){},groundRing(){},groundBurst(){},healEffect(){},
    sound:{play:id=>sounds.push(id)},persistentGroundRing:(g,p,r,c,ms)=>visuals.push({r,ms}),
    refreshLureTargets:(g,set)=>enemies.filter(e=>!e.def?.boss).forEach(e=>set.add(e)),
    effectTexture:id=>id, fallingBoltEffect:(x,y,textures,ms)=>({x,y,textures,ms}),
    spriteEffect:(id,x,y)=>({id,x,y})};
  registerPets(engine);
  const def=definitions.get(id),weapon=def.make();
  game.weapons.push(weapon);
  const drain=()=>{while(tasks.length){tasks.sort((a,b)=>a.time-b.time);const task=tasks.shift();game.time=task.time;task.fn();}};
  return {game,engine,weapon,def,enemies,hits,visuals,sounds,drain,setDeity:n=>deity=n,evolve:()=>game.stats.ext.mochiHomunEvolution=1,tasks};
}
test("one selection consumes one card, preserves a new save and upgrades a legacy slot",()=>{
  let count=0,picker;const game={skillLevel:()=>0,weapons:[],slots:[],maxSkills:4};
  const card={id:"call_homunculus"};chooseHomunculusForm(game,card,c=>{assert.equal(c,card);count++;},p=>picker=p,(a,b)=>b,()=>0);
  assert.equal(picker.cards.length,4);assert.equal(picker.compact,false);assert.ok(picker.cards.every(c=>c.name&&c.lines.length));picker.onPick(2);picker.onPick(1);assert.equal(count,1);
  assert.equal(petId(game.mochiHomunculusSheet),"homun_amistr");
  const legacy={weapons:[{id:card.id,rank:3}],slots:[card.id],other:12};
  const converted=restorePetIds(legacy);assert.equal(converted.weapons[0].rank,3);
  assert.equal(converted.slots[0],"homun_vanilmirth");assert.equal(restorePetIds(converted),converted);
  assert.equal(legacy.slots[0],card.id);assert.equal(isPet("homun_missing"),false);
});
test("Filir COUNT cards add distinct closest targets, never repeated hits",()=>{
  const {game,weapon,enemies,hits,drain,engine,def}=fixture("homun_filir");
  assert.equal(engine.translations["zh-TW"][def.name],"人工生命體:飛裡勒");
  assert.deepEqual(weapon.cards,["dmg","cd","count"]);
  assert.equal(weapon.countUnit(),"objetivo");
  weapon.act(game);drain();
  assert.deepEqual(hits.map(h=>h.enemy),[enemies[1],enemies[0]]);
  assert.ok(hits.every(h=>h.options.critBonus===.2&&h.n===90));
  assert.equal(weapon.ensurePet(game).scale,1.125);assert.equal(game.fx.length,1);
  enemies.splice(0,1);weapon.act(game);drain();assert.equal(hits.length,3);
  weapon.act(game);weapon.destroy(game);drain();assert.equal(hits.length,3);
});
test("Vanilmirth bolts fall vertically on distinct targets, rank grows pulse count separately",()=>{
  const {game,weapon,enemies,visuals,hits,drain}=fixture("homun_vanilmirth");
  assert.equal(weapon.countUnit(),"objetivo");
  weapon.act(game);assert.equal(hits.length,0);drain();
  assert.equal(visuals.length,2);
  assert.ok(visuals.every(fx=>fx.textures[0]==="tex_firebolt1"&&fx.ms===450));
  assert.deepEqual(hits.map(h=>h.enemy),enemies);
  assert.ok(hits.every(h=>h.options.elementOverride==="fire"&&!h.options.burn&&!h.options.slow));
  weapon.rank=5;weapon.act(game);drain();
  assert.equal(hits.length,6); // two targets * two pulses, not four separate targets
  enemies.length=0;assert.equal(weapon.act(game),false);
});
test("Amistr respects an occupied lure and only clears its own lure",()=>{
  const {game,weapon,hits,visuals,sounds,drain}=fixture("homun_amistr");const vendor={};game.lure=vendor;
  assert.equal(weapon.act(game),false);assert.equal(game.lure,vendor);game.lure=null;
  weapon.act(game);assert.equal(game.lure.r,241.5);assert.equal(game.lure.only.size,2);assert.deepEqual(visuals[0],{r:241.5,ms:5250});assert.equal(hits.length,0);game.lure=vendor;drain();
  assert.equal(game.lure,vendor);assert.equal(hits.length,2);assert.ok(hits.every(h=>h.n>115));assert.deepEqual(sounds,["ef_beginspell","ef_magnumbreak"]);
});
test("Amistr normal expiry clears the lure, and retirement cancels pending damage",()=>{
  const {game,weapon,hits,drain}=fixture("homun_amistr");
  weapon.act(game);drain();
  assert.equal(game.lure,null);assert.equal(hits.length,2);
  weapon.act(game);weapon.destroy(game);drain();
  assert.equal(game.lure,null);assert.equal(hits.length,2);
});
test("Vanilmirth ice and lightning use the native visuals without innate elemental statuses",()=>{
  for(const [random,element,visual] of [[.4,"water","tex_icearrow"],[.9,"wind","str_lightning"]]){
    const {game,weapon,engine,visuals,hits,drain}=fixture("homun_vanilmirth");
    engine.combatRandom=()=>random;
    weapon.act(game);drain();
    assert.ok(hits.every(h=>h.options.elementOverride===element&&!h.options.slow&&!h.options.freeze&&!h.options.burn));
    assert.ok(visuals.every(fx=>(fx.id??fx.textures[0])===visual));
  }
});
test("Lif uses native heal upgrades, party range and regeneration duration",()=>{
  const {game,weapon,def}=fixture("homun_lif");assert.deepEqual(weapon.cards,["cd","duration"]);
  assert.equal(def.metadata.effects[0].key,"heal");assert.equal(def.metadata.effects[0].base,8);weapon.act(game);
  assert.deepEqual(game.buff,["regen",16,7.5,"homun_lif"]);assert.deepEqual(game.message.area,[0,0,280]);assert.deepEqual(game.message.buffs,[["regen",16,7.5]]);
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

test("only the evolution talent evolves the companion; deity rank does not respawn it",()=>{
  const {game,weapon,setDeity,evolve,def,engine}=fixture("homun_filir");
  assert.ok(def.metadata.tags.includes("hybrid"));assert.ok(!def.metadata.tags.includes("physical"));
  const initial=weapon.ensurePet(game);assert.equal(initial.sheet,"homun_filir");
  setDeity(1);assert.equal(weapon.ensurePet(game),initial);evolve();const evolved=weapon.ensurePet(game);assert.equal(initial.alive,false);assert.equal(evolved.sheet,"homun_filir_h");
  setDeity(5);assert.equal(weapon.ensurePet(game),evolved);assert.equal(engine.deityEffects.homun_filir.length,1);
});
test("Filir evolution replaces its native cast; no separate clock, no overlap at high haste",()=>{
  const {game,weapon,enemies,hits,drain,evolve,tasks}=fixture("homun_filir");
  enemies[0].def={boss:"mini"};enemies[1].def={boss:"mvp"};enemies.push({x:0,y:0,elite:true},{x:0,y:1});
  assert.equal(weapon.finalCooldown(game),1.5);
  evolve();weapon.haste=5;weapon.update(.01,game);
  assert.ok(Math.abs(weapon.finalCooldown(game)-.4)<1e-9);
  assert.ok(tasks.every(t=>t.time<weapon.finalCooldown(game)));
  assert.equal(weapon.evolutionReadyAt,undefined);
  weapon.update(.01,game);drain();assert.equal(hits.length,21);
  assert.deepEqual(hits.slice(0,3).map(h=>h.enemy),[enemies[1],enemies[0],enemies[2]]);
  assert.ok(hits.every(h=>h.options.bleed===.15&&h.n===34));
});
test("Vanilmirth has three distinct base targets and one base bomb; target cards add either",()=>{
  const {game,weapon,enemies,hits,drain,evolve,def}=fixture("homun_vanilmirth");
  assert.ok(def.metadata.tags.includes("hybrid"));assert.ok(!def.metadata.tags.includes("magic"));
  enemies.push({x:2,y:0},{x:3,y:0});weapon.count=0;
  assert.deepEqual(weapon.targetInfo(),{n:3,grows:true});
  weapon.act(game);drain();assert.equal(hits.length,3);
  evolve();weapon.rank=5;assert.ok(Math.abs(weapon.finalCooldown(game)-3.2)<1e-9);
  // Mock enemiesInRadius returns four targets for each blast.
  weapon.update(.01,game);drain();
  assert.equal(hits.length,7);assert.ok(hits.slice(3).every(h=>h.n===160&&h.options.elementOverride==="fire"&&!h.options.burn));
  assert.equal(weapon.evolutionReadyAt,undefined);
  weapon.count=1;weapon.act(game);drain();assert.equal(hits.length,15);
});
test("Amistr evolved charge precedes its native lure, with knockback and retirement safety",()=>{
  const {game,weapon,hits,drain,evolve}=fixture("homun_amistr");
  evolve();weapon.act(game);assert.equal(game.lure,undefined);assert.equal(hits.length,0);
  drain();assert.ok(hits.some(h=>h.options.knock===80));assert.ok(hits.some(h=>h.n>115));assert.equal(game.lure,null);
});
test("Lif emergency heal has a strict threshold and only consumes cooldown on a cast",()=>{
  const {game,weapon,evolve}=fixture("homun_lif");evolve();
  game.hp=50;weapon.update(.01,game);assert.equal(game.healed,undefined);assert.equal(weapon.evolutionReadyAt,undefined);
  game.hp=49;weapon.update(.01,game);assert.equal(game.healed,72);assert.ok(weapon.evolutionReadyAt>0);
  game.healed=0;weapon.update(.01,game);assert.equal(game.healed,0);
});

test("evolved first-set sheets are registered and packed with valid frame bounds", async ()=>{
  const fs=await import("node:fs/promises"),crypto=await import("node:crypto"),zlib=await import("node:zlib");
  const root=new URL("../ro-survivors-frontend-2026-12-02/assets/",import.meta.url);
  const read=rel=>fs.readFile(new URL(rel,root));
  const manifest=JSON.parse(await read("manifest.json")),index=JSON.parse(await read("startup-packs.json"));
  const hash=bytes=>crypto.createHash("sha256").update(bytes).digest("hex");
  assert.equal(index.manifestHash,hash(JSON.stringify(manifest)));
  const packed=index.startup.packs.at(-1),body=await read(packed.file);
  assert.equal(hash(body),packed.sha256);const entries=JSON.parse(zlib.gunzipSync(body));
  for(const form of ["filir","vanilmirth","amistr","lif"]){
    const rel=manifest.sprites["homun_"+form+"_h"],data=JSON.parse(await read(rel));
    assert.deepEqual(entries[rel].json,data);
    const png=await read("sprites/"+data.image),w=png.readUInt32BE(16),h=png.readUInt32BE(20);
    for(const [x,y,fw,fh] of data.frames)assert.ok(x>=0&&y>=0&&x+fw<=w&&y+fh<=h);
    for(const action of Object.values(data.actions)){
      assert.equal(action.dirs.length,8);
      assert.ok(action.dirs.every(dir=>dir.length&&dir.every(i=>i>=0&&i<data.frames.length)));
    }
  }
});

import {addHomunculusGroup,grantArmyAtStart,canChooseHomunculus,isSummon,reviseBioethics} from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/bridge.js";
function loadoutGame(mode=1,slots=[]) {
  const game={stats:{ext:{mochiHomunMode:mode}},maxSkills:4,slots:[...slots],weapons:[],
    skillLevel(id){return this.weapons.some(w=>isPet(w.id))?1:0;},
    addWeapon(id){this.weapons.push({id});this.slots.push(id);}};
  return game;
}
test("specialist picker opens twice, excludes first pick, consumes one card and two slots",()=>{
  const g=loadoutGame(2), card={id:"call_homunculus"};
  let picker,calls=0;
  chooseHomunculusForm(g,card,c=>{assert.equal(c,card);calls++;assert.ok(addHomunculusGroup(g));},p=>picker=p,(a,b)=>b,()=>0);
  const first=picker;assert.equal(first.cards.length,4);first.onPick(0);assert.equal(calls,0);
  assert.equal(picker.cards.length,3);assert.ok(!picker.cards.some(c=>c.name==="Filir"));
  first.onPick(1);picker.onPick(0);picker.onPick(1);
  assert.equal(calls,1);assert.deepEqual(g.slots,["homun_filir","homun_vanilmirth"]);
  assert.equal(canChooseHomunculus(g),false);
});
test("army grants exactly four distinct slots at start; insufficient capacity blocks specialist",()=>{
  const g=loadoutGame(4);grantArmyAtStart(g);grantArmyAtStart(g);
  assert.equal(new Set(g.slots).size,4);assert.equal(g.slots.length,4);
  const p=loadoutGame(2,["foo","bar","baz"]);assert.equal(canChooseHomunculus(p),false);assert.equal(addHomunculusGroup(p),false);
  assert.equal(p.slots.length,3);
  assert.ok(isSummon("summon_flora"));assert.ok(isSummon("homun_lif"));assert.ok(!isSummon("heal"));
});
test("Bioethics preserves other nodes and uses native mods, two exclusive paths and shared evolution",()=>{
  const native={translations:{"zh-TW":{}},talentPosition:(row,col,key,spec,req)=>({row,col,key,spec,req})};
  const base={name:"Bioética",paths:{"summon_flora.a":{name:"flora"}},talents:[
    {key:"s1",row:0,col:0,spec:{learn:"call_homunculus"}},
    {key:"s1a1"},{key:"s1bf"},{key:"s2",row:3,col:3},{key:"p3",row:4,col:2},{key:"s2af",row:9,col:3}]};
  const tree=reviseBioethics(native,base), by=Object.fromEntries(tree.talents.map(n=>[n.key,n]));
  assert.equal(by.s1a1,undefined);assert.equal(by.s1bf,undefined);assert.equal(by.s2af,base.talents[5]);
  assert.equal(by.homun_specialist.row,3);assert.equal(by.homun_army.row,3);assert.equal(by.homun_evolution.row,4);
  assert.equal(by.homun_evolution.spec.path,undefined);
  assert.notEqual(by.homun_army.spec.path,by.homun_specialist.spec.path);
  const stats={ext:{}};by.homun_specialist.spec.stat(stats,1);assert.equal(stats.ext.mochiHomunMode,2);
  by.homun_army_power.spec.stat(stats,3);assert.equal(stats.ext.mochiHomunHealing,.24);
  assert.deepEqual(by.homun_spec_power.spec.mod.also,["summon_flora"]);assert.equal(by.homun_spec_power.spec.mod.per.dmg,.08);
  assert.equal(by.homun_army_haste.spec.mod.per.cd,.06);
});
test("Lif healing pulse hits once per enemy per action and scales healing talent",()=>{
  const {game,weapon,hits}=fixture("homun_lif");
  game.stats.ext.mochiHomunHealing=.24;
  game.standaloneParty=true;game.coop={started:true,link:{online:true},mates:new Map([["ally",{hp:90,mhp:100,avatar:{x:10,y:0,player:{}}}]])};
  weapon.act(game);
  assert.equal(hits.length,2);assert.ok(hits.every(h=>h.n===12.6&&h.options.src==="homun_lif"));
  assert.equal(game.buff[1],16*1.24);
});
