import { CRUSADER_JOB } from "../config.js";
import { crusaderKey, crusaderMessage } from "../i18n.js";

export const percent = value => Math.round(value * 1000) / 10;
export const message = (native, key, values) => crusaderMessage(native.settings.lang, key, values);

// The individual skills and runtime hooks handle the special deity mechanics.
export const deityText = (native, id, values) => ({
  text: rank => message(native, `deity.${id}`, values(Math.max(1, rank))),
  mod() {}
});

export function defineCrusaderSkill(native, spec) {
  const { id, icon, type, tags, cooldown, deity, describe, create, castTime, cast } = spec;
  const maxLevel = native.skills[id]?.maxLevel ?? spec.maxLevel ?? 8;
  native.referenceCooldowns[id] = cooldown;
  native.targeting[id] = type;
  native.skillTags[id] = tags;
  native.skillUpgrades[id] = [];
  if (cast) native.castMetadata[id] = cast;
  else delete native.castMetadata[id];
  native.deityEffects[id] = deity;
  native.registerSkill(id, crusaderKey("skill", id), icon, describe, create, maxLevel);

  // Keep the native localized name, tag/element resolution and cooldown setup.
  const def = native.skills[id];
  Object.assign(def, { job: CRUSADER_JOB, cooldown, deity });
  if (cast) def.castTime = castTime;
  const createNative = def.create;
  def.create = (skillId = id) => {
    const skill = createNative(skillId);
    // Custom damage is already balanced in config.js. Native second-job
    // scaling and the generic area cast time would overwrite our values.
    if (type !== "buff") skill.dmgScale = 1;
    if (cast) skill.castTime = castTime;
    return skill;
  };
  return def;
}
