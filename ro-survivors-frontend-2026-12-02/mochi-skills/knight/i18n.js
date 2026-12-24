import { KNIGHT_LANGUAGES, branches, messages, paths, skillNames, talentNames } from "./locales.js";

const prefix = "mochi.knight.";
const index = language => {
  const position = KNIGHT_LANGUAGES.indexOf(language);
  return position < 0 ? 0 : position;
};
const pick = (row, language) => row?.[index(language)];

// Resolves the static keys used for names. Returns undefined for foreign keys.
export function knightText(language, key) {
  if (typeof key !== "string" || !key.startsWith(prefix)) return undefined;
  const rest = key.slice(prefix.length), split = rest.indexOf(".");
  const type = rest.slice(0, split), id = rest.slice(split + 1);
  if (type === "skill") return pick(skillNames[id], language);
  if (type === "talent") return pick(talentNames[id], language);
  if (type === "branch") return pick(branches[id]?.name, language);
  if (type === "branchDesc") return pick(branches[id]?.desc, language);
  if (type === "path") return pick(paths[id]?.name, language);
  if (type === "pathDesc") return pick(paths[id]?.desc, language);
  return undefined;
}

export const knightKey = (type, id) => `${prefix}${type}.${id}`;

export function knightMessage(language, key, values = {}) {
  const text = pick(messages[key], language);
  if (text === undefined) throw new Error(`Unknown knight message: ${key}`);
  return text.replace(/\{(\w+)\}/g, (match, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : match);
}
