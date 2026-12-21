import { talentNode, customTalent, ultimateTalent } from "./shared.js";

const authored = (key, row, col, icon, maxRank, name, description, effect, extra = {}) => {
  const { requires, ...options } = extra;
  return talentNode(2, key, row, col, void 0, icon, maxRank, effect, requires?.[0], {
    localization: { mode: "authored" },
    name,
    description,
    ...options,
    ...(requires ? { prerequisiteRanks: { [`ninja.2.${requires[0]}`]: requires[1] } } : {})
  });
};
const spec = (fields, maxRank) => customTalent((_runtime, node) => ({
  name: node.nameKey, icon: node.icon, maxRank, desc: () => "", ...fields
}));
const stat = (field, amount, maxRank) => spec({
  stat: (stats, rank) => { stats[field] += amount * rank; }
}, maxRank);
const ext = (field, amount, maxRank) => spec({
  stat: (stats, rank) => { stats.ext[field] = (stats.ext[field] ?? 0) + amount * rank; }
}, maxRank);
const mod = (skill, per, maxRank, hit) => spec({
  mod: { skill, per, ...(hit ? { hit } : {}) }
}, maxRank);
const text = (en, zh) => ({ en, "zh-TW": zh });
const description = (en, zh) => text(rank => en(rank), rank => zh(rank));

