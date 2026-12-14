// MOCHI_NINJA_REWORK_V1 — definitions extracted from the supplied production runtime.
import {createSharedFxRuntime,canUseSharedFxAssets} from "./fx.js";
// src/classes/ninja/class.js
var ninjaClass = {
  schemaVersion: 1,
  id: "ninja",
  name: { en: "Ninja", "zh-TW": "忍者" },
  description: { en: "A storm of thrown shurikens.", "zh-TW": "投擲手裏劍形成暴雨。" },
  descriptionKey: "Lluvia de shurikens.",
  preserveLegacyTranslations: true,
  stats: { health: 90, speed: 165, armor: 0 },
  progression: { startSkill: "shuriken", castAction: "attack", tier: "extended", scaling: "ranged" },
  skillPool: ["shuriken", "kunai", "huuma", "flaming_petals", "freezing_spear", "wind_blade", "ninja_soul"]
};

// src/classes/ninja/passives.js
var passive5 = (id, name, icon, description, descriptionKey, effects) => ({
  schemaVersion: 1,
  id,
  job: "ninja",
  name,
  icon,
  maxLevel: 5,
  description,
  descriptionKey,
  legacyDescription: () => descriptionKey,
  classification: { type: "passive", targeting: "self" },
  effects
});
var passives8 = [
  passive5(
    "dagger_throwing",
    { en: "Dagger Throwing Practice", "zh-TW": "飛刀修練" },
    "nj_tobidougu",
    { en: "+8% damage and +6% projectile speed.", "zh-TW": "傷害 +8%，投射速度 +6%。" },
    "+8% de daño y +6% velocidad de proyectiles.",
    [{ type: "stat", stat: "damageMult", perRank: 0.08 }, { type: "stat", stat: "projSpeedMult", perRank: 0.06 }]
  ),
  passive5(
    "cicada",
    { en: "Cicada Skin Shed", "zh-TW": "金蟬脫殼" },
    "nj_utsusemi",
    { en: "+5% Flee.", "zh-TW": "迴避 +5%。" },
    "+5% de Flee.",
    [{ type: "stat", stat: "flee", perRank: 0.05 }]
  )
];
// src/classes/ninja/skills/shuriken.js
var skill51 = {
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

// src/classes/ninja/skills/kunai.js
var skill52 = {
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

// src/classes/ninja/skills/huuma.js
var skill53 = {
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

// src/classes/ninja/marks.js
var NINJA_MARK_IDS = Object.freeze({
  burn: "ninja_burn_mark",
  conduction: "ninja_conduction_mark",
  frost: "ninja_frost_mark"
});
var ninjaMarkVisualConfig = Object.freeze({
  burn: Object.freeze({ color: 16738877, minIntensity: 0.35, maxIntensity: 0.95 }),
  burnDamageColor: 16752704,
  conduction: Object.freeze({ color: 8191823, intensity: 0.85 }),
  frost: Object.freeze({ color: 6740479, minIntensity: 0.35, maxIntensity: 0.95 }),
  maxStacks: 10
});
var ninjaMarkConfig = Object.freeze({
  burn: Object.freeze({
    maxStacks: 10,
    duration: 10,
    damageTakenPerStack: 0.5
  }),
  conduction: Object.freeze({
    duration: 6,
    damageTaken: 0.1
  }),
  frost: Object.freeze({
    maxStacks: 10,
    duration: 6,
    slowPerStack: 0.03,
    maxSlow: 0.3,
    bossSlowMultiplier: 0.5
  }),
  crimsonPetalScatter: Object.freeze({
    baseDpsRatio: 0.05,
    duration: 10,
    baseRadius: 150,
    rankDpsStep: 0.05,
    rankRadiusStep: 0.05,
    tickInterval: 0.5
  })
});
var crimsonPetalScatterDeathProcessed = /* @__PURE__ */ new WeakSet();
function activeSoul(game) {
  return !!game && typeof game.buffValue === "function" && game.buffValue("strInt") > 0;
}
var NINJA_MARKS_UNLOCK_TALENT = "ninjutsu_secret_art";
function unlockedNinjutsu(game, talentValue) {
  return typeof talentValue === "function" && talentValue(game, NINJA_MARKS_UNLOCK_TALENT) > 0;
}
function ninjaMarksEnabled(game, talentValue) {
  return activeSoul(game) && unlockedNinjutsu(game, talentValue);
}
function liveMark(mark, game) {
  return !!mark && mark.until > game.time;
}
function applyNinjaBurnMark(game, enemy, _sourceCoefficient, talentValue) {
  if (!ninjaMarksEnabled(game, talentValue) || !enemy || enemy.dead || enemy.removed) return false;
  const now = game.time;
  const existing = enemy.ninjaBurnMark;
  const stacks = existing && existing.until > now ? Math.min(ninjaMarkConfig.burn.maxStacks, existing.stacks + 1) : 1;
  enemy.ninjaBurnMark = {
    stacks,
    until: now + ninjaMarkConfig.burn.duration
  };
  return true;
}
function queryNinjaBurnMark(game, enemy) {
  const mark = enemy?.ninjaBurnMark;
  if (mark && mark.until <= game.time) {
    delete enemy.ninjaBurnMark;
    return null;
  }
  return liveMark(mark, game) ? {
    stacks: mark.stacks,
    until: mark.until
  } : null;
}
function ninjaBurnDamageMultiplier(game, enemy) {
  const mark = queryNinjaBurnMark(game, enemy);
  return 1 + (mark?.stacks ?? 0) * ninjaMarkConfig.burn.damageTakenPerStack;
}
function consumeNinjaBurnMark(enemy) {
  const mark = enemy?.ninjaBurnMark ?? null;
  if (enemy) delete enemy.ninjaBurnMark;
  return mark;
}
function applyNinjaConductionMark(game, enemy, talentValue) {
  if (!ninjaMarksEnabled(game, talentValue) || !enemy || enemy.dead || enemy.removed || typeof enemy.addMark !== "function") return false;
  const now = game.time;
  enemy.ninjaConductionMarkUntil = now + ninjaMarkConfig.conduction.duration;
  enemy.addMark(
    NINJA_MARK_IDS.conduction,
    ninjaMarkConfig.conduction.damageTaken,
    enemy.ninjaConductionMarkUntil,
    now
  );
  return true;
}
function queryNinjaConductionMark(game, enemy) {
  if (!enemy || !Number.isFinite(enemy.ninjaConductionMarkUntil) || enemy.ninjaConductionMarkUntil <= game.time) {
    if (enemy) enemy.ninjaConductionMarkUntil = 0;
    return null;
  }
  return {
    value: ninjaMarkConfig.conduction.damageTaken,
    until: enemy.ninjaConductionMarkUntil
  };
}
function refreshNinjaConductionMark(game, enemy, talentValue) {
  return applyNinjaConductionMark(game, enemy, talentValue);
}
function consumeNinjaConductionMark(enemy) {
  if (!enemy) return null;
  const mark = Number.isFinite(enemy.ninjaConductionMarkUntil) && enemy.ninjaConductionMarkUntil > 0 ? { value: ninjaMarkConfig.conduction.damageTaken, until: enemy.ninjaConductionMarkUntil } : null;
  enemy.ninjaConductionMarkUntil = 0;
  if (Array.isArray(enemy.markSrcs) && Array.isArray(enemy.markVals) && Array.isArray(enemy.markEnds)) {
    const index = enemy.markSrcs.indexOf(NINJA_MARK_IDS.conduction);
    if (index >= 0) {
      enemy.markSrcs.splice(index, 1);
      enemy.markVals.splice(index, 1);
      enemy.markEnds.splice(index, 1);
      const nextEnd = enemy.markEnds.reduce((latest, end) => Math.max(latest, end), 0);
      enemy.markUntil = nextEnd;
    }
  }
  return mark;
}
function applyNinjaFrostMark(game, enemy, talentValue) {
  if (!ninjaMarksEnabled(game, talentValue) || !enemy || enemy.dead || enemy.removed) return false;
  const now = game.time;
  const existing = enemy.ninjaFrostMark;
  const stacks = existing && existing.until > now ? Math.min(ninjaMarkConfig.frost.maxStacks, existing.stacks + 1) : 1;
  enemy.ninjaFrostMark = {
    stacks,
    until: now + ninjaMarkConfig.frost.duration
  };
  return true;
}
function queryNinjaFrostMark(game, enemy) {
  const mark = enemy?.ninjaFrostMark;
  if (mark && mark.until <= game.time) {
    delete enemy.ninjaFrostMark;
    return null;
  }
  return liveMark(mark, game) ? { stacks: mark.stacks, until: mark.until } : null;
}
function refreshNinjaFrostMark(game, enemy, talentValue) {
  return applyNinjaFrostMark(game, enemy, talentValue);
}
function consumeNinjaFrostMark(enemy) {
  const mark = enemy?.ninjaFrostMark ?? null;
  if (enemy) delete enemy.ninjaFrostMark;
  return mark;
}
function blendMarkTint(normalTint, markColor, intensity) {
  const normal = Number.isFinite(normalTint) ? normalTint : 16777215;
  const r = normal >> 16 & 255;
  const g = normal >> 8 & 255;
  const b = normal & 255;
  const mr2 = markColor >> 16 & 255;
  const mg2 = markColor >> 8 & 255;
  const mb2 = markColor & 255;
  const mix = (value) => Math.max(0, Math.min(255, Math.round(value)));
  return mix(r + (mr2 - r) * intensity) << 16 | mix(g + (mg2 - g) * intensity) << 8 | mix(b + (mb2 - b) * intensity);
}
function ninjaMarkVisualTint(enemy, time) {
  if (!enemy) return null;
  const normalTint = enemy.def?.tint ?? 16777215;
  const frost = enemy.ninjaFrostMark;
  if (frost && frost.until > time) {
    const stacks = Math.max(1, Math.min(ninjaMarkVisualConfig.maxStacks, frost.stacks));
    const intensity = ninjaMarkVisualConfig.frost.minIntensity + (ninjaMarkVisualConfig.frost.maxIntensity - ninjaMarkVisualConfig.frost.minIntensity) * stacks / ninjaMarkVisualConfig.maxStacks;
    return blendMarkTint(normalTint, ninjaMarkVisualConfig.frost.color, intensity);
  }
  const crimsonPetalScatter = enemy.ninjaCrimsonPetalScatterBurn;
  if (crimsonPetalScatter && crimsonPetalScatter.until > time) {
    return blendMarkTint(
      normalTint,
      ninjaMarkVisualConfig.burn.color,
      ninjaMarkVisualConfig.burn.maxIntensity
    );
  }
  const burn = enemy.ninjaBurnMark;
  if (burn && burn.until > time) {
    const stacks = Math.max(1, Math.min(ninjaMarkVisualConfig.maxStacks, burn.stacks));
    const intensity = ninjaMarkVisualConfig.burn.minIntensity + (ninjaMarkVisualConfig.burn.maxIntensity - ninjaMarkVisualConfig.burn.minIntensity) * stacks / ninjaMarkVisualConfig.maxStacks;
    return blendMarkTint(normalTint, ninjaMarkVisualConfig.burn.color, intensity);
  }
  if (enemy.ninjaConductionMarkUntil > time) {
    return blendMarkTint(
      normalTint,
      ninjaMarkVisualConfig.conduction.color,
      ninjaMarkVisualConfig.conduction.intensity
    );
  }
  return null;
}
function ninjaFrostMovementMultiplier(game, enemy) {
  const mark = queryNinjaFrostMark(game, enemy);
  if (!mark) return 1;
  const resistance = enemy.def?.boss ? ninjaMarkConfig.frost.bossSlowMultiplier : 1;
  const reduction = Math.min(
    ninjaMarkConfig.frost.maxSlow,
    mark.stacks * ninjaMarkConfig.frost.slowPerStack * resistance
  );
  return 1 - reduction;
}
function applyNinjaCrimsonPetalScatterBurn(game, enemy, sourceCoefficient, deityRank) {
  if (!enemy || enemy.dead || enemy.removed || !Number.isFinite(sourceCoefficient) || sourceCoefficient <= 0 || !Number.isInteger(deityRank) || deityRank <= 0) return false;
  const rankMultiplier = 1 + ninjaMarkConfig.crimsonPetalScatter.rankDpsStep * (deityRank - 1);
  const radiusMultiplier = 1 + ninjaMarkConfig.crimsonPetalScatter.rankRadiusStep * (deityRank - 1);
  const dpsPerSecond = sourceCoefficient * ninjaMarkConfig.crimsonPetalScatter.baseDpsRatio * rankMultiplier;
  const radius = ninjaMarkConfig.crimsonPetalScatter.baseRadius * radiusMultiplier;
  const existing = enemy.ninjaCrimsonPetalScatterBurn;
  const refreshedDps = existing && existing.until > game.time ? Math.max(existing.dpsPerSecond, dpsPerSecond) : dpsPerSecond;
  enemy.ninjaCrimsonPetalScatterBurn = {
    dpsPerSecond: refreshedDps,
    radius: Math.max(existing && existing.until > game.time ? existing.radius : 0, radius),
    until: game.time + ninjaMarkConfig.crimsonPetalScatter.duration,
    tickAcc: existing && existing.until > game.time ? existing.tickAcc : 0
  };
  return true;
}
function queryNinjaCrimsonPetalScatterBurn(game, enemy) {
  const burn = enemy?.ninjaCrimsonPetalScatterBurn;
  if (!burn || burn.until <= game.time) {
    if (enemy) delete enemy.ninjaCrimsonPetalScatterBurn;
    return null;
  }
  return { dpsPerSecond: burn.dpsPerSecond, radius: burn.radius, until: burn.until };
}
function consumeNinjaCrimsonPetalScatterBurn(enemy) {
  const burn = enemy?.ninjaCrimsonPetalScatterBurn ?? null;
  if (enemy) delete enemy.ninjaCrimsonPetalScatterBurn;
  return burn;
}
function spreadNinjaCrimsonPetalScatter(game, enemy, burn) {
  if (!burn) return;
  for (const target of game.enemiesInRadius(enemy.x, enemy.y, burn.radius)) {
    if (target === enemy || target.dead || target.removed) continue;
    const existing = target.ninjaCrimsonPetalScatterBurn;
    target.ninjaCrimsonPetalScatterBurn = {
      dpsPerSecond: Math.max(
        existing && existing.until > game.time ? existing.dpsPerSecond : 0,
        burn.dpsPerSecond
      ),
      radius: Math.max(
        existing && existing.until > game.time ? existing.radius : 0,
        burn.radius
      ),
      until: game.time + ninjaMarkConfig.crimsonPetalScatter.duration,
      tickAcc: existing && existing.until > game.time ? existing.tickAcc : 0
    };
  }
}
function spreadNinjaBurnMark(game, enemy, sourceMark) {
  if (!sourceMark) return;
  const spreadStacks = Math.ceil(sourceMark.stacks / 2);
  if (spreadStacks <= 0) return;
  for (const target of game.enemiesInRadius(
    enemy.x,
    enemy.y,
    ninjaMarkConfig.crimsonPetalScatter.baseRadius
  )) {
    if (target === enemy || target.dead || target.removed) continue;
    const existing = target.ninjaBurnMark;
    target.ninjaBurnMark = {
      stacks: existing && existing.until > game.time ? Math.min(ninjaMarkConfig.burn.maxStacks, existing.stacks + spreadStacks) : spreadStacks,
      until: game.time + ninjaMarkConfig.burn.duration
    };
  }
}
function installNinjaMarkRuntimeHooks(hooks, helpers) {
  const { talentValue } = helpers;
  (hooks.enemyMovementModifiers ??= []).push(
    (game, enemy) => ninjaFrostMovementMultiplier(game, enemy)
  );
  hooks.tick.push((game, delta) => {
    for (const enemy of game.enemies) {
      if (enemy.dead || enemy.removed) {
        delete enemy.ninjaBurnMark;
        delete enemy.ninjaFrostMark;
        delete enemy.ninjaCrimsonPetalScatterBurn;
        continue;
      }
      if (enemy.ninjaCrimsonPetalScatterBurn) {
        if (enemy.ninjaCrimsonPetalScatterBurn.until <= game.time) {
          delete enemy.ninjaCrimsonPetalScatterBurn;
        } else {
          const crimsonPetalScatter = enemy.ninjaCrimsonPetalScatterBurn;
          crimsonPetalScatter.tickAcc += delta;
          if (crimsonPetalScatter.tickAcc >= ninjaMarkConfig.crimsonPetalScatter.tickInterval) {
            crimsonPetalScatter.tickAcc -= ninjaMarkConfig.crimsonPetalScatter.tickInterval;
            const damage8 = crimsonPetalScatter.dpsPerSecond * ninjaMarkConfig.crimsonPetalScatter.tickInterval * ninjaBurnDamageMultiplier(game, enemy);
            game.damageEnemy(enemy, damage8, {
              src: "ninja_crimson_petal_scatter",
              part: "Ninja Crimson Petal Scatter",
              power: 1,
              numColor: ninjaMarkVisualConfig.burnDamageColor,
              ninjaCrimsonPetalScatterDot: true
            });
          }
        }
      }
      if (enemy.ninjaBurnMark) {
        if (enemy.ninjaBurnMark.until <= game.time) delete enemy.ninjaBurnMark;
      }
      if (enemy.ninjaFrostMark && enemy.ninjaFrostMark.until <= game.time) {
        delete enemy.ninjaFrostMark;
      }
      if (enemy.ninjaConductionMarkUntil && enemy.ninjaConductionMarkUntil <= game.time) {
        enemy.ninjaConductionMarkUntil = 0;
      }
    }
  });
  hooks.kill.push((_game, enemy) => {
    if (!crimsonPetalScatterDeathProcessed.has(enemy)) {
      crimsonPetalScatterDeathProcessed.add(enemy);
      const crimsonPetalScatter = queryNinjaCrimsonPetalScatterBurn(_game, enemy);
      if (crimsonPetalScatter) spreadNinjaCrimsonPetalScatter(_game, enemy, crimsonPetalScatter);
      const burnMark = queryNinjaBurnMark(_game, enemy);
      if (burnMark && _game.runItems.deityLevel("flaming_petals") > 0 && ninjaMarksEnabled(_game, helpers.talentValue)) {
        const sourceMark = enemy.ninjaBurnMark;
        spreadNinjaBurnMark(_game, enemy, sourceMark);
      }
    }
    consumeNinjaBurnMark(enemy);
    consumeNinjaFrostMark(enemy);
    consumeNinjaConductionMark(enemy);
    consumeNinjaCrimsonPetalScatterBurn(enemy);
  });
}

// src/classes/ninja/skills/flaming_petals.js
var skill54 = {
  schemaVersion: 1,
  id: "flaming_petals",
  job: "ninja",
  legacyName: "Flaming Petals",
  name: { en: "Flaming Petals", "zh-TW": "火炎花" },
  localization: { mode: "authored" },
  icon: "nj_kouenka",
  maxLevel: 8,
  description: {
    en: () => "Strike selected targets with fire magic.",
    "zh-TW": () => "以火屬性魔法攻擊選定目標。",
    legacy: () => "Golpea los objetivos seleccionados con magia de fuego."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "multi",
    tags: ["ranged_strike", "multi", "magic", "fire"]
  },
  stats: {
    referenceCooldown: 2.4,
    cooldown: 2.4,
    damage: 72,
    count: 1,
    range: 480,
    clusterRange: 90,
    delay: 0.1,
    effectScale: 0.8,
    burnMark: ninjaMarkConfig.burn
  },
  integration: {
    onPrimaryHit: () => {
    },
    onMarkedDeath: () => {
    }
  },
  upgrades: [],
  deity: {
    name: { en: "Crimson Petal Scatter", "zh-TW": "紅蓮散華" },
    texts: [{
      en: (rank) => `Crimson Petal Scatter: each hit burns for ${10} seconds, dealing ${5 * (1 + 0.05 * (rank - 1))}% of the primary strike basis per second; each Burn Mark stack increases burning damage taken by 50% additively. Deaths spread the burn within ${150 * (1 + 0.05 * (rank - 1))} units.`,
      "zh-TW": (rank) => `紅蓮散華：每次命中造成燃燒，持續 ${10} 秒，每秒造成主要打擊基礎傷害的 ${5 * (1 + 0.05 * (rank - 1))}%；每層灼傷印記使承受的燃燒傷害加成 50%，加法疊加。死亡時在 ${150 * (1 + 0.05 * (rank - 1))} 範圍內傳播。`
    }],
    description: {
      en: "Burns targets and spreads on enemy death. Burn Marks amplify burning damage taken.",
      "zh-TW": "燃燒目標，並在敵人死亡時傳播。灼傷印記會增幅承受的燃燒傷害。"
    },
    crimsonPetalScatter: {
      ...ninjaMarkConfig.crimsonPetalScatter,
      onMarkedDeath: () => {
      }
    },
    effects: () => [{
      text: (rank) => `Crimson Petal Scatter: ${5 * (1 + 0.05 * (rank - 1))}% base DPS for 10 s; +50% burning damage taken per Burn Mark stack; spread radius ${150 * (1 + 0.05 * (rank - 1))} units.`,
      mod: () => {
      }
    }]
  },
  registryMetadata: { cast: ["single", "fire"] },
  behavior(id, engine, { stats: stats2, integration }) {
    const weapon = new engine.TargetedStrikeSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.constant(stats2.damage),
      count: engine.constant(stats2.count),
      target: "cluster",
      bossFirst: true,
      clusterR: () => stats2.clusterRange,
      range: stats2.range,
      delay: stats2.delay,
      castSounds: ["ef_firearrow", "ef_firearrow2", "ef_firearrow3"],
      fxOnHit: true,
      fx: (game, x, y) => engine.sprite(
        "str_firehit",
        x,
        y,
        stats2.effectScale,
        0
      ),
      onStrike: (game, _x2, _y2, _radius, target) => {
        if (target?.dead === false) {
          const modifiers = weapon.mod(game);
          const snapshottedCoefficient = weapon.cfg.dmg(weapon.level) * (1 + modifiers.dmg);
          applyNinjaBurnMark(
            game,
            target,
            snapshottedCoefficient,
            (subject, talentId) => engine.talentValue(subject, talentId)
          );
          const deityRank = game.runItems.deityLevel(id);
          applyNinjaCrimsonPetalScatterBurn(
            game,
            target,
            snapshottedCoefficient,
            deityRank
          );
        }
        integration.onPrimaryHit(game, target, weapon);
      }
    });
    return weapon;
  }
};

// src/classes/ninja/skills/freezing_spear.js
var ICE_SHATTER_MANIFEST_URL = "assets/str/str_ice_shatter/manifest.json";
var FREEZING_SPEAR_VISUAL_CONFIG = Object.freeze({
  manifestUrl: "assets/str/str_hyousensou/manifest.json",
  scale: 1,
  playbackSpeed: 1
});
var skill55 = {
  schemaVersion: 1,
  id: "freezing_spear",
  job: "ninja",
  legacyName: "Hyousensou",
  name: { en: "Freezing Spear", "zh-TW": "冰閃槍" },
  localization: { mode: "authored" },
  icon: "nj_hyousensou",
  maxLevel: 8,
  description: {
    en: () => "Strike a selected target with water magic.",
    "zh-TW": () => "以水屬性魔法攻擊選定目標。",
    legacy: () => "Golpea al objetivo seleccionado con magia de agua."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "multi",
    tags: ["ranged_strike", "multi", "magic", "water"]
  },
  stats: {
    referenceCooldown: 2.6,
    cooldown: 2.6,
    damage: 84,
    count: 1,
    range: 480,
    clusterRange: 90,
    delay: 0.1,
    frostMark: ninjaMarkConfig.frost
  },
  upgrades: [],
  deity: {
    texts: [{
      en: (rank) => `Ice Shatter: strikes explode after 0.4 s for ${40 + 5 * (rank - 1)}% damage in a ${150 + 7.5 * (rank - 1)}-unit radius.`,
      "zh-TW": (rank) => `冰晶爆裂：每次命中在 0.4 秒後爆炸，造成 ${40 + 5 * (rank - 1)}% 傷害，半徑 ${150 + 7.5 * (rank - 1)}。`
    }],
    iceShatter: {
      damage: 0.4,
      damagePerRank: 0.05,
      radius: 150,
      radiusPerRank: 0.05,
      delay: 0.4,
      color: 10478847,
      duration: 260,
      manifestUrl: ICE_SHATTER_MANIFEST_URL,
      onHit: () => {
      }
    },
    description: {
      en: "Ice Shatter creates delayed explosions at successful Freezing Spear impacts.",
      "zh-TW": "冰晶爆裂會在冰閃槍的成功命中位置延遲爆炸。"
    },
    effects: (helpers, config31) => [{
      text: (rank) => `Ice Shatter: ${(config31.iceShatter.damage + config31.iceShatter.damagePerRank * (rank - 1)) * 100}% explosion damage.`,
      mod: () => {
      }
    }]
  },
  registryMetadata: { cast: ["single", "water"] },
  behavior(id, engine, { stats: stats2, deity }) {
    const weapon = new engine.TargetedStrikeSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.constant(stats2.damage),
      count: engine.constant(stats2.count),
      target: "cluster",
      bossFirst: true,
      clusterR: () => stats2.clusterRange,
      range: stats2.range,
      delay: stats2.delay,
      onStrike: (game, strikeX, strikeY, _radius, target) => {
        applyNinjaFrostMark(
          game,
          target,
          (subject, talentId) => engine.talentValue(subject, talentId)
        );
        const deityRank = game.runItems.deityLevel(id);
        if (deityRank <= 0) return;
        const shatter = deity.iceShatter;
        const modifiers = weapon.mod(game);
        const primaryCoefficient = weapon.cfg.dmg(weapon.level) * (1 + modifiers.dmg);
        const damageRatio = shatter.damage + shatter.damagePerRank * (deityRank - 1);
        const radius = shatter.radius * (1 + shatter.radiusPerRank * (deityRank - 1));
        game.schedule(shatter.delay, () => {
          const x = target?.x ?? strikeX;
          const y = target?.y ?? strikeY;
          const effect = engine.ringBurstEffect?.(
            x,
            y,
            radius,
            shatter.color,
            shatter.duration
          );
          if (effect) game.addFx(effect);
          if (engine.sharedFxAvailable?.()) {
            engine.sharedFx(game).frameSequence({
              manifestUrl: shatter.manifestUrl,
              anchor: { x, y },
              scale: FREEZING_SPEAR_VISUAL_CONFIG.scale,
              playbackSpeed: FREEZING_SPEAR_VISUAL_CONFIG.playbackSpeed,
              onError: (error) => console.warn("[ice-shatter-visual]", error)
            });
          }
          for (const enemy of game.enemiesInRadius(x, y, radius)) {
            if (enemy.dead || enemy.removed || enemy.hiddenUntil > game.time) continue;
            const damage8 = primaryCoefficient * damageRatio;
            game.damageEnemy(enemy, damage8, {
              src: id,
              part: "Ice Shatter",
              power: weapon.power(game),
              fromX: x,
              fromY: y,
              iceShatter: true
            });
            applyNinjaFrostMark(
              game,
              enemy,
              (subject, talentId) => engine.talentValue(subject, talentId)
            );
            shatter.onHit(game, enemy, damage8, deityRank);
          }
        });
      },
      fx: (game, x, y) => {
        if (engine.sharedFxAvailable?.()) {
          engine.sharedFx(game).frameSequence({
            ...FREEZING_SPEAR_VISUAL_CONFIG,
            anchor: { x, y },
            onError: (error) => console.warn("[freezing-spear-visual]", error)
          });
        }
        return null;
      }
    });
    return weapon;
  }
};

