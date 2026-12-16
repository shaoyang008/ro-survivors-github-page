import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [baseDir,headDir]=process.argv.slice(2);
assert.ok(baseDir&&headDir,'Usage: node parity.mjs BASE_DIR HEAD_DIR');
const dir='ro-survivors-frontend-2026-12-02/mochi-skills';
const load=version=>import(pathToFileURL(resolve(version==='base'?baseDir:headDir,dir,'ninja/runtime.js')));
const [base,head]=await Promise.all(['base','head'].map(load));
assert.deepEqual(Object.keys(base),Object.keys(head));
assert.deepEqual(base.ninjaSkillPool,head.ninjaSkillPool);
assert.deepEqual(base.ninjaReworkMetadata(),head.ninjaReworkMetadata());
const canonical=x=>typeof x==='function'?x.toString():Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,canonical(v)])):x;
const def=(name,maxRank=1,desc=()=>name)=>({name,maxRank,desc});
const helpers=new Proxy({
  standard:(name,icon,effect,maxRank)=>({...def(name,maxRank),icon,effect}),
  composite:(name,icon,effect,maxRank)=>({...def(name,maxRank),icon,effect}),
  icon:(spec,icon)=>({...spec,icon}),
  combo:(name,skill,mod)=>({...def(name),skill,mod}),
  hitModifier:(name,skill,effect,desc,maxRank)=>({...def(name,maxRank,desc),skill,effect}),
  pierce:(name,skill,maxRank)=>({...def(name,maxRank),skill}),
  formatNumber:String
},{get(t,key){return t[key]??((...args)=>['skillDamage','cooldown','count'].includes(key)?{...def(args[0],args[3]),kind:key,args}:({kind:key,args}));}});
const ctor=class {constructor(...args){this.args=args;this.cfg=args[1];}};
const constant=x=>()=>x;
const deity=new Proxy({percent:x=>String(x)},{get(t,k){return t[k]??((...args)=>({text:()=>JSON.stringify([k,args]),mod:()=>{}}));}});
function register(mod){
 let lang='en';
 const r={skills:{},translations:{en:{},'zh-TW':{}},targeting:{},tags:{},referenceCooldowns:{},castMetadata:{},upgrades:{},deities:{},hooks:{tick:[],kill:[]},deity,
 language:()=>lang,engine:{ProjectileSkill:ctor,TargetedStrikeSkill:ctor,AuraSkill:ctor,BuffSkill:ctor,constant,relativeScale:(x,y)=>rank=>x*(1+y*(rank-1)),steppedCount:(x,e)=>rank=>x+Math.floor((rank-1)/e),talentValue:()=>0},constructors:{},
 register(id,name,icon,desc,create,maxLevel){this.skills[id]={id,name,icon,desc,create,maxLevel};},
 registerPassive(id,name,icon,maxLevel,desc,apply){this.skills[id]={id,name,icon,maxLevel,desc,apply};}};
 mod.registerMochiNinjaSkills(r);
 let branches;
 mod.registerMochiNinjaTalents({translations:r.translations,helpers,position:(row,col,id,spec,req,req2)=>({row,col,id,spec,req,req2}),register:(job,b)=>{assert.equal(job,'ninja');branches=b;}});
 const descriptions={};
 for (lang of ['en','zh-TW']){descriptions[lang]={};for(const [id,s] of Object.entries(r.skills)){descriptions[lang][id]={name:s.name,levels:Array.from({length:s.maxLevel},(_,i)=>s.desc(i+1)),deity:r.deities[id]?.map(d=>[1,3,5].map(rank=>d.text(rank)))};}for(const b of branches)for(const t of b.talents)for(let rank=1;rank<=t.spec.maxRank;rank++)t.spec.desc(rank);}
 const passives={};for(const s of Object.values(r.skills).filter(s=>s.apply)){let stats={damageMult:1,projSpeedMult:1,flee:0};s.apply(stats,s.maxLevel);passives[s.id]=stats;}
 const constructors={};for(const s of Object.values(r.skills).filter(s=>s.create)){const result=s.create(s.id);constructors[s.id]=canonical(result);}
 const stats={str:100,int:100,ext:{ninja_focused_mind:0.25}};mod.applyMochiNinjaStats({buffValue:key=>({strInt:0.2,soulMastery:0.5}[key]??0)},stats);
 const game={time:100,enemies:[{dead:false,ninjaBurnMark:{until:99},ninjaFrostMark:{until:99},ninjaConductionMarkUntil:99}],buffValue:()=>0,buffs:new Map()};for(const hook of r.hooks.tick)hook(game,0.1);
 const frost={ninjaFrostMark:{until:200,stacks:2}};const movement=mod.mochiNinjaMovementMultiplier({time:100},frost);
 const tint=mod.ninjaMarkVisualTint(frost,100);
 assert.throws(()=>mod.registerMochiNinjaSkills(r),/installed twice/);
 return {metadata:mod.ninjaReworkMetadata(),order:Object.keys(r.skills),descriptions,passives,constructors,branches:canonical(branches),targeting:r.targeting,tags:r.tags,referenceCooldowns:r.referenceCooldowns,castMetadata:r.castMetadata,upgrades:canonical(r.upgrades),translations:r.translations,hooks:{tick:r.hooks.tick.length,kill:r.hooks.kill.length,stats,movement,tint,expired:game.enemies}};
}
const a=register(base),b=register(head);assert.deepEqual(a,b);
console.log(JSON.stringify({result:'PASS',skills:a.metadata.skills.map(s=>s.id),pool:a.metadata.pool,passives:Object.keys(a.passives),talents:a.metadata.branches.map(b=>b.length),hooks:a.hooks},null,2));

