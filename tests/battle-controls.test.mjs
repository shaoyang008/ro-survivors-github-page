import assert from "node:assert/strict";
import { test } from "node:test";
import { nextBattleSpeed, resolveBattleAutoChoice, canSimplifyBattleDrop, battleControlKeys, pickSkillDeity, wantsAutoDeity } from "../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js";

test("party speed and skip controls stay absent before coop initialization while auto choices remain available",()=>{
  assert.deepEqual(battleControlKeys({standaloneParty:{}}),["autoPick","autoChest","autoDeity"]);
  assert.deepEqual(battleControlKeys({}),["speed","compact","autoPick","autoChest","autoDeity"]);
  // A world boss run keeps its fixed speed: no speed button (practice keeps it).
  assert.deepEqual(battleControlKeys({script:{worldRun:true}}),["autoPick","autoChest","autoDeity"]);
  assert.deepEqual(battleControlKeys({script:{}}),["speed","compact","autoPick","autoChest","autoDeity"]);
});

test("direct duel drafting cannot bypass its counted choices with expedition auto controls",()=>{
 const game={standaloneParty:{room:{pvpRules:"duel"}},state:"levelup",autoPick:true,pendingLevelUps:1,hand:{level:[{id:"bash"}]}};
 assert.deepEqual(battleControlKeys(game),[]);
 assert.equal(resolveBattleAutoChoice(game,"autoPick",{closePicker:()=>assert.fail("Must retain the counted draft offer")}),false);
});

test("auto chest keeps replacement-only choices manual, even with a deity missing", () => {
  const game = {state:"levelup",autoChest:true,autoDeity:true,runItems:{slots:new Map([["artifact",{item:"old"}]])},
    hand:{chest:[{slot:"artifact",item:"replacement"}]},needsSkillDeity:()=>true,skillDeitySkills:()=>["bash"],
    chooseSkillDeity:()=>assert.fail("Must not settle the deity under an open chest")};
  const unexpected = () => assert.fail("Must not consume the offer");
  assert.equal(resolveBattleAutoChoice(game,"autoChest",{pickChest:unexpected,closePicker:unexpected}),false);
});

const deityGame = extra => {
  const game = {state:"levelup",hand:null,pendingLevelUps:0,focused:new Set(),
    weapons:[{id:"bash",rank:3},{id:"magnum",rank:5},{id:"provoke",rank:5}],
    needsSkillDeity:()=>!game.deity,skillDeitySkills:()=>["bash","magnum","provoke"],
    chooseSkillDeity:id=>{game.deity=id;game.state="playing";},...extra};
  return game;
};

test("auto deity goes to the most-upgraded skill, a marked one first among equals", () => {
  const game = deityGame();
  assert.equal(pickSkillDeity(game,["bash","magnum","provoke"],()=>0),"magnum");
  assert.equal(pickSkillDeity(game,["bash","magnum","provoke"],()=>0.99),"provoke");
  game.focused.add("provoke");
  assert.equal(pickSkillDeity(game,["bash","magnum","provoke"],()=>0),"provoke");
  game.focused=new Set(["bash"]);
  assert.equal(pickSkillDeity(game,["bash","magnum","provoke"],()=>0),"magnum");
  assert.equal(pickSkillDeity(game,[]),null);
});

test("the deity has its own auto switch: it settles the open picker or the pending slot", () => {
  let closed=0;
  const game = deityGame({autoDeity:true,focused:new Set(["magnum"])});
  assert.equal(wantsAutoDeity(game),true);
  assert.equal(resolveBattleAutoChoice(game,"autoDeity",{closePicker:()=>closed++}),true);
  assert.deepEqual([game.deity,game.state,closed],["magnum","playing",1]);
  const later = deityGame({autoDeity:true,state:"playing",focused:new Set(["provoke"])});
  assert.equal(resolveBattleAutoChoice(later,"autoDeity",{closePicker:()=>assert.fail("No picker open")}),true);
  assert.equal(later.deity,"provoke");
  for (const key of ["autoPick","autoChest"]) {
    const other = deityGame({[key]:true});
    assert.equal(wantsAutoDeity(other),false, `${key} must not pick the deity`);
    assert.equal(resolveBattleAutoChoice(other,key,{closePicker:()=>assert.fail()}),false);
    assert.equal(other.deity,undefined);
  }
  const off = deityGame({state:"playing"});
  assert.equal(resolveBattleAutoChoice(off,"autoDeity",{closePicker:()=>assert.fail()}),false);
  assert.equal(off.deity,undefined);
});

test("auto choice uses the latest hand and matching item refinements", () => {
  const choice={slot:"artifact",item:"current",refine:2};let closed=0,picked;
  const game={state:"levelup",autoChest:true,runItems:{slots:new Map([["artifact",{item:"current"}]])},
    hand:{chest:[{slot:"artifact",item:"replacement"},choice]},chooseChest:value=>picked=value};
  assert.equal(resolveBattleAutoChoice(game,"autoChest",{
    pickChest:(_game,choices)=>{assert.deepEqual(choices,[choice]);return choices[0]},closePicker:()=>closed++,
  }),true);
  assert.equal(picked,choice);assert.equal(closed,1);
});

test("drop simplification preserves roll decisions and unlock presentations", () => {
  for(const kind of ["gear","card","egg"]) {
    assert.equal(canSimplifyBattleDrop({kind}),true);
    assert.equal(canSimplifyBattleDrop({kind,roll:{}}),false);
    assert.equal(canSimplifyBattleDrop({kind,result:{}}),false);
  }
  for(const kind of ["dye","cosmetic"])assert.equal(canSimplifyBattleDrop({kind}),false);
  assert.deepEqual([1,2,3].map(nextBattleSpeed),[2,3,1]);
});
