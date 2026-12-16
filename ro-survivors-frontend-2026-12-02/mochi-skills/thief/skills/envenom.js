const envenomSkill = {
  schemaVersion: 1,
  id: "envenom",
  job: "thief",
  name: { en: "Envenom", "zh-TW": "施毒" },
  description: {
    en: ["Quick stab that poisons (damage over time). With a bow, it fires a poison arrow.", "+20% damage and poison."],
    "zh-TW": ["帶毒的快速刺擊（持續傷害）。裝備弓時，改為射出毒箭。", "+20% 傷害與毒性。"]
  },
  descriptionKeys: [
    "Puñalada rápida que envenena (daño continuo). Con arco, dispara una flecha de veneno.",
    "+20% daño y veneno."
  ],
  icon: "tf_poison",
  maxLevel: 8,
  classification: {
    type: "melee",
    targeting: "single",
    damageType: "physical",
    element: "neutral",
    tags: ["melee", "single", "physical", "neutral"]
  },
  requirements: { weapons: [] },
  stats: {
    cooldown: 0.5,
    referenceCooldown: 2.5,
    damage: 92,
    damagePerLevel: 0.2,
    damageUsesDivisor: true,
    range: 85,
    poisonDamage: 37.95,
    hitEffect: { texture: "tex_pok1", count: 10, tint: 16757759, duration: 1e3, spread: 128, scale: 0.5 },
    arrow: { scale: 1, poisoned: true },
    sound: "ef_poisonattack"
  },
  upgrades: [{ key: "poison", label: "Daño del veneno", base: 1, step: 0.2, fmt: "pct" }],
  deity: {
    damagePerRank: 0.2,
    poisonBonusBase: 0.2,
    poisonBonusPerLevel: 0.05,
    poisonMaxStacks: 3,
    effects(helpers, config) {
      if (![config.damagePerRank, config.poisonBonusBase, config.poisonBonusPerLevel].every((value) => Number.isFinite(value) && value >= 0) || !Number.isInteger(config.poisonMaxStacks) || config.poisonMaxStacks < 0) {
        throw new Error("Invalid Envenom deity configuration");
      }
      return [
        helpers.damage(config.damagePerRank),
        {
          text: (rank) => `Toxina virulenta: cada puñalada de Envenom sobre un enemigo que ya tiene su veneno lo hace un ${helpers.percent(config.poisonBonusBase + config.poisonBonusPerLevel * (rank - 1))} más fuerte, hasta ${config.poisonMaxStacks} veces`,
          mod: () => {
          }
        }
      ];
    }
  },
  registryMetadata: "source",
  requiredCapabilities: ["Skill", "constant", "relativeScale", "particleEffect", "poisonArrow"],
  validate({ id: id2, stats }) {
    const effect = stats.hitEffect;
    if (!Number.isFinite(stats.poisonDamage) || stats.poisonDamage < 0 || !effect || typeof effect.texture !== "string" || !effect.texture || !Number.isInteger(effect.count) || effect.count < 0 || !Number.isFinite(effect.tint) || !Number.isFinite(effect.duration) || effect.duration < 0 || !Number.isFinite(effect.spread) || effect.spread < 0 || !Number.isFinite(effect.scale) || effect.scale < 0 || !stats.arrow || !Number.isFinite(stats.arrow.scale) || stats.arrow.scale < 0 || typeof stats.arrow.poisoned !== "boolean" || typeof stats.sound !== "string" || !stats.sound) {
      throw new Error(`Invalid skill-specific stats: ${id2}`);
    }
  },
  behavior(id2, api, definition) {
    const { stats } = definition;
    return new api.runtime.Skill(id2, {
      ...api.meleeStats(stats),
      hit: (level, weapon) => ({
        poison: stats.poisonDamage * weapon.eff("poison"),
        hitFx: (x, y) => api.runtime.particleEffect(x, y, stats.hitEffect)
      }),
      sound: stats.sound,
      bow: { model: (game) => api.runtime.poisonArrow(game, stats.arrow) }
    });
  }
};

export { envenomSkill };
