import {filir} from "./skills/filir.js";
import {vanilmirth} from "./skills/vanilmirth.js";
import {amistr} from "./skills/amistr.js";
import {lif} from "./skills/lif.js";
import {makeCompanion} from "./mechanics/companion.js";

const forms = [filir, vanilmirth, amistr, lif];
export const isPet = id => forms.some(form => form.id === id);
export const petId = sheet => isPet(sheet) ? sheet : vanilmirth.id;
export function registerPets(engine) {
  for (const form of forms) {
    const name = "Homunculus:" + form.name;
    engine.translations["zh-TW"][name] = "人工生命體:" + form.zhName;
    engine.translations["zh-TW"][form.description] = form.zhDescription;
    // Evolution is owned by the existing single-skill deity slot.
    engine.translations["zh-TW"][form.evolution.text] = form.evolution.zhText;
    // Filir's extra hit count itself supplies its deity damage scaling.
    const damage = form.evolution.deityDamage ?? .15;
    const growth = form.id === "homun_lif" ? [engine.deityHaste(.06)]
      : damage > 0 ? [engine.deityDamage(damage)] : [];
    engine.deityEffects[form.id] = [...growth, {text: () => form.evolution.text, mod() {}}];
    engine.registerJobSkill(form.id, name, "am_callhomun", {
      cd: form.cd, type: form.type, tags: [...form.tags.filter(tag => tag !== "physical" && tag !== "magic"), "hybrid"], effects: form.effects?.(engine)
    }, () => form.description, () => makeCompanion(engine, form), 6);
  }
}
export function restorePetIds(save) {
  if (!save.weapons?.some(weapon => weapon.id === "call_homunculus")) return save;
  const legacy = id => id === "call_homunculus" ? vanilmirth.id : id;
  return {...save, weapons: save.weapons.map(w => w.id === "call_homunculus" ? {...w, id: legacy(w.id)} : w),
    slots: save.slots.map(legacy)};
}
