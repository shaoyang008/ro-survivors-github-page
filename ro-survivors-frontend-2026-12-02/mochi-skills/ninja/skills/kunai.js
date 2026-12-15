var kunaiSkill = {
  schemaVersion: 1,
  id: "kunai",
  job: "ninja",
  legacyName: "Throw Kunai",
  name: { en: "Throw Kunai", "zh-TW": "投擲飛刀" },
  icon: "nj_kunai",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1 ? "A fan of very fast kunai." : rank % 2 === 0 ? "+1 kunai." : "+20% damage.",
    "zh-TW": (rank) => rank === 1 ? "扇形投擲高速苦無。" : rank % 2 === 0 ? "+1 苦無。" : "傷害 +20%。",
    legacy: (rank) => rank === 1 ? "Abanico de kunais muy rápidos." : rank % 2 === 0 ? "+1 kunai." : "+20% daño."
  },
  requirements: { weapons: [] },
  classification: { registryType: "projectile", tags: ["projectile", "single", "physical", "neutral"] },
  stats: {
    referenceCooldown: 5,
    cooldown: 1.2,
    damage: 11,
    damageStep: 0.2,
    count: 3,
    countEveryLevels: 2,
    speed: 760,
    aim: "spread",
    spread: 0.13,
    radius: 10,
    life: 0.9,
    spin: 0,
    orientation: Math.PI / 4,
    sprite: "tex_kunai",
    spriteScale: 1
  },
  upgrades: [],
  deity: {
    damage: 0.15,
    countBase: 1,
    pierce: 0.1,
    splash: 0.15,
    splashPerRank: 0.01,
    splashRadius: 110,
    description: { en: "Kunai gains generic projectile deity effects.", "zh-TW": "苦無獲得通用投射神格效果。" },
    effects: (helpers, c2) => [
      helpers.damage(c2.damage),
      helpers.count("proyectil"),
      helpers.pierce(c2.pierce),
      helpers.splash(c2.splash, c2.splashPerRank, c2.splashRadius)
    ]
  },
  registryMetadata: {},
  behavior(id, engine, { stats: stats2 }) {
    return new engine.ProjectileSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: (rank) => stats2.damage * (1 + stats2.damageStep * Math.ceil((rank - 1) / stats2.countEveryLevels)),
      count: (rank) => stats2.count + Math.floor(rank / stats2.countEveryLevels),
      speed: stats2.speed,
      aim: stats2.aim,
      spread: stats2.spread,
      radius: stats2.radius,
      life: stats2.life,
      view: () => engine.tintedSpriteModel(stats2.sprite, stats2.spriteScale),
      orient: stats2.orientation,
      sound: "nj_throw",
      hit: () => ({ hitFx: engine.hitEffect })
    });
  }
};

export { kunaiSkill };
