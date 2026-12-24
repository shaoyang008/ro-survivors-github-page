import { knightKey, knightMessage } from "../i18n.js";

// Registers one Knight skill through the native registry tables. Existing native
// IDs are replaced in place so saved skill IDs keep working.
export function defineKnightSkill(native, { id, icon, type, tags, cooldown, deity, describe, create }) {
  native.referenceCooldowns[id] = cooldown;
  native.targeting[id] = type;
  native.skillTags[id] = tags;
  native.skillUpgrades[id] = [];
  delete native.castMetadata[id];
  native.deityEffects[id] = deity;
  native.registerSkill(id, knightKey("skill", id), icon, describe, create);
}

export const language = native => native.settings.lang;
export const message = (native, key, values) => knightMessage(language(native), key, values);
export const percent = value => Math.round(value * 1000) / 10;

export const deityText = (native, id, values) => ({
  text: rank => message(native, `deity.${id}`, values(Math.max(1, rank))),
  mod() {}
});
