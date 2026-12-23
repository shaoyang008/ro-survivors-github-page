import { registerSwordMastery } from "./sword_mastery.js";
import { registerAutoBerserk } from "./auto_berserk.js";
import { registerEndure } from "./endure.js";

export const SWORDSMAN_SKILL_IDS = Object.freeze([
  "sword_mastery",
  "auto_berserk",
  "bash",
  "magnum",
  "endure",
  "hp_recovery",
  "provoke"
]);

export { registerSwordMastery, registerAutoBerserk, registerEndure };
export { registerBash } from "./bash.js";
export { registerMagnum } from "./magnum.js";
export { registerHpRecovery } from "./hp_recovery.js";
export { registerProvoke } from "./provoke.js";

export function registerSwordsmanSkills(native) {
  registerSwordMastery(native);
  registerAutoBerserk(native);
  registerEndure(native);
}