async function thiefSnapshot(dirPath){
  const mod=await import(pathToFileURL(resolve(dirPath,dir,'content.js')));
  const {thiefContent:c}=mod;
  const translations={en:{Daño:"Damage",Celeridad:"Haste",Alcance:"Range"},'zh-TW':{Daño:"傷害",Celeridad:"急速",Alcance:"射程"}};
  const skills={},targeting={},tags={},referenceCooldowns={},upgrades={},deities={};
  for(const d of c.skills.filter(s=>s.registryMetadata==='source')){
    targeting[d.id]=mod.legacySkillType(d.classification);
    tags[d.id]=d.classification.tags;
    referenceCooldowns[d.id]=d.stats.referenceCooldown;
    upgrades[d.id]=d.upgrades;
    deities[d.id]=mod.createDeityEffects(d.deity,new Proxy({percent:String,formatModifier:String},{get(t,k){return t[k]??((...args)=>({text:()=>JSON.stringify([k,args]),mod:()=>{}}));}}));
  }
  const runtime=new Proxy({Skill:ctor,ProjectileSkill:ctor,BuffSkill:ctor,constant,relativeScale:(x,y)=>rank=>x*(1+y*(rank-1)),damageDivisor:1,getLanguage:()=>'en'},{get(t,k){return t[k]??(()=>{});}});
  const api=mod.createContentAPI({skills,translations,targeting,tags,referenceCooldowns,upgrades,deities,runtime,
    register:(id,name,icon,desc,create,maxLevel)=>{skills[id]={id,name,icon,desc,create,maxLevel};},
    registerPassive:(id,name,icon,maxLevel,desc,apply)=>{skills[id]={id,name,icon,maxLevel,desc,apply};}});
  const phases={};
  for(const phase of ['initial','attacks','buffs']){mod.registerThiefSkills(api,phase);phases[phase]=Object.keys(skills);}
  mod.registerThiefPassives(api);
  const passiveEffects={},descriptions={},constructors={};
  for(const s of Object.values(skills)){
    descriptions[s.id]=Array.from({length:s.maxLevel},(_,i)=>s.desc(i+1));
    if(s.apply){const stats={doubleChance:0,flee:0,speedMult:1,extraGemChance:0};s.apply(stats,3);passiveEffects[s.id]=stats;}
    if(s.create)constructors[s.id]=canonical(s.create(s.id));
  }
  let branches;
  const stats=new Proxy({}, {get:(_,k)=>v=>({kind:k,v})});
  const mk=(name,maxRank,desc=()=>name,extra={})=>({name,maxRank,desc,...extra});
  mod.registerThiefTalents({
    skills,translations,stats,register:(job,b)=>{assert.equal(job,'thief');branches=b;},
    stat:(n,i,e,r)=>mk(n,r,()=>n,{e,i}),compositeStat:(n,i,e,r)=>mk(n,r,()=>n,{e,i}),
    ...Object.fromEntries(['skillDamage','cooldown','count','range'].map(k=>[k,(n,id,v,r,u)=>mk(n,r,()=>n,{k,id,v,u})])),
    skillModifier:(n,i,id,mods,desc,r)=>mk(n,r,desc,{i,id,mods}),
    hitModifier:(n,id,hit,desc,r)=>mk(n,r,desc,{id,hit}),
    icon:(spec,icon)=>({...spec,icon}),learn:(id,spec)=>({...spec,start:id}),translate:String,formatTime:String
  });
  const talentDescriptions=branches.map(b=>b.talents.map(t=>Array.from({length:t.spec.maxRank},(_,i)=>t.spec.desc(i+1))));
  const pool=mod.createClassPool(c.class,skills);
  const classMetadata=mod.createClassMetadata(c.class,translations);
  return {phases,ids:Object.keys(skills),pool,classMetadata,passiveEffects,descriptions,constructors,branches:canonical(branches),talentDescriptions,targeting,tags,referenceCooldowns,upgrades:canonical(upgrades),deities:canonical(deities),translations};
}
const thiefBefore=await thiefSnapshot(baseDir),thiefAfter=await thiefSnapshot(headDir);
assert.deepEqual(thiefBefore,thiefAfter);
console.log('PASS: Thief registration phases, skills, pool, passive stats, talent tree, translations and constructor configuration.');
