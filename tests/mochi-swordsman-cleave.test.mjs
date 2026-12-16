import test from 'node:test';
import assert from 'node:assert/strict';
import {createTalentTree} from '../ro-survivors-frontend-2026-12-02/mochi-skills/swordsman/talents.js';
import {migrateLegacyTalentId} from '../ro-survivors-frontend-2026-12-02/mochi-skills/rules/talents/legacy-moves.js';

function makeNative() {
  const calls = [];
  // Contract fixture: native helper returns the original basic cone modifier.
  // This does not simulate targeting or damage in the full engine.
  const native = new Proxy({
    basicAttackKey: 'basic',
    talentPosition: (row,col,key,spec,req,req2) => ({row,col,key,spec,req,req2}),
    basicAttackConeTalent(name,icon) {
      calls.push([name,icon]);
      return {name,icon,maxRank:1,mod:{skill:'basic',per:{cone:1}},desc:()=> 'cone'};
    },
    withIcon:(spec,icon)=>({...spec,icon}),
    withStartingSkill:(skill,spec)=>({...spec,start:{skill,level:1}}),
    withWeaponRestriction:(spec,weapons)=>({...spec,weapons}),
    bashConeSplashFactor:0.35
  }, {get(target,key) {
    if (key in target) return target[key];
    return (...args)=>({kind:key,args});
  }});
  return {native,calls};
}

test('restore only the native melee basic attack cone', () => {
  const {native,calls}=makeNative();
  const branches=createTalentTree(native);
  assert.deepEqual(branches.map(b=>b.talents.length),[24,13]);
  assert.deepEqual(calls,[['Tajos encadenados','lg_cannonspear']]);
  const nodes=branches[0].talents;
  const node=nodes.find(n=>n.key==='cleave');
  assert.deepEqual([node.row,node.col,node.req,node.req2],[1,3,undefined,undefined]);
  assert.equal(node.spec.maxRank,1);
  assert.deepEqual(node.spec.mod,{skill:'basic',per:{cone:1}});
  assert.equal(node.spec.weapons,undefined);
  assert.equal(node.spec.stat,undefined); // no unrelated Sword Dance effect
  assert.equal(node.spec.start,undefined);
  assert.deepEqual(nodes.find(n=>n.key==='bowling_bash').spec.args.slice(1),['bash',{reach:0.3,cone:0.35}]);
  for(const branch of branches){
    assert.equal(new Set(branch.talents.map(n=>n.key)).size,branch.talents.length);
    assert.equal(new Set(branch.talents.map(n=>[n.row,n.col].join(':'))).size,branch.talents.length);
    for(const n of branch.talents)for(const req of [n.req,n.req2].filter(Boolean)){
      assert.ok(branch.talents.some(p=>p.key===req&&p.row<n.row),n.key+' -> '+req);
    }
  }
  assert.deepEqual(nodes.filter(n=>n.key!=='cleave').map(n=>n.key),[
    'tempered','bash_dmg','brutality','relentless','deep_cut','charge','double_slash',
    'sword_mastery','fatal_blow','two_hand','magnum_dmg','frenzy','auto_berserk',
    'giant_slayer','magnum_cd','weapon_mastery','coup','warrior_reach','magnum_mark',
    'lethal','bloodthirst','magnum_inferno','bowling_bash'
  ]);
});

test('map old Furia cleave ID only when new node exists and old node does not',()=>{
  const old='swordsman.1.cleave', current='swordsman.0.cleave';
  const migrate=(id,talentNodes)=>migrateLegacyTalentId(id,{talentNodes});
  assert.equal(migrate(old,{[current]:{}}),current);
  assert.equal(migrate(old,{[old]:{},[current]:{}}),old);
  assert.equal(migrate(old,{}),old);
  assert.equal(migrate(current,{[current]:{}}),current);
  assert.equal(migrate('swordsman.1.relentless',{'swordsman.0.relentless':{}}),'swordsman.0.relentless');
});
