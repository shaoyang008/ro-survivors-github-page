import { holyCrossConfig as config, SPEAR_WEAPONS } from "../config.js";
import {
  alive,
  crusaderState,
  deityRank,
  derivedHit,
  enemiesInCircle,
  enemiesInGrandCross,
  enemiesInLine,
  meleeBasic,
  stillFighting,
  talent
} from "../mechanics.js";
import { showHolyCrossHit } from "../vfx-hooks.js";
import { defineCrusaderSkill, deityText, message, percent } from "./shared.js";

export const HOLY_CROSS_ID = "holy_cross";
export const wieldsSpear = game => SPEAR_WEAPONS.includes(game.loadout?.weapon?.wtype);

const DEFAULTS = {
  // A 路線：五連擊（米字終結＋小範圍爆炸）
  pentaHits: config.pentaHits ?? 5,
  pentaFinisherRadius: config.pentaFinisherRadius ?? 95,
  pentaFinisherMult: config.pentaFinisherDamage ?? 1.6,

  // B 路線：光之投影（十字貫穿斬）
  projectionLength: config.projectionLength ?? 220,
  projectionHalfWidth: config.projectionHalfWidth ?? 28,
  projectionDelay: config.projectionDelay ?? 0.18,
  projectionDamageMult: config.projectionDamageMult ?? 0.85,

  // 神祇：十字烙印（死亡或受聖傷連鎖引爆）
  brandDuration: config.brandDuration ?? 3.5,
  brandBlastRadius: config.brandBlastRadius ?? 85,
  brandBlastHalfWidth: config.brandBlastHalfWidth ?? 26,
  brandDamageMult: config.brandDamageMult ?? 0.75
};

function brandMap(game) {
  const hc = crusaderState(game).holyCross;
  if (!hc.brands) hc.brands = new WeakMap();
  return hc.brands;
}

function detonateBrand(game, enemy, damage, hitOpts) {
  const map = brandMap(game);
  map.delete(enemy);
  const areaMult = game.stats.areaMult ?? 1;
  const victims = enemiesInGrandCross(
    game,
    enemy.x,
    enemy.y,
    DEFAULTS.brandBlastRadius * areaMult,
    DEFAULTS.brandBlastHalfWidth * areaMult,
    DEFAULTS.brandBlastHalfWidth * 1.4 * areaMult
  );
  for (const victim of victims) {
    if (!alive(victim) || victim === enemy) continue;
    game.damageEnemy(victim, damage, derivedHit(hitOpts, "Cross Brand", enemy.x, enemy.y, {
      src: HOLY_CROSS_ID,
      elementOverride: "holy"
    }));
  }
}

// 掛載於 hooks.hit：處理「十字烙印」受聖屬性傷害或死亡時的連鎖引爆
export function holyCrossBrandHit(game, enemy, damage, hitOpts) {
  if (!enemy || !hitOpts || hitOpts.part === "Cross Brand") return;
  const map = brandMap(game);
  const mark = map.get(enemy);
  if (!mark || game.time > mark.until) return;

  const isHoly = hitOpts.elementOverride === "holy" || hitOpts.element === "holy";
  if (!alive(enemy) || isHoly) {
    detonateBrand(game, enemy, mark.damage, hitOpts);
  }
}

