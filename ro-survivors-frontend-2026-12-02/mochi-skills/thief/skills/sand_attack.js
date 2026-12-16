const sandAttackSkill = {
  schemaVersion: 1,
  id: "sand_attack",
  job: "thief",
  name: { en: "Sand Attack", "zh-TW": "噴砂" },
  description: {
    en: ["You throw a fan of sand: it damages every enemy in front of you and blinds them for 2.3 s (blinded enemies wander without attacking)."],
    "zh-TW": ["撒出扇形沙子：傷害前方所有敵人並致盲 2.3 秒（致盲的敵人會四處遊蕩不攻擊）。"]
  },
  descriptionKey(level, definition) {
    const { blindBase, blindPerLevel } = definition.stats;
    const duration = String(Math.round((blindBase + blindPerLevel * level) * 10) / 10).replace(".", ",");
    return `Lanzas un puñado de arena en abanico: daña a todos los enemigos que tienes delante y los ciega ${duration} s (deambulan sin atacar).`;
  },
  icon: "tf_sprinklesand",
  maxLevel: 8,
  classification: {
    type: "melee",
    targeting: "area",
    damageType: "physical",
    element: "earth",
    tags: ["melee", "area", "physical", "earth"]
  },
  requirements: { weapons: [] },
  stats: {
    cooldown: 2.4,
    referenceCooldown: 7,
    damage: 22,
    damagePerLevel: 0.2,
    damageUsesDivisor: false,
    range: 180,
    rangePerLevel: 0.06,
    blindBase: 2,
    blindPerLevel: 0.3,
    knockback: 30,
    coneDamage: 1,
    coneAngle: 100,
    stormOffset: 0.6,
    stormRadius: 0.5,
    sound: "nj_throw",
    hitSound: "ef_hit2"
  },
  upgrades: [{ key: "blind", label: "Ceguera", base: 2.3, step: 0.3, fmt: "s" }],
  deity: {
    damagePerRank: 0.15,
    areaBase: 0.1,
    areaPerRank: 0.02,
    stormDuration: 3,
    blindDuration: 1.5,
    slowDuration: 3,
    effects(helpers, config) {
      if (![
        config.damagePerRank,
        config.areaBase,
        config.areaPerRank,
        config.stormDuration,
        config.blindDuration,
        config.slowDuration
      ].every((value) => Number.isFinite(value) && value >= 0)) {
        throw new Error("Invalid Sand Attack deity configuration");
      }
      return [
        helpers.damage(config.damagePerRank),
        helpers.area(config.areaBase, config.areaPerRank),
        {
          text: () => `Tormenta de arena: la arena se queda flotando ${config.stormDuration} s delante de ti; ciega a los que la cruzan y los ralentiza un 50% durante ${config.slowDuration} s`,
          mod: () => {
          }
        }
      ];
    }
  },
  registryMetadata: "source",
  requiredCapabilities: ["Skill", "constant", "relativeScale", "sandstorm", "coneEffect", "cosAngle", "sinAngle"],
  validate({ id: id2, stats }) {
    for (const key of ["blindBase", "blindPerLevel", "knockback", "coneDamage", "coneAngle", "stormOffset", "stormRadius"]) {
      if (!Number.isFinite(stats[key]) || stats[key] < 0) throw new Error(`Invalid skill-specific stats: ${id2}`);
    }
    if (!stats.sound || !stats.hitSound) throw new Error(`Invalid skill-specific stats: ${id2}`);
  },
  behavior(id2, api, definition) {
    const { stats } = definition;
    return new api.runtime.Skill(id2, {
      ...api.meleeStats(stats),
      sound: stats.sound,
      hit: (level, weapon) => ({ blind: weapon.eff("blind"), knock: stats.knockback, sound: stats.hitSound }),
      cone: {
        pct: stats.coneDamage,
        angle: stats.coneAngle,
        fx: (game, x, y, angle, radius, extra) => {
          if (game.runItems.deityLevel(definition.id)) {
            api.runtime.sandstorm(
              game,
              x + api.runtime.cosAngle(angle) * radius * stats.stormOffset,
              y + api.runtime.sinAngle(angle) * radius * stats.stormOffset,
              radius * stats.stormRadius
            );
          }
          return api.runtime.coneEffect(game, x, y, angle, radius, extra);
        }
      }
    });
  }
};

export { sandAttackSkill };
