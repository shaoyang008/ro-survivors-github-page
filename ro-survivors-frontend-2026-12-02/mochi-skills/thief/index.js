import { defineClassContent } from "../registry/index.js";
import { registerTalentBranches } from "../registry/talent-api.js";
import { thiefClass } from "./class.js";
import { skillPhases } from "./skills/index.js";
import { thiefPassives } from "./passives.js";
import { thiefBranches } from "./talents/index.js";
import { criticalSplash, doubleAttackMastery } from "./mechanics/config.js";

const thiefRegistry = defineClassContent({ class: thiefClass, skillPhases, passives: thiefPassives, talentBranches: thiefBranches });
var thiefContent = {
  id: thiefRegistry.id,
  class: thiefRegistry.class,
  skills: thiefRegistry.skills,
  skillsById: thiefRegistry.skillsById,
  passives: thiefRegistry.passives,
  talentBranches: thiefRegistry.talentBranches,
  criticalSplash,
  doubleAttackMastery
};
function registerThiefSkills(api, phase) {
  thiefRegistry.registerSkills(phase, definition => api.registerSkill(definition));
}
function registerThiefPassives(api) {
  thiefRegistry.registerPassives(definition => api.registerPassive(definition));
}
function registerThiefTalents(runtime) {
  Object.assign(runtime.translations["zh-TW"], {
    "Filo de ladrón": "刀刃",
    "Agilidad y sigilo": "敏捷潛行",
    "Envenom y ataques precisos: cada herida acerca a la derrota.": "施毒與精準攻擊：每次創傷都讓敵人更接近敗北。",
    "Movilidad, sigilo, arena y piedras: sobrevive y castiga a la horda.": "機動、隱匿、砂石：在生存之餘懲戒魔物群。"
  });
  Object.assign(runtime.translations.en, {
    "Filo de ladrón": "Blade",
    "Agilidad y sigilo": "Agility and Stealth",
    "Envenom y ataques precisos: cada herida acerca a la derrota.": "Envenom and precise attacks: every wound brings enemies closer to defeat.",
    "Movilidad, sigilo, arena y piedras: sobrevive y castiga a la horda.": "Mobility, stealth, sand, and stones: survive and punish the horde."
  });
  thiefRegistry.registerTalents((job, branches) => registerTalentBranches(job, branches, runtime));
}

export { thiefContent, registerThiefSkills, registerThiefPassives, registerThiefTalents };
