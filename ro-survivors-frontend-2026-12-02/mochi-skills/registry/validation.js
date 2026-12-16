export function validateMetadata(definition, kind, {allowRankText=false}={}) {
  const { id: id2, name, description } = definition;
  if (definition.schemaVersion !== 1) throw new Error("Unsupported skill schema version");
  if (typeof id2 !== "string" || !/^[a-z][a-z0-9_]*$/.test(id2) || typeof definition.job !== "string" || !definition.job || typeof definition.icon !== "string" || !definition.icon || !Number.isInteger(definition.maxLevel) || definition.maxLevel < 1 || !name || typeof name.en !== "string" || !name.en || typeof name["zh-TW"] !== "string" || !name["zh-TW"] || !description || !["en", "zh-TW"].every((language) => {
    const value = description[language];
    return typeof value === "function" ? allowRankText : typeof value === "string" ? !!value : Array.isArray(value) && value.length > 0 && value.every((text) => typeof text === "string" && !!text);
  })) {
    throw new Error(`Invalid ${kind} metadata`);
  }
}
export function validateClass(definition) {
  const { id: id2, name, description, stats, progression, skillPool } = definition;
  if (definition.schemaVersion !== 1 || typeof id2 !== "string" || !/^[a-z][a-z0-9_]*$/.test(id2) || !name || typeof name.en !== "string" || !name.en || typeof name["zh-TW"] !== "string" || !name["zh-TW"] || !description || typeof description.en !== "string" || !description.en || typeof description["zh-TW"] !== "string" || !description["zh-TW"] || typeof definition.descriptionKey !== "string" || !definition.descriptionKey || !stats || !Number.isFinite(stats.health) || stats.health <= 0 || !Number.isFinite(stats.speed) || stats.speed <= 0 || !Number.isFinite(stats.armor) || !progression || typeof progression.startSkill !== "string" || !progression.startSkill || typeof progression.castAction !== "string" || !progression.castAction || typeof progression.tier !== "string" || !progression.tier || typeof progression.scaling !== "string" || !progression.scaling || !Array.isArray(skillPool) || !skillPool.length || skillPool.some((id3) => typeof id3 !== "string" || !/^[a-z][a-z0-9_]*$/.test(id3)) || new Set(skillPool).size !== skillPool.length || !skillPool.includes(progression.startSkill)) {
    throw new Error("Invalid class definition");
  }
}