// src/classes/ninja/skills/wind_blade.js
var WIND_BLADE_VISUAL_CONFIG = Object.freeze({
  textureUrl: "assets/fxtex/tex_huujin.png",
  tint: "#7CFF4F",
  rotationsPerSecond: 5,
  flightSpeed: 1200,
  afterimages: 10,
  afterimageSpacingSeconds: 0.055,
  arrivalFadeSeconds: 0.15,
  scale: 1
});
function previewWindBlade(game, engine, start, end) {
  if (!engine.sharedFxAvailable?.()) return null;
  return engine.sharedFx(game).projectile({
    texture: WIND_BLADE_VISUAL_CONFIG.textureUrl,
    tint: WIND_BLADE_VISUAL_CONFIG.tint,
    start,
    end,
    speed: WIND_BLADE_VISUAL_CONFIG.flightSpeed,
    rotation: WIND_BLADE_VISUAL_CONFIG.rotationsPerSecond,
    afterimages: WIND_BLADE_VISUAL_CONFIG.afterimages,
    afterimageSpacing: WIND_BLADE_VISUAL_CONFIG.afterimageSpacingSeconds,
    arrivalFade: WIND_BLADE_VISUAL_CONFIG.arrivalFadeSeconds,
    scale: WIND_BLADE_VISUAL_CONFIG.scale,
    onError: (error) => console.warn("[wind-blade-visual]", error)
  });
}
var galeRicochetConfig = Object.freeze({
  baseBounces: 4,
  firstBounceDamageRatio: 0.8,
  bounceDamageStep: 0.2,
  minBounceDamageRatio: 0.4,
  baseRadius: 150,
  rankBounceEvery: 2,
  maxBounces: 10,
  rankRadiusStep: 0.05,
  bounceInterval: 0.08,
  reservationWindow: 0.08
});
function galeRicochetBounceCount(deityRank) {
  if (!Number.isInteger(deityRank) || deityRank <= 0) return 0;
  return Math.min(
    galeRicochetConfig.maxBounces,
    galeRicochetConfig.baseBounces + Math.floor((deityRank - 1) / galeRicochetConfig.rankBounceEvery)
  );
}
function galeRicochetDamageRatio(bounceIndex) {
  if (!Number.isInteger(bounceIndex) || bounceIndex < 0) return 0;
  return Math.max(
    galeRicochetConfig.minBounceDamageRatio,
    galeRicochetConfig.firstBounceDamageRatio - galeRicochetConfig.bounceDamageStep * bounceIndex
  );
}
function galeRicochetRadius(deityRank) {
  if (!Number.isInteger(deityRank) || deityRank <= 0) return 0;
  return galeRicochetConfig.baseRadius * (1 + galeRicochetConfig.rankRadiusStep * (deityRank - 1));
}
function findGaleRicochetTarget(game, position, hitSet, radius) {
  const eligible = game.enemies.filter((enemy) => enemy && !enemy.dead && !enemy.removed && !(enemy.hiddenUntil > game.time) && !hitSet.has(enemy) && Math.hypot(enemy.x - position.x, enemy.y - position.y) <= radius);
  if (!eligible.length) return null;
  const unmarked = eligible.filter((enemy) => !(enemy.ninjaConductionMarkUntil > game.time));
  const pool = unmarked.length ? unmarked : eligible;
  pool.sort((a, b) => Math.hypot(a.x - position.x, a.y - position.y) - Math.hypot(b.x - position.x, b.y - position.y));
  return pool[0] ?? null;
}
function runGaleRicochetChain(game, engine, weapon, options) {
  const {
    start,
    hitSet,
    bounces,
    radius,
    primaryCoefficient
  } = options;
  let previous = { x: start.x, y: start.y };
  const scheduledPositions = [{ x: start.x, y: start.y }];
  let terminated = false;
  for (let bounce = 0; bounce < bounces; bounce++) {
    game.schedule(bounce * galeRicochetConfig.bounceInterval, () => {
      if (terminated) return;
      const chainStart = scheduledPositions[scheduledPositions.length - 1];
      const enemy = findGaleRicochetTarget(game, chainStart, hitSet, radius);
      if (!enemy) {
        terminated = true;
        return;
      }
      hitSet.add(enemy);
      game.damageEnemy(enemy, primaryCoefficient * galeRicochetDamageRatio(bounce), {
        src: weapon.id,
        part: "Gale Ricochet",
        power: weapon.power(game),
        fromX: chainStart.x,
        fromY: chainStart.y
      });
      applyNinjaConductionMark(
        game,
        enemy,
        (subject, talentId) => engine.talentValue(subject, talentId)
      );
      previewWindBlade(game, engine, chainStart, { x: enemy.x, y: enemy.y });
      scheduledPositions.push({ x: enemy.x, y: enemy.y });
    });
  }
  return hitSet;
}
var skill56 = {
  schemaVersion: 1,
  id: "wind_blade",
  job: "ninja",
  legacyName: "Wind Blade",
  name: { en: "Wind Blade", "zh-TW": "風刃" },
  localization: { mode: "authored" },
  icon: "nj_huujin",
  maxLevel: 8,
  description: {
    en: () => "Strike selected targets with wind magic.",
    "zh-TW": () => "以風屬性魔法攻擊選定目標。",
    legacy: () => "Golpea los objetivos seleccionados con magia de viento."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "multi",
    tags: ["ranged_strike", "multi", "magic", "wind"]
  },
  stats: {
    referenceCooldown: 1.8,
    cooldown: 1.8,
    damage: 60,
    count: 1,
    range: 480,
    clusterRange: 90,
    delay: 0.1,
    effectScale: 0.8,
    conductionMark: ninjaMarkConfig.conduction
  },
  upgrades: [],
  deity: {
    name: { en: "Gale Ricochet", "zh-TW": "颶風彈射" },
    texts: [{
      en: (rank) => `Gale Ricochet: ${galeRicochetBounceCount(rank)} additional hits; damage starts at 80% of the primary strike basis and drops 20% per bounce to a 40% minimum; search radius ${Math.round(galeRicochetRadius(rank))}.`,
      "zh-TW": (rank) => `Gale Ricochet：額外 ${galeRicochetBounceCount(rank)} 次命中；傷害從主要打擊基礎傷害的 80% 開始，每次彈射遞減 20%，最低 40%；搜索半徑 ${Math.round(galeRicochetRadius(rank))}。`
    }],
    description: {
      en: "Gale Ricochet chains Wind Blade hits through nearby enemies.",
      "zh-TW": "Gale Ricochet 讓風刃在附近敵人間連鎖命中。"
    },
    galeRicochet: galeRicochetConfig,
    effects: () => [{
      text: (rank) => `Gale Ricochet: ${galeRicochetBounceCount(rank)} bounces, 80%→40% damage, ${Math.round(galeRicochetRadius(rank))}-unit radius.`,
      mod: () => {
      }
    }]
  },
  registryMetadata: { cast: ["single", "wind"] },
  behavior(id, engine, { stats: stats2, deity }) {
    const ricochetSessions = /* @__PURE__ */ new WeakMap();
    const weapon = new engine.TargetedStrikeSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.constant(stats2.damage),
      count: engine.constant(stats2.count),
      target: "cluster",
      bossFirst: true,
      clusterR: () => stats2.clusterRange,
      range: stats2.range,
      delay: stats2.delay,
      onStrike: (game, _x2, _y2, _radius, target) => {
        applyNinjaConductionMark(
          game,
          target,
          (subject, talentId) => engine.talentValue(subject, talentId)
        );
        const deityRank = game.runItems.deityLevel(id);
        if (deityRank <= 0 || !target) return;
        let session = ricochetSessions.get(game);
        const castIdentity = Number.isInteger(weapon.casts) ? weapon.casts : Math.floor(game.time / galeRicochetConfig.reservationWindow);
        if (!session || session.castIdentity !== castIdentity || game.time - session.startedAt > galeRicochetConfig.reservationWindow) {
          session = {
            castIdentity,
            startedAt: game.time,
            scheduled: false,
            reserved: /* @__PURE__ */ new Set(),
            hitSet: /* @__PURE__ */ new Set()
          };
          ricochetSessions.set(game, session);
        }
        session.reserved.add(target);
        session.hitSet.add(target);
        if (session.scheduled) return;
        session.scheduled = true;
        game.schedule(galeRicochetConfig.reservationWindow, () => {
          const modifiers = weapon.mod(game);
          const primaryCoefficient = weapon.cfg.dmg(weapon.level) * (1 + modifiers.dmg);
          const bounces = galeRicochetBounceCount(deityRank);
          const radius = galeRicochetRadius(deityRank);
          for (const primary of [...session.reserved]) {
            runGaleRicochetChain(game, engine, weapon, {
              start: { x: primary.x, y: primary.y },
              hitSet: session.hitSet,
              bounces,
              radius,
              primaryCoefficient
            });
          }
        });
      },
      fxOnHit: true,
      fx: (game, x, y) => {
        const start = { x: game.player.x, y: game.player.y };
        const end = { x, y };
        previewWindBlade(game, engine, start, end);
        return null;
      }
    });
    return weapon;
  }
};

