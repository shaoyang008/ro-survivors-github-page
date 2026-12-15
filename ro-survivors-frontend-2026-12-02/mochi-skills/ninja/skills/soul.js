var soulBalance = Object.freeze({
  referenceCooldown: 25,
  cooldown: 20,
  duration: 10,
  attributeBonusBase: 0.12,
  attributeBonusStep: 0.02,
  attributeBonusRarity: Object.freeze([1, 2, 3, 4, 5]),
  cooldownReductionBase: 0,
  cooldownReductionStep: 0.05,
  cooldownReductionRarity: Object.freeze([1, 2, 3, 4, 5]),
  durationBonusBase: 0,
  durationBonusStep: 0.02,
  durationBonusRarity: Object.freeze([1, 2, 3, 4, 5])
});
var soulMasteryConfig = Object.freeze({
  growthPerSecond: 0.1,
  baseMaximum: 1,
  maximumPerRank: 0.1,
  recomputeInterval: 0.1
});
var soulSpecializationTalents = Object.freeze({
  throwing: "ninja.0.blaze_shuriken",
  stealth: "ninja.2.kunai_storm",
  ninjutsu: "ninja.1.ninjutsu_secret_art"
});
var SOUL_INT_BONUS_EXT = "ninja_focused_mind";
var specializationEffects = /* @__PURE__ */ new Map();
function registerSoulSpecializationEffect(talentId, effect) {
  if (typeof talentId !== "string" || typeof effect !== "function") {
    throw new Error("Invalid Soul specialization integration");
  }
  specializationEffects.set(talentId, effect);
  return effect;
}
function applySoulSpecializationEffects(game, engine, talentValue, duration) {
  for (const [talentId, effect] of specializationEffects) {
    const talentKey = talentId.split(".").pop();
    if (talentValue(game, talentKey) > 0) {
      effect(game, engine, talentValue(game, talentKey), duration);
    }
  }
}
var soulSkill = {
  schemaVersion: 1,
  id: "ninja_soul",
  job: "ninja",
  legacyName: "Soul",
  name: { en: "Soul", "zh-TW": "念" },
  localization: { mode: "authored" },
  icon: "nj_nen",
  maxLevel: 6,
  description: {
    en: (rank) => rank === 1 ? "For 10 seconds: +12% STR and INT." : `For ${10 + 2 * (rank - 1)} seconds: +${12 + 2 * (rank - 1)}% STR and INT.`,
    "zh-TW": (rank) => rank === 1 ? "持續 10 秒：STR 與 INT +12%。" : `持續 ${10 + 2 * (rank - 1)} 秒：STR 與 INT +${12 + 2 * (rank - 1)}%。`
  },
  requirements: { weapons: [] },
  classification: { registryType: "buff", tags: ["buff", "soul", "ninja"] },
  stats: {
    referenceCooldown: soulBalance.referenceCooldown,
    cooldown: soulBalance.cooldown,
    duration: soulBalance.duration,
    enemyRange: 500,
    recomputeDelay: 0.01,
    sound: "ac_concentration",
    soundVolume: 0.5,
    castSprite: "str_concentration",
    castSpriteScale: 1,
    castSpriteRotation: 0
  },
  upgrades: [
    {
      key: "strInt",
      name: { en: "STR and INT bonus", "zh-TW": "STR 與 INT 加成" },
      base: soulBalance.attributeBonusBase,
      step: soulBalance.attributeBonusStep,
      byRarity: soulBalance.attributeBonusRarity,
      fmt: "pct"
    },
    {
      key: "cooldown",
      name: { en: "Soul cooldown reduction", "zh-TW": "念冷卻縮短" },
      base: soulBalance.cooldownReductionBase,
      step: soulBalance.cooldownReductionStep,
      byRarity: soulBalance.cooldownReductionRarity,
      fmt: "pct"
    },
    {
      key: "duration",
      name: { en: "Soul duration", "zh-TW": "念持續時間" },
      base: soulBalance.durationBonusBase,
      step: soulBalance.durationBonusStep,
      byRarity: soulBalance.durationBonusRarity,
      fmt: "pct"
    }
  ],
  deity: {
    name: { en: "Zen", "zh-TW": "禪" },
    texts: [{
      en: (rank) => `Zen: while Soul remains continuously active, its STR and INT bonus grows by 10% of its upgraded value per second, up to ${100 + 10 * (rank - 1)}%.`,
      "zh-TW": (rank) => `禪：念持續連續啟動時，每秒使其 STR 與 INT 加成增加升級後數值的 10%，最多增加 ${100 + 10 * (rank - 1)}%。`
    }],
    description: {
      en: "Mastery grows Soul's STR and INT bonus without changing base attributes.",
      "zh-TW": "極意持續提高念的 STR 與 INT 加成，不改變角色基礎素質。"
    },
    mastery: soulMasteryConfig,
    effects: () => [{
      text: (rank) => `Zen: +10% of Soul's upgraded STR/INT bonus per second, maximum ${100 + 10 * (rank - 1)}%.`,
      mod: () => {
      }
    }]
  },
  registryMetadata: {},
  behavior(id, engine, definition) {
    const stats2 = definition.stats;
    return new engine.BuffSkill(id, engine.constant(stats2.cooldown), (game, level, self2) => {
      if (!game.nearestEnemy(stats2.enemyRange)) return false;
      engine.playSound(stats2.sound, stats2.soundVolume);
      game.player.cast();
      if (stats2.castSprite) {
        game.addFx(engine.followEffect(
          engine.sprite(
            stats2.castSprite,
            game.player.x,
            game.player.y,
            stats2.castSpriteScale ?? 1,
            stats2.castSpriteRotation ?? 0
          ),
          game.player
        ));
      }
      const bonus = self2.eff("strInt");
      const duration = stats2.duration * self2.dur(game);
      game.addBuff("strInt", bonus, duration, self2.id);
      const deityRank = game.runItems.deityLevel(id);
      if (deityRank > 0) {
        const existing = game.buffValue("soulMastery");
        game.addBuff("soulMastery", existing, duration, self2.id);
      } else {
        game.clearBuff("soulMastery");
      }
      game.recomputeStats();
      game.schedule(duration + (stats2.recomputeDelay ?? 0.01), () => game.recomputeStats());
      applySoulSpecializationEffects(
        game,
        engine,
        (target, talentId) => engine.talentValue(target, talentId),
        duration
      );
      return true;
    });
  }
};
function installSoulMasteryRuntimeHook(hooks) {
  (hooks.statModifiers ??= []).push((game, stats2) => {
    const baseBonus = game.buffValue("strInt");
    if (baseBonus <= 0) return;
    const mastery = game.buffValue("soulMastery");
    const intMagnitude = 1 + (stats2.ext?.[SOUL_INT_BONUS_EXT] ?? 0);
    stats2.str *= 1 + baseBonus * (1 + mastery);
    stats2.int *= 1 + baseBonus * intMagnitude * (1 + mastery);
  });
  hooks.tick.push((game, delta) => {
    const soulActive = game.buffValue("strInt") > 0;
    const masteryBuff = game.buffs.get("soulMastery");
    if (!soulActive) {
      if (masteryBuff) {
        game.clearBuff("soulMastery");
        game.recomputeStats();
      }
      return;
    }
    const rank = game.runItems.deityLevel("ninja_soul");
    if (rank <= 0) {
      if (masteryBuff) {
        game.clearBuff("soulMastery");
        game.recomputeStats();
      }
      return;
    }
    if (!masteryBuff) return;
    const maximum = soulMasteryConfig.baseMaximum + soulMasteryConfig.maximumPerRank * (rank - 1);
    const previous = masteryBuff.value;
    masteryBuff.value = Math.min(
      maximum,
      previous + soulMasteryConfig.growthPerSecond * delta
    );
    masteryBuff.recomputeAcc = (masteryBuff.recomputeAcc ?? 0) + delta;
    if (masteryBuff.value !== previous && masteryBuff.recomputeAcc >= soulMasteryConfig.recomputeInterval) {
      masteryBuff.recomputeAcc %= soulMasteryConfig.recomputeInterval;
      game.recomputeStats();
    }
  });
}

export { soulSkill, installSoulMasteryRuntimeHook };
