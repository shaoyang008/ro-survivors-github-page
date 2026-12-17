var shadowSlashStats = Object.freeze({
  cooldown: 6,
  damage: 95,
  damagePerRank: 0.2,
  range: 140,
  sound: "attack_dagger"
});
var SHADOW_SLASH_VISUAL_CONFIG = Object.freeze({
  manifestUrl: "assets/str/str_shadow_slash/manifest.json",
  scale: 1,
  playbackSpeed: 1
});
var shadowSlashSkill = {
  schemaVersion: 1,
  id: "shadow_slash",
  job: "ninja",
  legacyName: "Shadow Slash",
  name: { en: "Shadow Slash (Kagekiri)", "zh-TW": "影子切（Kagekiri）" },
  localization: { mode: "authored" },
  icon: "nj_kirikage",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1 ? "Slash the nearby enemy with the lowest remaining HP percentage." : `+${Math.round(shadowSlashStats.damagePerRank * 100)}% damage.`,
    "zh-TW": (rank) => rank === 1 ? "斬擊攻擊範圍內剩餘生命百分比最低的敵人。" : `傷害 +${Math.round(shadowSlashStats.damagePerRank * 100)}%。`,
    legacy: () => "Slash a nearby enemy."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "multi",
    tags: ["melee", "single", "physical", "neutral"]
  },
  stats: shadowSlashStats,
  upgrades: [],
  deity: { effects: () => [] },
  registryMetadata: {},
  behavior(id, engine, { stats: stats2 }) {
    const weapon = new engine.TargetedStrikeSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      count: engine.constant(1),
      target: "nearest",
      melee: true,
      range: stats2.range,
      sound: stats2.sound,
      fx: (game, x, y) => {
        if (engine.sharedFxAvailable?.()) {
          engine.sharedFx(game).frameSequence({
            ...SHADOW_SLASH_VISUAL_CONFIG,
            anchor: { x, y },
            onError: (error) => console.warn("[shadow-slash-visual]", error)
          });
        }
        return null;
      }
    });
    weapon.pick = (game, count) => {
      const mod = weapon.mod(game);
      const reach = stats2.range * game.stats.reachMult * (1 + mod.reach) + 30;
      return game.nearestEnemies(Number.POSITIVE_INFINITY, reach)
        .filter((enemy) => !enemy.removed && Number.isFinite(enemy.hp) && Number.isFinite(enemy.maxHp) && enemy.maxHp > 0)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
        .slice(0, count);
    };
    return weapon;
  }
};

export { shadowSlashSkill };
