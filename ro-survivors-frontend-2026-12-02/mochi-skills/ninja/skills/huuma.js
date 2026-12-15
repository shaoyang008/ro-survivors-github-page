var huumaSkill = {
  schemaVersion: 1,
  id: "huuma",
  job: "ninja",
  legacyName: "Throw Huuma Shuriken",
  name: { en: "Throw Huuma Shuriken", "zh-TW": "投擲風魔飛鏢" },
  icon: "nj_huuma",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1 ? "A giant shuriken returns after piercing everything." : "+20% damage.",
    "zh-TW": (rank) => rank === 1 ? "貫穿所有敵人的巨大手裏劍會返回。" : "傷害 +20%。",
    legacy: (rank) => rank === 1 ? "Shuriken gigante que va y vuelve atravesándolo todo." : "+20% daño."
  },
  requirements: { weapons: [] },
  classification: { registryType: "projectile", tags: ["projectile", "pierce", "return", "physical", "neutral"] },
  stats: {
    referenceCooldown: 8,
    cooldown: 3,
    damage: 26,
    damagePerRank: 0.2,
    count: 1,
    speed: 380,
    aim: "spread",
    pierce: 99,
    returns: true,
    spin: 14,
    radius: 28,
    life: 1.8,
    sprite: "tex_huuma",
    spriteScale: 2.4
  },
  upgrades: [],
  deity: {
    damage: 0.15,
    count: 1,
    pierceBase: 0.1,
    pierceEvery: 1,
    splash: 0.15,
    splashPerRank: 0.01,
    splashRadius: 110,
    description: { en: "Huuma gains generic returning projectile deity effects.", "zh-TW": "風魔手裏劍獲得通用返回投射神格效果。" },
    effects: (helpers, c2) => [
      helpers.damage(c2.damage),
      helpers.count("proyectil"),
      helpers.area(0.1, 0.02),
      helpers.splash(c2.splash, c2.splashPerRank, c2.splashRadius)
    ]
  },
  registryMetadata: { cast: ["single", "neutral"] },
  behavior(id, engine, { stats: stats2 }) {
    return new engine.ProjectileSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      count: engine.constant(stats2.count),
      speed: stats2.speed,
      aim: stats2.aim,
      pierce: engine.constant(stats2.pierce),
      returns: stats2.returns,
      spin: stats2.spin,
      radius: stats2.radius,
      life: stats2.life,
      view: () => engine.tintedSpriteModel(stats2.sprite, stats2.spriteScale),
      sound: "nj_throw",
      hit: () => ({ hitFx: engine.hitEffect })
    });
  }
};

export { huumaSkill };
