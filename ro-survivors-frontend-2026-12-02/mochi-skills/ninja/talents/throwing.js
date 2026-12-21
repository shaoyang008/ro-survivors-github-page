import { talentNode, customTalent, ultimateTalent } from "./shared.js";
import { soulSpecializationTalents } from "../skills/first-job/soul.js";

const throwingSpecializationKey = soulSpecializationTalents.throwing.split(".").pop();
const text = (en, zh) => ({ en, "zh-TW": zh });
const authored = (key, row, col, icon, maxRank, name, description, effect, extra = {}) => {
  const { requires, ...options } = extra;
  return talentNode(0, key, row, col, void 0, icon, maxRank, effect, requires?.[0], {
    localization: { mode: "authored" },
    name,
    description,
    ...options,
    ...(requires ? { prerequisiteRanks: { [`ninja.0.${requires[0]}`]: requires[1] } } : {})
  });
};
const spec = (fields, maxRank) => customTalent((_runtime, node) => ({
  name: node.nameKey, icon: node.icon, maxRank, desc: () => "", ...fields
}));
const stat = (field, amount, maxRank) => spec({
  stat: (stats, rank) => { stats[field] += amount * rank; }
}, maxRank);
const mod = (skill, per, maxRank, extra = {}) => spec({
  mod: { skill, per, ...extra }
}, maxRank);