// src/classes/ninja/skills/lightning_strike.js
var skill57 = {
  schemaVersion: 1,
  id: "lightning_strike",
  job: "ninja",
  legacyName: "Lightning Strike",
  name: { en: "Lightning Strike", "zh-TW": "雷擊碎" },
  icon: "nj_raigekisai",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1 ? "An electric discharge around you." : "+20% damage and +10% area.",
    "zh-TW": (rank) => rank === 1 ? "對周圍釋放電擊。" : "傷害 +20%，範圍 +10%。",
    legacy: (rank) => rank === 1 ? "Descarga eléctrica a tu alrededor." : "+20% daño y +10% área."
  },
  requirements: { weapons: [] },
  classification: { registryType: "aoe", tags: ["aura", "area", "magic", "wind"] },
  stats: {
    referenceCooldown: 12,
    cooldown: 4,
    damage: 26,
    damagePerRank: 0.2,
    radius: 130,
    radiusPerRank: 0.1,
    halo: 11065599
  },
  upgrades: [],
  deity: {
    damage: 0.15,
    area: 0.15,
    areaPerRank: 0.03,
    stunChance: 0.1,
    stunPerRank: 0.01,
    stun: 1,
    description: { en: "Lightning Strike gains the generic wind deity effects.", "zh-TW": "雷擊獲得通用風屬性神格效果。" },
    effects: (helpers, c2) => [
      helpers.damage(c2.damage),
      helpers.area(c2.area, c2.areaPerRank),
      {
        text: (rank) => `${helpers.percent(c2.stunChance + c2.stunPerRank * rank)} de aturdir 1 s`,
        mod: (values, rank) => {
          values.hit.stunChance = (values.hit.stunChance ?? 0) + c2.stunChance + c2.stunPerRank * rank;
          values.hit.stun = Math.max(values.hit.stun ?? 0, c2.stun);
        }
      }
    ]
  },
  registryMetadata: { cast: ["area", "wind"] },
  behavior(id, engine, { stats: stats2 }) {
    return new engine.AuraSkill(id, {
      halo: stats2.halo,
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      radius: engine.relativeScale(stats2.radius, stats2.radiusPerRank),
      sound: "ef_thunderstorm",
      fx: (game, x, y, radius) => engine.sprite("str_setsudan", x, y, radius / stats2.radius, 0)
    });
  }
};

