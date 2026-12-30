import { shieldChargeConfig as config } from "../config.js";
import {
  alive,
  deityRank,
  derivedHit,
  enemiesInCircle,
  enemiesInCone,
  facing,
  stillFighting,
  talent,
  unit
} from "../mechanics.js";
import { showShieldBoomerangStep, showShieldCharge } from "../vfx-hooks.js";
import { defineCrusaderSkill, deityText, message, percent } from "./shared.js";

export const SHIELD_CHARGE_ID = "shield_charge";

// 神祇：劍盾合擊（盾擊後銜接劍盾橫掃與震波爆發）
function triggerSwordShieldCombo(game, x, y, dir, baseDamage, hitOpts, areaMult, rank) {
  if (rank <= 0) return;
  const sweepRadius = (config.comboSweepRadius ?? 170) * areaMult;
  const burstRadius = (config.comboBurstRadius ?? 140) * areaMult;
  const mult = (config.comboBurstDamage ?? 1.1) + (config.comboBurstPerRank ?? 0.2) * (rank - 1);
  const comboDmg = Math.max(1, Math.round(baseDamage * mult));

  showShieldCharge(game, {
    x,
    y,
    direction: dir,
    radius: sweepRadius,
    halfAngle: Math.PI * 0.65
  });
  showShieldBoomerangStep(game, { x, y, radius: burstRadius });

  const victims = new Set();
  for (const enemy of enemiesInCone(game, x, y, dir, sweepRadius, Math.PI * 0.65)) {
    if (alive(enemy)) victims.add(enemy);
  }
  for (const enemy of enemiesInCircle(game, x, y, burstRadius)) {
    if (alive(enemy)) victims.add(enemy);
  }

  for (const enemy of victims) {
    game.damageEnemy(enemy, comboDmg, derivedHit(hitOpts, "Sword & Shield Combo", x, y, {
      src: SHIELD_CHARGE_ID
    }));
  }
}

