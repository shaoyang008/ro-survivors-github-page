import { thiefContent } from "./index.js";
import { legacySkillType, createDeityEffects } from "../registry/skill-api.js";

export const skillMetadata=Object.freeze({
"targeting.envenom": native => legacySkillType(thiefContent.skillsById.envenom.classification),
"targeting.sand_attack": native => legacySkillType(thiefContent.skillsById.sand_attack.classification),
"targeting.throw_stone": native => legacySkillType(thiefContent.skillsById.throw_stone.classification),
"targeting.hiding": native => legacySkillType(thiefContent.skillsById.hiding.classification),
"referenceCooldowns.envenom": native => thiefContent.skillsById.envenom.stats.referenceCooldown,
"referenceCooldowns.sand_attack": native => thiefContent.skillsById.sand_attack.stats.referenceCooldown,
"referenceCooldowns.throw_stone": native => thiefContent.skillsById.throw_stone.stats.referenceCooldown,
"referenceCooldowns.hiding": native => thiefContent.skillsById.hiding.stats.referenceCooldown,
"skillTags.envenom": native => thiefContent.skillsById.envenom.classification.tags,
"skillTags.sand_attack": native => thiefContent.skillsById.sand_attack.classification.tags,
"skillTags.throw_stone": native => thiefContent.skillsById.throw_stone.classification.tags,
"skillTags.hiding": native => thiefContent.skillsById.hiding.classification.tags,
"skillUpgrades.envenom": native => thiefContent.skillsById.envenom.upgrades,
"skillUpgrades.sand_attack": native => thiefContent.skillsById.sand_attack.upgrades,
"skillUpgrades.throw_stone": native => thiefContent.skillsById.throw_stone.upgrades,
"skillUpgrades.hiding": native => thiefContent.skillsById.hiding.upgrades,
"deityEffects.envenom": native => createDeityEffects(thiefContent.skillsById.envenom.deity, { damage: native.deityDamage, percent: native.formatPercent }),
"deityEffects.sand_attack": native => createDeityEffects(thiefContent.skillsById.sand_attack.deity, { damage: native.deityDamage, area: native.deityArea }),
"deityEffects.throw_stone": native => createDeityEffects(thiefContent.skillsById.throw_stone.deity, { damage: native.deityDamage, percent: native.formatPercent }),
"deityEffects.hiding": native => createDeityEffects(thiefContent.skillsById.hiding.deity, { haste: native.deityHaste, duration: native.deityDuration, formatModifier: native.formatModifier })
});

export const skillConstants=Object.freeze({
"envenomPoisonBonus": native => ((t) => thiefContent.skillsById.envenom.deity.poisonBonusBase + thiefContent.skillsById.envenom.deity.poisonBonusPerLevel * (t - 1)),
"envenomPoisonMaxStacks": native => (thiefContent.skillsById.envenom.deity.poisonMaxStacks),
"sandstormDuration": native => (thiefContent.skillsById.sand_attack.deity.stormDuration),
"sandstormBlindDuration": native => (thiefContent.skillsById.sand_attack.deity.blindDuration),
"sandstormSlowDuration": native => (thiefContent.skillsById.sand_attack.deity.slowDuration),
"stoneRicochetCount": native => (thiefContent.skillsById.throw_stone.deity.ricochetCount),
"stoneRicochetDamage": native => (thiefContent.skillsById.throw_stone.deity.ricochetDamage),
"hidingSmokeRadius": native => (thiefContent.skillsById.hiding.deity.smokeRadius),
"hidingSmokeBlindDuration": native => (thiefContent.skillsById.hiding.deity.smokeBlindDuration),
"criticalSplash": native => (thiefContent.criticalSplash)
});
