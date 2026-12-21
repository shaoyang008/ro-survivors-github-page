import { soulSpecializationTalents } from "./soul.js";
import { showKunaiImpact, showKunaiProjectileFlight, showKunaiSprite } from "../../projectile-fx.js";

const throwingSpecializationKey = soulSpecializationTalents.throwing.split(".").pop();
const kunaiElements = [
  { id: "fire", tint: 0xff7777 },
  { id: "water", tint: 0x77aaff },
  { id: "wind", tint: 0x88ee99 },
  { id: "earth", tint: 0xd9b46b }
];
const kunaiSlowUntil = new WeakMap();
const fourSymbolsText = {
  en: () => "Four Symbols Kunai: Each Kunai has an equal chance of fire, water, wind or earth. Fire: 100% hit-damage explosion (60-unit radius, affected by area bonuses). Water: 20% slow for 2 s. Wind: +30% critical chance and critical damage. Earth: +30% damage and 0.75 s stun (0.25 s against bosses). Phantom Kunai inherit these effects.",
  "zh-TW": () => "四象忍具：每枚苦無等機率附帶火、水、風或地屬性。火：對周圍造成命中傷害 100% 的爆炸（半徑 60，受範圍加成影響）。水：移速降低 20%，持續 2 秒。風：爆擊率及爆擊傷害各 +30%。地：傷害 +30%，暈眩 0.75 秒（Boss 為 0.25 秒）。幻影苦無繼承效果。"
};

export function installKunaiRuntimeHooks(hooks, engine) {
  hooks.enemyMovementModifiers.push((game, enemy) =>
    (kunaiSlowUntil.get(enemy) ?? 0) > game.time ? 0.8 : 1
  );
  hooks.hit.push((game, enemy, damage, hit) => {
    if (game.mochiVisualOnly || hit.src !== "kunai" || damage <= 0 ||
        (hit.part && hit.part !== "Golpe final")) return;
    showKunaiImpact(game, engine, enemy, hit);
    switch (hit.ninjaFourSymbolsElement) {
      case "fire": {
        const radius = 60 * game.stats.areaMult;
        const effect = engine.ringBurstEffect(enemy.x, enemy.y, radius, 0xff7777, 0);
        if (effect) game.addFx(effect);
        for (const nearby of game.enemiesInRadius(enemy.x, enemy.y, radius)) {
          if (nearby === enemy || nearby.dead || nearby.removed || nearby.hiddenUntil > game.time) continue;
          game.damageEnemy(nearby, damage, {
            src: "kunai", part: "Four Symbols Explosion",
            fromX: enemy.x, fromY: enemy.y, final: true, mochiFinalExact: true
          });
        }
        break;
      }
      case "water":
        kunaiSlowUntil.set(enemy, Math.max(kunaiSlowUntil.get(enemy) ?? 0, game.time + 2));
        break;
      case "earth":
        enemy.stunUntil = Math.max(enemy.stunUntil, game.time + (enemy.def.boss ? 0.25 : 0.75));
        break;
    }
  });
}