export function registerShieldCharge(native) {
  class ShieldCharge extends native.MeleeSkill {
    aspects() { return ["dmg", "cd", "area"]; }
    targetInfo() { return "area"; }

    reach(game) {
      const areaMult = (game?.stats?.areaMult ?? 1) * (1 + (this.mod?.(game)?.area ?? 0));
      return config.range * areaMult;
    }

    pick(game) {
      const dist = talent(game, "crusaderShieldBoomerang")
        ? config.boomerangSpeed * (config.boomerangFlightTime * 0.5)
        : this.reach(game);
      return game.nearestEnemies(1, dist);
    }

    fire(game, aim) {
      if (game.mochiVisualOnly) return false;
      const player = game.player;
      const target = aim?.kind === "enemy" && alive(aim.e) ? aim.e : this.pick(game)[0];
      const dir = target
        ? unit(target.x - player.x, target.y - player.y, player.facingX, player.facingY)
        : facing(player);

      const hasHeavy = Boolean(talent(game, "crusaderHeavyShield"));
      const hasBoomerang = Boolean(talent(game, "crusaderShieldBoomerang"));
      const rank = deityRank(game, SHIELD_CHARGE_ID);
      const stage = game.stageId;
      const areaMult = (game.stats.areaMult ?? 1) * (1 + (this.mod?.(game)?.area ?? 0));

      let damage = this.hitDamage(game);
      let stunChance = config.stunChance + (game.stats.stunChance ?? 0);
      let knock = config.knock;

      if (hasHeavy) {
        damage *= 1 + config.heavyBonusDamage;
        stunChance = Math.min(1, stunChance + config.heavyStunBonus);
        knock *= config.heavyKnockMult ?? 1.35;
      }

      const hitOpts = {
        ...this.hitOpts(game),
        src: SHIELD_CHARGE_ID,
        fromX: player.x,
        fromY: player.y,
        knock,
        stunChance,
        stunDuration: config.stunDuration
      };

      native.faceTarget(game, player.x + dir.x * 100, player.y + dir.y * 100);
      native.animateAttack(game, this);
      native.sound.play("ef_bash", 0.48);

      // B 路線：迴旋盾擊（範圍攻擊，沿途打到的怪都吃傷害；折返最遠處目標去程＋回程吃 2 次傷害）
      if (hasBoomerang) {
        const speedMod = 1 + (this.mod?.(game)?.speed ?? 0);
        const speed = config.boomerangSpeed * speedMod;
        const totalTime = config.boomerangFlightTime / speedMod;
        const halfTime = totalTime * 0.5;
        const maxDist = speed * halfTime;
        const radius = config.boomerangRadius * areaMult;
        const startX = player.x;
        const startY = player.y;
        const apexX = startX + dir.x * maxDist;
        const apexY = startY + dir.y * maxDist;

        const stepsPerLeg = 6;
        const stepDt = halfTime / stepsPerLeg;
        const outHit = new Set();
        const returnHit = new Set();

        const strikeAt = (sx, sy, hitSet, applyKnock) => {
          showShieldBoomerangStep(game, { x: sx, y: sy, radius });
          for (const enemy of enemiesInCircle(game, sx, sy, radius)) {
            if (!alive(enemy) || hitSet.has(enemy)) continue;
            hitSet.add(enemy);
            game.damageEnemy(enemy, damage, derivedHit(hitOpts, "Shield Boomerang", sx, sy, {
              src: SHIELD_CHARGE_ID,
              knock: applyKnock ? knock : 0,
              stunChance,
              stunDuration: config.stunDuration
            }));
          }
        };

        for (let s = 1; s <= stepsPerLeg; s++) {
          const t = s / stepsPerLeg;
          const sx = startX + (apexX - startX) * t;
          const sy = startY + (apexY - startY) * t;
          const isApex = s === stepsPerLeg;
          game.schedule((s - 1) * stepDt, () => {
            if (!stillFighting(game, stage)) return;
            strikeAt(sx, sy, outHit, !isApex);
          });
        }

        for (let s = 0; s <= stepsPerLeg; s++) {
          const t = s / stepsPerLeg;
          game.schedule(halfTime + s * stepDt, () => {
            if (!stillFighting(game, stage)) return;
            const sx = apexX + (game.player.x - apexX) * t;
            const sy = apexY + (game.player.y - apexY) * t;
            strikeAt(sx, sy, returnHit, true);
          });
        }

        // 神祇：迴旋盾飛回手中時立刻觸發劍盾合擊
        if (rank > 0) {
          game.schedule(totalTime, () => {
            if (!stillFighting(game, stage)) return;
            triggerSwordShieldCombo(
              game,
              game.player.x,
              game.player.y,
              dir,
              damage,
              hitOpts,
              areaMult,
              rank
            );
          });
        }
        return true;
      }

      // 基礎／重盾衝擊：前方扇形重擊
      const radius = this.reach(game);
      showShieldCharge(game, {
        x: player.x,
        y: player.y,
        direction: dir,
        radius,
        halfAngle: config.halfAngle
      });

      for (const enemy of enemiesInCone(game, player.x, player.y, dir, radius, config.halfAngle)) {
        if (!alive(enemy)) continue;
        game.damageEnemy(enemy, damage, hitOpts);
      }

      // 神祇：盾擊後 0.14 秒銜接劍盾合擊橫掃爆發
      if (rank > 0) {
        game.schedule(0.14, () => {
          if (!stillFighting(game, stage)) return;
          triggerSwordShieldCombo(
            game,
            game.player.x,
            game.player.y,
            dir,
            damage,
            hitOpts,
            areaMult,
            rank
          );
        });
      }
      return true;
    }
  }

  defineCrusaderSkill(native, {
    id: SHIELD_CHARGE_ID, icon: "cr_shieldcharge", type: "aoe",
    tags: ["melee", "area", "physical"], cooldown: config.cooldown,
    deity: [native.deityDamage(0.15), native.deityArea(0.15, 0.03), deityText(native, SHIELD_CHARGE_ID, () => ({}))],
    describe: rank => rank === 1
      ? message(native, "skill.shield_charge")
      : message(native, "level.damage", { n: percent(config.damagePerLevel) }),
    create: skillId => new ShieldCharge(skillId, {
      cd: native.constant(config.cooldown),
      dmg: native.relativeScale(config.damage, config.damagePerLevel),
      range: native.constant(config.range)
    })
  });
  native.skills[SHIELD_CHARGE_ID].needsShield = true;
}
