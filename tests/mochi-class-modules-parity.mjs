// Compare actual exported integration surfaces before/after extraction.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [baseDir,headDir]=process.argv.slice(2);
assert.ok(baseDir&&headDir,'Usage: node parity.mjs BASE_DIR HEAD_DIR');
const root='ro-survivors-frontend-2026-12-02/mochi-skills';
const load=(dir,file)=>import(pathToFileURL(resolve(dir,root,file)));
const [before,after]=await Promise.all([baseDir,headDir].map(d=>load(d,'overrides.js')));
const {translations: localeEntries}=await load(baseDir,"translations.js");
const canonical=x=>typeof x==='function'?x.toString():Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,canonical(v)])):x;
assert.deepEqual(Object.keys(before),Object.keys(after));
assert.equal(before.createTalentRules.toString(),after.createTalentRules.toString());
for(const key of ['trees','pools','metadata','constants','legacySkills']){
  assert.deepEqual(Object.keys(before[key]),Object.keys(after[key]));
  assert.ok(Object.isFrozen(after[key]));
}
assert.deepEqual(canonical(before.thiefContent),canonical(after.thiefContent));

function snapshot(mod){
  const calls=[],skills={},translations={en:{Daño:'Damage',Celeridad:'Haste',Alcance:'Range'},'zh-TW':{Daño:'傷害',Celeridad:'急速',Alcance:'射程'}};
  for(const lang of Object.keys(localeEntries))translations[lang]??={};
  const targeting={},referenceCooldowns={},skillTags={},skillUpgrades={},deityEffects={},hooks={hurt:[],hit:[],damageMult:[]};
  const ctor=class {constructor(...args){this.args=args;this.cfg=args[1];}};
  const talent=(kind,args)=>({kind,args});
  const native=new Proxy({skills,translations,targeting,referenceCooldowns,skillTags,skillUpgrades,deityEffects,hooks,
    MeleeSkill:ctor,ProjectileSkill:ctor,BuffSkill:ctor,GroundZoneSkill:ctor,constant:x=>()=>x,
    relativeScale:(x,y)=>rank=>x*(1+y*(rank-1)),damageDivisor:1,settings:{lang:'en'},
    registerSkill(id,name,icon,desc,create,maxLevel){skills[id]={id,name,icon,desc,create,maxLevel};calls.push(id);},
    registerPassive(id,name,icon,maxLevel,desc,apply){skills[id]={id,name,icon,maxLevel,desc,apply};calls.push(id);},
    basicAttackKey:'basic',acolyteWeapons:['mace'],bashConeSplashFactor:0.35,
    preyMarkConfig:{dmg:0.1,secs:3},strafeOnCritConfig:{chance:0.2,dmg:0.5},
    signumConfig:{secs:5,r:90,mark:2},
    vendingDoubleTalent:{name:'Vending Double',maxRank:1},vendingMasteryTalent:{name:'Vending Mastery',maxRank:1},
    talentPosition:(row,col,id,spec,req,req2)=>({row,col,id,spec,req,req2}),
    translateDynamic:String,translate:String,formatNumber:String,formatPercent:String,formatModifier:String,
    withIcon:(s,icon)=>({...s,icon}),withStartingSkill:(id,s)=>({...s,start:id}),withWeaponRestriction:(s,w)=>({...s,weapons:w}),
    reductionCap:0.9,unitsPerMeter:50,talentValue:(g,id)=>g.talents?.[id]??0,isBasicAttack:s=>s.id==='basic'
  },{get(t,k){if(k in t)return t[k];if(k.startsWith('deity'))return (...args)=>({text:()=>JSON.stringify([k,args]),mod:()=>{}});return (...args)=>talent(k,args);}});
  const classMetadata=mod.classMetadata(native);
  const groups={PT:targeting,AT:referenceCooldowns,ET:skillTags,CT:skillUpgrades,aT:deityEffects};
  for(const [key,build] of Object.entries(mod.metadata)){
    const [group,id]=key.split('.');groups[group][id]=build(native);
  }
  const phases={};
  const integration=mod.createThiefIntegration(native);
  for(const phase of ['initial','attacks','buffs','passives']){integration[phase]();phases[phase]=[...calls];}
  // In the engine, initial is guarded against repeat invocation.
  integration.initial();assert.deepEqual(calls,phases.passives);
  const pools=Object.fromEntries(Object.entries(mod.pools).map(([id,get])=>[id,get(native)]));
  const trees=Object.fromEntries(Object.entries(mod.trees).map(([id,get])=>[id,get(native)]));
  const constants=Object.fromEntries(Object.entries(mod.constants).map(([id,get])=>[id,get(native)]));
  constants.h7=[1,3,5].map(r=>constants.h7(r));
  for(const build of Object.values(mod.legacySkills))build(native);
  const skillSnapshot=Object.fromEntries(Object.values(skills).map(s=>[s.id,{
    name:s.name,icon:s.icon,levels:Array.from({length:s.maxLevel},(_,i)=>s.desc(i+1)),
    ...(s.create?{created:canonical(s.create(s.id))}:{passive:[1,3,5].map(rank=>{const st={doubleChance:0,flee:0,speedMult:1,extraGemChance:0};s.apply(st,rank);return st;})})
  }]));
  mod.installEndureHook(native);mod.installAcolyteHooks(native);
  const buff={skill:'endure',until:10,value:0.3,stacks:0};
  const game={time:1,talents:{endureMastery:1,holyLightMastery:1,blessingMastery:1},buffs:new Map([['reduction',buff]]),basicAttack:'basic',buffValue:()=>1};
  const damage=hooks.hurt[0](game,10);
  const enemy={x:0,y:0},neighbor={x:1,y:1};
  const hits=[];game.enemiesInRadius=()=>[enemy,neighbor];game.damageEnemy=(...args)=>hits.push(args);
  hooks.hit[0](game,enemy,100,{src:'holy_light'});
  return canonical({classMetadata,translations,phases,pools,trees,constants,targeting,referenceCooldowns,skillTags,skillUpgrades,deityEffects,skillSnapshot,
    hooks:{counts:Object.fromEntries(Object.entries(hooks).map(([k,v])=>[k,v.length])),damage,buff,hits,mult:hooks.damageMult[0](game,enemy,{src:'basic'})},
    mastery:mod.doubleAttackMasteryChance,extraVolley:mod.hasExtraVolley({id:'arrow_shower'},{stats:{ext:{mochiSiegeRain:1}}})});
}
const a=snapshot(before),b=snapshot(after);
assert.deepEqual(a,b);
console.log('PASS: legacy trees/pools, 20 metadata builders, native constants, Thief integration, Endure/Signum registration and class hooks.');
console.log(JSON.stringify(Object.fromEntries(Object.entries(a.trees).map(([job,branches])=>[job,branches.map(b=>b.talents.length)]))));
