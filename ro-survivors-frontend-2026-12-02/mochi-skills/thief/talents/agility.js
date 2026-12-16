import { hidingMastery, criticalSplash } from "../mechanics/config.js";

var names2 = {
  improve_dodge: ["Improve Dodge", "殘影"],
  stealth: ["Stealth", "潛行"],
  sand_cd: ["Sand at Hand", "沙子在手"],
  hiding_cd: ["Quick Hiding", "快速隱匿"],
  breath: ["Breather", "喘息"],
  hiding_dur: ["Long Hiding", "持久隱匿"],
  opportunist: ["Opportunist", "機會主義者"],
  backslide: ["Back Step", "後跳"],
  stone_dmg: ["Stone Throw", "投石"],
  blind: ["Blindness", "致盲"],
  tough: ["Tanned Hide", "鞣製皮革"],
  sand_area: ["Long-Range Sand", "遠距撒沙"],
  reflexes: ["Reflexes", "反射神經"],
  stone_stun: ["Accurate Stone", "精準投石"],
  instinct: ["Instinct", "本能"],
  ambush: ["Ambush", "伏擊"],
  stone_count: ["Hail of Stones", "石雨"],
  hiding_mastery: ["Hiding Mastery", "隱匿精通"]
};
var node2 = (key, row, col, nameKey, icon, maxRank, effect, prerequisite, extra = {}) => ({
  id: `thief.1.${key}`,
  position: { row, col },
  nameKey,
  name: { en: names2[key][0], "zh-TW": names2[key][1] },
  icon,
  maxRank,
  effect,
  prerequisites: prerequisite ? [`thief.1.${prerequisite}`] : [],
  ...extra
});
var stat2 = (name, perRank) => ({ type: "stat", stat: name, perRank });
var cooldown2 = (skill6, perRank) => ({ type: "cooldown", skill: skill6, perRank });
var agilityBranch = {
  id: "agility",
  job: "thief",
  index: 1,
  nameKey: "Agilidad y sigilo",
  icon: "tf_hiding",
  descriptionKey: "Movilidad, sigilo, arena y piedras: sobrevive y castiga a la horda.",
  nodes: [
    node2("improve_dodge", 0, 0, "Improve Dodge", "tf_miss", 5, stat2("flee", 0.01)),
    node2("stealth", 0, 1, "Sigilo", "st_chasewalk", 5, stat2("movementSpeed", 0.015)),
    node2("sand_cd", 0, 2, "Arena a mano", "rg_graffiti", 3, cooldown2("sand_attack", 0.06)),
    node2("hiding_cd", 0, 3, "Ocultación rápida", "tf_hiding", 3, cooldown2("hiding", 0.06)),
    node2("breath", 1, 0, "Respiro", "tf_detoxify", 2, stat2("regeneration", 0.4)),
    node2("hiding_dur", 1, 2, "Ocultación larga", "as_cloaking", 3, {
      type: "skillModifier",
      skill: "hiding",
      modifiers: { duration: 0.15 },
      description: (rank, effect) => `El daño de más al salir de Hiding dura un +${effect.modifiers.duration * 100 * rank}%.`
    }, "hiding_cd"),
    node2("opportunist", 1, 3, "Oportunista", "sc_autoshadowspell", 3, stat2("haste", 0.02)),
    node2("backslide", 2, 0, "Paso atrás", "tf_backsliding", 3, stat2("backslide", 0.2)),
    node2(
      "stone_dmg",
      2,
      1,
      "Pedrada",
      "tf_throwstone",
      5,
      { type: "skillDamage", skill: "throw_stone", perRank: 0.06 }
    ),
    node2("blind", 2, 2, "Ceguera", "sc_bodypaint", 3, {
      type: "custom",
      perRank: 0.5,
      create(runtime, talent) {
        const { perRank } = this;
        return runtime.hitModifier(
          talent.nameKey,
          "sand_attack",
          (rank) => ({ blind: perRank * rank }),
          (rank) => `Sand Attack ciega ${runtime.formatTime(perRank * Math.max(1, rank))} s más.`,
          talent.maxRank
        );
      }
    }, "sand_cd"),
    node2("tough", 2, 3, "Piel curtida", "gc_weaponblocking", 3, {
      type: "stats",
      stats: [{ stat: "armor", perRank: 0.4 }, { stat: "damage", perRank: 0.01 }]
    }),
    node2(
      "sand_area",
      3,
      2,
      "Arena a distancia",
      "rg_tunneldrive",
      2,
      { type: "range", skill: "sand_attack", perRank: 0.1 },
      "blind",
      { learnSkill: "sand_attack" }
    ),
    node2("reflexes", 4, 0, "Reflejos", "as_sonicaccel", 3, stat2("flee", 0.01)),
    node2("stone_stun", 4, 1, "Piedra certera", "tf_pickstone", 2, {
      type: "custom",
      damagePerRank: 0.3,
      shatterPerRank: 0.2,
      create(runtime, talent) {
        const { damagePerRank, shatterPerRank } = this;
        return {
          name: talent.nameKey,
          icon: talent.icon,
          maxRank: talent.maxRank,
          mod: { skill: "throw_stone", per: { dmg: damagePerRank } },
          stat: (stats, rank) => {
            stats.ext.stoneShatter = (stats.ext.stoneShatter ?? 0) + shatterPerRank * rank;
          },
          desc: (rank) => `Throw Stone hace un +${100 * damagePerRank * Math.max(1, rank)}% de daño y la piedra revienta en esquirlas: los enemigos de alrededor se llevan un ${100 * shatterPerRank * Math.max(1, rank)}% del golpe.`
        };
      }
    }, "stone_dmg"),
    node2("instinct", 4, 2, "Instinto", "gc_hallucinationwalk", 3, stat2("criticalChance", 0.02)),
    node2("ambush", 5, 0, "Emboscada", "rg_closeconfine", 1, {
      type: "custom",
      create(runtime, talent) {
        return {
          name: talent.nameKey,
          icon: talent.icon,
          maxRank: talent.maxRank,
          stat: (stats) => {
            stats.ext.critSplash = criticalSplash.pct;
          },
          desc: () => runtime.translate(`Tus golpes críticos salpican: los ${criticalSplash.n} enemigos más cercanos al golpeado, a ${criticalSplash.m} m o menos, se llevan un ${Math.round(criticalSplash.pct * 100)}% del golpe.`)
        };
      }
    }, "instinct"),
    node2("stone_count", 5, 1, "Lluvia de piedras", "rg_flaggraffiti", 1, {
      type: "skillModifier",
      skill: "throw_stone",
      modifiers: { count: 2 },
      description: (rank, effect) => `Throw Stone lanza ${effect.modifiers.count} piedras más.`
    }, "stone_stun", { learnSkill: "throw_stone" }),
    node2("hiding_mastery", 6, 1, "Maestría de ocultación", "tf_hiding", 1, {
      type: "custom",
      create(runtime, talent) {
        return {
          name: talent.nameKey,
          icon: talent.icon,
          maxRank: talent.maxRank,
          stat: (stats) => {
            stats.ext.hidingMastery = 1;
          },
          desc: () => runtime.translate(`Al salir de Hiding, tus ataques básicos tienen +${hidingMastery.haste}% de Celeridad y +${hidingMastery.criticalChance * 100}% de crítico durante ${hidingMastery.duration} s. No lanza ataques adicionales.`)
        };
      }
    }, "hiding_dur", { ultimate: { requiredBranchPoints: 30, exclusiveGroup: "job-stage-1" } })
  ]
};

export { agilityBranch };
