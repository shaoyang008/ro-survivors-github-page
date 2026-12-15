var ninjaPassive = (id, name, icon, description, descriptionKey, effects) => ({
  schemaVersion: 1,
  id,
  job: "ninja",
  name,
  icon,
  maxLevel: 5,
  description,
  descriptionKey,
  legacyDescription: () => descriptionKey,
  classification: { type: "passive", targeting: "self" },
  effects
});
var ninjaPassives = [
  ninjaPassive(
    "dagger_throwing",
    { en: "Dagger Throwing Practice", "zh-TW": "飛刀修練" },
    "nj_tobidougu",
    { en: "+8% damage and +6% projectile speed.", "zh-TW": "傷害 +8%，投射速度 +6%。" },
    "+8% de daño y +6% velocidad de proyectiles.",
    [{ type: "stat", stat: "damageMult", perRank: 0.08 }, { type: "stat", stat: "projSpeedMult", perRank: 0.06 }]
  ),
  ninjaPassive(
    "cicada",
    { en: "Cicada Skin Shed", "zh-TW": "金蟬脫殼" },
    "nj_utsusemi",
    { en: "+5% Flee.", "zh-TW": "迴避 +5%。" },
    "+5% de Flee.",
    [{ type: "stat", stat: "flee", perRank: 0.05 }]
  )
];

export { ninjaPassives };
