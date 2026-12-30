// Sole engine-facing entry point for Mochi skill registration and runtime hooks.
// Imported by the existing engine bundles; never imports an engine bundle itself.
import * as skillOverrides from "../overrides.js";
import {
  registerMochiNinjaSkills as registerNinjaSkills,
  registerMochiNinjaTalents as registerNinjaTalents,
  applyMochiNinjaStats as applyNinjaStats
} from "../ninja/runtime.js";
import { applyKnightStats } from "../knight/index.js";
import { createNinjaSkillContext, createNinjaTalentContext } from "./adapter.js";
export {
  registerMochiSpecialistWeapons,
  applyMochiSpecialistSolidAttributes
} from "../equipment/specialist-weapons.js";

export { skillOverrides };
export { createEngineBindings } from "./bindings.js";
export {
  ninjaSkillPool, ninjaMarkVisualTint, mochiNinjaMovementMultiplier
} from "../ninja/runtime.js";

// The native stat recalculation has one Mochi call site; every job hooks in here.
export function applyMochiNinjaStats(game, stats) {
  applyNinjaStats(game, stats);
  applyKnightStats(game, stats);
}

export function registerMochiNinjaSkills(native) {
  return registerNinjaSkills(createNinjaSkillContext(native));
}

export function registerMochiNinjaTalents(native) {
  return registerNinjaTalents(createNinjaTalentContext(native));
}

export {registerPets, isPet, petId, restorePetIds} from "../alchemist/runtime.js";
export {chooseHomunculusForm} from "../alchemist/selection.js";

export {receiveLeafVeil} from "../alchemist/mechanics/deities.js";
export {reviseBioethics} from "../alchemist/talents.js";
export {canChooseHomunculus,addHomunculusGroup,grantArmyAtStart,isSummon} from "../alchemist/loadout.js";
