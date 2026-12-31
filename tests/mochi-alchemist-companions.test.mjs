import test from "node:test";
import assert from "node:assert/strict";
import {registerPets, petId, isPet, restorePetIds, chooseHomunculusForm} from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/bridge.js";

function fixture(id) {
  const definitions=new Map(), enemies=[{x:100,y:50},{x:1,y:0}], tasks=[], hits=[], visuals=[], sounds=[];
  let deity=0;
  const game={time:0, hp:100, runItems:{deityLevel:skill=>skill===id?deity:0}, player:{x:0,y:0,cast(){throw Error("companion must not cast the player");}}, weapons:[], fx:[], casts:[], claim(){}, buffValue:()=>0, stats:{ext:{},maxHp:100,atkRanged:75,matk:75,areaMult:1,dex:0,castHaste:0},
    enemiesInRadius:()=>enemies, schedule:(delay,fn)=>tasks.push({time:game.time+delay,fn}),
    addFx(fx){visuals.push(fx);}, shake(){}, damageEnemy:(enemy,n,options)=>hits.push({enemy,n,options}),
    healPlayer(n){this.healed=n;}, addBuff(...buff){this.buff=buff;},shareParty(message){this.message=message;}};
  class Weapon {
    constructor(id,cd,fire,cards){Object.assign(this,{id,cards,rank:1,level:1,up:{targets:0},baseCd:cd,fire,timer:0});}
    aspects(){return this.cards;}
    upgradeAspects(){return this.aspects().filter(x=>({multi:["dmg","cd","count"],aoe:["dmg","cd","count","area"]}[this.type]??this.cards).includes(x));}
    mod(){return {count:this.count ?? 2,duration:.5,area:this.area??0,cd:this.haste??0};}
    eff(){return 8;}
    aim(){return {kind:"self",r:0};}
    claimHold(){return 0;}
    usesTargetCharge(){return true;}
    rollUpgrade(){return {unit:this.countUnit()};}
    rollTower(){return {unit:this.countUnit()};}
    saveState(){return {id:this.id,rank:this.rank,up:{...this.up}};}
    loadState(save){this.rank=save.rank;this.up={...save.up};}
    finalCastTime(g){return (this.castTime??0)*Math.max(0,1-g.stats.dex/(this.castKind==="area"?150:100))/(1+g.stats.castHaste);}
    idle(){this.timer=.15;this.waiting=true;}
    isCasting(){return !!this.casting;}
    release(g){return this.fire(g,1,this);}
    tickCast(dt,g){if((this.casting.left-=dt)<=0)this.endCast(g,true);}
    endCast(g,success){const o=this.casting;this.casting=null;o.st.done=true;g.casts.splice(g.casts.indexOf(o.st),1);success&&this.release(g)?this.startCooldown(g):this.idle();}
    clearScene(g){if(this.casting)this.endCast(g,false);}
    power(){return 2;}
    finalCooldown(){return this.baseCd(1)/(1+(this.haste??0));}
    startCooldown(g){this.timer=this.cdTotal=this.finalCooldown(g);this.waiting=false;}
    update(dt,g){
      if(this.step)return this.step(dt,g);
      if(this.casting)return this.tickCast(dt,g);
      this.timer-=dt;if(this.timer>0)return;
      if(this.finalCastTime(g)>0)return this.beginCast(g);
      if(this.fire(g,1,this))this.startCooldown(g);else this.idle();
    }
    destroy(){}
  }
  const engine={hooks:{damageMult:[],hit:[],tick:[]},deityCount:n=>({count:n}),deityArea:(a,b)=>({area:[a,b]}),deityEffects:{},deityDamage:n=>({damage:n}),deityHaste:n=>({haste:n}),talentValue:(g,key)=>g.stats.ext[key]??0,skills:{call_homunculus:{}},translateDynamic:x=>x,translations:{"zh-TW":{}},BuffSkill:Weapon,constant:x=>()=>x,combatRandom:()=>0,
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
  assert.ok(hits.every(h=>h.n===36&&h.options.elementOverride==="fire"&&!h.options.burn&&!h.options.slow));
  weapon.rank=5;weapon.act(game);drain();
  assert.equal(hits.length,6); // two targets * two pulses, not four separate targets
  enemies.length=0;assert.equal(weapon.act(game),false);
});
test("Amistr respects an occupied lure and only clears its own lure",()=>{
  const {game,weapon,hits,visuals,sounds,drain}=fixture("homun_amistr");const vendor={};game.lure=vendor;
  assert.equal(weapon.act(game),false);assert.equal(game.lure,vendor);game.lure=null;
  weapon.act(game);assert.equal(game.lure.r,241.5);assert.equal(game.lure.only.size,2);assert.deepEqual(visuals.find(v=>v?.ms===5250),{r:241.5,ms:5250});assert.equal(hits.length,0);game.lure=vendor;drain();
  assert.equal(game.lure,vendor);assert.equal(hits.length,2);assert.ok(hits.every(h=>h.n>115));assert.deepEqual(sounds,["swordman_provoke","ef_magnumbreak"]);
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
  const pets=[[-96,18],[96,18],[0,96],[0,-96]].map((followOffset,i)=>summon(game,{controlled:true,sheet:["homun_filir","homun_vanilmirth","homun_amistr","homun_lif"][i],follow:true,followOffset,life:Infinity,every:1,x:0,y:0}));
  assert.equal(new Set(pets.map(p=>p.x+","+p.y)).size,4);
  game.player.x=180;for(let i=0;i<30;i++)for(const p of pets)p.effect.update(100);
  assert.ok(pets.every((p,i)=>Math.abs(p.x-(180+[-96,96,0,0][i]))<5));
  pets[2].attack({x:400,y:200},true);game.time+=1;pets[2].effect.update(100);
  for(let i=0;i<30;i++)pets[2].effect.update(100);
  assert.ok(Math.hypot(pets[2].x-180,pets[2].y-96)<8);
});

