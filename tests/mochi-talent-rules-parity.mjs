// Compare the native-facing rules against the pinned Phase 3 implementation.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [baseDir,headDir]=process.argv.slice(2);
assert.ok(baseDir&&headDir,'Usage: node parity.mjs BASE_DIR HEAD_DIR');
const root='ro-survivors-frontend-2026-12-02/mochi-skills';
const load=dir=>import(pathToFileURL(resolve(dir,root,'overrides.js')));
const [before,after]=await Promise.all([baseDir,headDir].map(load));
const ultimateIds=[
  "swordsman.0.bowling_bash","swordsman.1.last_breath","mage.0.meteor","mage.1.eternal_winter",
  "mage.2.soul_ward","mage.2.lord_of_storms","archer.0.strafe_storm","archer.1.siege_rain",
  "acolyte.0.divine_judgement","acolyte.1.blessing_mastery","acolyte.2.fountain",
  ...before.thiefContent.talentBranches.flatMap(b=>b.nodes.filter(n=>n.ultimate).map(n=>n.id)),
  "merchant.0.vending","merchant.1.cart_termination","taekwon.0.typhoon","taekwon.1.celestial",
  "taekwon.2.soul_link","ninja.0.blaze_shuriken","ninja.1.ninjutsu_secret_art","ninja.2.kunai_storm",
  "gunslinger.0.full_buster","gunslinger.1.last_stand","gunslinger.2.hammer_of_god"
];
const migrationPairs = [["archer.2.field", "archer.1.field"], ["archer.2.siege_stance", "archer.1.siege_stance"], ["archer.2.camouflage", "archer.1.camouflage"], ["archer.2.shower_dmg", "archer.1.shower_dmg"], ["archer.2.shower_volley", "archer.1.shower_volley"], ["archer.2.mark_prey", "archer.1.mark_prey"], ["archer.2.repel_dmg", "archer.1.repel_dmg"], ["archer.2.repel_cd", "archer.1.repel_cd"], ["archer.2.repel_wide", "archer.1.repel_wide"], ["archer.2.arrow_crafting", "archer.1.arrow_crafting"], ["archer.2.siege_rain", "archer.1.siege_rain"], ["archer.2.improve_concentration", "archer.0.improve_concentration"], ["archer.1.haste", "archer.0.haste"], ["archer.1.flow", "archer.0.flow"], ["archer.1.improve_concentration", "archer.0.improve_concentration"], ["acolyte.0.angelus", "acolyte.2.angelus"], ["acolyte.0.heal_dmg", "acolyte.2.heal_dmg"], ["acolyte.0.aqua_dmg", "acolyte.2.aqua_dmg"], ["acolyte.0.divine_protection", "acolyte.2.divine_protection"], ["acolyte.0.heal_area", "acolyte.2.heal_area"], ["acolyte.0.heal_cd", "acolyte.2.heal_cd"], ["acolyte.0.aqua_area", "acolyte.2.aqua_area"], ["acolyte.0.meditatio", "acolyte.2.meditatio"], ["acolyte.0.grace_dmg", "acolyte.2.grace_dmg"], ["acolyte.0.aqua_heal", "acolyte.2.aqua_heal"], ["acolyte.0.assumptio", "acolyte.2.assumptio"], ["acolyte.0.aqua_slow", "acolyte.2.aqua_slow"], ["acolyte.0.mana_recharge", "acolyte.2.mana_recharge"], ["acolyte.0.basilica", "acolyte.2.basilica"], ["acolyte.0.fountain", "acolyte.2.fountain"], ["acolyte.0.bless_dur", "acolyte.1.bless_dur"], ["acolyte.0.bless_haste", "acolyte.1.bless_haste"], ["acolyte.0.ruwach_dmg", "acolyte.1.ruwach_dmg"], ["acolyte.0.ruwach_count", "acolyte.1.ruwach_count"], ["acolyte.0.ruwach_cd", "acolyte.1.ruwach_cd"], ["acolyte.1.demon_bane", "acolyte.0.demon_bane"], ["acolyte.1.holy_dmg", "acolyte.0.holy_dmg"], ["acolyte.1.crucis_dmg", "acolyte.0.crucis_dmg"], ["acolyte.1.holy_cd", "acolyte.0.holy_cd"], ["acolyte.1.crucis_area", "acolyte.0.crucis_area"], ["acolyte.1.lex_divina", "acolyte.0.lex_divina"], ["acolyte.1.holy_count", "acolyte.0.holy_count"], ["acolyte.1.purify", "acolyte.0.purify"], ["acolyte.1.condemn", "acolyte.0.condemn"], ["acolyte.1.faith", "acolyte.0.faith"], ["acolyte.1.lex_aeterna", "acolyte.0.lex_aeterna"], ["acolyte.1.crucis_dur", "acolyte.0.crucis_dur"], ["acolyte.1.judgement", "acolyte.0.judgement"], ["acolyte.1.divine_judgement", "acolyte.0.divine_judgement"], ["acolyte.1.bless_dur", "acolyte.1.bless_dur"], ["acolyte.1.bless_haste", "acolyte.1.bless_haste"], ["acolyte.1.decagi_area", "acolyte.1.decagi_area"], ["acolyte.1.sin", "acolyte.1.sin"], ["acolyte.1.zeal", "acolyte.1.zeal"], ["acolyte.1.suffragium", "acolyte.1.suffragium"], ["acolyte.2.ruwach_dmg", "acolyte.1.ruwach_dmg"], ["acolyte.2.ruwach_count", "acolyte.1.ruwach_count"], ["acolyte.2.ruwach_cd", "acolyte.1.ruwach_cd"], ["acolyte.2.mace_mastery", "acolyte.1.mace_mastery"], ["acolyte.2.bless_proc", "acolyte.1.bless_proc"], ["acolyte.2.increase_agi", "acolyte.1.increase_agi"], ["acolyte.2.holy_sweep", "acolyte.1.holy_sweep"], ["acolyte.2.faith_power", "acolyte.1.faith_power"], ["thief.1.double_attack", "thief.0.double_attack"], ["thief.1.thief_eye", "thief.0.thief_eye"], ["thief.1.dagger", "thief.0.dagger"], ["thief.1.quick_hands", "thief.0.quick_hands"], ["thief.1.crit_blow", "thief.0.crit_blow"], ["thief.2.improve_dodge", "thief.1.improve_dodge"], ["thief.2.stealth", "thief.1.stealth"], ["thief.2.hiding_cd", "thief.1.hiding_cd"], ["thief.2.breath", "thief.1.breath"], ["thief.2.hiding_dur", "thief.1.hiding_dur"], ["thief.2.backslide", "thief.1.backslide"], ["thief.2.tough", "thief.1.tough"], ["thief.2.opportunist", "thief.1.opportunist"], ["thief.2.instinct", "thief.1.instinct"], ["thief.2.ambush", "thief.1.ambush"], ["merchant.2.strength", "merchant.0.strength"], ["merchant.2.mammo_dmg", "merchant.0.mammo_dmg"], ["merchant.2.uproar_cd", "merchant.0.uproar_cd"], ["merchant.2.weapon_research", "merchant.0.weapon_research"], ["merchant.2.mammo_cd", "merchant.0.mammo_cd"], ["merchant.2.uproar_dur", "merchant.0.uproar_dur"], ["merchant.2.aim", "merchant.0.aim"], ["merchant.2.overthrust", "merchant.0.overthrust"], ["merchant.2.hammerfall", "merchant.0.hammerfall"], ["merchant.2.crit_hit", "merchant.0.crit_hit"], ["swordsman.1.brutality", "swordsman.0.brutality"], ["swordsman.1.charge", "swordsman.0.charge"], ["swordsman.1.double_slash", "swordsman.0.double_slash"], ["swordsman.1.frenzy", "swordsman.0.frenzy"], ["swordsman.1.auto_berserk", "swordsman.0.auto_berserk"], ["swordsman.1.bloodthirst", "swordsman.0.bloodthirst"], ["swordsman.1.relentless", "swordsman.0.relentless"], ["swordsman.2.hard_skin", "swordsman.1.hard_skin"], ["swordsman.2.stance", "swordsman.1.stance"], ["swordsman.2.endure_cd", "swordsman.1.endure_cd"], ["swordsman.2.recovery", "swordsman.1.recovery"], ["swordsman.2.provoke_area", "swordsman.1.provoke_area"], ["swordsman.2.endure_heal", "swordsman.1.endure_heal"], ["swordsman.2.moving_recovery", "swordsman.1.moving_recovery"], ["swordsman.2.guard_up", "swordsman.1.guard_up"], ["swordsman.2.taunt", "swordsman.1.taunt"], ["swordsman.2.presence", "swordsman.1.presence"], ["swordsman.2.immovable", "swordsman.1.immovable"], ["swordsman.2.wall", "swordsman.1.wall"], ["swordsman.2.last_breath", "swordsman.1.last_breath"]];
function nativeFixture(){
  const talentNodes={},translations={en:{},'zh-TW':{}},ranks={},lineages={knight:['swordsman','knight'],lord_knight:['swordsman','knight','lord_knight']};
  const add=(id,extra={})=>{const [job,branch]=id.split('.');return talentNodes[id]={id,job,branch:Number(branch),row:0,maxRank:5,advanced:false,...extra};};
  const total=points=>Object.values(points).reduce((a,b)=>a+b,0);
  const native={talentNodes,translations,
    getClassDefinition:job=>({rank:ranks[job]}),
    getJobLineage:job=>lineages[job]??[job],
    talentRowRequirement:(job,branch,row)=>row===0?0:row*2,
    branchSpentPoints:(job,branch,points)=>Object.entries(points).filter(([id])=>talentNodes[id]?.job===job&&talentNodes[id]?.branch===branch).reduce((s,[,r])=>s+r,0),
    pointsAtOrAboveTalentRow:(node,points)=>Object.entries(points).filter(([id])=>talentNodes[id]?.job===node.job&&talentNodes[id]?.branch===node.branch&&talentNodes[id].row>=node.row).reduce((s,[,r])=>s+r,0),
    isTalentRouteAllowed:(node,route)=>!node.route||route===node.route,
    meetsTalentPath:(node,points)=>!node.path||(points[node.path]??0)>0,
    meetsTalentPrerequisites:(node,points)=>!node.req||(points[node.req]??0)>=2,
    availableTalentPoints:(job,level,points)=>level-total(points)};
  return {native,add,ranks};
}
function snapshot(mod){
  // Factories may construct declarations but cannot touch native getters at initialization.
  assert.doesNotThrow(()=>mod.createTalentRules(new Proxy({}, {get(){throw Error('eager engine read')}})));
  const {native,add,ranks}=nativeFixture();
  const rules=mod.createTalentRules(native);
  assert.deepEqual(Object.keys(rules),['install','o5','KK','IQ','HQ','ultimateLockReason','ultimateConflictGroups']);
  for(const id of ultimateIds)add(id,{maxRank:1,row:6});
  // The native job progression rank determines the stage, not the talent's class name.
  ranks.ninja=2;ranks.gunslinger=3;
  rules.install();
  assert.equal(native.talentNodes['ninja.0.blaze_shuriken'].exclusiveGroup,'job-stage-2');
  assert.equal(native.talentNodes['gunslinger.0.full_buster'].exclusiveGroup,'job-stage-2');
  assert.equal(native.talentNodes['swordsman.0.bowling_bash'].exclusiveGroup,'job-stage-1');
  assert.equal(native.talentNodes['swordsman.0.bowling_bash'].ultimatePointRequirement,30);
  const installed=structuredClone(native.talentNodes);
  const translations=structuredClone(native.translations);
  const root=add('swordsman.0.start',{maxRank:4});
  const second=add('swordsman.0.second',{row:1,req:root.id});
  const route=add('swordsman.0.route',{row:1,route:'left',path:root.id});
  const advanced=add('knight.0.advanced',{row:9,advanced:true});
  const ult=native.talentNodes['swordsman.0.bowling_bash'];
  const existing=native.talentNodes['swordsman.1.last_breath'];
  const knight=add('knight.0.ultimate',{maxRank:1,row:6,isUltimate:true,exclusiveGroup:'job-stage-2',ultimatePointRequirement:30});
  const lord=add('lord_knight.0.ultimate',{maxRank:1,row:6,isUltimate:true,exclusiveGroup:'job-stage-2',ultimatePointRequirement:30});
  const sameStage={[ult.id]:1,[existing.id]:1};
  const crossStage={[ult.id]:1,[knight.id]:1};
  const related={[knight.id]:1,[lord.id]:1};
  const unrelated={[ult.id]:1,'mage.0.meteor':1};
  const conflictCases=[sameStage,crossStage,related,unrelated,{},null].map(p=>[rules.ultimateConflictGroups(p),rules.ultimateConflictGroups(p,'lord_knight')]);
  assert.deepEqual(conflictCases[1][0],[]);
  assert.equal(conflictCases[0][0].length,1);
  assert.equal(conflictCases[2][0].length,1);
  assert.deepEqual(conflictCases[3][0],[]);
  const locks=[rules.ultimateLockReason(ult,{[existing.id]:1}),rules.ultimateLockReason(knight,{[ult.id]:1}),rules.ultimateLockReason(lord,{[knight.id]:1}),rules.ultimateLockReason(root,{})];
  assert.equal(locks[0].code,'ultimate-selected');assert.equal(locks[1],null);
  const rows=[rules.o5(root,{}),rules.o5(second,{}),rules.o5(second,{[root.id]:2}),rules.o5(advanced,{})];
  assert.deepEqual(rows,[true,false,true,true]);
  const allocation=[];
  for(const n of [root,second,route,advanced,ult])for(const level of [0,2,20,100])for(const p of [{},{[root.id]:1},{[root.id]:2},{[root.id]:4},sameStage])for(const r of [undefined,'left','right']){
    allocation.push(rules.KK(n,'lord_knight',level,p,r));
  }
  const restored=rules.IQ([[second.id,7],[root.id,4],[route.id,1],['missing',4],[advanced.id,1],[root.id,0]],'lord_knight',9,'left');
  const invalidSave=rules.IQ([[root.id,-1],[root.id,1.5],[root.id,2],[route.id,1]],'swordsman',2,'wrong');
  const conflicts=rules.IQ([[ult.id,9],[existing.id,1]],'swordsman',0);
  const descriptor=Object.getOwnPropertyDescriptor(conflicts,'ultimateConflicts');
  assert.deepEqual({...conflicts},sameStage);
  assert.equal(descriptor.enumerable,false);assert.equal(descriptor.configurable,true);
  assert.equal(typeof descriptor.get,'function');
  assert.equal(rules.HQ(conflicts),false);
  const conflictsBefore=structuredClone(conflicts.ultimateConflicts);
  delete conflicts[existing.id];
  assert.deepEqual(conflicts.ultimateConflicts,[]);
  const validation=[rules.HQ(restored),rules.HQ(invalidSave),rules.HQ({[second.id]:1}),rules.HQ({missing:1}),rules.HQ({})];

  // All historical pairs: target exists, both exist, destination missing.
  // Isolated fixtures also verify the original first-match behavior.
  const mappings=[];
  for(const [oldId,newId] of migrationPairs){
    const results=[];
    for(const scenario of ['target','both','missing']){
      const f=nativeFixture();
      if(scenario!=='missing')f.add(newId);
      if(scenario==='both')f.add(oldId);
      const r=mod.createTalentRules(f.native);
      results.push(r.IQ([[oldId,1]],oldId.split('.')[0],100));
    }
    mappings.push(results);
  }
  const errors=[];
  for(const [rank,maxRank] of [[4,1],[1,2]]){
    const f=nativeFixture();f.ranks.swordsman=rank;f.add(ult.id,{maxRank});
    try{mod.createTalentRules(f.native).install();errors.push(null);}catch(e){errors.push([e.name,e.message]);}
  }
  assert.ok(errors.every(Boolean));
  return {installed,translations,conflictCases,locks,rows,allocation,restored,invalidSave,conflictsBefore,validation,mappings,errors};
}
const a=snapshot(before),b=snapshot(after);
assert.deepEqual(a,b);
console.log('PASS: ultimate installation, lineage conflicts, allocation/validation, conflict retention and live non-enumerable save metadata.');
console.log('PASS: '+migrationPairs.length+' legacy ID pairs x 3 destination scenarios; 300 allocation cases; error and lazy-init parity.');
