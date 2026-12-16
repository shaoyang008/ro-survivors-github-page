import { doubleAttackMastery } from "../mechanics/config.js";

var names = {
  toxicology: ["Toxicology", "毒物學"],
  poison: ["Concentrated Poison", "濃縮毒素"],
  double_attack: ["Double Attack damage", "二刀連擊強化"],
  envenom_dmg: ["Toxic Blade", "劇毒之刃"],
  thief_eye: ["Thief's Eye", "盜賊之眼"],
  envenom_cd: ["Quick Stabs", "快速刺擊"],
  dagger: ["Blade Mastery", "刀刃精通"],
  fumes: ["Toxic Fumes", "毒性煙霧"],
  edp: ["Poison Duration", "毒素持續"],
  fan: ["Spread of Daggers", "短劍散射"],
  double_attack_haste: ["Quick Combo", "快速連擊"],
  quick_hands: ["Quick Hands", "快手"],
  double_attack_crit: ["Precise Combo", "精準連擊"],
  potent: ["Potent Poisons", "強效毒素"],
  double_attack_hits: ["Continuous Slash", "連續斬擊"],
  crit_blow: ["True Edge", "真實之刃"],
  poison_react: ["Toxic Reaction", "毒性反應"],
  double_attack_finisher: ["Stacking Blades", "疊刃"],
  venom_mix: ["Combined Venoms", "混合毒素"],
  poison_crit: ["Critical Venom", "致命毒素"],
  venom_splasher: ["Poison Mastery", "施毒精通"],
  double_attack_mastery: ["Double Attack Mastery", "二刀連擊精通"]
};
var node = (key, row, col, nameKey, icon, maxRank, effect, prerequisite, ultimate2) => ({
  id: `thief.0.${key}`,
  position: { row, col },
  nameKey,
  name: { en: names[key][0], "zh-TW": names[key][1] },
  icon,
  maxRank,
  effect,
  prerequisites: prerequisite ? [`thief.0.${prerequisite}`] : [],
  ...ultimate2 ? { ultimate: ultimate2 } : {}
});
var stat = (name, perRank) => ({ type: "stat", stat: name, perRank });
var skillDamage = (skill6, perRank) => ({ type: "skillDamage", skill: skill6, perRank });
var cooldown = (skill6, perRank) => ({ type: "cooldown", skill: skill6, perRank });
var hit = (skill6, modifier, perRank, description) => ({ type: "hitModifier", skill: skill6, modifier, perRank, description });
var ultimate = { requiredBranchPoints: 30, exclusiveGroup: "job-stage-1" };
var bladeBranch = {
  id: "blade",
  job: "thief",
  index: 0,
  nameKey: "Filo de ladrón",
  icon: "tf_poison",
  descriptionKey: "Envenom y ataques precisos: cada herida acerca a la derrota.",
  nodes: [
    node("toxicology", 0, 0, "Toxicología", "asc_cdp", 5, stat("poisonDamage", 0.04)),
    node(
      "poison",
      0,
      1,
      "Veneno concentrado",
      "as_enchantpoison",
      5,
      hit("envenom", "poisonMult", 0.05, (rank, effect) => `El veneno de Envenom hace un +${effect.perRank * 100 * Math.max(1, rank)}% de daño.`)
    ),
    node("double_attack", 0, 2, "Double Attack damage", "tf_double", 5, skillDamage("double_attack_active", 0.06)),
    node("envenom_dmg", 0, 3, "Hoja tóxica", "tf_poison", 3, stat("poisonSlow", 0.02)),
    node("thief_eye", 1, 0, "Ojo de ladrón", "tf_miss", 5, stat("criticalChance", 0.01)),
    node("envenom_cd", 1, 1, "Puñaladas rápidas", "as_right", 3, cooldown("envenom", 0.05)),
    node("dagger", 1, 2, "Maestría con la hoja", "tf_double", 5, {
      type: "custom",
      damagePerRank: 0.04,
      basicScalingPerRank: 0.05,
      weapons: ["단검", "카타르"],
      create(runtime, talent) {
        const spec = runtime.icon(runtime.skillDamage(talent.nameKey, "basic", this.damagePerRank, talent.maxRank), talent.icon);
        const { basicScalingPerRank, weapons: weapons2 } = this;
        return {
          ...spec,
          gearStat: { weapons: weapons2, stat: (stats, rank) => {
            stats.basicExpBonus += basicScalingPerRank * rank;
          } },
          desc: (rank) => `${spec.desc(rank)} ${runtime.translate(`Con daga o katar, tu ataque básico escala un ${Math.round(basicScalingPerRank / 0.5 * 100 * Math.max(1, rank))}% mejor con el ATK.`)}`
        };
      }
    }),
    node("fumes", 1, 3, "Vapores tóxicos", "as_venomdust", 5, stat("area", 0.02)),
    node("edp", 2, 0, "Duración del veneno", "tf_poison", 5, stat("poisonDuration", 1)),
    node(
      "fan",
      2,
      1,
      "Puñales en abanico",
      "as_grimtooth",
      1,
      { type: "count", skill: "envenom", perRank: 1, unit: "objetivo" },
      "envenom_cd"
    ),
    node("double_attack_haste", 2, 2, "Quick Combo", "tf_double", 3, {
      type: "skillModifier",
      skill: "double_attack_active",
      modifiers: { cd: 0.06 },
      description: (rank, effect) => `Double Attack: +${effect.modifiers.cd * 100 * rank} haste.`
    }, "double_attack"),
    node("quick_hands", 2, 3, "Manos rápidas", "tf_double", 5, cooldown("basic", 0.02)),
    node(
      "double_attack_crit",
      3,
      1,
      "Precise Combo",
      "tf_double",
      3,
      hit("double_attack_active", "critBonus", 0.03, (rank, effect) => `Double Attack: +${effect.perRank * 100 * rank}% critical chance.`),
      "double_attack"
    ),
    node("venom_mix", 3, 0, "Combined Venoms", "tf_poison", 1, {
      type: "custom",
      create(runtime, talent) {
        const description = 'Poisons from different skills deal damage simultaneously.';
        runtime.translations.en[description] = description;
        runtime.translations["zh-TW"][description] = '不同技能來源的毒素可同時造成傷害。';
        return {name: talent.nameKey, icon: talent.icon, maxRank: talent.maxRank,
          stat: (stats) => { stats.poisonStack += 1; },
          desc: () => runtime.translate(description)};
      }
    }),
    node("potent", 3, 3, "Venenos potentes", "gc_venompressure", 3, stat("poisonFast", 0.1)),
    node(
      "double_attack_hits",
      4,
      1,
      "Continuous Slash",
      "tf_double",
      1,
      hit("double_attack_active", "doubleAttackHits", 1, (rank, effect) => `Double Attack: +${effect.perRank * rank} base hit.`),
      "double_attack_haste"
    ),
    node("crit_blow", 5, 0, "Filo certero", "tf_double", 2, stat("criticalDamage", 0.1)),
    node("poison_react", 5, 1, "Reacción tóxica", "as_poisonreact", 3, stat("poisonVulnerability", 0.01)),
    node(
      "double_attack_finisher",
      5,
      2,
      "Stacking Blades",
      "tf_double",
      2,
      hit(
        "double_attack_active",
        "doubleAttackStacking",
        0.05,
        (rank, effect) => `Double Attack: +${effect.perRank * 100 * rank}% damage per previous successful hit.`
      ),
      "double_attack_crit"
    ),
    node("poison_crit", 6, 0, "Critical Venom", "tf_poison", 1, {
      type: "custom",
      create(runtime, talent) {
        const description = 'Each poison damage pulse can critically hit using your critical chance and critical damage.';
        runtime.translations.en[description] = description;
        runtime.translations["zh-TW"][description] = '每次毒素傷害結算皆可依自身爆擊率與爆擊傷害獨立爆擊。';
        return {name: talent.nameKey, icon: talent.icon, maxRank: talent.maxRank,
          stat: (stats) => { stats.ext.poisonCrit = 1; },
          desc: () => runtime.translate(description)};
      }
    }),
    { ...node("venom_splasher", 6, 1, "Maestría venenosa", "tf_poison", 1, {
      type: "custom",
      create(runtime, talent) {
        return {
          name: talent.nameKey,
          icon: talent.icon,
          maxRank: talent.maxRank,
          stat: (stats) => {
            stats.poisonSpread += 1;
          },
          desc: () => runtime.translate("Cuando muere un enemigo, el veneno de Envenom se transmite a un enemigo no envenenado a 2 m. No provoca explosiones ni propaga otros venenos.")
        };
      }
    }, "poison_react", ultimate), learnSkill: "envenom" },
    node("double_attack_mastery", 6, 2, "Double Attack Mastery", "tf_double", 1, {
      type: "custom",
      create(runtime, talent) {
        return {
          name: talent.nameKey,
          icon: talent.icon,
          maxRank: talent.maxRank,
          stat: (stats) => {
            stats.ext.doubleAttackMastery = 1;
          },
          desc: () => `The first successful base hit grants +${doubleAttackMastery.doubleChance * 100}% Double Chance to the next ${doubleAttackMastery.attacks} basic attacks for up to ${doubleAttackMastery.duration} seconds.`
        };
      }
    }, void 0, ultimate)
  ]
};

export { bladeBranch };
