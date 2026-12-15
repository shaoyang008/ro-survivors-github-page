import { talentNode, customTalent, ultimateTalent } from "./shared.js";

var node22 = (...a) => talentNode(2, ...a);
var stat13 = (f, v, m = 3) => customTalent((r, n) => r.standard(n.nameKey, n.icon, r[f](v), m));
var composite5 = (x, m = 3) => customTalent((r, n) => r.composite(n.nameKey, n.icon, x.map(([f, v]) => r[f](v)), m));
var skill60 = (kind, id, v, m = 3, unit) => customTalent((r, n) => r.icon(r[kind](n.nameKey, id, v, m, unit), n.icon));
var stealthBranch = {
  id: "stealth",
  job: "ninja",
  index: 2,
  nameKey: "Sigilo",
  icon: "nj_utsusemi",
  descriptionKey: "Kunais, Flee y críticos.",
  nodes: [
    node22("cicada", 0, 0, "Cicada Skin Shed", "nj_utsusemi", 5, stat13("flee", 0.01, 5)),
    node22("kunai_dmg", 0, 1, "Kunai envenenado", "nj_kunai", 5, skill60("skillDamage", "kunai", 0.06, 5)),
    node22("wind_feet", 1, 0, "Pies de viento", "nj_shadowjump", 3, stat13("movementSpeed", 0.015)),
    node22("kunai_cd", 1, 1, "Mano rápida", "ko_left", 3, skill60("cooldown", "kunai", 0.05)),
    node22("vital_point", 1, 2, "Punto vital", "ko_right", 3, stat13("criticalChance", 0.01)),
    node22("kunai_count", 2, 1, "Más kunais", "ko_happokunai", 2, skill60("count", "kunai", 1, 2, "kunai"), "kunai_cd"),
    node22("lethal", 2, 2, "Golpe letal", "ko_jyusatsu", 2, stat13("criticalDamage", 0.1, 2), "vital_point"),
    node22("illusion", 2, 3, "Ilusión", "nj_bunsinjyutsu", 3, stat13("doubleChance", 0.015)),
    node22("shadow", 3, 0, "Sombra", "ko_zanzou", 2, stat13("flee", 0.015, 2)),
    node22(
      "mist",
      3,
      2,
      "Kasumikiri",
      "nj_kasumikiri",
      2,
      customTalent((r, n) => r.hitModifier(
        n.nameKey,
        "kunai",
        (rank) => ({ blind: 0.5 * rank }),
        (rank) => `Throw Kunai ciega ${r.formatNumber(0.5 * Math.max(1, rank))} s.`,
        2
      ))
    ),
    node22(
      "kunai_poison",
      4,
      1,
      "Veneno ninja",
      "ko_jyusatsu",
      3,
      customTalent((r, n) => r.hitModifier(
        n.nameKey,
        "kunai",
        (rank) => ({ poison: 1.5 * rank }),
        (rank) => `Throw Kunai envenena +${r.formatNumber(1.5 * Math.max(1, rank))} de daño por segundo.`,
        3
      )),
      "kunai_count"
    ),
    node22("tatami", 4, 3, "Tatami Gaeshi", "nj_tatamigaeshi", 3, stat13("damageReduction", 0.02)),
    node22("issen", 5, 0, "Final Strike", "nj_issen", 2, composite5([["criticalDamage", 0.1], ["damage", 0.02]], 2)),
    node22("yamikumo", 5, 1, "Yamikumo", "ko_yamikumo", 2, composite5([["criticalChance", 0.01], ["movementSpeed", 0.02]], 2), "kunai_poison"),
    node22(
      "kunai_storm",
      6,
      1,
      "Tormenta de kunais",
      "ko_genwaku",
      1,
      customTalent((r, n) => r.combo(n.nameKey, "kunai", { count: 2, dmg: 0.2 })),
      "yamikumo",
      { ultimate: ultimateTalent }
    )
  ]
};

export { stealthBranch };
