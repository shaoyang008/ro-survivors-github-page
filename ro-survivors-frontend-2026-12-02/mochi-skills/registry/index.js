// Shared content contract. Pure declarations, no engine imports or eager native reads.
import {validateClass,validateMetadata} from "./validation.js";
export {validateClass,validateMetadata};

export function defineClassContent({class:definition,skillPhases,passives,talentBranches}){
  validateClass(definition);
  const id=definition.id;
  const fail=message=>{throw Error(id+": "+message);};
  const phases=Object.fromEntries(Object.entries(skillPhases).map(([phase,items])=>{
    if(!Array.isArray(items)||!items.length)fail("Invalid skill phase "+phase);
    return [phase,Object.freeze([...items])];
  }));
  const skills=Object.values(phases).flat();
  const ids=new Set();
  for(const [kind,items] of [["skill",skills],["passive",passives]]){
    for(const item of items){
      validateMetadata(item,kind,{allowRankText:true});
      if(item.job!==id||ids.has(item.id))fail("Invalid or duplicate skill ID "+item.id);
      if(kind==="skill"&&typeof item.behavior!=="function")fail("Missing skill behavior "+item.id);
      if(kind==="passive"&&(item.classification?.type!=="passive"||!Array.isArray(item.effects)||!item.effects.length||item.effects.some(e=>e.type!=="stat"||typeof e.stat!=="string"||!Number.isFinite(e.perRank))))fail("Invalid passive "+item.id);
      ids.add(item.id);
    }
  }
  const skillsById=Object.fromEntries(skills.map(item=>[item.id,item]));
  for(const skill of definition.skillPool)if(!Object.hasOwn(skillsById,skill))fail("Unregistered pool skill "+skill);
  const branchIds=new Set(),nodeIds=new Set();
  for(const [index,branch] of talentBranches.entries()){
    if(branch.job!==id||branch.index!==index||!branch.id||branchIds.has(branch.id)||!Array.isArray(branch.nodes)||!branch.nodes.length)fail("Invalid talent branch "+index);
    branchIds.add(branch.id);
    const positions=new Set();
    for(const node of branch.nodes){
      const {row,col}=node.position??{};
      const pos=row+"."+col;
      if(!node.id?.startsWith(id+"."+index+".")||nodeIds.has(node.id)||!Number.isInteger(row)||row<0||!Number.isFinite(col)||col<0||positions.has(pos)||!Number.isInteger(node.maxRank)||node.maxRank<1||!Array.isArray(node.prerequisites)||!node.effect)fail("Invalid talent "+node.id);
      nodeIds.add(node.id);positions.add(pos);
    }
    for(const node of branch.nodes)for(const req of node.prerequisites){
      if(!branch.nodes.some(other=>other.id===req&&other.position.row<node.position.row))fail("Invalid prerequisite "+node.id+" -> "+req);
    }
  }
  return {
    id,class:definition,skills,skillsById,passives,talentBranches,
    registerSkills(phase,compile){
      if(!Object.hasOwn(phases,phase))fail("Unknown skill phase "+phase);
      for(const item of phases[phase])compile(item);
    },
    registerPassives(compile){for(const item of passives)compile(item);},
    registerTalents(compile){return compile(id,talentBranches);}
  };
}

// Native argument order is deliberately centralized; adapters still own source-backed
// vs authored metadata and translations, and the native initialization schedule.
export function registerActive(register,definition,name,describe,create){
  return register(definition.id,name,definition.icon,describe,create,definition.maxLevel);
}
export function registerPassive(register,definition,name,describe){
  const effects=definition.effects;
  return register(definition.id,name,definition.icon,definition.maxLevel,describe,(stats,rank)=>{
    for(const effect of effects)stats[effect.stat]+=effect.perRank*rank;
  });
}

function createClassPool(definition, skills2) {
  validateClass(definition);
  for (const id2 of definition.skillPool) {
    if (typeof skills2[id2]?.create !== "function") throw new Error(`Unknown class-pool skill: ${id2}`);
  }
  return [...definition.skillPool];
}
export {createClassPool};