// src/classes/ninja/skills/soul.js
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
var skill58 = {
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

// src/classes/ninja/talents/shared.js
var node20 = (branch64, key, row, col, nameKey, icon, maxRank, effect, prerequisite, extra = {}) => ({
  id: `ninja.${branch64}.${key}`,
  position: { row, col },
  nameKey,
  icon,
  maxRank,
  effect,
  prerequisites: prerequisite ? [`ninja.${branch64}.${prerequisite}`] : [],
  ...extra
});
var custom7 = (create, skill154) => ({ type: "custom", create, skill: skill154 });
var ultimate8 = { requiredBranchPoints: 30, exclusiveGroup: "job-stage-1" };

// src/classes/ninja/talents/throwing.js
var node21 = (...args) => node20(0, ...args);
var stat12 = (f, v, m = 3) => custom7((r, n) => r.standard(n.nameKey, n.icon, r[f](v), m));
var composite4 = (x, m = 3) => custom7((r, n) => r.composite(n.nameKey, n.icon, x.map(([f, v]) => r[f](v)), m));
var skill59 = (kind, id, value, max = 3, unit) => custom7((r, n) => r.icon(r[kind](n.nameKey, id, value, max, unit), n.icon));
var branch16 = {
  id: "throwing",
  job: "ninja",
  index: 0,
  nameKey: "Arrojadizas",
  icon: "nj_syuriken",
  descriptionKey: "Shuriken y Huuma: lluvia de acero.",
  nodes: [
    node21("dagger_throwing", 0, 0, "Dagger Throwing Practice", "nj_tobidougu", 5, composite4([["damage", 0.015], ["projectileSpeed", 0.02]], 5)),
    node21("shuriken_dmg", 0, 1, "Filo de shuriken", "nj_syuriken", 5, skill59("skillDamage", "shuriken", 0.06, 5)),
    node21("wrist", 1, 0, "Muñeca firme", "nj_tobidougu", 3, stat12("projectileSpeed", 0.03)),
    node21("shuriken_cd", 1, 1, "Lanzamiento rápido", "ko_muchanage", 3, skill59("cooldown", "shuriken", 0.05)),
    node21("huuma_dmg", 1, 2, "Huuma afilado", "nj_huuma", 3, skill59("skillDamage", "huuma", 0.08)),
    node21("shuriken_count", 2, 1, "Más shurikens", "ko_happokunai", 2, skill59("count", "shuriken", 1, 2, "shuriken"), "shuriken_cd"),
    node21("huuma_cd", 2, 2, "Huuma rápido", "ko_huumaranka", 3, skill59("cooldown", "huuma", 0.06), "huuma_dmg"),
    node21("zeny_throw", 2, 3, "Zeny Nage", "nj_zenynage", 3, stat12("chest", 0.06)),
    node21("pierce", 3, 0, "Shuriken perforante", "nj_kirikage", 2, custom7((r, n) => r.pierce(n.nameKey, "shuriken", 2))),
    node21("huuma_pierce", 3, 2, "Huuma perforante", "ko_setsudan", 2, custom7((r, n) => r.pierce(n.nameKey, "huuma", 2))),
    node21("barrage", 4, 1, "Andanada", "ko_jyumonjikiri", 3, composite4([["damage", 0.02], ["projectileSpeed", 0.02]]), "shuriken_count"),
    node21("huuma_basic", 4, 3, "Huuma al cuerpo", "nj_huuma", 2, skill59("skillDamage", "basic", 0.08, 2)),
    node21("kunai_rain", 5, 0, "Lluvia de kunais", "ko_makibishi", 1, skill59("count", "basic", 1, 1)),
    node21("giant_wheel", 5, 1, "Rueda gigante", "ko_huumaranka", 2, skill59("skillDamage", "huuma", 0.12, 2), "barrage"),
    node21(
      "blaze_shuriken",
      6,
      1,
      "Blaze Shuriken",
      "ko_happokunai",
      1,
      custom7((r, n) => r.combo(n.nameKey, "shuriken", { dmg: 0.3, count: 1 })),
      "giant_wheel",
      { ultimate: ultimate8 }
    )
  ]
};

// src/classes/ninja/talents/ninjutsu.js
var NINJA_MAGIC_SKILLS = Object.freeze([
  "flaming_petals",
  "wind_blade",
  "freezing_spear",
  "lightning_strike"
]);
var ninjutsuTalentConfig = Object.freeze({
  intPerRank: 2,
  hastePerRank: 0.02,
  movementSpeedPerRank: 0.02,
  elementDamagePerRank: 0.04,
  flamingPetalsDamagePerRank: 0.08,
  windBladeHastePerRank: 0.06,
  freezingSpearTargetsPerRank: 1,
  castHastePerRank: 0.05,
  magicCritChancePerRank: 0.02,
  magicTargetRangePerRank: 0.05,
  soulHastePerRank: 0.05,
  soulIntBonusPerRank: 0.1,
  maxHpPercentPerRank: 0.03
});
var NINJUTSU_ULTIMATE_KEY = "ninjutsu_secret_art";
var FOCUSED_MIND_EXT = "ninja_focused_mind";
var EXTENDED_CASTING_EXT = "ninja_extended_casting";
var c = ninjutsuTalentConfig;
var pct = (value) => `${Math.round(value * 1e3) / 10}%`;
var authored = (key, row, col, icon, maxRank, name, description, effect, { requires, ...extra } = {}) => node20(1, key, row, col, void 0, icon, maxRank, effect, requires?.[0], {
  localization: { mode: "authored" },
  name,
  description,
  ...extra,
  ...requires ? { prerequisiteRanks: { [`ninja.1.${requires[0]}`]: requires[1] } } : {}
});
var spec4 = (fields, maxRank) => custom7((_runtime, node30) => ({
  name: node30.nameKey,
  icon: node30.icon,
  maxRank,
  desc: () => "",
  ...fields
}));
var statSpec = (apply, maxRank) => spec4({ stat: apply }, maxRank);
var modSpec = (mod, maxRank) => spec4({ mod }, maxRank);
var element = (key, col, element2, icon, en2, zh2, enLabel, zhLabel) => authored(
  key,
  1,
  col,
  icon,
  3,
  { en: en2, "zh-TW": zh2 },
  {
    en: (rank) => `${enLabel}-element damage +${pct(c.elementDamagePerRank * rank)}.`,
    "zh-TW": (rank) => `${zhLabel}屬性傷害 +${pct(c.elementDamagePerRank * rank)}。`
  },
  modSpec({ skill: `elem:${element2}`, per: { dmg: c.elementDamagePerRank } }, 3)
);
var branch17 = {
  id: "ninjutsu",
  job: "ninja",
  index: 1,
  icon: "nj_kouenka",
  localization: { mode: "authored" },
  name: { en: "Ninjutsu", "zh-TW": "忍術" },
  description: {
    en: "Fire, wind and water ninjutsu empowered by Soul.",
    "zh-TW": "以念強化的火、風、水忍術。"
  },
  nodes: [
    authored(
      "ninjutsu_training",
      0,
      0,
      "nj_ninpou",
      5,
      { en: "Ninjutsu Training", "zh-TW": "忍法修練" },
      { en: (rank) => `INT +${c.intPerRank * rank}.`, "zh-TW": (rank) => `INT +${c.intPerRank * rank}。` },
      statSpec((stats2, rank) => {
        stats2.int += c.intPerRank * rank;
      }, 5)
    ),
    authored(
      "mental_focus",
      0,
      3,
      "nj_nen",
      3,
      { en: "Mental Focus", "zh-TW": "精神集中" },
      {
        en: (rank) => `Global skill haste +${pct(c.hastePerRank * rank)}.`,
        "zh-TW": (rank) => `全技能加速 +${pct(c.hastePerRank * rank)}。`
      },
      statSpec((stats2, rank) => {
        stats2.haste += c.hastePerRank * rank;
      }, 3)
    ),
    authored(
      "light_step",
      3,
      2,
      "nj_kamaitachi",
      2,
      { en: "Light Step", "zh-TW": "輕身" },
      {
        en: (rank) => `Movement speed +${pct(c.movementSpeedPerRank * rank)}.`,
        "zh-TW": (rank) => `移動速度 +${pct(c.movementSpeedPerRank * rank)}。`
      },
      statSpec((stats2, rank) => {
        stats2.speedMult += c.movementSpeedPerRank * rank;
      }, 2)
    ),
    element("fire_mastery", 0, "fire", "nj_kaensin", "Fire Mastery", "火術修練", "Fire", "火"),
    element("wind_mastery", 1, "wind", "nj_raigekisai", "Wind Mastery", "風術修練", "Wind", "風"),
    element("water_mastery", 2, "water", "nj_suiton", "Water Mastery", "水術修練", "Water", "水"),
    authored(
      "flaming_petals_mastery",
      2,
      0,
      "nj_kouenka",
      4,
      { en: "Flaming Petals Mastery", "zh-TW": "火炎花修練" },
      {
        en: (rank) => `Flaming Petals damage +${pct(c.flamingPetalsDamagePerRank * rank)}.`,
        "zh-TW": (rank) => `火炎花傷害 +${pct(c.flamingPetalsDamagePerRank * rank)}。`
      },
      custom7((r, n) => r.skillDamage(n.nameKey, "flaming_petals", c.flamingPetalsDamagePerRank, 4)),
      { requires: ["fire_mastery", 3] }
    ),
    authored(
      "wind_blade_mastery",
      2,
      1,
      "nj_huujin",
      3,
      { en: "Wind Blade Mastery", "zh-TW": "風刃修練" },
      {
        en: (rank) => `Wind Blade haste +${pct(c.windBladeHastePerRank * rank)}.`,
        "zh-TW": (rank) => `風刃加速 +${pct(c.windBladeHastePerRank * rank)}。`
      },
      custom7((r, n) => r.cooldown(n.nameKey, "wind_blade", c.windBladeHastePerRank, 3)),
      { requires: ["wind_mastery", 3] }
    ),
    authored(
      "freezing_spear_mastery",
      2,
      2,
      "nj_hyousensou",
      2,
      { en: "Freezing Spear Mastery", "zh-TW": "冰閃槍修練" },
      {
        en: (rank) => `Freezing Spear targets +${c.freezingSpearTargetsPerRank * rank}.`,
        "zh-TW": (rank) => `冰閃槍目標數 +${c.freezingSpearTargetsPerRank * rank}。`
      },
      custom7((r, n) => r.count(n.nameKey, "freezing_spear", c.freezingSpearTargetsPerRank, 2, "objetivo")),
      { requires: ["water_mastery", 3] }
    ),
    authored(
      "spell_mastery",
      3,
      3,
      "nj_ninpou",
      4,
      { en: "Spell Mastery", "zh-TW": "術式精通" },
      {
        en: (rank) => `Cast speed +${pct(c.castHastePerRank * rank)} (casting time ÷ ${1 + c.castHastePerRank * rank}).`,
        "zh-TW": (rank) => `詠唱速度 +${pct(c.castHastePerRank * rank)}（詠唱時間 ÷ ${1 + c.castHastePerRank * rank}）。`
      },
      statSpec((stats2, rank) => {
        stats2.castHaste += c.castHastePerRank * rank;
      }, 4),
      { requires: ["mental_focus", 2] }
    ),
    authored(
      "magic_awareness",
      3,
      1,
      "ko_zenkai",
      3,
      { en: "Magic Awareness", "zh-TW": "魔力感知" },
      {
        en: (rank) => `Ninja magic skill critical chance +${pct(c.magicCritChancePerRank * rank)}.`,
        "zh-TW": (rank) => `忍者魔法技能爆擊率 +${pct(c.magicCritChancePerRank * rank)}。`
      },
      modSpec({
        skill: NINJA_MAGIC_SKILLS[0],
        also: NINJA_MAGIC_SKILLS.slice(1),
        per: {},
        hit: (rank) => ({ critBonus: c.magicCritChancePerRank * rank })
      }, 3)
    ),
    // Cluster-targeted magic picks any visible enemy, so no engine range exists to extend yet.
    authored(
      "extended_casting",
      4,
      1,
      "ko_izayoi",
      2,
      { en: "Extended Casting", "zh-TW": "遠術" },
      {
        en: (rank) => `Magic skill targeting range +${pct(c.magicTargetRangePerRank * rank)} (reserved: no current effect).`,
        "zh-TW": (rank) => `魔法技能鎖定距離 +${pct(c.magicTargetRangePerRank * rank)}（保留：目前無效果）。`
      },
      statSpec((stats2, rank) => {
        stats2.ext[EXTENDED_CASTING_EXT] = (stats2.ext[EXTENDED_CASTING_EXT] ?? 0) + c.magicTargetRangePerRank * rank;
      }, 2)
    ),
    authored(
      "empty_mind",
      5,
      3,
      "nj_nen",
      3,
      { en: "Empty Mind", "zh-TW": "無心" },
      {
        en: (rank) => `Soul haste +${pct(c.soulHastePerRank * rank)}.`,
        "zh-TW": (rank) => `念加速 +${pct(c.soulHastePerRank * rank)}。`
      },
      custom7((r, n) => r.cooldown(n.nameKey, "ninja_soul", c.soulHastePerRank, 3)),
      { requires: ["spell_mastery", 3] }
    ),
    authored(
      "focused_mind",
      5,
      0,
      "ko_kaihou",
      2,
      { en: "Focused Mind", "zh-TW": "心念集中" },
      {
        en: (rank) => `Soul's granted INT bonus +${pct(c.soulIntBonusPerRank * rank)}.`,
        "zh-TW": (rank) => `念提供的 INT 加成 +${pct(c.soulIntBonusPerRank * rank)}。`
      },
      statSpec((stats2, rank) => {
        stats2.ext[FOCUSED_MIND_EXT] = (stats2.ext[FOCUSED_MIND_EXT] ?? 0) + c.soulIntBonusPerRank * rank;
      }, 2),
      { requires: ["ninjutsu_training", 5], prerequisiteRoute: "left" }
    ),
    authored(
      "vitality_training",
      4,
      2,
      "nj_bakuenryu",
      2,
      { en: "Vitality Training", "zh-TW": "養氣" },
      {
        en: (rank) => `Maximum HP +${pct(c.maxHpPercentPerRank * rank)}.`,
        "zh-TW": (rank) => `最大 HP +${pct(c.maxHpPercentPerRank * rank)}。`
      },
      statSpec((stats2, rank) => {
        stats2.maxHpPct += c.maxHpPercentPerRank * rank;
      }, 2)
    ),
    authored(
      NINJUTSU_ULTIMATE_KEY,
      6,
      1.5,
      "nj_raigekisai",
      1,
      { en: "Ninjutsu Secret Art", "zh-TW": "忍法奧義" },
      {
        en: () => "While Soul is active, ninjutsu applies elemental marks.",
        "zh-TW": () => "念啟動期間，忍術會施加元素印記。"
      },
      statSpec((stats2, rank) => {
        stats2.ext[NINJUTSU_ULTIMATE_KEY] = (stats2.ext[NINJUTSU_ULTIMATE_KEY] ?? 0) + rank;
      }, 1),
      { ultimate: ultimate8 }
    )
  ]
};

// src/classes/ninja/talents/stealth.js
var node22 = (...a) => node20(2, ...a);
var stat13 = (f, v, m = 3) => custom7((r, n) => r.standard(n.nameKey, n.icon, r[f](v), m));
var composite5 = (x, m = 3) => custom7((r, n) => r.composite(n.nameKey, n.icon, x.map(([f, v]) => r[f](v)), m));
var skill60 = (kind, id, v, m = 3, unit) => custom7((r, n) => r.icon(r[kind](n.nameKey, id, v, m, unit), n.icon));
var branch18 = {
  id: "stealth",
  job: "ninja",
  index: 2,
  nameKey: "Sigilo",
  icon: "nj_utsusemi",
  descriptionKey: "Kunais, Flee y críticos.",
  nodes: [
    node22("cicada", 0, 0, "Cicada Skin Shed", "nj_utsusemi", 5, stat13("flee", 0.01, 5)),
    node22("kunai_dmg", 0, 1, "Kunai envenenado", "nj_kunai", 5, skill60("skillDamage", "kunai", 0.06, 5)),
    node22("wind_feet", 1, 0, "Pies de viento", "nj_shadowjump", 3, stat13("movementSpeed", 0.015)),
    node22("kunai_cd", 1, 1, "Mano rápida", "ko_left", 3, skill60("cooldown", "kunai", 0.05)),
    node22("vital_point", 1, 2, "Punto vital", "ko_right", 3, stat13("criticalChance", 0.01)),
    node22("kunai_count", 2, 1, "Más kunais", "ko_happokunai", 2, skill60("count", "kunai", 1, 2, "kunai"), "kunai_cd"),
    node22("lethal", 2, 2, "Golpe letal", "ko_jyusatsu", 2, stat13("criticalDamage", 0.1, 2), "vital_point"),
    node22("illusion", 2, 3, "Ilusión", "nj_bunsinjyutsu", 3, stat13("doubleChance", 0.015)),
    node22("shadow", 3, 0, "Sombra", "ko_zanzou", 2, stat13("flee", 0.015, 2)),
    node22(
      "mist",
      3,
      2,
      "Kasumikiri",
      "nj_kasumikiri",
      2,
      custom7((r, n) => r.hitModifier(
        n.nameKey,
        "kunai",
        (rank) => ({ blind: 0.5 * rank }),
        (rank) => `Throw Kunai ciega ${r.formatNumber(0.5 * Math.max(1, rank))} s.`,
        2
      ))
    ),
    node22(
      "kunai_poison",
      4,
      1,
      "Veneno ninja",
      "ko_jyusatsu",
      3,
      custom7((r, n) => r.hitModifier(
        n.nameKey,
        "kunai",
        (rank) => ({ poison: 1.5 * rank }),
        (rank) => `Throw Kunai envenena +${r.formatNumber(1.5 * Math.max(1, rank))} de daño por segundo.`,
        3
      )),
      "kunai_count"
    ),
    node22("tatami", 4, 3, "Tatami Gaeshi", "nj_tatamigaeshi", 3, stat13("damageReduction", 0.02)),
    node22("issen", 5, 0, "Final Strike", "nj_issen", 2, composite5([["criticalDamage", 0.1], ["damage", 0.02]], 2)),
    node22("yamikumo", 5, 1, "Yamikumo", "ko_yamikumo", 2, composite5([["criticalChance", 0.01], ["movementSpeed", 0.02]], 2), "kunai_poison"),
    node22(
      "kunai_storm",
      6,
      1,
      "Tormenta de kunais",
      "ko_genwaku",
      1,
      custom7((r, n) => r.combo(n.nameKey, "kunai", { count: 2, dmg: 0.2 })),
      "yamikumo",
      { ultimate: ultimate8 }
    )
  ]
};


const ninjaDefinitions=[skill51,skill52,skill53,skill54,skill55,skill56,skill57,skill58];
const ninjaBranches=[branch16,branch17,branch18];
export const ninjaSkillPool=Object.freeze([...ninjaClass.skillPool]);
const fxByGame=new WeakMap();
const ninjaHooks={statModifiers:[],enemyMovementModifiers:[]};
let installed=false;
function localized(value,lang,...args){
  const v=value?.[lang]??value?.en;
  return typeof v==="function"?v(...args):v;
}
function addText(translations,key,value){
  for(const lang of ["en","zh-TW"]){
    const text=localized(value,lang);
    if(typeof text!=="string")throw Error("Missing ninja text "+key+" / "+lang);
    translations[lang][key]=text;
  }
  return key;
}
function rankText(translations,key,value,rank){
  const k=key+"."+rank;
  for(const lang of ["en","zh-TW"]){
    translations[lang][k]=localized(value,lang,rank);
  }
  return k;
}
export function registerMochiNinjaSkills(r){
  if(installed)throw Error("Ninja registry installed twice");
  installed=true;
  const engine={...r.engine,sharedFxAvailable:()=>typeof document!=="undefined"&&canUseSharedFxAssets(),sharedFx(game){
    let fx=fxByGame.get(game);
    if(!fx){fx=createSharedFxRuntime(game,r.constructors);fxByGame.set(game,fx);}
    return fx;
  }};
  for(const def of ninjaDefinitions){
    const {id,classification,stats,upgrades,deity,registryMetadata}=def;
    if(r.skills[id])throw Error("Ninja skill already registered: "+id);
    r.targeting[id]=classification.registryType;
    r.tags[id]=[...classification.tags];
    r.referenceCooldowns[id]=stats.referenceCooldown;
    if(registryMetadata.cast)r.castMetadata[id]=[...registryMetadata.cast];else delete r.castMetadata[id];
    r.upgrades[id]=upgrades.map(card=>({...card,label:card.name?addText(r.translations,`content.skill.${id}.card.${card.key}`,card.name):card.label}));
    const effects=deity.effects(r.deity,deity);
    if(deity.texts){
      if(effects.length!==deity.texts.length)throw Error("Ninja deity text count: "+id);
      for(let i=0;i<effects.length;i++){
        const text=deity.texts[i];
        if(text!=="legacy")effects[i]={...effects[i],text:rank=>localized(text,r.language(),rank)};
      }
    }
    r.deities[id]=effects;
    const authored=def.localization?.mode==="authored";
    const name=addText(r.translations,authored?`content.skill.${id}.name`:def.legacyName,def.name);
    r.register(id,name,def.icon,rank=>authored?localized(def.description,r.language(),rank):def.description.legacy(rank),skillId=>def.behavior(skillId,engine,def),def.maxLevel);
    if(authored){
      // Match the source authored-text behavior without loading its global registry.
      Object.defineProperty(r.skills[id],"name",{configurable:true,enumerable:true,get:()=>localized(def.name,r.language())});
      r.skills[id].desc=rank=>localized(def.description,r.language(),rank);
    }
  }
  for(const def of passives8){
    const name=addText(r.translations,def.name.en,def.name);
    addText(r.translations,def.descriptionKey,def.description);
    r.registerPassive(def.id,name,def.icon,def.maxLevel,def.legacyDescription,(stats,rank)=>{
      for(const effect of def.effects)stats[effect.stat]+=effect.perRank*rank;
    });
  }
  r.translations.en["Requiere {talent} en rango {r} ({n}/{r})."]="Requires {talent} at rank {r} ({n}/{r}).";
  r.translations["zh-TW"]["Requiere {talent} en rango {r} ({n}/{r})."]="需要 {talent} 達到等級 {r}（{n}/{r}）。";
  // The original tick and kill hooks stay on the native arrays; only the two new
  // hook types are local to the ninja adapter.
  ninjaHooks.tick=r.hooks.tick;ninjaHooks.kill=r.hooks.kill;
  installNinjaMarkRuntimeHooks(ninjaHooks,{talentValue:engine.talentValue});
  installSoulMasteryRuntimeHook(ninjaHooks);
}
export function applyMochiNinjaStats(game,stats){for(const cb of ninjaHooks.statModifiers)cb(game,stats);}
export function mochiNinjaMovementMultiplier(game,enemy){
  let mult=1;for(const cb of ninjaHooks.enemyMovementModifiers)mult*=cb(game,enemy);return mult;
}
export {ninjaMarkVisualTint};
export function registerMochiNinjaTalents(r){
  const branches=ninjaBranches.map(branch=>{
    const authored=branch.localization?.mode==="authored";
    const name=authored?addText(r.translations,`content.talent_branch.ninja.${branch.id}.name`,branch.name):branch.nameKey;
    const desc=authored?addText(r.translations,`content.talent_branch.ninja.${branch.id}.description`,branch.description):branch.descriptionKey;
    const talents=branch.nodes.map(node=>{
      const authored=node.localization?.mode==="authored";
      const nameKey=authored?addText(r.translations,`content.talent.${node.id}.name`,node.name):node.nameKey;
      const spec=node.effect.create(r.helpers,{...node,nameKey});
      if(spec.name!==nameKey||spec.maxRank!==node.maxRank||typeof spec.desc!=="function")throw Error("Invalid ninja talent "+node.id);
      spec.icon=node.icon;
      if(authored)spec.desc=rank=>rankText(r.translations,`content.talent.${node.id}.description`,node.description,Math.max(1,rank));
      if(node.prerequisiteRanks)spec.reqRanks={...node.prerequisiteRanks};
      if(node.prerequisiteRoute)spec.reqRoute=node.prerequisiteRoute;
      if(node.ultimate)Object.assign(spec,{isUltimate:true,exclusiveGroup:node.ultimate.exclusiveGroup,ultimatePointRequirement:node.ultimate.requiredBranchPoints});
      const [req,req2]=node.prerequisites.map(id=>id.split(".").pop());
      return r.position(node.position.row,node.position.col,node.id.split(".").pop(),spec,req,req2);
    });
    return {name,desc,icon:branch.icon,talents};
  });
  r.register("ninja",branches);
}
// Test/debug metadata only. Copies prevent mutation of installed definitions.
export function ninjaReworkMetadata(){return {
  skills:ninjaDefinitions.map(d=>({id:d.id,maxLevel:d.maxLevel,stats:d.stats,tags:d.classification.tags})),
  branches:ninjaBranches.map(b=>b.nodes.map(n=>({id:n.id,maxRank:n.maxRank,position:n.position,requires:n.prerequisiteRanks}))),
  pool:[...ninjaSkillPool]
};}
