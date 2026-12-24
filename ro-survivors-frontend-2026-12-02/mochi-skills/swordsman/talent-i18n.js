import { swordsmanTalentLocales } from "./talent-locales.js";
import { knightText } from "../knight/i18n.js";

const branchDescriptions = [
  "Sword Mastery and berserk specialization.",
  "Bash and Magnum Break combat techniques.",
  "Health, armor, recovery and provoke."
];

const supplementalMessages = {
  en: { skillHaste: "{skill} Haste +{n}.", combat_haste: "Skill Haste +{n}.", basic_attack: "Basic attack damage +{n}%." },
  "zh-TW": { skillHaste: "{skill} 急速 +{n}。", combat_haste: "技能急速 +{n}。", basic_attack: "普攻傷害 +{n}%。" },
  es: { skillHaste: "Celeridad de {skill} +{n}.", combat_haste: "Celeridad de habilidades +{n}.", basic_attack: "Daño de ataque básico +{n}%." },
  "pt-BR": { skillHaste: "Aceleração de {skill} +{n}.", combat_haste: "Aceleração de habilidades +{n}.", basic_attack: "Dano de ataque básico +{n}%." },
  ja: { skillHaste: "{skill}のヘイスト +{n}。", combat_haste: "スキルヘイスト +{n}。", basic_attack: "通常攻撃ダメージ +{n}%。" }
};

function interpolate(text, values) {
  return text.replace(/\{(\w+)\}/g, (match, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : match);
}

export function translateSwordsmanMessage(language, key, values = {}) {
  const text = (swordsmanTalentLocales[language] ?? swordsmanTalentLocales.en).messages[key];
  if (text === undefined) throw new Error(`Unknown swordsman talent message: ${key}`);
  return interpolate(text, values);
}

export function translateSwordsmanSupplement(language, key, values) {
  const text = (supplementalMessages[language] ?? supplementalMessages.en)[key];
  if (text === undefined) throw new Error(`Unknown swordsman supplemental message: ${key}`);
  return interpolate(text, values);
}

// The native translate function has one Mochi text entry point; Knight keys pass through it.
export function swordsmanText(language, key) {
  const prefix = "mochi.swordsman.";
  if (!key.startsWith(prefix)) return knightText(language, key);
  const locale = swordsmanTalentLocales[language] ?? swordsmanTalentLocales.en;
  const [type, id] = key.slice(prefix.length).split(".");
  if (type === "talent") return locale.talentNamesByKey[id];
  if (type === "branch") return locale.branchNamesByIndex[id];
  if (type === "branchDesc") return locale.messages[branchDescriptions[Number(id)]];
  if (type === "skill") return locale.skillNamesById[id];
  return undefined;
}

export function swordsmanSkillNameKey(id, original) {
  return id !== "basic_attack" && Object.hasOwn(swordsmanTalentLocales.en.skillNamesById, id)
    ? `mochi.swordsman.skill.${id}`
    : original;
}