const throwingBranch = {
  id: "throwing",
  job: "ninja",
  index: 0,
  icon: "nj_syuriken",
  localization: { mode: "authored" },
  name: text("Throwing", "投擲"),
  description: text("Shuriken and Kunai techniques empowered by Soul.", "以念強化的手裏劍與苦無技巧。"),
  nodes: [
    authored("dagger_throwing", 0, 0.75, "nj_tobidougu", 5,
      text("Throwing Mastery", "投擲精通"),
      text(r => `Shuriken and Kunai damage +${2*r}%.`, r => `手裏劍與苦無傷害 +${2*r}%。`),
      mod("shuriken", { dmg: 0.02 }, 5, { also: ["kunai"] })),
    authored("light_footwork", 0, 3, "nj_shadowjump", 3,
      text("Light Footwork", "輕盈步伐"),
      text(r => `Base flee +${2*r} percentage points.`, r => `基礎迴避率 +${2*r} 個百分點。`),
      stat("flee", 0.02, 3)),
    authored("shuriken_dmg", 1, 0, "nj_syuriken", 5,
      text("Sharp Shuriken", "銳利手裏劍"),
      text(r => `Shuriken damage +${5*r}%.`, r => `手裏劍傷害 +${5*r}%。`),
      mod("shuriken", { dmg: 0.05 }, 5), { requires: ["dagger_throwing", 3] }),
    authored("precision_throwing", 1, 3, "nj_tobidougu", 3,
      text("Precision Throwing", "精準投擲"),
      text(r => `Base critical chance +${2*r} percentage points.`, r => `基礎爆擊率 +${2*r} 個百分點。`),
      stat("critChance", 0.02, 3)),
    authored("kunai_mastery", 1, 1.5, "nj_kunai", 5,
      text("Kunai Mastery", "苦無修練"),
      text(r => `Kunai damage +${5*r}%.`, r => `苦無傷害 +${5*r}%。`),
      mod("kunai", { dmg: 0.05 }, 5), { requires: ["dagger_throwing", 3] }),
    authored("pierce", 2, 0, "nj_kirikage", 3,
      text("Piercing Technique", "貫穿技巧"),
      text(r => `Shuriken piercing chance +${10*r} percentage points, subject to the native cap.`, r => `手裏劍貫穿機率 +${10*r} 個百分點，受原有上限限制。`),
      mod("shuriken", { pierce: 0.1 }, 3), { requires: ["shuriken_dmg", 5] }),
    authored("wrist", 2, 3, "nj_tobidougu", 3,
      text("Swift Footwork", "疾行步法"),
      text(r => `Movement speed +${5*r}%.`, r => `移動速度 +${5*r}%。`),
      stat("speedMult", 0.05, 3)),
    authored("weak_point_targeting", 2, 1.5, "nj_kunai", 3,
      text("Weak Point Targeting", "弱點瞄準"),
      text(r => `Kunai critical damage +${10*r} percentage points.`, r => `苦無爆擊傷害 +${10*r} 個百分點。`),
      mod("kunai", {}, 3, { hit: r => ({ critDmg: 0.1*r, ninjaKunaiWeakPointCritDmg: 0.1*r }) }),
      { requires: ["kunai_mastery", 5] }),
    authored("quick_throwing", 3, 3, "ko_muchanage", 3,
      text("Quick Throwing", "快速投擲"),
      text(r => `Global skill haste +${4*r} points.`, r => `全技能急速 +${4*r} 點。`),
      stat("haste", 0.04, 3)),
    authored("learn_shuriken", 5, 0, "nj_syuriken", 1,
      text("Learn Shuriken", "學習手裏劍"),
      text(() => "Start with Shuriken. Hits cause bleeding for 30% of resolved damage over 3 seconds.",
        () => "開場學會手裏劍；命中造成持續 3 秒的流血，總傷害為實際命中傷害的 30%。"),
      spec({ start: { skill: "shuriken", level: 1 }, stat: (stats, rank) => {
        stats.ext.ninja_learn_shuriken_bleed = rank;
      } }, 1), { requires: ["pierce", 3] }),
    authored("learn_kunai", 5, 1.5, "nj_kunai", 1,
      text("Learn Kunai", "學習苦無"),
      text(() => "Start with Kunai. Each successive Kunai in a cast deals 5% more base damage, without a cap.",
        () => "開場學會苦無；每次施放中，每枚後續苦無的基礎傷害遞增 5%，無上限。"),
      spec({ start: { skill: "kunai", level: 1 }, stat: (stats, rank) => {
        stats.ext.ninja_learn_kunai_ramp = rank;
      } }, 1), { requires: ["weak_point_targeting", 3] }),
    authored("multi_target_throwing", 4, 0, "ko_happokunai", 3,
      text("Multi-Target Throwing", "多重目標投擲"),
      text(r => `Shuriken targets +${r}.`, r => `手裏劍目標數 +${r}。`),
      mod("shuriken", { targets: 1 }, 3), { requires: ["pierce", 3] }),
    authored("lethal_throwing", 5, 3, "nj_tobidougu", 3,
      text("Lethal Throwing", "致命投擲"),
      text(r => `Base critical damage +${8*r} percentage points.`, r => `基礎爆擊傷害 +${8*r} 個百分點。`),
      stat("critMult", 0.08, 3)),
    authored("rapid_kunai", 4, 1.5, "nj_kunai", 3,
      text("Rapid Kunai", "連發苦無"),
      text(r => `Kunai projectiles +${r} per target.`, r => `每個目標的苦無數量 +${r}。`),
      mod("kunai", { count: 1 }, 3), { requires: ["weak_point_targeting", 3] }),
    authored(throwingSpecializationKey, 6, 3, "nj_nen", 1,
      text("Phantom Ninja Tools", "念・幻影忍具"),
      text(
        () => "Shuriken and Kunai created during Soul gain phantom techniques: Shuriken hits split into two 25% damage phantoms; each Kunai creates one 50% damage phantom.",
        () => "念持續期間投出的手裏劍與苦無獲得幻影技巧：手裏劍命中後分出兩枚各造成 25% 傷害的幻影；每枚苦無產生一枚造成 50% 傷害的幻影。"
      ),
      spec({ stat: (stats, rank) => {
        stats.ext[throwingSpecializationKey] = (stats.ext[throwingSpecializationKey] ?? 0) + rank;
      } }, 1),
      { ultimate: ultimateTalent })
  ]
};

export { throwingBranch };
