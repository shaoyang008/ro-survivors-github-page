import { createUltimateRules } from "./ultimate.js";
import { createTalentProgression } from "./progression.js";
import { createTalentMigration } from "./migration.js";

export function createTalentRuleSet(native) {
  const ultimate = createUltimateRules(native);
  const progression = createTalentProgression(native, ultimate);
  const migration = createTalentMigration(native, progression, ultimate);
  return {
    install: ultimate.installUltimateRules,
    meetsTalentRow: progression.meetsTalentRow,
    canAllocateTalent: progression.canAllocateTalent,
    restoreTalentPoints: migration.restoreTalentPoints,
    validateTalentPoints: progression.validateTalentPoints,
    ultimateLockReason: ultimate.ultimateLockReason,
    ultimateConflictGroups: ultimate.ultimateConflictGroups
  };
}
