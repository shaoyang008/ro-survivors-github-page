import { ninjaMarkConfig } from "../mechanics/elemental-marks.js";
import { talentNode, customTalent, ultimateTalent } from "./shared.js";

var ninjutsuTalentConfig = Object.freeze({
  intPerRank: 2,
  hastePerRank: 0.02,
  movementSpeedPerRank: 0.02,
  elementDamagePerRank: 0.04,
  flamingPetalsDamagePerRank: 0.08,
  windBladeHastePerRank: 0.06,
  freezingSpearTargetsPerRank: 1,
  freezingSpearAreaPerRank: 0.05,
  castHastePerRank: 0.05,
  soulHastePerRank: 0.05,
  soulIntBonusPerRank: 0.1,
  maxHpPercentPerRank: 0.03
});
var NINJUTSU_ULTIMATE_KEY = "ninjutsu_secret_art";
var FOCUSED_MIND_EXT = "ninja_focused_mind";
var c = ninjutsuTalentConfig;
var pct = (value) => `${Math.round(value * 1e3) / 10}%`;
var authored = (key, row, col, icon, maxRank, name, description, effect, { requires, ...extra } = {}) => talentNode(1, key, row, col, void 0, icon, maxRank, effect, requires?.[0], {
  localization: { mode: "authored" },
  name,
  description,
  ...extra,
  ...requires ? { prerequisiteRanks: { [`ninja.1.${requires[0]}`]: requires[1] } } : {}
});
var spec4 = (fields, maxRank) => customTalent((_runtime, node30) => ({
  name: node30.nameKey,
  icon: node30.icon,
  maxRank,
  desc: () => "",
  ...fields
}));
var statSpec = (apply, maxRank) => spec4({ stat: apply }, maxRank);
var modSpec = (mod, maxRank) => spec4({ mod }, maxRank);
var element = (key, col, element2, icon, en2, zh2, enLabel, zhLabel) => authored(
  key,
  1,
  col,
  icon,
  3,
  { en: en2, "zh-TW": zh2 },
  {
    en: (rank) => `${enLabel}-element damage +${pct(c.elementDamagePerRank * rank)}.`,
    "zh-TW": (rank) => `${zhLabel}屬性傷害 +${pct(c.elementDamagePerRank * rank)}。`
  },
  modSpec({ skill: `elem:${element2}`, per: { dmg: c.elementDamagePerRank } }, 3)
);
var ninjutsuBranch = {
  id: "ninjutsu",
  job: "ninja",
  index: 1,
  icon: "nj_kouenka",
  localization: { mode: "authored" },
  name: { en: "Ninjutsu", "zh-TW": "忍術" },
  description: {
    en: "Fire, wind and water ninjutsu empowered by Soul.",
    "zh-TW": "以念強化的火、風、水忍術。"
  },
  nodes: [
    authored(
      "ninjutsu_training",
      0,
      0,
      "nj_ninpou",
      5,
      { en: "Ninjutsu Training", "zh-TW": "忍法修練" },
      { en: (rank) => `INT +${c.intPerRank * rank}.`, "zh-TW": (rank) => `INT +${c.intPerRank * rank}。` },
      statSpec((stats2, rank) => {
        stats2.int += c.intPerRank * rank;
      }, 5)
    ),
    authored(
      "mental_focus",
      2,
      3,
      "nj_nen",
      3,
      { en: "Mental Focus", "zh-TW": "精神集中" },
      {
        en: (rank) => `Global skill haste +${pct(c.hastePerRank * rank)}.`,
        "zh-TW": (rank) => `全技能加速 +${pct(c.hastePerRank * rank)}。`
      },
      statSpec((stats2, rank) => {
        stats2.haste += c.hastePerRank * rank;
      }, 3)
    ),
    authored(
      "light_step",
      0,
      2,
      "nj_shadowjump",
      3,
      { en: "Light Step", "zh-TW": "輕身" },
      {
        en: (rank) => `Movement speed +${pct(c.movementSpeedPerRank * rank)}.`,
        "zh-TW": (rank) => `移動速度 +${pct(c.movementSpeedPerRank * rank)}。`
      },
      statSpec((stats2, rank) => {
        stats2.speedMult += c.movementSpeedPerRank * rank;
      }, 3)
    ),
    element("fire_mastery", 0, "fire", "nj_kouenka", "Fire Mastery", "火術修練", "Fire", "火"),
    element("wind_mastery", 1, "wind", "nj_huujin", "Wind Mastery", "風術修練", "Wind", "風"),
    element("water_mastery", 2, "water", "nj_hyousensou", "Water Mastery", "水術修練", "Water", "水"),
    authored(
      "flaming_petals_mastery",
      2,
      0,
      "nj_kouenka",
      4,
      { en: "Flaming Petals Mastery", "zh-TW": "火炎花修練" },
      {
        en: (rank) => `Flaming Petals damage +${pct(c.flamingPetalsDamagePerRank * rank)}.`,
        "zh-TW": (rank) => `火炎花傷害 +${pct(c.flamingPetalsDamagePerRank * rank)}。`
      },
      customTalent((r, n) => r.skillDamage(n.nameKey, "flaming_petals", c.flamingPetalsDamagePerRank, 4)),
      { requires: ["fire_mastery", 3] }
    ),
    authored(
      "wind_blade_mastery",
      2,
      1,
      "nj_huujin",
      3,
      { en: "Wind Blade Mastery", "zh-TW": "風刃修練" },
      {
        en: (rank) => `Wind Blade haste +${pct(c.windBladeHastePerRank * rank)}; chain targets +${Math.min(2, rank)} (${Math.min(3, 1 + rank)} total including the initial target).`,
        "zh-TW": (rank) => `風刃加速 +${pct(c.windBladeHastePerRank * rank)}；連鎖目標數 +${Math.min(2, rank)}（共${Math.min(3, 1 + rank)}個目標，包含初始目標）。`
      },
      customTalent((r, n) => ({
        ...r.cooldown(n.nameKey, "wind_blade", c.windBladeHastePerRank, 3),
        stat: (stats2, rank) => {
          stats2.ext.windBladeChainTargets = Math.min(2, rank);
        },
      })),
      { requires: ["wind_mastery", 3] }
    ),
    authored(
      "freezing_spear_mastery",
      2,
      2,
      "nj_hyousensou",
      2,
      { en: "Freezing Spear Mastery", "zh-TW": "冰閃槍修練" },
      {
        en: (rank) => `Freezing Spear targets +${c.freezingSpearTargetsPerRank * rank}; splash radius +${pct(c.freezingSpearAreaPerRank * rank)}.`,
        "zh-TW": (rank) => `冰閃槍目標數 +${c.freezingSpearTargetsPerRank * rank}；濺射半徑 +${pct(c.freezingSpearAreaPerRank * rank)}。`
      },
      customTalent((r, n) => ({
        name: n.nameKey,
        icon: r.count(n.nameKey, "freezing_spear", c.freezingSpearTargetsPerRank, 2, "objetivo").icon,
        maxRank: 2,
        mod: {
          skill: "freezing_spear",
          per: {
            count: c.freezingSpearTargetsPerRank,
            area: c.freezingSpearAreaPerRank
          }
        },
        desc: () => ""
      })),
      { requires: ["water_mastery", 3] }
    ),
    authored(
      "spell_mastery",
      1,
      3,
      "nj_ninpou",
      4,
      { en: "Spell Mastery", "zh-TW": "術式精通" },
      {
        en: (rank) => `Cast haste +${5 * rank} points.`,
        "zh-TW": (rank) => `詠唱急速 +${5 * rank} 點。`
      },
      statSpec((stats2, rank) => {
        stats2.castHaste += c.castHastePerRank * rank;
      }, 4)
    ),
    authored(
      "empty_mind",
      4,
      3,
      "nj_nen",
      3,
      { en: "Empty Mind", "zh-TW": "無心" },
      {
        en: (rank) => `Soul skill haste +${5 * rank} points.`,
        "zh-TW": (rank) => `念技能急速 +${5 * rank} 點。`
      },
      customTalent((r, n) => r.cooldown(n.nameKey, "ninja_soul", c.soulHastePerRank, 3)),
      { requires: ["mental_focus", 3] }
    ),
    authored(
      "focused_mind",
      5,
      3,
      "nj_nen",
      2,
      { en: "Focused Mind", "zh-TW": "心念集中" },
      {
        en: (rank) => `Soul's granted INT bonus +${pct(c.soulIntBonusPerRank * rank)}.`,
        "zh-TW": (rank) => `念提供的 INT 加成 +${pct(c.soulIntBonusPerRank * rank)}。`
      },
      statSpec((stats2, rank) => {
        stats2.ext[FOCUSED_MIND_EXT] = (stats2.ext[FOCUSED_MIND_EXT] ?? 0) + c.soulIntBonusPerRank * rank;
      }, 2),
      { requires: ["empty_mind", 3] }
    ),
    authored(
      "vitality_training",
      0,
      1,
      "nj_bunsinjyutsu",
      3,
      { en: "Vitality Training", "zh-TW": "養氣" },
      {
        en: (rank) => `Maximum HP +${pct(c.maxHpPercentPerRank * rank)}.`,
        "zh-TW": (rank) => `最大 HP +${pct(c.maxHpPercentPerRank * rank)}。`
      },
      statSpec((stats2, rank) => {
        stats2.maxHpPct += c.maxHpPercentPerRank * rank;
      }, 3)
    ),
    authored(
      "learn_flaming_petals", 5, 0, "nj_kouenka", 1,
      { en: "Learn Flaming Petals", "zh-TW": "學習火炎花" },
      { en: () => "Start with Flaming Petals. Hitting a burning enemy deals 50% of its remaining burn damage without consuming the burn.",
        "zh-TW": () => "開場直接學會火炎花；命中燃燒中的敵人時，額外造成其剩餘燃燒傷害的 50%，不消耗燃燒。" },
      spec4({ start: { skill: "flaming_petals", level: 1 }, stat: (stats, rank) => {
        stats.ext.ninja_learn_flaming_petals = rank;
      } }, 1),
      { requires: ["flaming_petals_mastery", 4] }
    ),
    authored(
      "learn_wind_blade", 5, 1, "nj_huujin", 1,
      { en: "Learn Wind Blade", "zh-TW": "學習風刃" },
      { en: () => "Start with Wind Blade. Each additional distinct enemy hit reduces its remaining cooldown by 0.1 seconds, up to 0.5 seconds per cast.",
        "zh-TW": () => "開場直接學會風刃；每次施放每多命中一個不同敵人，自身剩餘冷卻減少 0.1 秒，最多 0.5 秒。" },
      spec4({ start: { skill: "wind_blade", level: 1 }, stat: (stats, rank) => {
        stats.ext.ninja_learn_wind_blade = rank;
      } }, 1),
      { requires: ["wind_blade_mastery", 3] }
    ),
    authored(
      "learn_freezing_spear", 5, 2, "nj_hyousensou", 1,
      { en: "Learn Freezing Spear", "zh-TW": "學習冰閃槍" },
      { en: () => "Start with Freezing Spear. Each additional enemy in its splash or Ice Shatter increases that area's damage by 10%, up to 50%.",
        "zh-TW": () => "開場直接學會冰閃槍；每次濺射或冰晶爆裂每多命中一個敵人，該次範圍傷害增加 10%，最多 50%。" },
      spec4({ start: { skill: "freezing_spear", level: 1 }, stat: (stats, rank) => {
        stats.ext.ninja_learn_freezing_spear = rank;
      } }, 1),
      { requires: ["freezing_spear_mastery", 2] }
    ),
    authored(
      NINJUTSU_ULTIMATE_KEY,
      6,
      3,
      "nj_nen",
      1,
      { en: "Ninjutsu Secret Art", "zh-TW": "忍法奧義" },
      {
        en: () => `While Soul is active, ninjutsu applies elemental marks.`,
        "zh-TW": () => `念啟動期間，忍術會施加元素印記。`
      },
      statSpec((stats2, rank) => {
        stats2.ext[NINJUTSU_ULTIMATE_KEY] = (stats2.ext[NINJUTSU_ULTIMATE_KEY] ?? 0) + rank;
      }, 1),
      {
        ultimate: ultimateTalent,
        requires: ["focused_mind", 2]
      }
    )
  ]
};

export { ninjutsuBranch };
