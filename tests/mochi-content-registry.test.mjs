import test from 'node:test';
import assert from 'node:assert/strict';
import {defineClassContent} from '../ro-survivors-frontend-2026-12-02/mochi-skills/registry/index.js';
import {thiefContent} from '../ro-survivors-frontend-2026-12-02/mochi-skills/content.js';
import {ninjaClass} from '../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/class.js';
import {ninjaDefinitions} from '../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/index.js';
import {ninjaPassives} from '../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/passives.js';
import {ninjaBranches} from '../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/talents/index.js';

const input={class:ninjaClass,skillPhases:{initial:ninjaDefinitions},passives:ninjaPassives,talentBranches:ninjaBranches};
test('declarations accept native ordering and fractional Ninja columns',()=>{
  const registry=defineClassContent(input);
  const ids=[];
  registry.registerSkills('initial',d=>ids.push(d.id));
  assert.deepEqual(ids,ninjaDefinitions.map(d=>d.id));
  assert.equal(registry.class.skillPool.length,7);
  assert.ok(registry.skillsById.lightning_strike);
  assert.ok(!registry.class.skillPool.includes('lightning_strike'));
  assert.throws(()=>registry.registerSkills('absent',()=>{}),/Unknown skill phase/);
  assert.equal(thiefContent.skills.length,5);
  assert.equal(thiefContent.passives.length,3);
});
test('fails fast for duplicate IDs and bad pool references',()=>{
  assert.throws(()=>defineClassContent({...input,skillPhases:{initial:[...ninjaDefinitions,ninjaDefinitions[0]]}}),/duplicate skill ID/);
  assert.throws(()=>defineClassContent({...input,class:{...ninjaClass,skillPool:[...ninjaClass.skillPool,'missing']}}),/Unregistered pool skill/);
});
test('fails fast for bad talent links without invoking native code',()=>{
  const branches=ninjaBranches.map(b=>({...b,nodes:b.nodes.map(n=>({...n}))}));
  branches[0].nodes[0].prerequisites=['ninja.0.missing'];
  assert.throws(()=>defineClassContent({...input,talentBranches:branches}),/Invalid prerequisite/);
});