export function registerHolyCross(native) {
  class HolyCross extends native.MeleeSkill {
    // HU.single.aspects 為 ["dmg", "cd", "count", "reach"]，用 count + countUnit="objetivo" 才會出加目標卡片
    aspects() { return ["dmg", "cd", "count", "reach"]; }
    countUnit() { return "objetivo"; }
    targetInfo() { return { n: 1, grows: true }; }
    targets(game) {
      const mod = this.mod?.(game);
      return Math.max(1, 1 + (this.up?.count ?? 0) + (this.up?.targets ?? 0) + (mod?.count ?? 0) + (mod?.targets ?? 0));
    }
    reach(game) { return wieldsSpear(game) ? (meleeBasic(game)?.reach(game) ?? config.range) : 0; }
    pick(game) { return wieldsSpear(game) ? game.nearestEnemies(this.targets(game), this.reach(game)) : []; }

    fire(game, aim) {
      if (game.mochiVisualOnly || !wieldsSpear(game)) return false;
      const basic = meleeBasic(game);
      const maxTargets = this.targets(game);
      const rawTargets = aim?.kind === "enemy"
        ? (aim.all ?? [aim.e]).filter(alive)
        : this.pick(game);
      const initialTargets = rawTargets.slice(0, maxTargets);
      if (!basic || !initialTargets.length) return false;

      const stage = game.stageId;
      const hasPenta = Boolean(talent(game, "crusaderPentaCross"));
      const hasProjection = Boolean(talent(game, "crusaderCrossProjection"));
      const rank = deityRank(game, HOLY_CROSS_ID);
      const areaMult = game.stats.areaMult ?? 1;

      const hitCount = hasPenta ? DEFAULTS.pentaHits : config.hitCount;
      const baseDamage = basic.hitDamage(game) * this.hitDamage(game);
      const hitOpts = {
        ...basic.hitOpts(game),
        src: HOLY_CROSS_ID,
        elementOverride: "holy",
        fromX: game.player.x,
        fromY: game.player.y
      };

      native.faceTarget(game, initialTargets[0].x, initialTargets[0].y);
      native.animateAttack(game, this);

      for (const seedTarget of initialTargets) {
        let currentTarget = seedTarget;
        let sameTarget = true;

        for (let i = 0; i < hitCount; i++) {
          const isPentaFinisher = hasPenta && i === hitCount - 1;
          const strike = () => {
            if (!stillFighting(game, stage)) return;
            if (!alive(currentTarget)) {
              sameTarget = false;
              currentTarget = game.nearestEnemies(1, this.reach(game))[0];
              if (!currentTarget) return;
            }
            const tx = currentTarget.x;
            const ty = currentTarget.y;
            const doStarBurst = isPentaFinisher && sameTarget;

            native.sound.play("hit_sword", 0.42);
            showHolyCrossHit(game, { x: tx, y: ty, index: i, finisher: doStarBurst });
            const dmg = doStarBurst ? baseDamage * DEFAULTS.pentaFinisherMult : baseDamage;
            game.damageEnemy(currentTarget, dmg, hitOpts);

            if (rank > 0) {
              brandMap(game).set(currentTarget, {
                until: game.time + DEFAULTS.brandDuration,
                damage: baseDamage * DEFAULTS.brandDamageMult * (1 + (rank - 1) * 0.15)
              });
            }

            // A 路線：同一目標打滿 5 連擊 -> 觸發米字終結小範圍爆炸
            if (doStarBurst) {
              const burstRadius = DEFAULTS.pentaFinisherRadius * areaMult;
              const burstDmg = baseDamage * DEFAULTS.pentaFinisherMult;
              for (const victim of enemiesInCircle(game, tx, ty, burstRadius)) {
                if (!alive(victim) || victim === currentTarget) continue;
                game.damageEnemy(victim, burstDmg, derivedHit(hitOpts, "Penta Star Burst", tx, ty, {
                  src: HOLY_CROSS_ID,
                  elementOverride: "holy"
                }));
                if (rank > 0) {
                  brandMap(game).set(victim, {
                    until: game.time + DEFAULTS.brandDuration,
                    damage: baseDamage * DEFAULTS.brandDamageMult * (1 + (rank - 1) * 0.15)
                  });
                }
              }
            }
          };
          if (i === 0) strike();
          else game.schedule(i * config.hitInterval, strike);
        }

        // B 路線：光之投影（延遲於目標十字方向射出純聖屬性貫穿光刃）
        if (hasProjection) {
          const ox = seedTarget.x;
          const oy = seedTarget.y;
          const len = DEFAULTS.projectionLength * areaMult;
          const halfW = DEFAULTS.projectionHalfWidth * areaMult;
          const projDmg = baseDamage * DEFAULTS.projectionDamageMult;
          const dirs = [
            { x: 1, y: 0 }, { x: -1, y: 0 },
            { x: 0, y: 1 }, { x: 0, y: -1 }
          ];
          game.schedule(DEFAULTS.projectionDelay, () => {
            if (!stillFighting(game, stage)) return;
            const seen = new Set();
            for (const dir of dirs) {
              for (const enemy of enemiesInLine(game, ox, oy, dir, len, halfW)) {
                if (!alive(enemy) || seen.has(enemy)) continue;
                seen.add(enemy);
                game.damageEnemy(enemy, projDmg, derivedHit(hitOpts, "Cross Projection", ox, oy, {
                  src: HOLY_CROSS_ID,
                  elementOverride: "holy"
                }));
                if (rank > 0) {
                  brandMap(game).set(enemy, {
                    until: game.time + DEFAULTS.brandDuration,
                    damage: baseDamage * DEFAULTS.brandDamageMult * (1 + (rank - 1) * 0.15)
                  });
                }
              }
            }
          });
        }
      }

      return true;
    }
  }

  defineCrusaderSkill(native, {
    id: HOLY_CROSS_ID, icon: "cr_holycross", type: "single",
    tags: ["melee", "single", "holy", "physical"], cooldown: config.cooldown,
    deity: [native.deityDamage(0.15), deityText(native, HOLY_CROSS_ID, () => ({}))],
    describe: rank => rank === 1
      ? message(native, "skill.holy_cross")
      : message(native, "level.damage", { n: percent(config.damagePerLevel) }),
    create: skillId => new HolyCross(skillId, {
      cd: native.constant(config.cooldown),
      dmg: native.relativeScale(config.damage, config.damagePerLevel),
      range: native.constant(config.range)
    })
  });
  native.skills[HOLY_CROSS_ID].weapons = [...SPEAR_WEAPONS];
}
