import { CRUSADER_JOB } from "../config.js";
import { crusaderKey, crusaderMessage } from "../i18n.js";

export const percent = value => Math.round(value * 1000) / 10;
export const message = (native, key, values) => crusaderMessage(native.settings.lang, key, values);

export const deityText = (native, id, values) =>
  rank => message(native, `deity.${id}`, values(rank));

export function defineCrusaderSkill(native, spec) {
  const { id, icon, type, tags, cooldown, deity, describe, create, castTime, maxLevel = 8 } = spec;
  const prev = native.skills[id] ?? {};
  const def = {
    ...prev,
    id,
    kind: "weapon",
    maxLevel: prev.maxLevel ?? maxLevel,
    name: crusaderKey("skill", id),
    icon,
    type,
    tags,
    job: CRUSADER_JOB,
    cooldown,
    deity,
    desc: describe,
    create: (skillId = id) => {
      const instance = create(skillId);
      if (instance) {
        instance.type = type;
        instance.tags = tags;
        if (!instance.element) {
          instance.element = tags.includes("holy") ? "holy" : "neutral";
        }
        if (!instance.effects) instance.effects = [];
      }
      return instance;
    }
  };
  if (typeof castTime === "number" && castTime > 0) {
    def.castTime = castTime;
    if (native.castMetadata) {
      native.castMetadata[id] = ["area", "holy"];
    }
  } else if (native.castMetadata) {
    delete native.castMetadata[id];
  }
  native.skills[id] = def;
  return def;
}
