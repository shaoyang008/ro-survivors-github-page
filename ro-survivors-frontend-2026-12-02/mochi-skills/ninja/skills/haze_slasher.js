var hazeSlasherStats = Object.freeze({
  cooldown: 7,
  damage: 75,
  damagePerRank: 0.2,
  radius: 120,
  radiusPerRank: 0.05,
  hideDuration: 3,
  hideDurationPerRank: 0.3,
  maxHideDuration: 5,
  hideSound: "ef_hiding",
  hideSoundVolume: 0.5,
  sound: "attack_dagger"
});
var HAZE_SLASHER_VISUAL_CONFIG = Object.freeze({
  manifestUrl: "assets/str/str_haze_slasher/manifest.json",
  scale: 1,
  playbackSpeed: 1
});
var hazeSlasherSkill = {
  schemaVersion: 1,
  id: "haze_slasher",
  job: "ninja",
  legacyName: "Haze Slasher",
  name: { en: "Haze Slasher (Kasumikiri)", "zh-TW": "霧割（Kasumikiri）" },
  localization: { mode: "authored" },
  icon: "nj_kasumikiri",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1
      ? `Slash nearby enemies in a short-range physical area and hide for ${hazeSlasherStats.hideDuration} seconds.`
      : `+${Math.round(hazeSlasherStats.damagePerRank * 100)}% damage and +${Math.round(hazeSlasherStats.radiusPerRank * 100)}% area. Hiding lasts up to ${hazeSlasherStats.maxHideDuration} seconds.`,
    "zh-TW": (rank) => rank === 1
      ? `以短距離物理斬擊攻擊周圍敵人，並隱身 ${hazeSlasherStats.hideDuration} 秒。`
      : `傷害 +${Math.round(hazeSlasherStats.damagePerRank * 100)}%，範圍 +${Math.round(hazeSlasherStats.radiusPerRank * 100)}%；隱身時間最高 ${hazeSlasherStats.maxHideDuration} 秒。`,
    legacy: () => "Slash nearby enemies."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "aoe",
    tags: ["aura", "area", "melee", "physical", "neutral"]
  },
  stats: hazeSlasherStats,
  upgrades: [],
  deity: { effects: () => [] },
  registryMetadata: {},
  behavior(id, engine, { stats: stats2 }) {
    let weapon;
    weapon = new engine.AuraSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      radius: engine.relativeScale(stats2.radius, stats2.radiusPerRank),
      sound: stats2.sound,
      cast: (game) => {
        const duration = Math.min(
          stats2.maxHideDuration,
          stats2.hideDuration + stats2.hideDurationPerRank * (weapon.level - 1)
        );
        engine.playSound(stats2.hideSound, stats2.hideSoundVolume);
        game.hidePlayer(duration);
      },
      fx: (game, x, y) => {
        if (engine.sharedFxAvailable?.()) {
          engine.sharedFx(game).frameSequence({
            ...HAZE_SLASHER_VISUAL_CONFIG,
            anchor: { x, y },
            onError: (error) => console.warn("[haze-slasher-visual]", error)
          });
        }
        return null;
      }
    });
    return weapon;
  }
};

export { hazeSlasherSkill };
