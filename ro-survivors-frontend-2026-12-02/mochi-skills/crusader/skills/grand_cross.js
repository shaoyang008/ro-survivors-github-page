import { grandCrossConfig as config } from "../config.js";
import {
  alive,
  crusaderState,
  deityRank,
  derivedHit,
  enemiesInCircle,
  enemiesInGrandCross,
  stillFighting,
  talent
} from "../mechanics.js";
import {
  showConsecratedGround,
  showConvergingLight,
  showConvergingBurst,
  convergenceTiming,
  showGrandCrossCast,
  prepareGrandCrossRange
} from "../vfx-hooks.js";
import { defineCrusaderSkill, deityText, message, percent } from "./shared.js";

export const GRAND_CROSS_ID = "grand_cross";
// 黃金十字架專用，乘上本次審判已套用範圍加成的半徑。
const GOLDEN_BURST_RADIUS_MULT = 1.25;

// The player carries the light, but the shockwave and damage share the cast site.
function convergingCast(game, stage, x, y, arm, halfWidth, diamond, baseDamage, hitOpts, gold) {
  const rank = deityRank(game, GRAND_CROSS_ID);
  if (rank <= 0) return null;
  const state = crusaderState(game).grandCross;
  const valid = () => stillFighting(game, stage) && crusaderState(game).grandCross === state
    && deityRank(game, GRAND_CROSS_ID) > 0;
  const radius = gold
    ? arm * GOLDEN_BURST_RADIUS_MULT
    : Math.max(Math.hypot(arm, halfWidth), diamond);
  const cast = { x, y, radius, gold, valid, timing: convergenceTiming(gold), released: false };
  showConvergingLight(game, cast);
  // Only the three scheduled strikes advance this cast. No hit or enemy counters.
  game.schedule(cast.timing.burst, () => {
    if (cast.released || !valid()) return;
    cast.released = true;
    showConvergingBurst(game, cast);
    const ratio = config.orbDamageRatio + config.orbDamagePerRank * (rank - 1);
    const damage = Math.max(1, Math.round(baseDamage * ratio));
    for (const enemy of enemiesInCircle(game, x, y, radius)) {
      if (!alive(enemy)) continue;
      game.damageEnemy(enemy, damage, derivedHit(hitOpts, "Converging Light", x, y, {
        src: GRAND_CROSS_ID, elementOverride: "holy"
      }));
    }
  });
  return cast;
}

export function registerGrandCross(native) {
  class GrandCross extends native.MeleeSkill {
    constructor(id, cfg) {
      super(id, cfg);
      // 交由原生 ActiveWeapon (Mn) 處理詠唱條、法師／服事大法陣 (tex_magic_target) 與聖光詠唱光柱
      this.castKind = "area";
      this.castTime = config.castTime ?? 3.5;
    }

    aspects() { return ["dmg", "cd", "area"]; }
    targetInfo() { return "area"; }

    castRadius(game) {
      const areaMult = (game?.stats?.areaMult ?? 1) * (1 + (this.mod?.(game)?.area ?? 0));
      return config.range * areaMult;
    }

    aim(game) {
      const r = this.castRadius(game);
      if (!game.enemiesInRadius(game.player.x, game.player.y, r + 30).length) return null;
      prepareGrandCrossRange(game, r);
      return { kind: "self", r };
    }

    fire(game) {
      if (game.mochiVisualOnly) return false;
      const px = game.player.x;
      const py = game.player.y;
      const areaMult = (game.stats.areaMult ?? 1) * (1 + (this.mod?.(game)?.area ?? 0));
      const armLength = config.range * areaMult;
      const armHalfWidth = config.armHalfWidth * areaMult;
      const diamondRadius = config.diamondRadius * areaMult;

      let damage = this.hitDamage(game);
      const hasGolden = Boolean(talent(game, "crusaderGoldenCross"));
      const hasGround = Boolean(talent(game, "crusaderConsecratedGround"));

      // B 路線：黃金十字架（消耗部分 HP 換取爆發傷害）
      if (hasGolden) {
        const hpCost = Math.floor(game.stats.maxHp * config.goldenHpCostRatio);
        if (game.hp > hpCost + 1) {
          game.hp -= hpCost;
        }
        damage *= 1 + config.goldenDamageBonus;
      }

      const hitOpts = {
        ...this.hitOpts(game),
        src: GRAND_CROSS_ID,
        elementOverride: "holy",
        fromX: px,
        fromY: py
      };

      native.sound.play("magnus", 0.5);
      showGrandCrossCast(game, { x: px, y: py, range: armLength });

      // 固定施放位置，每段重新判定範圍內的存活敵人，聖光歸一每次施放只結算一次。
      const stage = game.stageId;
      const orb = convergingCast(game, stage, px, py, armLength, armHalfWidth, diamondRadius, damage, hitOpts, hasGolden);
      const strike = () => {
        if (!stillFighting(game, stage)) return;
        for (const enemy of enemiesInGrandCross(game, px, py, armLength, armHalfWidth, diamondRadius)) {
          if (!alive(enemy)) continue;
          game.damageEnemy(enemy, damage, { ...hitOpts });
        }
      };
      // 原生詠唱結束後先亮起一次，三段傷害都從全亮時刻起算。
      for (let i = 0; i < config.hitCount; i++) {
        game.schedule(config.hitDelay + i * config.hitInterval, strike);
      }

      // A 路線：聖化之地（留下持續聖屬性傷害區域）
      if (hasGround) {
        const duration = config.groundDuration * (1 + (this.mod?.(game)?.duration ?? 0));
        const tickInterval = config.groundTickInterval;
        const ticks = Math.max(1, Math.floor(duration / tickInterval));
        game.schedule(config.hitDelay, () => {
          if (stillFighting(game, stage)) showConsecratedGround(game, {
            x: px, y: py, radius: armLength, active: ticks * tickInterval, beat: tickInterval, cast: orb
          });
        });
        const tickDmg = damage * config.groundDamageRatio;
        for (let i = 1; i <= ticks; i++) {
          game.schedule(config.hitDelay + i * tickInterval, () => {
            if (!stillFighting(game, stage)) return;
            for (const enemy of enemiesInGrandCross(game, px, py, armLength, armHalfWidth, diamondRadius)) {
              if (!alive(enemy)) continue;
              game.damageEnemy(enemy, tickDmg, derivedHit(hitOpts, "Consecrated Ground", px, py, {
                src: GRAND_CROSS_ID,
                elementOverride: "holy"
              }));
            }
          });
        }
      }

      return true;
    }
  }

  defineCrusaderSkill(native, {
    id: GRAND_CROSS_ID, icon: "cr_grandcross", type: "aoe",
    tags: ["area", "holy", "magic"], cooldown: config.cooldown,
    cast: ["area", "holy"], castTime: config.castTime ?? 3.5,
    deity: [native.deityDamage(0.15), native.deityArea(0.15, 0.03), deityText(native, GRAND_CROSS_ID, () => ({}))],
    describe: rank => rank === 1
      ? message(native, "skill.grand_cross", { n: config.hitCount, s: config.hitInterval, delay: config.hitDelay })
      : message(native, "level.damage", { n: percent(config.damagePerLevel) }),
    create: skillId => new GrandCross(skillId, {
      cd: native.constant(config.cooldown),
      dmg: native.relativeScale(config.damage, config.damagePerLevel),
      range: native.constant(config.range)
    })
  });
}