const bladeBranch = {
  id: "stealth",
  job: "ninja",
  index: 2,
  icon: "nj_kirikage",
  localization: { mode: "authored" },
  name: text("Ninja Blade", "忍刀"),
  description: text("Melee techniques empowered by Soul.", "以念強化的忍刀近戰技巧。"),
  nodes: [
    authored("body_movement", 0, 0, "nj_shadowjump", 3, text("Body Movement", "身法"),
      description(r => `Flee +${r}%.`, r => `迴避率 +${r}%。`), stat("flee", 0.01, 3)),
    authored("blade_training", 0, 1, "nj_kirikage", 5, text("Ninja Blade Training", "忍刀修練"),
      description(r => `STR +${2*r}.`, r => `STR +${2*r}。`), stat("str", 2, 5)),
    authored("self_defense", 0, 2, "nj_tatamigaeshi", 3, text("Self Defense", "護身術"),
      description(r => `Armor +${(0.4*r).toFixed(1)}.`, r => `防禦 +${(0.4*r).toFixed(1)}。`), stat("armor", 0.4, 3)),
    authored("haze_mastery", 1, 0, "nj_kasumikiri", 3, text("Haze Slasher Mastery", "霧割修練"),
      description(r => `Haze Slasher damage radius +${8*r}%.`, r => `霧割傷害半徑 +${8*r}%。`),
      mod("haze_slasher", { area: 0.08 }, 3), { requires: ["body_movement", 2] }),
    authored("shadow_mastery", 1, 1, "nj_kirikage", 3, text("Shadow Slash Mastery", "影子切修練"),
      description(r => `Shadow Slash critical damage +${10*r}%.`, r => `影子切爆擊傷害 +${10*r}%。`),
      mod("shadow_slash", {}, 3, r => ({ critDmg: 0.1*r })), { requires: ["blade_training", 2] }),
    authored("tatami_mastery", 1, 2, "nj_tatamigaeshi", 3, text("Flip Tatami Mastery", "榻榻米修練"),
      description(r => `Flip Tatami skill haste +${6*r} points.`, r => `榻榻米攻擊技能急速 +${6*r} 點。`),
      mod("flip_tatami", { cd: 0.06 }, 3), { requires: ["self_defense", 2] }),
    authored("mist_walker", 2, 0, "nj_kasumikiri", 3, text("Mist Walker", "霧中行者"),
      description(r => `Haze Slasher skill haste +${5*r} points.`, r => `霧割技能急速 +${5*r} 點。`),
      mod("haze_slasher", { cd: 0.05 }, 3), { requires: ["haze_mastery", 3] }),
    authored("shadow_chase", 2, 1, "nj_shadowjump", 3, text("Shadow Chase", "追影"),
      description(r => `Shadow Slash attack range +${8*r}%.`, r => `影子切攻擊範圍 +${8*r}%。`),
      mod("shadow_slash", { reach: 0.08 }, 3), { requires: ["shadow_mastery", 3] }),
    authored("solid_wall", 2, 2, "nj_tatamigaeshi", 2, text("Solid Wall", "固壁"),
      description(r => `Tatami Ward capacity +${2*r}% of maximum HP.`, r => `榻榻米護壁容量增加最大生命的 ${2*r}%。`),
      ext("ninja_tatami_capacity", 0.02, 2), { requires: ["tatami_mastery", 3] }),
    authored("blade_mastery", 3, 3, "nj_ninpou", 4, text("Blade Mastery", "刀術精通"),
      description(r => `Melee damage +${3*r}%.`, r => `近戰傷害 +${3*r}%。`), ext("ninja_blade_damage", 0.03, 4)),
    authored("mind_eye", 4, 3, "nj_utsusemi", 3, text("Mind's Eye", "心眼"),
      description(r => `Base critical chance +${2*r}%.`, r => `基礎爆擊率 +${2*r}%。`), stat("critChance", 0.02, 3)),
    authored("body_training", 3, 2, "nj_bakuenryu", 3, text("Body Training", "體術修練"),
      description(r => `Maximum HP +${4*r}%.`, r => `最大生命 +${4*r}%。`), stat("maxHpPct", 0.04, 3)),
    authored("learn_haze_slasher", 4, 0, "nj_kasumikiri", 1, text("Learn Haze Slasher", "學習霧割"),
      text(() => "Start with Haze Slasher, and change its damage area into a circle.",
        () => "開場直接學會霧割，並將霧割傷害範圍轉為圓形。"),
      spec({
        start: { skill: "haze_slasher", level: 1 },
        stat: (stats, rank) => { stats.ext.ninja_haze_slasher_circle = rank; }
      }, 1),
      { requires: ["mist_walker", 3] }),
    authored("learn_shadow_slash", 4, 1, "nj_kirikage", 1, text("Learn Shadow Slash", "學習影子切"),
      text(() => "Start with Shadow Slash. Half of effective Flee is added to its critical chance; chance above 100% becomes critical damage.",
        () => "開場直接學會影子切。有效迴避率的一半增加至影子切爆擊率，超過100%的爆擊率轉為爆擊傷害。"),
      spec({
        start: { skill: "shadow_slash", level: 1 },
        stat: (stats, rank) => { stats.ext.ninja_shadow_slash_flee_critical = rank; }
      }, 1),
      { requires: ["shadow_chase", 3] }),
    authored("empty_mind", 5, 0, "nj_nen", 2, text("Empty Mind", "無心"),
      description(r => `Global skill haste +${3*r} points.`, r => `全技能急速 +${3*r} 點。`), stat("haste", 0.03, 2)),
    authored("gathering_spirit", 5, 2, "nj_nen", 2, text("Gathering Spirit", "聚氣"),
      description(r => `Soul duration +${r} seconds.`, r => `念持續時間 +${r} 秒。`), ext("ninja_soul_duration", 1, 2)),
    authored("kunai_storm", 6, 1, "nj_nen", 1, text("Ninja Blade Secret Art", "忍刀奧義"),
      text(
        () => "Unlock Soul: Mikiri. While Soul is active, successful melee basic attacks have a 30% chance to grant 40% damage reduction for 1 second (3-second cooldown). The next Haze Slasher or Shadow Slash cast deals 50% more damage.",
        () => "解鎖念・見切。念啟動時，近戰普通攻擊命中有 30% 機率獲得 40% 減傷，持續 1 秒（冷卻 3 秒）。下一次霧割或影子切傷害增加 50%。"
      ),
      ext("ninja_blade_mikiri", 1, 1), {
        ultimate: ultimateTalent,
        prerequisites: ["ninja.2.empty_mind", "ninja.2.gathering_spirit"],
        prerequisiteRanks: { "ninja.2.empty_mind": 2, "ninja.2.gathering_spirit": 2 }
      })
  ]
};

export { bladeBranch };
