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
  showGrandCrossCast
} from "../vfx-hooks.js";
import { defineCrusaderSkill, deityText, message, percent } from "./shared.js";

export const GRAND_CROSS_ID = "grand_cross";

function chargeConvergingLight(game, enemies, baseDamage, hitOpts, areaMult) {
  const rank = deityRank(game, GRAND_CROSS_ID);
  if (rank <= 0 || !enemies.length) return;

  const state = crusaderState(game).grandCross;
  let gain = 0;
  for (const enemy of enemies) {
    if (enemy.def?.boss) gain += config.orbBossWeight;
    else if (enemy.elite) gain += config.orbEliteWeight;
    else gain += 1;
  }
  state.orbCharge = (state.orbCharge ?? 0) + gain;

  if (state.orbCharge < config.orbMaxCharge) return;

  state.orbCharge -= config.orbMaxCharge;
  const px = game.player.x;
  const py = game.player.y;
  const radius = config.orbRadius * areaMult;
  const orbMult = config.orbDamageRatio + config.orbDamagePerRank * (rank - 1);
  const orbDmg = Math.max(1, Math.round(baseDamage * orbMult));

  showConsecratedGround(game, { x: px, y: py, radius });
  for (const victim of enemiesInCircle(game, px, py, radius)) {
    if (!alive(victim)) continue;
    game.damageEnemy(
      victim,
      orbDmg,
      derivedHit(hitOpts, "Converging Light", px, py, {
        src: GRAND_CROSS_ID,
        elementOverride: "holy"
      })
    );
  }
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

      // 固定施放位置，每段重新判定範圍內的存活敵人，獨立累積聖光歸一。
      const stage = game.stageId;
      const strike = () => {
        if (!stillFighting(game, stage)) return;
        const struck = [];
        for (const enemy of enemiesInGrandCross(game, px, py, armLength, armHalfWidth, diamondRadius)) {
          if (!alive(enemy)) continue;
          struck.push(enemy);
          game.damageEnemy(enemy, damage, { ...hitOpts });
        }
        chargeConvergingLight(game, struck, damage, hitOpts, areaMult);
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
        const tickDmg = damage * config.groundDamageRatio;
        for (let i = 1; i <= ticks; i++) {
          game.schedule(config.hitDelay + i * tickInterval, () => {
            if (!stillFighting(game, stage)) return;
            showConsecratedGround(game, { x: px, y: py, radius: armLength * 0.75 });
            const tickStruck = [];
            for (const enemy of enemiesInGrandCross(game, px, py, armLength, armHalfWidth, diamondRadius)) {
              if (!alive(enemy)) continue;
              tickStruck.push(enemy);
              game.damageEnemy(enemy, tickDmg, derivedHit(hitOpts, "Consecrated Ground", px, py, {
                src: GRAND_CROSS_ID,
                elementOverride: "holy"
              }));
            }
            chargeConvergingLight(game, tickStruck, damage, hitOpts, areaMult);
          });
        }
      }

      return true;
    }
  }

  defineCrusaderSkill(native, {
    id: GRAND_CROSS_ID, icon: "cr_grandcross", type: "aoe",
    tags: ["area", "holy", "magic", "cast"], cooldown: config.cooldown,
    castTime: config.castTime,
    deity: [native.deityDamage(0.15), native.deityArea(0.12), deityText(native, GRAND_CROSS_ID, () => ({}))],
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