var kunaiSkill = {
  schemaVersion: 1,
  id: "kunai",
  job: "ninja",
  legacyName: "Throw Kunai",
  name: { en: "Throw Kunai", "zh-TW": "投擲飛刀" },
  localization: { mode: "authored" },
  icon: "nj_kunai",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1 ? "Throws three fast Kunai that track their target. Up to 8 Kunai per target." : rank % 2 === 0 ? "+1 Kunai per target." : "+20% damage.",
    "zh-TW": (rank) => rank === 1 ? "投擲三枚追蹤目標的高速苦無，每個目標最多 8 枚。" : rank % 2 === 0 ? "每個目標 +1 苦無。" : "傷害 +20%。"
  },
  requirements: { weapons: [] },
  classification: { registryType: "projectile", tags: ["projectile", "single", "physical", "neutral"] },
  stats: {
    cooldown: 5,
    damage: 16.5,
    damageStep: 0.2,
    count: 3,
    countEveryLevels: 2,
    speed: 860,
    aim: "each",
    stagger: 0.06,
    aspects: ["dmg", "cd", "count", "targets"],
    maxProjectiles: 8,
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
    name: { en: "Four Symbols Kunai", "zh-TW": "四象忍具" },
    description: { en: "Each Kunai gains a random element and its special effect.", "zh-TW": "每枚苦無隨機附帶一種屬性及其特殊效果。" },
    texts: ["legacy", fourSymbolsText],
    effects: (helpers, c2) => [
      helpers.damage(c2.damage),
      { text: fourSymbolsText.en, mod: () => {} }
    ]
  },
  registryMetadata: {},
  behavior(id, engine, { stats: stats2 }) {
    let phantomSide = 1;
    const weapon = new engine.ProjectileSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: (rank) => stats2.damage * (1 + stats2.damageStep * Math.floor((rank - 1) / stats2.countEveryLevels)),
      count: (rank) => stats2.count + Math.floor(rank / stats2.countEveryLevels),
      speed: stats2.speed,
      aim: stats2.aim,
      stagger: stats2.stagger,
      aspects: stats2.aspects,
      mochiLockTarget: true,
      radius: stats2.radius,
      life: stats2.life,
      view: () => engine.tintedSpriteModel(stats2.sprite, stats2.spriteScale),
      orient: stats2.orientation,
      sound: "nj_throw",
      hit: () => ({ hitFx: engine.hitEffect }),
      mochiProjectileCreate(game, { projectile, metadata, hit, target }) {
        showKunaiSprite(game, engine, projectile);
        if (game.mochiVisualOnly) return;
        if (hit.ninjaKunaiVolley) projectile.damage *= 1 + 0.05 * hit.ninjaKunaiVolley.next++;
        if (game.runItems.deityLevel(id) > 0) {
          const element = kunaiElements[Math.floor(engine.combatRandom(game) * kunaiElements.length)];
          metadata.element = element.id;
          hit.elementOverride = element.id;
          hit.ninjaFourSymbolsElement = element.id;
          projectile.view.tint = element.tint;
          if (element.id === "wind") {
            hit.critBonus = (hit.critBonus ?? 0) + 0.3;
            hit.critDmg = (hit.critDmg ?? 0) + 0.3;
          } else if (element.id === "earth") {
            projectile.damage *= 1.3;
          }
        }
        hit.ninjaKunaiVisualProjectile = projectile;
        showKunaiProjectileFlight(game, engine, projectile, metadata.element, false);
        if (game.buffs.get("strInt")?.skill !== "ninja_soul" ||
            game.buffValue("strInt") <= 0 || engine.talentValue(game, throwingSpecializationKey) <= 0) return;
        const childHit = { hitFx: engine.hitEffect };
        if (hit.elementOverride !== undefined) childHit.elementOverride = hit.elementOverride;
        if (hit.ninjaKunaiWeakPointCritDmg > 0) childHit.critDmg = hit.ninjaKunaiWeakPointCritDmg;
        if (hit.ninjaFourSymbolsElement) {
          childHit.ninjaFourSymbolsElement = hit.ninjaFourSymbolsElement;
          if (hit.ninjaFourSymbolsElement === "wind") {
            childHit.critBonus = 0.3;
            childHit.critDmg = (childHit.critDmg ?? 0) + 0.3;
          }
        }
        const speed = Math.hypot(projectile.vx, projectile.vy);
        const side = phantomSide;
        phantomSide = -phantomSide;
        engine.spawnProjectile(game, {
          position: {
            x: projectile.x - projectile.vy / speed * 12,
            y: projectile.y + 30 + projectile.vx / speed * 12
          },
          direction: { x: projectile.vx, y: projectile.vy },
          speed,
          damageCoefficient: projectile.damage * 0.5,
          sprite: stats2.sprite,
          source: hit.src,
          pierce: 0,
          lifetime: projectile.maxLife,
          radius: projectile.radius,
          scale: projectile.baseScale,
          spin: projectile.spin,
          orient: projectile.orient,
          tint: projectile.view.tint,
          alpha: 0.65,
          hit: childHit,
          lockedTarget: target,
          homing: { angleOffset: side * 55 * Math.PI / 180, duration: 0.18 },
          onVisualCreate(child) {
            showKunaiSprite(game, engine, child);
            child.hitOpts.ninjaKunaiVisualProjectile = child;
            child.hitOpts.ninjaKunaiVisualPhantom = true;
            showKunaiProjectileFlight(game, engine, child, hit.elementOverride, true);
          }
        });
      }
    });
    const nativeCount = weapon.count;
    const nativeCountLeft = weapon.countLeft;
    const nativeRollPart = weapon.rollPart;
    let upgradeGame;
    weapon.count = function(game) {
      return Math.min(stats2.maxProjectiles, nativeCount.call(this, game));
    };
    weapon.countCardCap = function() {
      return Math.max(0, stats2.maxProjectiles - this.cfg.count(this.level));
    };
    weapon.countLeft = function() {
      const remaining = nativeCountLeft.call(this);
      return upgradeGame
        ? Math.min(remaining, Math.max(0, stats2.maxProjectiles - nativeCount.call(this, upgradeGame)))
        : remaining;
    };
    weapon.rollPart = function(rarity, previous, combined, pierceRoom, damageOnly, banned, game) {
      const previousGame = upgradeGame;
      upgradeGame = game;
      try {
        return nativeRollPart.call(this, rarity, previous, combined, pierceRoom, damageOnly, banned, game);
      } finally {
        upgradeGame = previousGame;
      }
    };
    const nativeMod = weapon.mod;
    weapon.mod = function(game) {
      const mod = nativeMod.call(this, game);
      if (!game.stats.ext?.ninja_learn_kunai_ramp) return mod;
      return { ...mod, hit: { ...mod.hit, ninjaKunaiVolley: { next: 0 } } };
    };
    return weapon;
  }
};

export { kunaiSkill };
