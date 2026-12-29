import { NATIVE_BINDING_SYMBOLS } from "./bindings.js";
import { createTalentRuleSet } from "../rules/talents/index.js";
// Compatibility mappings for the existing native injection call sites.
import { thiefContent } from "../thief/index.js";
import { skillMetadata, skillConstants as thiefConstants } from "../thief/native-metadata.js";
import { createTalentTree as swordsmanTree, createPool as swordsmanPool, registerEndure as endure, registerSwordMastery as sword_mastery, registerAutoBerserk as auto_berserk, registerBash as bash, registerMagnum as magnum, registerHpRecovery as hp_recovery, registerProvoke as provoke, installEndureHook, installSwordsmanHooks } from "../swordsman/index.js";
import { createTalentTree as archerTree, createPool as archerPool, hasExtraVolley } from "../archer/index.js";
import { createTalentTree as acolyteTree, createPool as acolytePool, registerSignumCrucis as signum_crucis, installAcolyteHooks } from "../acolyte/index.js";
import { createTalentTree as merchantTree, createPool as merchantPool, vendingMastery } from "../merchant/index.js";
import { createPool as thiefPool } from "../thief/pool.js";
import { createTalentTree as knightTree, registerKnight, KNIGHT_SKILL_IDS } from "../knight/index.js";
import { createTalentTree as crusaderTree, registerCrusader, CRUSADER_SKILL_IDS } from "../crusader/index.js";

export { thiefContent };
export { classMetadata, createThiefIntegration, registerThiefTree } from "../thief/runtime.js";
export { installEndureHook, installSwordsmanHooks, installAcolyteHooks, hasExtraVolley, registerKnight };
export { basicAttackSpeed } from "../engine/basic-attack.js";
export { doubleAttackMasteryBuff, doubleAttackMasteryChance, consumeDoubleAttackMastery } from "../thief/mechanics/double_attack_mastery.js";

export const trees=Object.freeze({
  "swordsman": swordsmanTree,
  "archer": archerTree,
  "acolyte": acolyteTree,
  "merchant": merchantTree,
  "knight": knightTree
});
export const pools=Object.freeze({
  "swordsman": swordsmanPool,
  "archer": archerPool,
  "acolyte": acolytePool,
  "merchant": merchantPool,
  "thief": thiefPool
});
export const legacySkills=Object.freeze({
  "endure": endure,
  "bash": bash,
  "magnum": magnum,
  "hp_recovery": hp_recovery,
  "provoke": provoke,
  "sword_mastery": sword_mastery,
  "auto_berserk": auto_berserk,
  "signum_crucis": signum_crucis
});

export const hasTree=id=>Object.hasOwn(trees,id);
// Custom skills carry their own numbers and skip the native per-skill damage tuning.
export const isCustomSkill=id=>Object.hasOwn(thiefContent.skillsById,id)||KNIGHT_SKILL_IDS.includes(id);

// Native metadata table prefixes come from the same binding map as native reads.
// Keep ordered object keys and lazy builder functions; do not execute builders here.
export const metadata = Object.freeze(Object.fromEntries(
  Object.entries(skillMetadata).map(([key, build]) => {
    const [field, id] = key.split(".");
    const symbol = NATIVE_BINDING_SYMBOLS[field];
    if (!symbol) throw Error("Unknown metadata binding: " + field);
    return [symbol + "." + id, build];
  })
));

// Reverse-injection constants from the pinned native bundle. Job modules use semantic names.
export const constants = Object.freeze({
  "h7": thiefConstants.envenomPoisonBonus,
  "p7": thiefConstants.envenomPoisonMaxStacks,
  "ry": thiefConstants.sandstormDuration,
  "g7": thiefConstants.sandstormBlindDuration,
  "yk": thiefConstants.sandstormSlowDuration,
  "Fk": thiefConstants.stoneRicochetCount,
  "Bk": thiefConstants.stoneRicochetDamage,
  "oM": thiefConstants.hidingSmokeRadius,
  "jk": thiefConstants.hidingSmokeBlindDuration,
  "jh": thiefConstants.criticalSplash,
  "NK": vendingMastery
});

// The obfuscated names survive ONLY at the native compatibility boundary.
export function createTalentRules(native) {
  const rules = createTalentRuleSet(native);
  return {
    install: rules.install,
    o5: rules.meetsTalentRow,
    KK: rules.canAllocateTalent,
    IQ: rules.restoreTalentPoints,
    HQ: rules.validateTalentPoints,
    ultimateLockReason: rules.ultimateLockReason,
    ultimateConflictGroups: rules.ultimateConflictGroups
  };
}
