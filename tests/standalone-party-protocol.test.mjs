import test from "node:test";
import assert from "node:assert/strict";
import {validatePartyProfile,validatePartyTrip,validateBattleData,PARTY_DEFAULT_TRIP,PARTY_STAGES,PARTY_PACES} from "../ro-survivors-frontend-2026-12-02/standalone-party-protocol.js";

test("prototype accepts archived jobs and normal Prontera while rejecting malformed profile primitives",()=>{
  for(const job of ["swordsman","mage","acolyte","knight","soul_linker"])assert.ok(validatePartyProfile({name:"測試",look:{job,gender:"m",equip:{}}}));
  for(const job of ["unknown_job","../../evil",{},null,7])assert.equal(validatePartyProfile({name:"測試",look:{job,gender:"m"}}),null);
  assert.equal(validatePartyProfile({name:"測試",look:{job:"mage",gender:"m",promotion:{toString:null}}}),null);
  assert.equal(validatePartyProfile({name:"<img src=x>",look:{job:"mage",gender:"m"}}),null);
  assert.ok(validatePartyTrip(PARTY_DEFAULT_TRIP));
  assert.equal(validatePartyTrip({...PARTY_DEFAULT_TRIP,stage:"endless"}),null);
  assert.equal(validatePartyTrip({...PARTY_DEFAULT_TRIP,diff:{...PARTY_DEFAULT_TRIP.diff,count:100}}),null);
});

test("party trips accept original co-op stages and Pyramid with party difficulty ceilings only",()=>{
  for(const stage of PARTY_STAGES)assert.equal(validatePartyTrip({stage,diff:PARTY_DEFAULT_TRIP.diff})?.stage,stage);
  assert.ok(PARTY_STAGES.includes("pyramid"));
  assert.ok(PARTY_STAGES.includes("orc_village"));
  assert.ok(PARTY_STAGES.includes("labyrinth"));
  for(const stage of ["sunken_story","endless","__proto__",7])assert.equal(validatePartyTrip({...PARTY_DEFAULT_TRIP,stage}),null);
  const hard={count:3,damage:1.5,hp:2,speed:1.5,events:2,bank:1,pick:1.5,pace:3,bossUp:1,totem:1,extra:"ignored"};
  assert.deepEqual(validatePartyTrip({stage:"goblin_throne",diff:hard}),{stage:"goblin_throne",diff:{count:3,damage:1.5,hp:2,speed:1.5,events:2,bank:1,bossUp:1,totem:1,pick:1.5,pace:1}});
  // Challenge checks belong to tier-3 stages and never apply in easy mode.
  assert.deepEqual(Object.keys(validatePartyTrip({stage:"sewer",diff:hard}).diff).filter(key=>["bossUp","totem"].includes(key)),[]);
  assert.equal(validatePartyTrip({stage:"geffen",diff:{...hard,easy:1}}).diff.bossUp,undefined);
  assert.equal(validatePartyTrip({stage:"pyramid",diff:hard}).diff.bossUp,1);
  assert.equal(validatePartyTrip({stage:"orc_village",diff:hard}).diff.bossUp,1);
  assert.equal(validatePartyTrip({stage:"labyrinth",diff:hard}).diff.bossUp,1);
  for(const patch of [{count:3.5},{damage:1.75},{hp:0.5},{speed:"1"},{events:NaN},{bossUp:2},{easy:true}])
    assert.equal(validatePartyTrip({stage:"geffen",diff:{...PARTY_DEFAULT_TRIP.diff,...patch}}),null);
  assert.equal(validatePartyTrip({stage:"sewer",diff:{...PARTY_DEFAULT_TRIP.diff,count:1.2000000000000002}}).diff.count,1.2);
});

test("the leader's battle speed is shared by the party, except on tier-3 challenge stages",()=>{
  for(const pace of PARTY_PACES)assert.equal(validatePartyTrip({stage:"sewer",diff:{...PARTY_DEFAULT_TRIP.diff,pace}}).diff.pace,pace);
  const {pace,...withoutPace}=PARTY_DEFAULT_TRIP.diff;
  assert.equal(validatePartyTrip({stage:"sewer",diff:withoutPace}).diff.pace,1);
  for(const stage of ["geffen","goblin_camp","goblin_throne","pyramid","orc_village","labyrinth"])assert.equal(validatePartyTrip({stage,diff:{...PARTY_DEFAULT_TRIP.diff,pace:3}}).diff.pace,1);
  for(const bad of [0,4,1.5,"2",null,NaN])assert.equal(validatePartyTrip({stage:"sewer",diff:{...PARTY_DEFAULT_TRIP.diff,pace:bad}}),null);
});

test("battle envelopes reject nested malformed tuples and unsafe numeric values",()=>{
  const sample={k:"mobs",n:[],u:[],d:[],g:[],pn:[],pg:[],e:[1,0,5,0,0,0,0]};
  assert.equal(validateBattleData(sample),true);
  for(const patch of [{n:[1]},{u:[null]},{d:[{}]},{pn:[{}]},{pg:[[]]},{e:[Infinity]}])assert.equal(validateBattleData({...sample,...patch}),false);
  assert.equal(validateBattleData({k:"me",x:Infinity,y:0,f:0,hp:1,mhp:1}),false);
  assert.equal(validateBattleData({k:"hits",h:[[1,NaN]]}),false);
  assert.equal(validateBattleData(JSON.parse('{"k":"help","x":1,"y":1,"h":{"src":"blessing","__proto__":{}}}')),false);
});
