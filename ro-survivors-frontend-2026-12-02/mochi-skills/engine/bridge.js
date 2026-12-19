// Sole engine-facing entry point for Mochi skill registration and runtime hooks.
// Imported by the existing engine bundles; never imports an engine bundle itself.
import * as skillOverrides from "../overrides.js";
import {
  registerMochiNinjaSkills as registerNinjaSkills,
  registerMochiNinjaTalents as registerNinjaTalents
} from "../ninja/runtime.js";
import { createNinjaSkillContext, createNinjaTalentContext } from "./adapter.js";
export {
  registerMochiSpecialistWeapons,
  applyMochiSpecialistSolidAttributes
} from "../equipment/specialist-weapons.js";

export { skillOverrides };
export { createEngineBindings } from "./bindings.js";
export {
  ninjaSkillPool, ninjaMarkVisualTint, applyMochiNinjaStats, mochiNinjaMovementMultiplier
} from "../ninja/runtime.js";

export function registerMochiNinjaSkills(native) {
  return registerNinjaSkills(createNinjaSkillContext(native));
}

export function registerMochiNinjaTalents(native) {
  return registerNinjaTalents(createNinjaTalentContext(native));
}
