import { ninjaMarkConfig } from "../mechanics/elemental-marks.js";
import { talentNode, customTalent, ultimateTalent } from "./shared.js";

var NINJA_MAGIC_SKILLS = Object.freeze([
  "flaming_petals",
  "wind_blade",
  "freezing_spear",
  "lightning_strike"
]);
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
  magicCritChancePerRank: 0.02,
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
      0,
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
      3,
      2,
      "nj_kamaitachi",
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
    element("fire_mastery", 0, "fire", "nj_kaensin", "Fire Mastery", "火術修練", "Fire", "火"),
    element("wind_mastery", 1, "wind", "nj_raigekisai", "Wind Mastery", "風術修練", "Wind", "風"),
    element("water_mastery", 2, "water", "nj_suiton", "Water Mastery", "水術修練", "Water", "水"),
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
      3,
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
      }, 4),
      { requires: ["mental_focus", 2] }
    ),
    authored(
      "magic_awareness",
      3,
      1,
      "ko_zenkai",
      3,
      { en: "Magic Awareness", "zh-TW": "魔力感知" },
      {
        en: (rank) => `Ninja magic skill critical chance +${pct(c.magicCritChancePerRank * rank)}.`,
        "zh-TW": (rank) => `忍者魔法技能爆擊率 +${pct(c.magicCritChancePerRank * rank)}。`
      },
      modSpec({
        skill: NINJA_MAGIC_SKILLS[0],
        also: NINJA_MAGIC_SKILLS.slice(1),
        per: {},
        hit: (rank) => ({ critBonus: c.magicCritChancePerRank * rank })
      }, 3)
    ),
    authored(
      "empty_mind",
      5,
      3,
      "nj_nen",
      3,
      { en: "Empty Mind", "zh-TW": "無心" },
      {
        en: (rank) => `Soul haste +${pct(c.soulHastePerRank * rank)}.`,
        "zh-TW": (rank) => `念加速 +${pct(c.soulHastePerRank * rank)}。`
      },
      customTalent((r, n) => r.cooldown(n.nameKey, "ninja_soul", c.soulHastePerRank, 3)),
      { requires: ["spell_mastery", 3] }
    ),
    authored(
      "focused_mind",
      5,
      0,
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
      { requires: ["ninjutsu_training", 5], prerequisiteRoute: "left" }
    ),
    authored(
      "vitality_training",
      4,
      2,
      "nj_bakuenryu",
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
      NINJUTSU_ULTIMATE_KEY,
      6,
      1.5,
      "nj_raigekisai",
      1,
      { en: "Ninjutsu Secret Art", "zh-TW": "忍法奧義" },
      {
        en: () => `While Soul is active, ninjutsu applies elemental marks. Wind Blade applies Conduction, increasing magic damage taken by ${Math.round(ninjaMarkConfig.conduction.damageTaken * 100)}% for ${ninjaMarkConfig.conduction.duration} seconds. Repeated hits refresh the duration.`,
        "zh-TW": () => `念啟動期間，忍術會施加元素印記。風刃的傳導印記使敵人受到的魔法傷害增加 ${Math.round(ninjaMarkConfig.conduction.damageTaken * 100)}%，持續 ${ninjaMarkConfig.conduction.duration} 秒。重複命中只刷新時間。`
      },
      statSpec((stats2, rank) => {
        stats2.ext[NINJUTSU_ULTIMATE_KEY] = (stats2.ext[NINJUTSU_ULTIMATE_KEY] ?? 0) + rank;
      }, 1),
      {
        ultimate: ultimateTalent,
        prerequisites: [
          "ninja.1.empty_mind",
          "ninja.1.focused_mind"
        ],
        prerequisiteRanks: {
          "ninja.1.empty_mind": 3,
          "ninja.1.focused_mind": 2
        }
      }
    )
  ]
};

export { ninjutsuBranch };
