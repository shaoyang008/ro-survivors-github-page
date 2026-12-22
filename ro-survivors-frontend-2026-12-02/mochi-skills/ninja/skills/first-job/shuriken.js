import { soulSpecializationTalents } from "./soul.js";
import { showNinjaProjectileFlight } from "../../projectile-fx.js";
import { forEachNinjaStatus, trackNinjaStatus, untrackNinjaStatus } from "../../mechanics/active-status.js";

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
  en: (rank) => `Razor Edge: +${15 * rank} percentage points of piercing chance, subject to the native cap. Shuriken talent bleeding can stack up to five times.`,
  "zh-TW": (rank) => `裂刃：貫穿機率提高 ${15 * rank} 個百分點，受原有上限限制。手裏劍天賦的流血最多可疊加 5 層。`
};
export function installShurikenBleedHooks(hooks) {
  hooks.hit.push((game, enemy, damage, hit) => {
    if (game.mochiVisualOnly || hit.src !== "shuriken" || !hit.ninjaShurikenStackedBleed ||
        !(damage > 0) || enemy.dead || enemy.removed || enemy.hp <= 0) return;
    const stacks = enemy.ninjaShurikenBleeds ??= [];
    for (let index = stacks.length - 1; index >= 0; index--) {
      if (stacks[index].remaining <= 0) stacks.splice(index, 1);
    }
    if (stacks.length >= 5) {
      let oldest = 0;
      for (let index = 1; index < stacks.length; index++) {
        if (stacks[index].remaining < stacks[oldest].remaining) oldest = index;
      }
      stacks.splice(oldest, 1);
    }
    stacks.push({
      dps: damage * 0.3 * (1 + game.stats.dotDmg) / 3,
      remaining: 3, tickAcc: 0
    });
    trackNinjaStatus(game, "bleeds", enemy);
    game.dotSeen = true;
  });
  hooks.tick.push((game, delta) => {
    forEachNinjaStatus(game, "bleeds", enemy => {
      const stacks = enemy.ninjaShurikenBleeds;
      if (!stacks) {
        untrackNinjaStatus(game, "bleeds", enemy);
        return;
      }
      if (enemy.dead || enemy.removed) {
        delete enemy.ninjaShurikenBleeds;
        untrackNinjaStatus(game, "bleeds", enemy);
        return;
      }
      if (enemy.hiddenUntil > game.time) return;
      let damage = 0;
      for (let index = stacks.length - 1; index >= 0; index--) {
        const stack = stacks[index];
        const elapsed = Math.min(delta, stack.remaining);
        stack.remaining -= elapsed;
        stack.tickAcc += elapsed;
        const ticks = Math.floor((stack.tickAcc + 1e-9) / 0.5);
        stack.tickAcc = Math.max(0, stack.tickAcc - ticks * 0.5);
        damage += stack.dps * 0.5 * ticks;
        if (stack.remaining <= 1e-9) stacks.splice(index, 1);
      }
      if (!stacks.length) {
        delete enemy.ninjaShurikenBleeds;
        untrackNinjaStatus(game, "bleeds", enemy);
      }
      if (damage > 0) {
        game.damageEnemy(enemy, damage * game.petrifiedMult(enemy), {
          src: "shuriken", part: "Shuriken Bleed", final: true, mochiFinalExact: true,
          numColor: 16738906,
          afterHit: (run, _target, resolved) => {
            if (resolved > 0 && run.stats.bleedLifesteal > 0) {
              run.bleedHeal(resolved * run.stats.bleedLifesteal);
            }
          }
        });
      }
    });
  });
}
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
      en: "Shuriken gains piercing chance and its talent bleeding can stack up to five times.",
      "zh-TW": "手裏劍提升貫穿機率，天賦的流血最多可疊加五層。"
    },
    texts: [razorEdgeText],
    effects: () => [{
      text: razorEdgeText.en,
      mod: (modifier, rank) => {
        modifier.pierce += 0.15 * rank;
      }
    }]
  },
  registryMetadata: {},
  behavior(id, engine, { stats: stats2 }) {
    const weapon = new engine.ProjectileSkill(id, {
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
        if (metadata.phantomEligible) {
          metadata.phantomBleed = hit.ninjaShurikenTalentBleed ?? 0;
          metadata.phantomStackedBleed = !!hit.ninjaShurikenStackedBleed;
        }
      },
      mochiProjectileHit(game, context) {
        if (game.mochiVisualOnly || !context.metadata.phantomEligible) return;
        const projectile = context.projectile;
        const speed = Math.hypot(projectile.vx, projectile.vy);
        for (const direction of phantomDirections(game, context.impact, context.direction, context.enemy)) {
          const hit = { hitFx: engine.hitEffect };
          if (context.metadata.phantomBleed > 0) hit.bleed = context.metadata.phantomBleed;
          if (context.metadata.phantomStackedBleed) hit.ninjaShurikenStackedBleed = true;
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
    weapon.aim = function(game) {
      const enemies = game.nearestEnemies(this.targets(game), stats2.range ?? 600);
      return enemies.length ? { kind: "enemy", e: enemies[0], all: enemies, only: true } : null;
    };
    const nativeFire = weapon.fire;
    weapon.fire = function(game, aim) {
      const target = aim ?? this.aim(game);
      return target ? nativeFire.call(this, game, target) : false;
    };
    const nativeMod = weapon.mod;
    weapon.mod = function(game) {
      const mod = nativeMod.call(this, game);
      if (!game.stats.ext?.ninja_learn_shuriken_bleed) return mod;
      const hit = { ...mod.hit };
      if (game.runItems.deityLevel(id) > 0) hit.ninjaShurikenStackedBleed = true;
      else {
        hit.bleed = (hit.bleed ?? 0) + 0.3;
        hit.ninjaShurikenTalentBleed = 0.3;
      }
      return { ...mod, hit };
    };
    return weapon;
  }
};

export { shurikenSkill };
