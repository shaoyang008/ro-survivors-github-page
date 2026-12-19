// MOCHI_NINJA_REWORK_V1 — native integration facade.
import {createSharedFxRuntime,canUseSharedFxAssets} from "./fx.js";
import {ninjaClass} from "./class.js";
import {CHUNIN_JOB} from "./progression.js";
import {ninjaPassives} from "./passives.js";
import {ninjaDefinitions} from "./skills/index.js";
import {hazeSlasherDeityConfig,installNinjaHazeMistRuntimeHooks} from "./skills/haze_slasher.js";
import {installShadowSlashVisual} from "./skills/shadow_slash.js";
import {installTatamiHooks,installTatamiWardVisual} from "./skills/flip_tatami.js";
import {installSoulMasteryRuntimeHook,installNinjaBladeRuntimeHooks} from "./skills/soul.js";
import {installKunaiRuntimeHooks} from "./skills/kunai.js";
import {preloadNinjaProjectileFx} from "./projectile-fx.js";
import {ninjaBranches} from "./talents/index.js";
import {installNinjaMarkRuntimeHooks,ninjaMarkVisualTint} from "./mechanics/elemental-marks.js";

import {defineClassContent,registerActive,registerPassive} from "../registry/index.js";

const content=defineClassContent({class:ninjaClass,skillPhases:{initial:ninjaDefinitions},passives:ninjaPassives,talentBranches:ninjaBranches});
export const ninjaSkillPool=Object.freeze([...content.class.skillPool]);
const fxByGame=new WeakMap();
const ninjaHooks={statModifiers:[],enemyMovementModifiers:[]};
let installed=false;
function localized(value,lang,...args){
  const v=value?.[lang]??value?.en;
  return typeof v==="function"?v(...args):v;
}
function addText(translations,key,value){
  for(const lang of ["en","zh-TW"]){
    const text=localized(value,lang);
    if(typeof text!=="string")throw Error("Missing ninja text "+key+" / "+lang);
    translations[lang][key]=text;
  }
  return key;
}
function rankText(translations,key,value,rank){
  const k=key+"."+rank;
  for(const lang of ["en","zh-TW"]){
    translations[lang][k]=localized(value,lang,rank);
  }
  return k;
}
export function registerMochiNinjaSkills(r){
  if(installed)throw Error("Ninja registry installed twice");
  installed=true;
  let basicAttackConeVisual;
  const engine={...r.engine,basicAttackConeVisual(...args){
    if(!basicAttackConeVisual){
      const create=r.skills.brandish_spear?.create;
      if(typeof create!=="function")throw Error("Missing native cone visual skill: brandish_spear");
      basicAttackConeVisual=create().cfg?.cone?.fx;
      if(typeof basicAttackConeVisual!=="function")throw Error("Missing native cone visual: brandish_spear");
    }
    return basicAttackConeVisual(...args);
  },sharedFxAvailable:()=>typeof document!=="undefined"&&canUseSharedFxAssets(),sharedFx(game){
    let fx=fxByGame.get(game);
    if(!fx){fx=createSharedFxRuntime(game,r.constructors);fxByGame.set(game,fx);}
    return fx;
  }};
  content.registerSkills("initial",def=>{
    const {id,classification,stats,upgrades,deity,registryMetadata}=def;
    if(r.skills[id])throw Error("Ninja skill already registered: "+id);
    r.targeting[id]=classification.registryType;
    r.tags[id]=[...classification.tags];
    r.referenceCooldowns[id]=stats.cooldown;
    if(registryMetadata.cast)r.castMetadata[id]=[...registryMetadata.cast];else delete r.castMetadata[id];
    r.upgrades[id]=upgrades.map(card=>({...card,label:card.name?addText(r.translations,`content.skill.${id}.card.${card.key}`,card.name):card.label}));
    const effects=deity.effects(r.deity,deity);
    if(deity.texts){
      if(effects.length!==deity.texts.length)throw Error("Ninja deity text count: "+id);
      for(let i=0;i<effects.length;i++){
        const text=deity.texts[i];
        if(text!=="legacy")effects[i]={...effects[i],text:rank=>localized(text,r.language(),rank)};
      }
    }
    r.deities[id]=effects;
    const authored=def.localization?.mode==="authored";
    const name=addText(r.translations,authored?`content.skill.${id}.name`:def.legacyName,def.name);
    registerActive((...args)=>r.register(...args),def,name,rank=>authored?localized(def.description,r.language(),rank):def.description.legacy(rank),skillId=>def.behavior(skillId,engine,def));
    if(authored){
      // Match the source authored-text behavior without loading its global registry.
      Object.defineProperty(r.skills[id],"name",{configurable:true,enumerable:true,get:()=>localized(def.name,r.language())});
      r.skills[id].desc=rank=>localized(def.description,r.language(),rank);
    }
  });
  content.registerPassives(def=>{
    const name=addText(r.translations,def.name.en,def.name);
    addText(r.translations,def.descriptionKey,def.description);
    registerPassive((...args)=>r.registerPassive(...args),def,name,def.legacyDescription);
  });
  r.translations.en["Requiere {talent} en rango {r} ({n}/{r})."]="Requires {talent} at rank {r} ({n}/{r}).";
  r.translations["zh-TW"]["Requiere {talent} en rango {r} ({n}/{r})."]="需要 {talent} 達到等級 {r}（{n}/{r}）。";
  // Reuse native tick, kill and damage-multiplier arrays; stat and movement
  // modifiers remain local to the Ninja adapter.
  ninjaHooks.tick=r.hooks.tick;ninjaHooks.kill=r.hooks.kill;
  ninjaHooks.damageMult=r.hooks.damageMult;
  installNinjaMarkRuntimeHooks(ninjaHooks,{talentValue:engine.talentValue,skillTags:r.tags});
  installSoulMasteryRuntimeHook(ninjaHooks);
  installNinjaBladeRuntimeHooks(r.hooks,r.tags,engine,r.constructors);
  installTatamiHooks(r.hooks,engine);
  installNinjaHazeMistRuntimeHooks(ninjaHooks,hazeSlasherDeityConfig,r.tags);
  installKunaiRuntimeHooks({hit:r.hooks.hit,enemyMovementModifiers:ninjaHooks.enemyMovementModifiers},engine);
  r.hooks.start.push(game=>preloadNinjaProjectileFx(game,engine));
  installShadowSlashVisual(engine);
  installTatamiWardVisual(engine);
}
export function applyMochiNinjaStats(game,stats){for(const cb of ninjaHooks.statModifiers)cb(game,stats);}
export function mochiNinjaMovementMultiplier(game,enemy){
  let mult=1;for(const cb of ninjaHooks.enemyMovementModifiers)mult*=cb(game,enemy);return mult;
}
export {ninjaMarkVisualTint};
export function registerMochiNinjaTalents(r){
  content.registerTalents((job,definitions)=>{
    const branches=definitions.map(branch=>{
      const authored=branch.localization?.mode==="authored";
      const name=authored?addText(r.translations,`content.talent_branch.ninja.${branch.id}.name`,branch.name):branch.nameKey;
      const desc=authored?addText(r.translations,`content.talent_branch.ninja.${branch.id}.description`,branch.description):branch.descriptionKey;
      const talents=branch.nodes.map(node=>{
        const authored=node.localization?.mode==="authored";
        const nameKey=authored?addText(r.translations,`content.talent.${node.id}.name`,node.name):node.nameKey;
        const spec=node.effect.create(r.helpers,{...node,nameKey});
        if(spec.name!==nameKey||spec.maxRank!==node.maxRank||typeof spec.desc!=="function")throw Error("Invalid ninja talent "+node.id);
        spec.icon=node.icon;
        if(authored)spec.desc=rank=>rankText(r.translations,`content.talent.${node.id}.description`,node.description,Math.max(1,rank));
        if(node.prerequisiteRanks)spec.reqRanks={...node.prerequisiteRanks};
        if(node.prerequisiteRoute)spec.reqRoute=node.prerequisiteRoute;
        if(node.ultimate)Object.assign(spec,{isUltimate:true,exclusiveGroup:node.ultimate.exclusiveGroup,ultimatePointRequirement:node.ultimate.requiredBranchPoints});
        const [req,req2]=node.prerequisites.map(id=>id.split(".").pop());
        return r.position(node.position.row,node.position.col,node.id.split(".").pop(),spec,req,req2);
      });
      return {name,desc,icon:branch.icon,talents};
    });
    r.register(job,branches);
    r.register(CHUNIN_JOB,branches.map(({name,desc,icon})=>({name,desc,icon,talents:[]})));
  });
}
// Test/debug metadata only. Copies prevent mutation of installed definitions.
export function ninjaReworkMetadata(){return {
  skills:ninjaDefinitions.map(d=>({id:d.id,maxLevel:d.maxLevel,stats:d.stats,tags:d.classification.tags})),
  branches:ninjaBranches.map(b=>b.nodes.map(n=>({id:n.id,maxRank:n.maxRank,position:n.position,requires:n.prerequisiteRanks}))),
  pool:[...ninjaSkillPool]
};}
