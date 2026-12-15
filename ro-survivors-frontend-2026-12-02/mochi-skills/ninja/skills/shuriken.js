var shurikenSkill = {
  schemaVersion: 1,
  id: "shuriken",
  job: "ninja",
  legacyName: "Throw Shuriken",
  name: { en: "Throw Shuriken", "zh-TW": "投擲飛鏢" },
  icon: "nj_syuriken",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1 ? "Piercing shurikens." : rank % 2 === 1 ? "+1 shuriken." : "+25% damage.",
    "zh-TW": (rank) => rank === 1 ? "貫穿敵人的手裏劍。" : rank % 2 === 1 ? "+1 手裏劍。" : "傷害 +25%。",
    legacy: (rank) => rank === 1 ? "Shurikens que perforan." : rank % 2 === 1 ? "+1 shuriken." : "+25% daño."
  },
  requirements: { weapons: [] },
  classification: { registryType: "projectile", tags: ["projectile", "single", "physical", "neutral"] },
  stats: {
    referenceCooldown: 4,
    cooldown: 0.8,
    damage: 13,
    damageStep: 0.25,
    count: 1,
    countEveryLevels: 2,
    speed: 540,
    aim: "each",
    stagger: 0.06,
    pierce: 1,
    pierceEveryLevels: 4,
    spin: 18,
    radius: 12,
    sprite: "tex_shuriken",
    spriteScale: 1
  },
  upgrades: [],
  deity: {
    damage: 0.15,
    countBase: 1,
    countStep: 1 / 2,
    pierceBase: 0.1,
    pierceEvery: 1,
    splash: 0.15,
    splashPerRank: 0.01,
    splashRadius: 110,
    description: { en: "Shuriken gains damage, projectiles, pierce and splash.", "zh-TW": "手裏劍提升傷害、數量、貫穿與濺射。" },
    effects: (helpers, c2) => [
      helpers.damage(c2.damage),
      helpers.count("proyectil"),
      helpers.pierce(c2.pierceBase),
      helpers.splash(c2.splash, c2.splashPerRank, c2.splashRadius)
    ]
  },
  registryMetadata: {},
  behavior(id, engine, { stats: stats2 }) {
    return new engine.ProjectileSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: (rank) => stats2.damage * (1 + stats2.damageStep * Math.floor(rank / 2)),
      count: engine.steppedCount(stats2.count, stats2.countEveryLevels),
      speed: stats2.speed,
      aim: stats2.aim,
      stagger: stats2.stagger,
      pierce: (rank) => stats2.pierce + Math.floor(rank / stats2.pierceEveryLevels),
      spin: stats2.spin,
      radius: stats2.radius,
      view: () => engine.tintedSpriteModel(stats2.sprite, stats2.spriteScale),
      sound: "nj_throw",
      hit: () => ({ hitFx: engine.hitEffect })
    });
  }
};

export { shurikenSkill };
