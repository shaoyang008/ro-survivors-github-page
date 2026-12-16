import { thiefContent } from "./index.js";
import { legacySkillType, createDeityEffects } from "../registry/skill-api.js";

export const metadata=Object.freeze({
"PT.envenom": native => legacySkillType(thiefContent.skillsById.envenom.classification),
"PT.sand_attack": native => legacySkillType(thiefContent.skillsById.sand_attack.classification),
"PT.throw_stone": native => legacySkillType(thiefContent.skillsById.throw_stone.classification),
"PT.hiding": native => legacySkillType(thiefContent.skillsById.hiding.classification),
"AT.envenom": native => thiefContent.skillsById.envenom.stats.referenceCooldown,
"AT.sand_attack": native => thiefContent.skillsById.sand_attack.stats.referenceCooldown,
"AT.throw_stone": native => thiefContent.skillsById.throw_stone.stats.referenceCooldown,
"AT.hiding": native => thiefContent.skillsById.hiding.stats.referenceCooldown,
"ET.envenom": native => thiefContent.skillsById.envenom.classification.tags,
"ET.sand_attack": native => thiefContent.skillsById.sand_attack.classification.tags,
"ET.throw_stone": native => thiefContent.skillsById.throw_stone.classification.tags,
"ET.hiding": native => thiefContent.skillsById.hiding.classification.tags,
"CT.envenom": native => thiefContent.skillsById.envenom.upgrades,
"CT.sand_attack": native => thiefContent.skillsById.sand_attack.upgrades,
"CT.throw_stone": native => thiefContent.skillsById.throw_stone.upgrades,
"CT.hiding": native => thiefContent.skillsById.hiding.upgrades,
"aT.envenom": native => createDeityEffects(thiefContent.skillsById.envenom.deity, { damage: native.deityDamage, percent: native.formatPercent }),
"aT.sand_attack": native => createDeityEffects(thiefContent.skillsById.sand_attack.deity, { damage: native.deityDamage, area: native.deityArea }),
"aT.throw_stone": native => createDeityEffects(thiefContent.skillsById.throw_stone.deity, { damage: native.deityDamage, percent: native.formatPercent }),
"aT.hiding": native => createDeityEffects(thiefContent.skillsById.hiding.deity, { haste: native.deityHaste, duration: native.deityDuration, formatModifier: native.formatModifier })
});

export const constants=Object.freeze({
"h7": native => ((t) => thiefContent.skillsById.envenom.deity.poisonBonusBase + thiefContent.skillsById.envenom.deity.poisonBonusPerLevel * (t - 1)),
"p7": native => (thiefContent.skillsById.envenom.deity.poisonMaxStacks),
"ry": native => (thiefContent.skillsById.sand_attack.deity.stormDuration),
"g7": native => (thiefContent.skillsById.sand_attack.deity.blindDuration),
"yk": native => (thiefContent.skillsById.sand_attack.deity.slowDuration),
"Fk": native => (thiefContent.skillsById.throw_stone.deity.ricochetCount),
"Bk": native => (thiefContent.skillsById.throw_stone.deity.ricochetDamage),
"oM": native => (thiefContent.skillsById.hiding.deity.smokeRadius),
"jk": native => (thiefContent.skillsById.hiding.deity.smokeBlindDuration),
"jh": native => (thiefContent.criticalSplash)
});
