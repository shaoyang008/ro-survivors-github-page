import { soulSpecializationTalents } from "./soul.js";
import { showNinjaProjectileFlight } from "../../projectile-fx.js";

var throwingSpecializationKey = soulSpecializationTalents.throwing.split(".").pop();
var phantomShuriken = Object.freeze({
  damageRatio: 0.25,
  searchRadius: 300,
  tint: 0x929eae,
  alpha: 0.65
});
function phantomDirections(game, impact, direction, trigger) {
  const targets = [null, null], distances = [Infinity, Infinity];
  for (const enemy of game.enemiesInRadius(impact.x, impact.y, phantomShuriken.searchRadius)) {
    if (enemy === trigger || enemy.dead || enemy.removed || enemy.hp <= 0 || enemy.hiddenUntil > game.time) continue;
    const x = enemy.x - impact.x, y = enemy.y - impact.y;
    const distance = x * x + y * y;
    const forward = direction.x * x + direction.y * y;
    const side = direction.x * y - direction.y * x;
    if (distance === 0 || distance > phantomShuriken.searchRadius ** 2 || forward <= 0 || side === 0) continue;
    const index = side < 0 ? 0 : 1;
    if (distance < distances[index]) {
      targets[index] = { x, y };
      distances[index] = distance;
    }
  }
  return targets.map((target, index) => {
    if (target) return target;
    const side = index === 0 ? -1 : 1;
    return {
      x: (direction.x - side * direction.y) * Math.SQRT1_2,
      y: (direction.y + side * direction.x) * Math.SQRT1_2
    };
  });
}

var razorEdgeText = {
  en: (rank) => `Razor Edge: +${15 * rank} percentage points of piercing chance, subject to the native cap. Hits cause bleeding for ${25 + 5 * Math.min(rank, 5)}% of resolved damage over 3 seconds.`,
  "zh-TW": (rank) => `裂刃：貫穿機率提高 ${15 * rank} 個百分點，受原有上限限制。命中使敵人在 3 秒內流血，造成實際命中傷害的 ${25 + 5 * Math.min(rank, 5)}%。`
};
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
    cooldown: 3.2,
    damage: 19.5,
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
    name: { en: "Razor Edge", "zh-TW": "裂刃" },
    description: {
      en: "Shuriken gains piercing chance and causes bleeding.",
      "zh-TW": "手裏劍提升貫穿機率，並使敵人流血。"
    },
    texts: [razorEdgeText],
    effects: () => [{
      text: razorEdgeText.en,
      mod: (modifier, rank) => {
        modifier.pierce += 0.15 * rank;
        modifier.hit.bleed = (modifier.hit.bleed ?? 0) + 0.25 + 0.05 * Math.min(rank, 5);
        modifier.hit.ninjaShurikenRazorBleed = 0.25 + 0.05 * Math.min(rank, 5);
      }
    }]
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
      hit: () => ({ hitFx: engine.hitEffect }),
      mochiProjectileCreate(game, { metadata, hit }) {
        metadata.phantomEligible = !game.mochiVisualOnly &&
          game.buffs.get("strInt")?.skill === "ninja_soul" &&
          game.buffValue("strInt") > 0 && engine.talentValue(game, throwingSpecializationKey) > 0;
        if (metadata.phantomEligible) metadata.phantomBleed = hit.ninjaShurikenRazorBleed ?? 0;
      },
      mochiProjectileHit(game, context) {
        if (game.mochiVisualOnly || !context.metadata.phantomEligible) return;
        const projectile = context.projectile;
        const speed = Math.hypot(projectile.vx, projectile.vy);
        for (const direction of phantomDirections(game, context.impact, context.direction, context.enemy)) {
          const hit = { hitFx: engine.hitEffect };
          if (context.metadata.phantomBleed > 0) hit.bleed = context.metadata.phantomBleed;
          engine.spawnProjectile(game, {
            position: context.impact,
            direction,
            speed,
            damageCoefficient: context.damageCoefficient * phantomShuriken.damageRatio,
            sprite: stats2.sprite,
            source: context.source,
            pierce: 0,
            lifetime: projectile.maxLife,
            radius: projectile.radius,
            scale: projectile.baseScale,
            spin: projectile.spin,
            orient: projectile.orient,
            tint: phantomShuriken.tint,
            alpha: phantomShuriken.alpha,
            hit,
            excludeEnemy: context.enemy,
            onVisualCreate(child) {
              showNinjaProjectileFlight(game, engine, child, null, true);
            }
          });
        }
      }
    });
  }
};

export { shurikenSkill };
