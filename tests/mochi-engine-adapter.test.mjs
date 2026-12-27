import {test} from "node:test";
import assert from "node:assert/strict";
import {NATIVE_BINDING_SYMBOLS, createEngineBindings} from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/bindings.js";
import {createNinjaSkillContext,createNinjaTalentContext} from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/adapter.js";
import * as bridge from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/bridge.js";
import * as ninja from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/runtime.js";

function nativeFixture() {
  let ready = false, reads=0;
  const values = Object.fromEntries(Object.values(NATIVE_BINDING_SYMBOLS).map(symbol => [symbol, (...args) => ({symbol,args})]));
  values.sa = {lang:"en"};
  values.he = {play(...args){assert.equal(this,values.he);return args;}};
  const raw = {};
  for(const symbol of Object.keys(values))Object.defineProperty(raw,symbol,{get(){reads++;if(!ready)throw new Error("early native read: "+symbol);return values[symbol];}});
  return {raw,values,ready(){ready=true;},reads:()=>reads};
}
function legacySkillContext(v) {
  const {rt,DE,PT,AT,ET,aT,CT,Kf,Ye,Ct,ha,sa,fe,Pt,Qa,_o,Rd,J8,Yw,Be,Gt,kt,Ao,ba,F,oe,um,Ur,Ft,Ea,Mt,ie,he,Mi,E1}=v;
  return {skills:rt,translations:DE,targeting:PT,referenceCooldowns:AT,tags:ET,deities:aT,upgrades:CT,castMetadata:Kf,register:Ye,registerPassive:Ct,hooks:ha,language:()=>sa.lang,
  constructors:{Container:fe,Sprite:Pt},
  deity:{damage:Qa,area:_o,count:Rd,pierce:()=>J8,splash:Yw,percent:Be},
  engine:{ProjectileSkill:Gt,TargetedStrikeSkill:kt,AuraSkill:Ao,BuffSkill:ba,constant:F,relativeScale:oe,steppedCount:um,unitsPerMeter:v.Hs,tintedSpriteModel:Ur,hitEffect:Ft,sprite:Ea,followEffect:Mt,talentValue:ie,playSound:(...args)=>he.play(...args),ringBurstEffect:(x,y,r,color,duration)=>Mi(E1(x,y,r,color),duration)}
};
}
function legacyTalentContext(v) {
  const {DE,cr,P,se,st,la,Na,Zt,Ht,mf,ut,K,Vn,X,Mo,wn,Ga,Ze,an,Me,Ca,va,Dt,na,ca,Lt,Co}=v;
  return {translations:DE,register:cr,position:P,helpers:{standard:se,composite:st,skillDamage:la,cooldown:Na,range:Zt,count:Ht,pierce:mf,hitModifier:ut,icon:K,stat:se,combo:Vn,damage:X,projectileSpeed:Mo,chest:wn,area:Ga,haste:Ze,castHaste:an,criticalChance:Me,criticalDamage:Ca,movementSpeed:va,bossUndeadDamage:Dt,damageReduction:na,flee:ca,doubleChance:Lt,formatNumber:Co}};
}

test("lazy initialization and fail-fast missing binding", () => {
  const f=nativeFixture();
  const native=createEngineBindings(f.raw);
  assert.equal(f.reads(),0);
  assert.equal(Object.keys(native).length,154);
  for(const key of ["summonCreature","registerJobSkill","skillDamage","skillHit","groundRing","persistentGroundRing","fallingBoltEffect","refreshLureTargets","groundBurst","healEffect"])
    assert.equal(typeof Object.getOwnPropertyDescriptor(native,key).get,"function");
  // These are constructed at the top of the original engine, before native
  // registry declarations. Neither constructor should dereference a binding.
  bridge.skillOverrides.createTalentRules(native);
  bridge.skillOverrides.createThiefIntegration(native);
  assert.equal(f.reads(),0);
  assert.throws(()=>createEngineBindings({}),/Missing lazy native binding/);
  f.ready();
  assert.equal(native.registerSkill,f.values.Ye);
});

test("Ninja registry contexts are identical to the original native call sites",()=>{
 const f=nativeFixture(); const native=createEngineBindings(f.raw);f.ready();
 const old=legacySkillContext(f.values), current=createNinjaSkillContext(native);
 const {language:oldLanguage,deity:{pierce:oldPierce,...oldDeity},engine:{playSound:oldPlay,ringBurstEffect:oldRing,...oldEngine},...oldRest}=old;
 const {language,deity:{pierce,...deity},engine:{playSound,ringBurstEffect,spawnProjectile,combatRandom,...engine},...rest}=current;
 assert.deepEqual(rest,oldRest);assert.deepEqual(deity,oldDeity);assert.deepEqual(engine,oldEngine);
 assert.equal(spawnProjectile,f.values.mochiSpawnProjectile);assert.equal(combatRandom,f.values.mochiCombatRandom);
 assert.equal(language(),oldLanguage());f.values.sa.lang="zh-TW";assert.equal(language(),"zh-TW");
 assert.equal(pierce(),oldPierce());assert.deepEqual(playSound("test",.5),oldPlay("test",.5));
 assert.deepEqual(ringBurstEffect(1,2,3,4,5),oldRing(1,2,3,4,5));
 assert.deepEqual(createNinjaTalentContext(native),legacyTalentContext(f.values));
 assert.deepEqual(bridge.ninjaSkillPool,ninja.ninjaSkillPool);
 assert.equal(bridge.applyMochiNinjaStats,ninja.applyMochiNinjaStats);
 assert.equal(bridge.mochiNinjaMovementMultiplier,ninja.mochiNinjaMovementMultiplier);
 assert.equal(bridge.ninjaMarkVisualTint,ninja.ninjaMarkVisualTint);
});
