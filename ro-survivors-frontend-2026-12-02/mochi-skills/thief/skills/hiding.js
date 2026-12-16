import { hidingMastery } from "../mechanics/config.js";

const hidingSkill = {
  schemaVersion: 1,
  id: "hiding",
  job: "thief",
  name: { en: "Hiding", "zh-TW": "隱匿" },
  description: {
    en: ["Every so often you hide for 1.8 s: enemies can't touch you and you move faster. When you come out you deal 10% more damage for 4 s."],
    "zh-TW": ["每隔一段時間隱身 1.8 秒：敵人碰不到你且你移動更快。現身後 4 秒內傷害提高 10%。"]
  },
  descriptionKey(level, definition) {
    const { hideDuration, ambushDuration } = definition.stats;
    return `Cada cierto tiempo te ocultas ${String(hideDuration).replace(".", ",")} s: los enemigos no te tocan y vas más rápido. Al salir haces un 10% más de daño durante ${ambushDuration} s.`;
  },
  icon: "tf_hiding",
  maxLevel: 6,
  classification: { type: "buff", targeting: "self", damageType: "none", element: "neutral", tags: ["buff"] },
  requirements: { weapons: [] },
  stats: {
    cooldown: 12,
    referenceCooldown: 20,
    activationRadius: 90,
    hideDuration: 1.8,
    ambushDuration: 4,
    masteryDuration: hidingMastery.duration,
    masteryHaste: hidingMastery.haste,
    masteryCrit: hidingMastery.criticalChance,
    durationNote: "del daño al salir",
    sound: "ef_hiding",
    soundVolume: 0.5
  },
  upgrades: [{ key: "dmg", label: "Daño al salir", base: 0.1, step: 0.02, fmt: "pct" }],
  deity: {
    hastePerRank: 0.12,
    durationBase: 0.25,
    durationPerRank: 0.25,
    smokeRadius: 160,
    smokeBlindDuration: 2,
    smokeKnockback: 160,
    effects(helpers, config) {
      if (![
        config.hastePerRank,
        config.durationBase,
        config.durationPerRank,
        config.smokeRadius,
        config.smokeBlindDuration,
        config.smokeKnockback
      ].every((value) => Number.isFinite(value) && value >= 0)) {
        throw new Error("Invalid Hiding deity configuration");
      }
      return [
        helpers.haste(config.hastePerRank),
        {
          ...helpers.duration(config.durationBase, config.durationPerRank),
          text: (rank) => `${helpers.formatModifier("duration", config.durationBase + config.durationPerRank * rank)} del daño al salir`
        },
        {
          text: () => `Bomba de humo: al ocultarte sueltas una nube de humo que ciega ${config.smokeBlindDuration} s a los enemigos de alrededor y los aparta`,
          mod: () => {
          }
        }
      ];
    }
  },
  registryMetadata: "source",
  requiredCapabilities: ["BuffSkill", "constant", "playSound", "talentEnabled", "hidingFan", "hidingDeity"],
  validate({ id: id2, stats }) {
    for (const key of ["activationRadius", "hideDuration", "ambushDuration", "masteryDuration", "masteryHaste", "masteryCrit", "soundVolume"]) {
      if (!Number.isFinite(stats[key]) || stats[key] < 0) throw new Error(`Invalid skill-specific stats: ${id2}`);
    }
    if (!stats.sound || !stats.durationNote) throw new Error(`Invalid skill-specific stats: ${id2}`);
  },
  behavior(id2, api, definition) {
    const { stats } = definition;
    const instance = new api.runtime.BuffSkill(id2, api.scale({ type: "constant", value: stats.cooldown }), (game, level, weapon) => {
      if (!game.enemiesInRadius(game.player.x, game.player.y, stats.activationRadius).length) return false;
      api.runtime.playSound(stats.sound, stats.soundVolume);
      game.hidePlayer(stats.hideDuration);
      game.schedule(stats.hideDuration, () => {
        game.addBuff("ambush", weapon.eff("dmg"), stats.ambushDuration * weapon.dur(game), weapon.id);
        if (api.runtime.talentEnabled(game, "hidingMastery")) {
          const duration = stats.masteryDuration * weapon.dur(game);
          game.addBuff("basicHaste", stats.masteryHaste, duration, weapon.id);
          game.addBuff("basicCrit", stats.masteryCrit, duration, weapon.id);
        }
      });
      if (game.stats.hideFan > 0) game.schedule(stats.hideDuration, () => api.runtime.hidingFan(game, game.stats.hideFan));
      if (game.runItems.deityLevel(definition.id)) api.runtime.hidingDeity(game);
      return true;
    });
    instance.durNote = stats.durationNote;
    return instance;
  }
};

export { hidingSkill };
