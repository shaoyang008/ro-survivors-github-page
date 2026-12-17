var ninjaClass = {
  schemaVersion: 1,
  id: "ninja",
  name: { en: "Ninja", "zh-TW": "忍者" },
  description: { en: "A storm of thrown shurikens.", "zh-TW": "投擲手裏劍形成暴雨。" },
  descriptionKey: "Lluvia de shurikens.",
  preserveLegacyTranslations: true,
  stats: { health: 90, speed: 165, armor: 0 },
  progression: { startSkill: "shuriken", castAction: "attack", tier: "extended", scaling: "ranged" },
  skillPool: ["shuriken", "kunai", "huuma", "flaming_petals", "freezing_spear", "wind_blade", "ninja_soul", "haze_slasher", "shadow_slash", "flip_tatami"]
};

export { ninjaClass };
