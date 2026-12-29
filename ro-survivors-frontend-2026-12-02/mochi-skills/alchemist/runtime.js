import {filir} from "./skills/filir.js";
import {vanilmirth} from "./skills/vanilmirth.js";
import {amistr} from "./skills/amistr.js";
import {lif} from "./skills/lif.js";
import {makeCompanion} from "./mechanics/companion.js";

import {isPet} from "./loadout.js";
export {isPet};
const forms = [filir, vanilmirth, amistr, lif];
export const petId = sheet => isPet(sheet) ? sheet : vanilmirth.id;
export function registerPets(engine) {
  const label = "Choose an artificial lifeform. The talent path determines whether you choose one, two, or start with all four.";
  engine.translations["zh-TW"][label] = "選擇人工生命體。依天賦選擇一隻、兩隻，或開局取得全部四隻。";
  engine.translations["zh-TW"]["Call Homunculus"] = "人工生命體";
  engine.translations["zh-TW"]["Summoned skill"] = "召喚物";
  engine.translations["zh-TW"]["Artificial lifeform"] = "人工生命體";
  engine.skills.call_homunculus.desc = () => engine.translateDynamic(label);
  for (const form of forms) {
    const name = "Homunculus:" + form.name;
    engine.translations["zh-TW"][name] = "人工生命體:" + form.zhName;
    const description = form.description + " " + form.evolution.text;
    engine.translations["zh-TW"][description] = form.zhDescription + " " + form.evolution.zhText;
    // P4 preserves only ordinary stat deity bonuses; special abilities are P5.
    engine.translations["zh-TW"][form.evolution.text] = form.evolution.zhText;
    engine.deityEffects[form.id] = [form.id === "homun_lif"
      ? engine.deityHaste(.06) : engine.deityDamage(.15)];
    engine.registerJobSkill(form.id, name, "am_callhomun", {
      cd: form.cd, type: form.type, tags: [...form.tags.filter(tag => tag !== "physical" && tag !== "magic"), "hybrid", "summon", "homunculus"], effects: form.effects?.(engine)
    }, () => description, () => makeCompanion(engine, form), 6);
  }
}
export function restorePetIds(save) {
  if (!save.weapons?.some(weapon => weapon.id === "call_homunculus")) return save;
  const legacy = id => id === "call_homunculus" ? vanilmirth.id : id;
  return {...save, weapons: save.weapons.map(w => w.id === "call_homunculus" ? {...w, id: legacy(w.id)} : w),
    slots: save.slots.map(legacy)};
}
