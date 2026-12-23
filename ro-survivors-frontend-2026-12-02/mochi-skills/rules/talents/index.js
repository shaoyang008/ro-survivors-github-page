import { createUltimateRules } from "./ultimate.js";
import { createTalentProgression } from "./progression.js";
import { createTalentMigration } from "./migration.js";

const firstStageJobs = new Set([
  "swordsman", "mage", "archer", "thief", "acolyte",
  "merchant", "taekwon", "ninja", "gunslinger"
]);
const talentSkills = {
  "swordsman.1.endure_cd": "endure",
  "swordsman.1.last_breath": "endure",
  "swordsman.0.sword_advance": "sword_mastery",
  "swordsman.0.sword_mastery_ramp": "sword_mastery",
  "swordsman.0.berserk_advance": "auto_berserk",
  "swordsman.0.adversity": "auto_berserk",
  "swordsman.1.bash_dmg": "bash",
  "swordsman.1.bash_mastery": "bash",
  "swordsman.1.magnum_dmg": "magnum",
  "swordsman.1.inferno_magnum": "magnum",
  "swordsman.2.endure_duration": "endure",
  "swordsman.2.endure_mastery": "endure",
  "swordsman.2.hp_recovery_reinforce": "hp_recovery",
  "swordsman.2.survival_instinct": "hp_recovery",
  "swordsman.2.war_cry": "provoke",
  "mage.0.firebolt_count": "firebolt",
  "mage.0.combustion": "firebolt",
  "mage.0.eternal_fire": "firebolt",
  "mage.0.pyromaniac": "firebolt",
  "mage.0.firestorm": "thunderstorm",
  "mage.1.freeze": "coldbolt",
  "mage.1.shatter": "coldbolt",
  "mage.1.ice_rain": "coldbolt",
  "mage.1.slow": "coldbolt",
  "archer.0.ds_ramp": "double_strafe",
  "archer.1.siege_rain": "arrow_shower",
  "thief.0.double_attack_mastery": "double_attack_active",
  "thief.1.hiding_mastery": "hiding",
  "acolyte.0.purify": "holy_light",
  "acolyte.0.divine_judgement": "holy_light",
  "acolyte.1.bless_proc": "blessing",
  "acolyte.1.bless_haste": "blessing",
  "acolyte.1.blessing_mastery": "blessing",
  "acolyte.2.grace_dmg": "heal",
  "acolyte.2.aqua_heal": "aqua_benedicta",
  "acolyte.2.basilica": "heal",
  "merchant.0.vend_double": "vending"
};

function installSkillTalentIcons(native) {
  for (const node of Object.values(native.talentNodes)) {
    if (!firstStageJobs.has(node.job)) continue;
    const skillId = talentSkills[node.id] ?? node.start?.skill ?? node.mod?.skill;
    if (!skillId || skillId === "basic" || skillId.startsWith("elem:")) continue;
    const skill = native.skills[skillId];
    if (!skill?.icon) throw new Error(`Missing talent skill icon: ${node.id} -> ${skillId}`);
    node.icon = skill.icon;
  }
}

export function createTalentRuleSet(native) {
  const ultimate = createUltimateRules(native);
  const progression = createTalentProgression(native, ultimate);
  const migration = createTalentMigration(native, progression, ultimate);
  return {
    install() {
      ultimate.installUltimateRules();
      installSkillTalentIcons(native);
    },
    meetsTalentRow: progression.meetsTalentRow,
    canAllocateTalent: progression.canAllocateTalent,
    restoreTalentPoints: migration.restoreTalentPoints,
    validateTalentPoints: progression.validateTalentPoints,
    ultimateLockReason: ultimate.ultimateLockReason,
    ultimateConflictGroups: ultimate.ultimateConflictGroups
  };
}
