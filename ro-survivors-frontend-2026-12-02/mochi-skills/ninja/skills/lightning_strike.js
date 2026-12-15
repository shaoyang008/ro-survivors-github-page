var lightningStrikeSkill = {
  schemaVersion: 1,
  id: "lightning_strike",
  job: "ninja",
  legacyName: "Lightning Strike",
  name: { en: "Lightning Strike", "zh-TW": "雷擊碎" },
  icon: "nj_raigekisai",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1 ? "An electric discharge around you." : "+20% damage and +10% area.",
    "zh-TW": (rank) => rank === 1 ? "對周圍釋放電擊。" : "傷害 +20%，範圍 +10%。",
    legacy: (rank) => rank === 1 ? "Descarga eléctrica a tu alrededor." : "+20% daño y +10% área."
  },
  requirements: { weapons: [] },
  classification: { registryType: "aoe", tags: ["aura", "area", "magic", "wind"] },
  stats: {
    referenceCooldown: 12,
    cooldown: 4,
    damage: 26,
    damagePerRank: 0.2,
    radius: 130,
    radiusPerRank: 0.1,
    halo: 11065599
  },
  upgrades: [],
  deity: {
    damage: 0.15,
    area: 0.15,
    areaPerRank: 0.03,
    stunChance: 0.1,
    stunPerRank: 0.01,
    stun: 1,
    description: { en: "Lightning Strike gains the generic wind deity effects.", "zh-TW": "雷擊獲得通用風屬性神格效果。" },
    effects: (helpers, c2) => [
      helpers.damage(c2.damage),
      helpers.area(c2.area, c2.areaPerRank),
      {
        text: (rank) => `${helpers.percent(c2.stunChance + c2.stunPerRank * rank)} de aturdir 1 s`,
        mod: (values, rank) => {
          values.hit.stunChance = (values.hit.stunChance ?? 0) + c2.stunChance + c2.stunPerRank * rank;
          values.hit.stun = Math.max(values.hit.stun ?? 0, c2.stun);
        }
      }
    ]
  },
  registryMetadata: { cast: ["area", "wind"] },
  behavior(id, engine, { stats: stats2 }) {
    return new engine.AuraSkill(id, {
      halo: stats2.halo,
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      radius: engine.relativeScale(stats2.radius, stats2.radiusPerRank),
      sound: "ef_thunderstorm",
      fx: (game, x, y, radius) => engine.sprite("str_setsudan", x, y, radius / stats2.radius, 0)
    });
  }
};

export { lightningStrikeSkill };
