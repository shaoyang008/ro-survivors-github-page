var flipTatamiStats = Object.freeze({
  cooldown: 15,
  damage: 55,
  damagePerRank: 0.2,
  radius: 130,
  radiusPerRank: 0.05,
  barrierAbsorptionPercent: 0.1,
  sound: "nj_tatami_gaeshi"
});
var FLIP_TATAMI_VISUAL_CONFIG = Object.freeze({
  manifestUrl: "assets/str/str_tatami_gaeshi/manifest.json",
  scale: 1,
  playbackSpeed: 1
});
var flipTatamiSkill = {
  schemaVersion: 1,
  id: "flip_tatami",
  job: "ninja",
  legacyName: "Flip Tatami",
  name: { en: "Flip Tatami (Tatami Gaeshi)", "zh-TW": "榻榻米攻擊（Tatami Gaeshi）" },
  localization: { mode: "authored" },
  icon: "nj_tatamigaeshi",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1 ? "Strike enemies around you with a physical area attack." : `+${Math.round(flipTatamiStats.damagePerRank * 100)}% damage and +${Math.round(flipTatamiStats.radiusPerRank * 100)}% area.`,
    "zh-TW": (rank) => rank === 1 ? "以玩家為中心發動物理範圍攻擊。" : `傷害 +${Math.round(flipTatamiStats.damagePerRank * 100)}%，範圍 +${Math.round(flipTatamiStats.radiusPerRank * 100)}%。`,
    legacy: () => "Strike enemies around you."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "aoe",
    tags: ["aura", "area", "melee", "physical", "neutral"]
  },
  stats: flipTatamiStats,
  upgrades: [],
  deity: { effects: () => [] },
  registryMetadata: {},
  behavior(id, engine, { stats: stats2 }) {
    return new engine.AuraSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      radius: engine.relativeScale(stats2.radius, stats2.radiusPerRank),
      sound: stats2.sound,
      fx: (game, x, y) => {
        if (engine.sharedFxAvailable?.()) {
          engine.sharedFx(game).frameSequence({
            ...FLIP_TATAMI_VISUAL_CONFIG,
            anchor: { x, y },
            onError: (error) => console.warn("[flip-tatami-visual]", error)
          });
        }
        return null;
      }
    });
  }
};

export { flipTatamiSkill };