test("only the evolution talent evolves the companion; deity rank does not respawn it",()=>{
  const {game,weapon,setDeity,evolve,def,engine}=fixture("homun_filir");
  assert.ok(def.metadata.tags.includes("hybrid"));assert.ok(!def.metadata.tags.includes("physical"));
  const initial=weapon.ensurePet(game);assert.equal(initial.sheet,"homun_filir");
  setDeity(1);assert.equal(weapon.ensurePet(game),initial);evolve();const evolved=weapon.ensurePet(game);assert.equal(initial.alive,false);assert.equal(evolved.sheet,"homun_filir_h");
  setDeity(5);assert.equal(weapon.ensurePet(game),evolved);assert.equal(engine.deityEffects.homun_filir.length,3);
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
test("Vanilmirth switches COUNT from targets to pulses before first cast; rank and pulses are additive",()=>{
  const {game,weapon,enemies,hits,drain,evolve,def}=fixture("homun_vanilmirth");
  assert.ok(def.metadata.tags.includes("hybrid"));assert.ok(def.metadata.tags.includes("cast"));assert.ok(!def.metadata.tags.includes("magic"));
  enemies.push({x:2,y:0},{x:3,y:0});weapon.count=0;
  assert.equal(weapon.rollUpgrade(game).unit,"objetivo");
  assert.deepEqual(weapon.targetInfo(),{n:3,grows:true});
  weapon.act(game);drain();assert.equal(hits.length,3);
  evolve();weapon.rank=5;
  assert.equal(weapon.rollUpgrade(game).unit,"pulso");
  assert.equal(weapon.rollTower(0,game).unit,"pulso");
  assert.equal(weapon.targetInfo(),"area");
  assert.equal(weapon.usesTargetCharge(),false);
  assert.ok(Math.abs(weapon.finalCooldown(game)-3.2)<1e-9);
  weapon.act(game);drain();
  assert.equal(hits.length,11);
  assert.ok(hits.slice(3).every(h=>h.n===64&&h.options.elementOverride==="fire"&&!h.options.burn));
  assert.equal(weapon.evolutionReadyAt,undefined);
  weapon.count=1;weapon.up.targets=7;weapon.act(game);drain();assert.equal(hits.length,23);
});
test("evolved pulses check one fixed impact point separately, and moving enemies escape later pulses",()=>{
  const {game,weapon,enemies,hits,drain,evolve}=fixture("homun_vanilmirth");
  evolve();weapon.count=2;
  const points=[];game.enemiesInRadius=(x,y,r)=>{
    if(r===380)return enemies;
    assert.equal(r,97);points.push([x,y]);
    return enemies.filter(e=>Math.hypot(e.x-x,e.y-y)<=r);
  };
  weapon.act(game);
  const target=enemies[0],other=enemies[1];
  game.schedule(.55,()=>{target.x+=400;other.x+=400;});
  drain();
  assert.equal(points.length,3);assert.ok(points.every(([x,y])=>x===100&&y===50));
  assert.equal(hits.length,1);assert.equal(hits[0].enemy,target);assert.equal(hits[0].n,64);
});
test("Vanilmirth native time progression casts first and starts cooldown on release, not on the player",async()=>{
  const {game,weapon,enemies,hits,evolve,tasks}=fixture("homun_vanilmirth");
  // Exercise the exact native Mn cast clock and cast-time calculation,
  // with only the small game/weapon dependencies mocked.
  const {readFile}=await import("node:fs/promises");
  const src=await readFile(new URL("../ro-survivors-frontend-2026-12-02/build/soul_linker-JI7_ZzFw.js",import.meta.url),"utf8");
  const section=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j);};
  const op=Function("On","Pr","VP","UP", "return {"+[
    section("step(e,a){if(On(this))","release(e,a){"),
    section("tickCast(e,a){const o=this.casting","clearScene(e){"),
    section("endCast(e,a){const o=this.casting","saveState(){"),
    section("finalCastTime(e){","isCasting(){")
  ].join(",")+"}")( ()=>false, a=>a.all??[],(duration,kind,stats)=>duration*Math.max(0,1-stats.dex/(kind==="area"?150:100))/(1+stats.castHaste),(offset)=>offset);
  Object.assign(Object.getPrototypeOf(Object.getPrototypeOf(weapon)),op);
  assert.equal(weapon.finalCastTime(game),.6);
  enemies.length=0;weapon.update(.01,game);assert.equal(weapon.isCasting(),false);assert.equal(weapon.cdTotal,undefined);
  enemies.push({x:100,y:0});weapon.timer=0;weapon.update(.01,game);
  assert.equal(weapon.casting.total,.6);assert.equal(game.casts.length,1);assert.equal(tasks.length,0);
  enemies.length=0;game.time=.61;weapon.update(.61,game);
  assert.equal(weapon.isCasting(),false);assert.equal(weapon.cdTotal,undefined);assert.equal(tasks.length,0);
  enemies.push({x:100,y:0});weapon.timer=0;weapon.update(.01,game);
  game.time=1.11;weapon.update(.5,game);assert.ok(weapon.isCasting());assert.equal(hits.length,0);
  game.time=1.22;weapon.update(.11,game);assert.equal(weapon.isCasting(),false);assert.equal(game.casts.length,0);assert.equal(weapon.cdTotal,2.4);assert.ok(tasks.length>0);
  evolve();game.stats.dex=75;game.stats.castHaste=1;assert.ok(Math.abs(weapon.finalCastTime(game)-.2)<1e-9);
  game.stats.dex=0;game.stats.castHaste=0;weapon.timer=0;weapon.update(.01,game);
  assert.equal(weapon.casting.total,.8);assert.equal(game.casts.length,1);weapon.destroy(game);assert.equal(game.casts.length,0);
});
test("Amistr evolved charge precedes its native lure, with knockback and retirement safety",()=>{
  const {game,weapon,hits,drain,evolve}=fixture("homun_amistr");
  evolve();weapon.act(game);assert.equal(game.lure,undefined);assert.equal(hits.length,0);
  drain();assert.ok(hits.some(h=>h.options.knock===80));assert.ok(hits.some(h=>h.n>115));assert.equal(game.lure,null);
});
test("Lif emergency uses fixed 60 game-second cooldown, unaffected by haste and survives resume",()=>{
  const {game,weapon,evolve}=fixture("homun_lif");evolve();
  game.hp=50;weapon.update(.01,game);assert.equal(game.healed,undefined);
  weapon.haste=9;game.hp=49;weapon.update(.01,game);
  assert.equal(game.healed,72);assert.equal(weapon.fixedEvolutionRemaining,60);
  assert.equal(weapon.evolutionReadyAt,undefined);
  game.healed=0;game.time=30;weapon.update(.01,game);assert.equal(game.healed,0);assert.equal(weapon.fixedEvolutionRemaining,30);
  game.time=35;const save=weapon.saveState();assert.equal(save.mochiFixedEvolutionRemaining,25);
  // Fresh clock after a stage transition still receives only the remaining time.
  const fresh=fixture("homun_lif");fresh.evolve();fresh.game.hp=49;fresh.weapon.loadState(save);
  fresh.weapon.update(.01,fresh.game);assert.equal(fresh.game.healed,undefined);
  fresh.game.time=24.99;fresh.weapon.update(.01,fresh.game);assert.equal(fresh.game.healed,undefined);
  fresh.game.time=25;fresh.weapon.update(.01,fresh.game);assert.equal(fresh.game.healed,72);assert.equal(fresh.weapon.fixedEvolutionRemaining,60);
  game.time=60;weapon.update(.01,game);assert.equal(game.healed,72);assert.equal(weapon.fixedEvolutionRemaining,60);
});
test("evolved first-set sheets are registered and packed with valid frame bounds", async ()=>{
  const fs=await import("node:fs/promises"),crypto=await import("node:crypto"),zlib=await import("node:zlib");
  const root=new URL("../ro-survivors-frontend-2026-12-02/assets/",import.meta.url);
  const read=rel=>fs.readFile(new URL(rel,root));
  const manifest=JSON.parse(await read("manifest.json")),index=JSON.parse(await read("startup-packs.json"));
  const hash=bytes=>crypto.createHash("sha256").update(bytes).digest("hex");
  assert.equal(index.manifestHash,hash(JSON.stringify(manifest)));
  // Pack ordering is not stable after upstream rebuilds. Verify the actual
  // containing pack, retaining only the four relevant entries in memory.
  const forms=["filir","vanilmirth","amistr","lif"];
  const wanted=new Set(forms.map(form=>manifest.sprites["homun_"+form+"_h"]));
  const entries=new Map();
  for(const packed of index.startup.packs){
    const body=await read(packed.file);
    assert.equal(hash(body),packed.sha256);
    const contents=JSON.parse(zlib.gunzipSync(body));
    for(const rel of wanted)if(contents[rel])entries.set(rel,contents[rel].json);
    if(entries.size===wanted.size)break;
  }
  assert.equal(entries.size,wanted.size);
  for(const form of forms){
    const rel=manifest.sprites["homun_"+form+"_h"],data=JSON.parse(await read(rel));
    assert.deepEqual(entries.get(rel),data);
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
  assert.equal(by.homun_specialist.row,3);assert.equal(by.homun_army.row,3);assert.equal(by.homun_evolution.row,6);
  assert.equal(by.homun_evolution.spec.path,undefined);assert.equal(by.homun_evolution.col,2);
  assert.equal(by.homun_evolution.req,undefined);assert.equal(by.homun_evolution.req2,undefined);
  assert.equal(by.homun_erosion.row,9);assert.equal(by.homun_resonance.row,9);
  assert.equal(by.homun_erosion.spec.path,by.homun_specialist.spec.path);assert.equal(by.homun_resonance.spec.path,by.homun_army.spec.path);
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

import {recordErosion,erosionMultiplier,resonate,companionOffset} from "../ro-survivors-frontend-2026-12-02/mochi-skills/alchemist/mechanics/synergy.js";
import {tickDeities,filirMarkHit,amistrWave,receiveLeafVeil,installHomunculusHooks} from "../ro-survivors-frontend-2026-12-02/mochi-skills/alchemist/mechanics/deities.js";

test("erosion tracks distinct summons, refreshes only its own slot, expires independently",()=>{
  const game={time:0,stats:{ext:{mochiHomunErosion:1}}},enemy={hp:1000};
  const hit=id=>({src:id});
  assert.equal(erosionMultiplier(game,enemy,hit("homun_filir")),1);
  recordErosion(game,enemy,100,hit("homun_filir"));recordErosion(game,enemy,100,hit("homun_filir"));
  recordErosion(game,enemy,100,hit("summon_flora"));
  assert.equal(erosionMultiplier(game,enemy,hit("homun_filir")),1.16);
  assert.equal(erosionMultiplier(game,enemy,hit("bash")),1);
  game.time=4;recordErosion(game,enemy,10,hit("summon_flora"));recordErosion(game,enemy,10,{src:"homun_amistr",mochiHomunSecondary:true});
  game.time=7;assert.equal(erosionMultiplier(game,enemy,hit("homun_lif")),1.08);
  assert.equal(erosionMultiplier({...game},enemy,hit("homun_lif")),1);
  game.time=11;assert.equal(erosionMultiplier(game,enemy,hit("homun_lif")),1);
});
test("resonance uses actual source cooldown, excludes ready skills and Lif fixed emergency timer",()=>{
  const source={id:"homun_filir",timer:1},other={id:"homun_amistr",timer:5,waiting:false},ready={id:"homun_vanilmirth",timer:0},lif={id:"homun_lif",timer:0,fixedEvolutionCooldown:true,fixedEvolutionRemaining:60,evolutionReadyAt:10};
  const game={time:5,stats:{ext:{mochiHomunResonance:1}},weapons:[source,other,ready,lif]};
  assert.equal(resonate(game,source,2,()=>0),other);assert.equal(other.timer,4.4);assert.equal(source.timer,1);
  assert.equal(resonate(game,source,20,()=>.99),other);assert.equal(other.timer,0);
  assert.equal(resonate(game,source,20,()=>.99),undefined);
  assert.equal(lif.fixedEvolutionRemaining,60);assert.equal(lif.evolutionReadyAt,10);
  lif.waiting=false;lif.timer=5;assert.equal(resonate(game,source,2,()=>0),lif);assert.equal(lif.timer,4.4);
  assert.equal(lif.fixedEvolutionRemaining,60);
  assert.equal(new Set(game.weapons.map(w=>companionOffset({...game,stats:{ext:{mochiHomunMode:4}}},w.id).join(","))).size,4);
});
test("resonance is installed on native startCooldown only, no triggering hits or repeated cooldown reduction",()=>{
  const {game,weapon,engine,enemies,drain}=fixture("homun_filir");
  const other={id:"homun_amistr",timer:10,waiting:false};game.weapons.push(other);game.stats.ext.mochiHomunResonance=1;
  weapon.update(.01,game);assert.equal(other.timer,10-.3*weapon.cdTotal);
  const remaining=other.timer;drain();assert.equal(other.timer,remaining);
  enemies.length=0;weapon.timer=0;weapon.update(.01,game);assert.equal(other.timer,remaining);
  const hooks=engine.hooks;installHomunculusHooks(engine);assert.equal(hooks.tick.length,1);assert.equal(hooks.hit.length,2);
});
test("death mark prioritizes MVP; direct evolved strikes mirror 30% once; bleed and secondary excluded",()=>{
  const {game,weapon,engine,enemies,hits,drain,setDeity}=fixture("homun_filir");
  enemies[0].def={boss:"mini"};enemies[1].def={boss:"mvp"};weapon.ensurePet(game);setDeity(1);
  tickDeities(game,engine);
  filirMarkHit(game,enemies[0],100,{src:weapon.id,mochiFilirDirect:true});
  filirMarkHit(game,enemies[1],100,{src:weapon.id,mochiFilirDirect:true});
  filirMarkHit(game,enemies[0],100,{src:weapon.id,mochiFilirDirect:true,mochiHomunSecondary:true});
  filirMarkHit(game,enemies[0],100,{src:weapon.id});
  drain();assert.equal(hits.length,2);assert.ok(hits.every(h=>h.enemy===enemies[1]&&h.n===30&&h.options.mochiFinalExact));
  game.time=11;filirMarkHit(game,enemies[0],100,{src:weapon.id,mochiFilirDirect:true});drain();assert.equal(hits.length,2);
});
test("elemental orbit does not stack four hits on an enemy or apply elemental statuses",()=>{
  const {game,weapon,engine,enemies,hits,visuals,setDeity}=fixture("homun_vanilmirth");
  const renderer=filirRenderer();Object.assign(engine,renderer.engine);
  const pet=weapon.ensurePet(game);pet.x=1000;pet.y=1000;game.player.x=20;game.player.y=30;setDeity(1);
  const scans=[];game.enemiesInRadius=(x,y,r)=>{scans.push([x,y,r]);return enemies;};
  tickDeities(game,engine);assert.equal(hits.length,2);assert.ok(hits.every(h=>h.n===22&&h.options.mochiHomunSecondary&&!h.options.burn));
  assert.deepEqual(scans[0].slice(0,2),[20,30]);assert.deepEqual(scans[1].slice(0,2),[110,30]);
  assert.equal(scans[1][2],40);
  assert.equal(visuals[0].anchor.x,110);game.player.x+=100;assert.equal(visuals[0].anchor.x,210);

  game.time=.4;tickDeities(game,engine);assert.equal(hits.length,2);
  game.time=.6;tickDeities(game,engine);assert.equal(hits.length,4);
  weapon.haste=1;game.time=1.2;tickDeities(game,engine);assert.equal(hits.length,6);
  game.time=1.49;tickDeities(game,engine);assert.equal(hits.length,6);
  game.time=1.5;tickDeities(game,engine);assert.equal(hits.length,8);
  const before=scans.length;game.time=1.51;tickDeities(game,engine);assert.equal(scans.length,before+4);
  game.time=11;tickDeities(game,engine);assert.equal(hits.length,8);assert.equal(visuals[0].update(16),true);
});
test("armor break applies native mark without damage, leaf veil respects source and uses native hiding",()=>{
  const {game,weapon,engine,enemies,hits,setDeity}=fixture("homun_amistr");
  const marks=[];for(const e of enemies)e.addMark=(...args)=>marks.push(args);
  setDeity(2);amistrWave(game,weapon,engine,{x:0,y:0},100);
  assert.equal(hits.length,0);assert.equal(marks.length,2);assert.equal(marks[0][1],.18);assert.equal(marks[0][2],5);
  const f=fixture("homun_lif");f.weapon.ensurePet(f.game);f.setDeity(2);
  tickDeities(f.game,f.engine);assert.equal(f.game.hiddenUntil,2);assert.equal(f.game.message.homunLeafVeil,2);
  f.game.hiddenUntil=0;f.game.standaloneParty=true;
  receiveLeafVeil(f.game,{...f.game.message,src:"heal"});assert.equal(f.game.hiddenUntil,0);
  receiveLeafVeil(f.game,f.game.message);assert.equal(f.game.hiddenUntil,2);
  f.weapon.act(f.game);assert.equal(f.game.buff[1],16*1.2);
});

import {registerAdvancedTalents} from "../ro-survivors-frontend-2026-12-02/standalone-advanced-skills.js";
test("evolution occupies the center without adding columns",()=>{
  const registry={
    "alchemist.1.homun_evolution":{id:"alchemist.1.homun_evolution",job:"alchemist",branch:1,row:6,col:2},
    "alchemist.1.s2bf":{id:"alchemist.1.s2bf",job:"alchemist",branch:1,row:9,col:4},
    "assassin.0.example":{id:"assassin.0.example",job:"assassin",branch:0,row:0,col:5}
  };
  registerAdvancedTalents(registry,[{id:"alchemist"},{id:"assassin"}],english=>english);
  const a=Object.values(registry).filter(n=>n.job==="alchemist"&&n.advanced);
  assert.equal(a.length,6);assert.ok(a.every(n=>n.col===5&&n.row<2));
  assert.equal(Math.max(...Object.values(registry).filter(n=>n.job==="alchemist").map(n=>n.col)),5);
  assert.ok(Object.values(registry).filter(n=>n.job==="assassin"&&n.advanced).every(n=>n.col===6));
});

test("native COUNT caps remain four cards for target and pulse units; evolution never adds target charge",async()=>{
  const {game,weapon,evolve}=fixture("homun_vanilmirth");
  const {readFile}=await import("node:fs/promises");
  const src=await readFile(new URL("../ro-survivors-frontend-2026-12-02/build/soul_linker-JI7_ZzFw.js",import.meta.url),"utf8");
  assert.ok(src.includes('GU=4,Rw=4,OU=3,VU=["pulso","andanada"]'));
  const start=src.indexOf("countLeft(){if(this.id"),end=src.indexOf("rollPart(e,a,o=",start);assert.ok(start>0&&end>start);
  const native=Function("UU","zw","Rw","VU","GU","Tw","NU","OU","return {"+src.slice(start,end)+"}")([],[],4,["pulso","andanada"],4,[],3,3);
  weapon.countStep=1;weapon.countCardCap=()=>null;weapon.pulseRoom=()=>Infinity;weapon.up.count=3;
  assert.equal(native.countLeft.call(weapon),1);
  evolve();weapon.rollUpgrade(game);assert.equal(weapon.countUnit(),"pulso");assert.equal(native.countLeft.call(weapon),1);
  weapon.up.count=4;assert.equal(native.countLeft.call(weapon),0);
});


import {beginFilirFlight,filirTiming,filirClaw,filirDeathMark} from "../ro-survivors-frontend-2026-12-02/mochi-skills/alchemist/fx.js";
test("P7 balance: Amistr 15 seconds; Vanilmirth area is evolved only",()=>{
  const am=fixture("homun_amistr");assert.equal(am.def.metadata.cd,15);assert.equal(am.weapon.finalCooldown(am.game),15);
  am.evolve();assert.equal(am.weapon.finalCooldown(am.game),15);
  const {game,weapon,evolve,enemies,drain}=fixture("homun_vanilmirth");
  weapon.mod(game);assert.equal(weapon.type,"multi");assert.deepEqual(weapon.upgradeAspects(),["dmg","cd","count"]);
  evolve();weapon.mod(game);assert.equal(weapon.type,"aoe");assert.deepEqual(weapon.upgradeAspects(),["dmg","cd","count","area"]);
  weapon.area=.5;
  const radii=[];game.enemiesInRadius=(x,y,r)=>{if(r!==380)radii.push(r);return enemies;};
  weapon.act(game);drain();assert.ok(radii.length&&radii.every(r=>r===145.5));
});
function filirRenderer(){
  class Rectangle{constructor(x,y,width,height){Object.assign(this,{x,y,width,height});}}
  class Texture{constructor(opts){Object.assign(this,opts);}}
  const point=(x=0,y=x)=>({x,y,set(a,b=a){this.x=a;this.y=b;}});
  class Sprite{constructor(texture){Object.assign(this,{texture,anchor:point(.5,1),scale:point(1),alpha:1,speed:1,duration:500});}}
  class Container{constructor(){this.children=[];}addChild(s){this.children.push(s);}destroy(){this.destroyed=true;}}
  const tex=new Texture({source:{},frame:new Rectangle(0,0,512,1408)});
  const engine={Container,Sprite,effectTexture:()=>tex};
  const game={time:0,stageId:1,fx:[],state:"run",addFx(f){this.fx.push(f);},fxRoom:()=>true};
  const sprite=new Sprite(tex),pet={x:0,y:0,effect:{view:{children:[sprite]}},attack(){},alive:true};
  return {game,engine,pet,sprite};
}
test("Filir body flies to first target, ghosts use other anchors, returns to moving owner",()=>{
  const {game,engine,pet,sprite}=filirRenderer();
  const targets=[{x:200,y:10},{x:-120,y:70}],home={x:10,y:20};
  const t=filirTiming(.4,true);assert.ok(t.finish<.4);assert.equal(t.interval,.04);
  beginFilirFlight(game,engine,pet,targets,()=>home,()=>true,t);
  assert.equal(game.fx.length,6);
  const driver=game.fx.at(-1);
  game.time=t.travel/2;assert.equal(driver.update(16),false);assert.ok(pet.x>0&&pet.x<200);
  const ghost=game.fx[2];ghost.update(16);assert.ok(ghost.anchor.x<0);
  game.time=t.travel;driver.update(16);assert.equal(pet.x,200);
  game.time=t.last+.01;driver.update(16);assert.ok(pet.x<200);
  home.x=50;game.time=t.finish+.001;assert.equal(driver.update(16),true);assert.equal(pet.x,50);assert.equal(pet.y,20);
  driver.destroy();driver.destroy();assert.equal(sprite.speed,1);
});
test("Filir original atlas attaches correct frames and expires across stage/mark death",()=>{
  const {game,engine}=filirRenderer(),target={x:10,y:20};
  filirClaw(game,engine,target,()=>true);
  const claw=game.fx[0];assert.equal(claw.view.children[0].texture.frame.y,0);
  claw.update(80);assert.ok(claw.view.children[0].texture.frame.x||claw.view.children[0].texture.frame.y);
  assert.equal(claw.update(200),true);claw.destroy();claw.destroy();
  filirClaw(game,engine,target,()=>true,{evolved:true,hit:2,interval:.1});assert.equal(game.fx[1].view.children[0].texture.frame.y,1024);
  filirDeathMark(game,engine,target,()=>!target.dead);const mark=game.fx[2];
  target.x=99;assert.equal(mark.anchor.x,99);assert.equal(mark.update(500),false);
  target.dead=true;assert.equal(mark.update(16),true);
  game.stageId++;assert.equal(game.fx[1].update(16),true);
});
test("Filir atlas is registered with valid grid dimensions",async()=>{
  const fs=await import("node:fs/promises");
  const root=new URL("../ro-survivors-frontend-2026-12-02/assets/",import.meta.url);
  const manifest=JSON.parse(await fs.readFile(new URL("manifest.json",root)));
  const png=await fs.readFile(new URL(manifest.fxTextures.tex_mochi_filir_combat,root));
  assert.equal(png.readUInt32BE(16),512);assert.equal(png.readUInt32BE(20),1408);
});

import {magicCircle,bombFlight,bombPulse} from "../ro-survivors-frontend-2026-12-02/mochi-skills/alchemist/vanilmirth-fx.js";
test("P7.2 native target decals follow targets, dispose once; bomb travels a fixed parabola",()=>{
  const {game,engine,pet}=filirRenderer();
  const decals=[];game.groundSprite=()=>{const d={disposed:0,dispose(){this.disposed++;}};decals.push(d);return d;};
  const target={x:200,y:100};let active=true;
  assert.ok(magicCircle(game,engine,target,97,1,()=>active,"water"));
  assert.equal(decals[0].size,194);target.x=250;
  game.time=.2;game.fx[0].update(16);assert.equal(decals[0].x,250);
  active=false;assert.equal(game.fx[0].update(16),true);game.fx[0].destroy();game.fx[0].destroy();assert.equal(decals[0].disposed,1);
  const point={x:200,y:100};bombFlight(game,engine,pet,point,"fire",()=>true);
  const flight=game.fx[1];game.time=.425;flight.update(16);
  assert.ok(Math.abs(flight.anchor.x-100)<1e-8);assert.ok(Math.abs(flight.anchor.y-50)<1e-8);assert.ok(Math.abs(flight.lift-102)<1e-8);
  game.time=.651;assert.equal(flight.update(16),true);
  bombPulse(game,engine,point,97,"wind",()=>true);const burst=game.fx.at(-1);
  assert.equal(burst.anchor,point);assert.equal(burst.view.children[0].texture.frame.y,1536);
  game.stageId++;assert.equal(burst.update(16),true);
});
test("P7.2 cast circle centers on Vanilmirth; base bolt circles follow distinct targets once",()=>{
  const f=fixture("homun_vanilmirth"),r=filirRenderer();
  const original=f.engine.effectTexture;Object.assign(f.engine,r.engine);
  f.engine.effectTexture=k=>k==="tex_magic_target"||k==="tex_mochi_vanilmirth_combat"?r.engine.effectTexture(k):original(k);
  const decals=[];f.game.groundSprite=()=>{const d={dispose(){}};decals.push(d);return d;};
  f.weapon.ensurePet(f.game).x=17;f.weapon.pet.y=28;
  f.weapon.beginCast(f.game);assert.deepEqual([decals[0].x,decals[0].y],[17,28]);
  f.weapon.rank=5;f.weapon.endCast(f.game,true);
  assert.equal(decals.length,3);assert.equal(f.visuals[0].update(16),true);
  f.enemies[0].x=111;f.visuals[1].update(16);assert.equal(decals[1].x,111);
  f.drain();assert.equal(f.hits.length,4);
});
test("Vanilmirth atlas is registered with valid 80-frame grid",async()=>{
  const fs=await import("node:fs/promises");
  const root=new URL("../ro-survivors-frontend-2026-12-02/assets/",import.meta.url);
  const manifest=JSON.parse(await fs.readFile(new URL("manifest.json",root)));
  const png=await fs.readFile(new URL(manifest.fxTextures.tex_mochi_vanilmirth_combat,root));
  assert.equal(png.readUInt32BE(16),512);assert.equal(png.readUInt32BE(20),2560);
});

import {beginStampede,stampedeDamage} from "../ro-survivors-frontend-2026-12-02/mochi-skills/alchemist/mechanics/amistr-stampede.js";
import {amistrCall,amistrBurst,miniAmistr,amistrDust} from "../ro-survivors-frontend-2026-12-02/mochi-skills/alchemist/amistr-fx.js";
test("P7.3 Amistr deity starts eight temporary directions after the taunt burst; one hit per enemy per wave",()=>{
  const f=fixture("homun_amistr"),{game,engine,weapon,enemies,hits}=f;
  const near={x:10,y:0,addMark(){}},far={x:210,y:0,addMark(){}},diagonal={x:135,y:135,addMark(){}},gap={x:180,y:74,addMark(){}};
  enemies.splice(0,enemies.length,near,far,diagonal,gap);
  game.enemiesInRadius=(x,y,r)=>enemies.filter(e=>Math.hypot(e.x-x,e.y-y)<=r);
  weapon.ensurePet(game);f.setDeity(3);
  const r=filirRenderer();Object.assign(engine,r.engine);
  const actors=[],options=[];engine.summonCreature=(g,o)=>{options.push(o);const a={x:o.x,y:o.y,alive:true,attack(){},effect:{view:{children:[{play(){}}]}}};actors.push(a);return a;};
  weapon.act(game);assert.equal(actors.length,0);f.drain();
  assert.equal(actors.length,8);assert.ok(options.every(o=>o.controlled&&!o.follow&&o.sheet==="homun_amistr"&&o.life===2&&o.scale===1.2));
  assert.equal(hits.length,4);assert.equal(hits[0].enemy,near);
  const release=game.time;game.time=release+.1;tickDeities(game,engine);
  assert.equal(hits.length,5);assert.equal(hits[4].enemy,near);assert.equal(hits[4].n,stampedeDamage(3));
  assert.ok(Math.abs(actors[0].x-12.88)<.1);
  game.time=release+1.51;tickDeities(game,engine);
  assert.deepEqual(hits.slice(4).map(h=>h.enemy),[near,far,diagonal]);
  assert.ok(hits.slice(4).every(h=>h.options.knock===50&&h.options.mochiHomunSecondary));
  assert.ok(actors.every(a=>!a.alive));assert.equal(game.weapons.length,1);
  tickDeities(game,engine);assert.equal(hits.length,7);
});
test("P7.3 stampede area scales distance and width; stage change cancels pending hits",()=>{
  const f=fixture("homun_amistr"),{game,engine,weapon,enemies,hits}=f;
  weapon.ensurePet(game);f.setDeity(1);game.stageId=12;
  const e={x:235,y:44};enemies.splice(0,enemies.length,e);
  game.enemiesInRadius=(x,y,r)=>enemies.filter(e=>Math.hypot(e.x-x,e.y-y)<=r);
  beginStampede(game,engine,weapon,{x:0,y:0},241.5,1);
  game.time=1.51;tickDeities(game,engine);assert.equal(hits.length,0);
  beginStampede(game,engine,weapon,{x:0,y:0},241.5*1.5,1);
  game.time=3.02;tickDeities(game,engine);assert.equal(hits.length,1);
  beginStampede(game,engine,weapon,{x:0,y:0},241.5*1.5,1);
  game.stageId=13;game.time=4.6;tickDeities(game,engine);assert.equal(hits.length,1);
});
test("P7.3 native Amistr decal uses actual lure extent, cleans up when lure ends",()=>{
  const {game,engine}=filirRenderer(),point={x:12,y:20};let active=true;
  const decals=[];game.groundSprite=()=>{const d={dispose(){this.disposed=(this.disposed??0)+1;}};decals.push(d);return d;};
  engine.spriteEffect=()=>{throw Error("no flash during taunt");};engine.groundRing=()=>{throw Error("no redundant ring");};
  amistrCall(game,engine,point,241.5,3.5,()=>active);
  assert.equal(decals[0].size,483);assert.equal(decals[0].x,12);assert.equal(decals[0].alpha,.58);
  game.time=.9;game.fx[0].update(16);assert.equal(decals[0].alpha,.58);assert.equal(game.fx.length,1);
  active=false;assert.equal(game.fx[0].update(16),true);game.fx[0].destroy();game.fx[0].destroy();assert.equal(decals[0].disposed,1);
  amistrBurst(game,engine,point,241.5,()=>true,true);
  assert.equal(decals[1].tint,0xaac6ff);game.stageId++;
  assert.equal(game.fx[1].update(16),true);
});
test("P7.3 orbit uses fixed earth as fourth ball, without affecting elemental arrows",()=>{
  const f=fixture("homun_vanilmirth"),{game,engine,weapon,enemies,hits,visuals}=f;
  Object.assign(engine,filirRenderer().engine);weapon.ensurePet(game);f.setDeity(1);
  enemies.splice(0,enemies.length,{x:0,y:-90});
  game.enemiesInRadius=(x,y,r)=>enemies.filter(e=>Math.hypot(e.x-x,e.y-y)<=r);
  engine.combatRandom=()=>{throw Error("four fixed elements must not roll random");};
  tickDeities(game,engine);assert.equal(hits.length,1);assert.equal(hits[0].options.elementOverride,"earth");
  assert.equal(visuals[3].view.children[0].texture.frame.y,1920);
  assert.ok(!hits[0].options.slow&&!hits[0].options.burn);
});
test("P7.3 original Amistr decals are registered and have valid PNG dimensions",async()=>{
  const fs=await import("node:fs/promises");
  const root=new URL("../ro-survivors-frontend-2026-12-02/assets/",import.meta.url);
  const manifest=JSON.parse(await fs.readFile(new URL("manifest.json",root)));
  for(const [kind,size] of [["call",256],["shock",256],["broken",128]]){
    const png=await fs.readFile(new URL(manifest.fxTextures["tex_mochi_amistr_"+kind],root));
    assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);
  }
});

test("P7.3 mini sheep suppress only their own native eight-sprite additive spawn FX",async()=>{
  const {game,engine}=filirRenderer();
  const marker={view:{destroy(){throw Error("unrelated FX must survive");}}};game.fx.push(marker);
  const tex={};engine.effectTexture=()=>tex;
  let destroyed=0,emission,actor;
  engine.summonCreature=(g,o)=>{
    actor={alive:true,attack(){},effect:{view:{children:[{play(){}}]}}};
    emission={upright:true,view:{children:Array.from({length:8},()=>({texture:tex,blendMode:"add"})),destroy(){destroyed++;}}};
    game.fx.push(actor.effect,emission);return actor;
  };
  miniAmistr(game,engine,{x:0,y:0},{x:100,y:0},1.5);
  assert.deepEqual(game.fx,[marker,actor.effect]);assert.equal(destroyed,1);assert.ok(actor.alive);
  const summon=engine.summonCreature;engine.summonCreature=(g,o)=>{const a=summon(g,o);emission.view.children[0].blendMode="normal";return a;};
  miniAmistr(game,engine,{x:0,y:0},{x:0,y:100},1.5);
  assert.equal(destroyed,1);assert.equal(game.fx.at(-1),emission);
  const {readFile}=await import("node:fs/promises");
  const source=await readFile(new URL("../ro-survivors-frontend-2026-12-02/build/soul_linker-JI7_ZzFw.js",import.meta.url),"utf8");
  const start=source.indexOf("function i5("),end=source.indexOf("const SC=",start);
  assert.ok(source.slice(start,end).includes('t.addFx(es(e.x,e.y,Xa("tex_pok3"),8,14221264,600,64,.4)),s}'));
});

test("P7.3 mini sheep dust is small and starts only after lanes separate",()=>{
  const f=fixture("homun_amistr"),{game,engine,weapon}=f;
  weapon.ensurePet(game);f.setDeity(1);
  const dust=[];engine.spriteEffect=(id,x,y,size)=>{if(id==="str_dust")dust.push({x,y,size});return null;};
  beginStampede(game,engine,weapon,{x:0,y:0},241.5,1);
  game.time=.3;tickDeities(game,engine);assert.equal(dust.length,0);
  game.time=.45;tickDeities(game,engine);assert.equal(dust.length,8);
  assert.ok(dust.every(d=>d.size===.27&&Math.hypot(d.x,d.y)>50));
  assert.equal(new Set(dust.map(d=>d.x.toFixed(2)+","+d.y.toFixed(2))).size,8);
  game.time=.46;tickDeities(game,engine);assert.equal(dust.length,8);
});

test("P7.3 Amistr dust keeps only small clouds, never the additive blast layers",async()=>{
  const {game,engine,visuals}=fixture("homun_amistr");
  const sprites=Array.from({length:46},()=>({blendMode:"add"}));
  let chosen;
  engine.spriteEffect=(id,x,y,size)=>{
    assert.equal(id,"str_dust");assert.equal(size,.38);
    return {sprites,view:{alpha:1},only(layers){chosen=layers;for(let i=0;i<sprites.length;i++)if(!layers.includes(i))sprites[i]=null;},
      update(){for(const s of sprites)if(s)s.blendMode="add";return false;}};
  };
  amistrDust(game,engine,{x:0,y:0});
  assert.deepEqual(chosen,[8,10,12]);assert.equal(visuals.length,1);
  const fx=visuals[0];
  assert.equal(sprites[43],null); // t5: the bright dome
  assert.equal(sprites[42],null);assert.equal(sprites[38],null);
  assert.equal(fx.update(200),false);
  assert.ok(sprites.filter(Boolean).every(s=>s.blendMode==="normal"&&s.tint===0xc4ad91));
  assert.equal(fx.update(240),true);assert.equal(fx.view.alpha,0);
  let disposed=false;
  engine.spriteEffect=()=>({view:{destroy(){disposed=true;}}});
  amistrDust(game,engine,{x:0,y:0});
  assert.equal(disposed,true);assert.equal(visuals.length,1);
  // Verify the selected layers against the actual native STR asset.
  const {readFile}=await import("node:fs/promises");
  const root=new URL("../ro-survivors-frontend-2026-12-02/",import.meta.url);
  const data=JSON.parse(await readFile(new URL("assets/str/str_dust/str.json",root)));
  assert.ok(chosen.every(i=>data.layers[i].tex.length===1&&data.layers[i].tex[0]==="t0.png"));
  assert.deepEqual(data.layers[43].tex,["t5.png"]);
  const native=await readFile(new URL("build/soul_linker-JI7_ZzFw.js",root),"utf8");
  assert.ok(native.includes("only(e){return this.onlyLayers=e,this.sprites=this.sprites.map"));
  assert.ok(native.includes("this.onlyLayers&&!this.onlyLayers.includes(a)"));
});

import {lifLeafFX} from "../ro-survivors-frontend-2026-12-02/mochi-skills/alchemist/lif-fx.js";
import {consumePartySupport} from "../ro-survivors-frontend-2026-12-02/standalone-party-healing.js";
import {validateBattleData} from "../ro-survivors-frontend-2026-12-02/standalone-party-protocol.js";
function lifFXFixture(){
  const f=fixture("homun_lif"),{game,engine}=f,calls=[];
  engine.groundPulseEffect=(g,x,y,r,c,c2,ms)=>{calls.push({type:"pulse",x,y,r,ms});return {view:{}};};
  engine.particleEffect=(x,y,tex,count,tint,ms)=>{calls.push({type:"regen",x,y,tex,count,ms});return {view:{}};};
  engine.healEffect=(g,x,y,follow)=>calls.push({type:"emergency",x,y,follow:follow()});
  engine.spriteSheetEffect=(sheet,x,y,options)=>{calls.push({type:"leaf",sheet,x,y,options});return {view:{},update(){return false;}};};
  engine.followEffect=(fx,anchor)=>Object.assign(fx,{anchor});
  const mate=(x,hp=90)=>({hp,mhp:100,avatar:{x,y:0,player:{}}});
  game.standaloneParty=true;
  game.coop={me:"self",started:true,link:{online:true},mates:new Map([["near",mate(120,40)],["far",mate(400,20)],["down",{...mate(20,0),down:true}]])};
  return {...f,calls,mate};
}
test("P7.4 native Heal pulse and regeneration cue occur once on actual buff recipients",()=>{
  const {game,weapon,engine,calls,hits}=lifFXFixture();
  game.stats.areaMult=1.5;weapon.area=.2;
  weapon.act(game);
  assert.deepEqual(calls.map(c=>[c.type,c.x]),[["regen",0],["regen",120],["pulse",0],["pulse",120]]);
  assert.ok(calls.filter(c=>c.type==="pulse").every(c=>c.r===252&&c.ms===460));
  assert.ok(calls.filter(c=>c.type==="regen").every(c=>c.count===5&&c.ms===650));
  assert.ok(hits.every(h=>h.n===12.6&&h.options.src==="homun_lif"));assert.equal(hits.length,2);
  assert.deepEqual(game.buff,["regen",16,7.5,"homun_lif"]);
  assert.deepEqual(game.message,{src:"homun_lif",area:[0,0,280],buffs:[["regen",16,7.5]]});
  assert.ok(validateBattleData({k:"help",x:0,y:0,h:game.message}));
  game.time=1;assert.equal(calls.length,4); // no scheduled FX/healing tick loop
  const recipient=lifFXFixture();recipient.game.player.x=120;
  receiveLeafVeil(recipient.game,game.message,recipient.engine);
  assert.deepEqual(recipient.calls.map(c=>c.type),["regen"]);
  assert.equal(recipient.game.buff,undefined); // native receiver, not the FX hook, applies buffs
  recipient.game.player.x=281;
  receiveLeafVeil(recipient.game,game.message,recipient.engine);
  assert.equal(recipient.calls.length,1);
});
test("P7.4 remote emergency targets exactly one lowest HP ally with native Heal FX and unchanged fixed cooldown",()=>{
  const f=lifFXFixture(),{game,weapon,calls}=f;f.evolve();
  game.coop.mates.get("far").hp=60;game.hp=45;
  weapon.update(.01,game);
  assert.equal(game.message.potion.to,"near");assert.equal(game.message.potion.amount,72);
  assert.equal(game.message.heal,undefined);assert.equal(game.message.buffs,undefined);
  assert.equal(weapon.fixedEvolutionRemaining,60);
  assert.deepEqual(calls.filter(c=>c.type==="emergency").map(c=>c.x),[120]);
  const recipient=lifFXFixture();recipient.game.coop.me="near";recipient.game.player.x=120;
  const other=lifFXFixture();other.game.coop.me="far";
  assert.equal(consumePartySupport(other.game,game.message),null);
  const received=consumePartySupport(recipient.game,game.message);
  assert.deepEqual(received,{src:"homun_lif",heal:72,buffs:[]});
  receiveLeafVeil(recipient.game,received,recipient.engine);
  assert.deepEqual(recipient.calls.map(c=>c.type),["emergency"]);
  assert.equal(recipient.game.healed,undefined); // native receiveParty owns HP change
  assert.equal(consumePartySupport(recipient.game,game.message),null);
});
test("P7.4 leaf veil uses only native leaf sprites on eligible players, with native hiding duration and clean expiry",()=>{
  const f=lifFXFixture(),{game,engine,weapon,calls,visuals}=f;
  f.setDeity(1);weapon.ensurePet(game);game.stageId=1;
  tickDeities(game,engine);
  assert.equal(game.hiddenUntil,2);assert.deepEqual(calls.map(c=>[c.type,c.sheet,c.x]),[["leaf","fx_leaf",0],["leaf","fx_leaf",120]]);
  assert.ok(calls.every(c=>c.options.ms===1100));
  assert.ok(validateBattleData({k:"help",x:0,y:0,h:game.message}));
  const receiver=lifFXFixture();receiver.game.player.x=120;receiver.game.time=3;
  receiveLeafVeil(receiver.game,game.message,receiver.engine);
  assert.equal(receiver.game.hiddenUntil,5);assert.deepEqual(receiver.calls.map(c=>c.type),["leaf"]);
  receiver.game.player.x=281;receiveLeafVeil(receiver.game,game.message,receiver.engine);assert.equal(receiver.calls.length,1);
  assert.equal(receiver.game.healed,undefined);assert.equal(receiver.game.buff,undefined);
  assert.equal(visuals[0].anchor,game.player);assert.equal(visuals[0].update(900),false);
  assert.ok(visuals[0].view.alpha<.86);assert.equal(visuals[0].update(200),true);
  game.stageId=2;assert.equal(visuals[1].update(16),true);
  game.fxRoom=()=>false;lifLeafFX(game,engine,game.player);assert.equal(calls.length,2);
});
test("P7.4 native leaf asset and lazy binding exist; native party receiver owns healing and buff application",async()=>{
  const {readFile}=await import("node:fs/promises");
  const root=new URL("../ro-survivors-frontend-2026-12-02/",import.meta.url);
  const native=await readFile(new URL("build/soul_linker-JI7_ZzFw.js",root),"utf8");
  assert.ok(native.includes("get uc(){return uc}"));
  assert.ok(native.includes('function uc(t,e,a,o={}){const s=new Go(Ma.sheet(t),"a0")'));
  const bindings=await import("../ro-survivors-frontend-2026-12-02/mochi-skills/engine/bindings.js");
  assert.equal(bindings.NATIVE_BINDING_SYMBOLS.spriteSheetEffect,"uc");
  const manifest=JSON.parse(await readFile(new URL("assets/manifest.json",root)));
  const sheet=JSON.parse(await readFile(new URL("assets/"+manifest.sprites.fx_leaf,root)));
  assert.equal(sheet.actions.a0.dirs[0].length,30);
  const png=await readFile(new URL("assets/sprites/"+sheet.image,root));assert.equal(png.subarray(1,4).toString(),"PNG");
  const main=await readFile(new URL("build/main-B5fPZH1M.js",root),"utf8");
  assert.ok(main.includes("e=consumePartySupport(this,e);if(!e)return;receiveLeafVeil(this,e);for"));
  assert.ok(main.includes("this.addBuff(l,c,Math.min(120,Math.max(0,u)),e.src)"));
  assert.ok(main.includes("e.heal&&Number.isFinite(e.heal)&&e.heal>0&&this.healPlayer(e.heal)"));
});
