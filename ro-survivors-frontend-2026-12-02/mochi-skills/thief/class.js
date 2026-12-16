var thiefClass = {
  schemaVersion: 1,
  id: "thief",
  name: { en: "Thief", "zh-TW": "盜賊" },
  description: { en: "Very fast. Poisonous stabs.", "zh-TW": "非常快，刺擊帶毒。" },
  descriptionKey: "Muy rápido. Puñaladas que envenenan.",
  stats: { health: 90, speed: 175, armor: 0 },
  progression: { startSkill: "envenom", castAction: "attack", tier: "first", scaling: "melee" },
  skillPool: ["envenom", "sand_attack", "hiding", "throw_stone", "double_attack_active"]
};

export { thiefClass };
