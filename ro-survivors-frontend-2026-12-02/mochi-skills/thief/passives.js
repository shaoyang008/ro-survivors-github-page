var passives = [
  {
    schemaVersion: 1,
    id: "double_attack",
    job: "thief",
    name: { en: "Double Attack", "zh-TW": "二刀連擊" },
    description: { en: "+5% double cast.", "zh-TW": "+5% 雙重詠唱。" },
    descriptionKey: "+5% de doble casteo.",
    icon: "tf_double",
    maxLevel: 5,
    classification: { type: "passive", targeting: "self" },
    effects: [{ type: "stat", stat: "doubleChance", perRank: 0.05 }]
  },
  {
    schemaVersion: 1,
    id: "improve_dodge",
    job: "thief",
    name: { en: "Improve Dodge", "zh-TW": "殘影" },
    description: { en: "+4% Flee and +3% speed.", "zh-TW": "+4% 迴避與 +3% 速度。" },
    descriptionKey: "+4% de Flee y +3% de velocidad.",
    icon: "tf_miss",
    maxLevel: 5,
    classification: { type: "passive", targeting: "self" },
    effects: [
      { type: "stat", stat: "flee", perRank: 0.04 },
      { type: "stat", stat: "speedMult", perRank: 0.03 }
    ]
  },
  {
    schemaVersion: 1,
    id: "steal",
    job: "thief",
    name: { en: "Steal", "zh-TW": "偷竊" },
    description: { en: "+6% chance for a monster to drop extra EXP.", "zh-TW": "怪物有 +6% 機率額外掉落經驗。" },
    descriptionKey: "+6% de probabilidad de que un monstruo suelte EXP extra.",
    icon: "tf_steal",
    maxLevel: 5,
    classification: { type: "passive", targeting: "self" },
    effects: [{ type: "stat", stat: "extraGemChance", perRank: 0.06 }]
  }
];

export { passives as thiefPassives };
