const throwStoneSkill = {
  schemaVersion: 1,
  id: "throw_stone",
  job: "thief",
  name: { en: "Throw Stone", "zh-TW": "投擲石頭" },
  description: {
    en: ["Throws a stone at the nearest enemy: a solid hit that stuns it.", "+25% damage and longer stun."],
    "zh-TW": ["向最近的敵人丟石頭：紮實的一擊並使其暈眩。", "+25% 傷害並延長暈眩。"]
  },
  descriptionKeys: [
    "Tira una piedra al enemigo más cercano: un buen golpe que lo aturde.",
    "+25% daño y aturdimiento más largo."
  ],
  icon: "tf_throwstone",
  maxLevel: 8,
  classification: {
    type: "projectile",
    targeting: "single",
    damageType: "physical",
    element: "neutral",
    tags: ["melee", "projectile", "single", "physical", "neutral"]
  },
  requirements: { weapons: [] },
  stats: {
    cooldown: 2.5,
    referenceCooldown: 6,
    damage: 32.4 * 1.05,
    damagePerLevel: 0.25,
    damageUsesDivisor: false,
    count: 1,
    speed: 560,
    aim: "spread",
    radius: 11,
    lifetime: 1.1,
    spin: 10,
    sprite: "tex_stone",
    spriteScale: 0.8,
    sound: "nj_throw",
    openFan: true,
    countCards: 3,
    targetCards: 1,
    aspects: ["dmg", "cd", "count", "targets"],
    stunChance: 1,
    hitSound: "ef_hit2"
  },
  upgrades: [{ key: "stun", label: "Aturdimiento", base: 1.15, step: 0.2, fmt: "s" }],
  deity: {
    damagePerRank: 0.15,
    ricochetCount: 2,
    ricochetDamage: 0.7,
    effects(helpers, config) {
      if (![config.damagePerRank, config.ricochetDamage].every((value) => Number.isFinite(value) && value >= 0) || !Number.isInteger(config.ricochetCount) || config.ricochetCount < 0) {
        throw new Error("Invalid Throw Stone deity configuration");
      }
      return [
        helpers.damage(config.damagePerRank),
        {
          text: () => `Rebote: la piedra rebota a ${config.ricochetCount} enemigos cercanos más con un ${helpers.percent(config.ricochetDamage)} de su daño y también los aturde`,
          mod: () => {
          }
        }
      ];
    }
  },
  registryMetadata: "source",
  requiredCapabilities: ["ProjectileSkill", "constant", "relativeScale", "sprite", "hitEffect", "stoneShatter", "stoneRicochet"],
  validate({ id: id2, stats }) {
    for (const key of ["count", "speed", "radius", "lifetime", "spin", "spriteScale", "countCards", "targetCards", "stunChance"]) {
      if (!Number.isFinite(stats[key]) || stats[key] < 0) throw new Error(`Invalid skill-specific stats: ${id2}`);
    }
    if (!stats.sprite || !stats.sound || !stats.hitSound || stats.aim !== "spread" || typeof stats.openFan !== "boolean" || !Array.isArray(stats.aspects) || stats.aspects.some((aspect) => typeof aspect !== "string")) {
      throw new Error(`Invalid skill-specific stats: ${id2}`);
    }
  },
  behavior(id2, api, definition) {
    const { stats } = definition;
    return new api.runtime.ProjectileSkill(id2, {
      ...api.projectileStats(stats),
      view: () => api.runtime.sprite(stats.sprite, stats.spriteScale),
      hit: (level, weapon) => ({
        stun: weapon.eff("stun"),
        stunChance: stats.stunChance,
        hitFx: api.runtime.hitEffect,
        sound: stats.hitSound,
        afterHit: (game, target, damage) => {
          api.runtime.stoneShatter(game, target, damage);
          if (game.runItems.deityLevel(definition.id)) api.runtime.stoneRicochet(game, target, damage);
        }
      })
    });
  }
};

export { throwStoneSkill };
