import { validateClass } from "./index.js";

function createClassMetadata(definition, translations3) {
  validateClass(definition);
  for (const language of ["en", "zh-TW"]) {
    if (!translations3?.[language]) throw new Error(`Unsupported language: ${language}`);
  }
  for (const language of ["en", "zh-TW"]) {
    translations3[language][definition.name.en] = definition.name[language];
    translations3[language][definition.descriptionKey] = definition.description[language];
  }
  return {
    id: definition.id,
    name: definition.name.en,
    desc: definition.descriptionKey,
    hp: definition.stats.health,
    speed: definition.stats.speed,
    armor: definition.stats.armor,
    start: definition.progression.startSkill,
    castAction: definition.progression.castAction,
    tier: definition.progression.tier,
    scaling: definition.progression.scaling
  };
}

export { createClassMetadata };
