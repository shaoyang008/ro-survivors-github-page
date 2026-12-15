import { talentNode, customTalent, ultimateTalent } from "./shared.js";

var node21 = (...args) => talentNode(0, ...args);
var stat12 = (f, v, m = 3) => customTalent((r, n) => r.standard(n.nameKey, n.icon, r[f](v), m));
var composite4 = (x, m = 3) => customTalent((r, n) => r.composite(n.nameKey, n.icon, x.map(([f, v]) => r[f](v)), m));
var skill59 = (kind, id, value, max = 3, unit) => customTalent((r, n) => r.icon(r[kind](n.nameKey, id, value, max, unit), n.icon));
var throwingBranch = {
  id: "throwing",
  job: "ninja",
  index: 0,
  nameKey: "Arrojadizas",
  icon: "nj_syuriken",
  descriptionKey: "Shuriken y Huuma: lluvia de acero.",
  nodes: [
    node21("dagger_throwing", 0, 0, "Dagger Throwing Practice", "nj_tobidougu", 5, composite4([["damage", 0.015], ["projectileSpeed", 0.02]], 5)),
    node21("shuriken_dmg", 0, 1, "Filo de shuriken", "nj_syuriken", 5, skill59("skillDamage", "shuriken", 0.06, 5)),
    node21("wrist", 1, 0, "Muñeca firme", "nj_tobidougu", 3, stat12("projectileSpeed", 0.03)),
    node21("shuriken_cd", 1, 1, "Lanzamiento rápido", "ko_muchanage", 3, skill59("cooldown", "shuriken", 0.05)),
    node21("huuma_dmg", 1, 2, "Huuma afilado", "nj_huuma", 3, skill59("skillDamage", "huuma", 0.08)),
    node21("shuriken_count", 2, 1, "Más shurikens", "ko_happokunai", 2, skill59("count", "shuriken", 1, 2, "shuriken"), "shuriken_cd"),
    node21("huuma_cd", 2, 2, "Huuma rápido", "ko_huumaranka", 3, skill59("cooldown", "huuma", 0.06), "huuma_dmg"),
    node21("zeny_throw", 2, 3, "Zeny Nage", "nj_zenynage", 3, stat12("chest", 0.06)),
    node21("pierce", 3, 0, "Shuriken perforante", "nj_kirikage", 2, customTalent((r, n) => r.pierce(n.nameKey, "shuriken", 2))),
    node21("huuma_pierce", 3, 2, "Huuma perforante", "ko_setsudan", 2, customTalent((r, n) => r.pierce(n.nameKey, "huuma", 2))),
    node21("barrage", 4, 1, "Andanada", "ko_jyumonjikiri", 3, composite4([["damage", 0.02], ["projectileSpeed", 0.02]]), "shuriken_count"),
    node21("huuma_basic", 4, 3, "Huuma al cuerpo", "nj_huuma", 2, skill59("skillDamage", "basic", 0.08, 2)),
    node21("kunai_rain", 5, 0, "Lluvia de kunais", "ko_makibishi", 1, skill59("count", "basic", 1, 1)),
    node21("giant_wheel", 5, 1, "Rueda gigante", "ko_huumaranka", 2, skill59("skillDamage", "huuma", 0.12, 2), "barrage"),
    node21(
      "blaze_shuriken",
      6,
      1,
      "Blaze Shuriken",
      "ko_happokunai",
      1,
      customTalent((r, n) => r.combo(n.nameKey, "shuriken", { dmg: 0.3, count: 1 })),
      "giant_wheel",
      { ultimate: ultimateTalent }
    )
  ]
};

export { throwingBranch };
