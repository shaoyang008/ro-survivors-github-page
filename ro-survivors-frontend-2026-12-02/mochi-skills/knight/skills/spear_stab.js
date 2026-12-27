import { spearStabConfig as config, SPEAR } from "../config.js";
import { knightMessage } from "../i18n.js";
import { KNIGHT_LANGUAGES } from "../locales.js";
import { alive, enemiesInCircle, enemiesInCone, enemiesInLine, unit } from "../mechanics/geometry.js";
import { deityRank, derivedHit, stillFighting, withDynamicCards } from "../mechanics/skill.js";
import {
  showPiercingBlast,
  showSpearStabOrb,
  showSpearStabScatter,
  showSpearStabThrust,
  showSpearSweep
} from "../vfx-hooks.js";
import { defineKnightSkill, deityText, message, percent } from "./shared.js";

// The persistent ID is still "pierce": Pierce is now the multi-thrust final talent.
export const SPEAR_STAB_ID = "pierce";
const ALLOW_ANY_WEAPON_FOR_TEST = false;
export const wieldsSpear = game =>
  ALLOW_ANY_WEAPON_FOR_TEST || SPEAR.includes(game.loadout?.weapon?.wtype);
const blastRatio = rank => config.blastDamage + config.blastDamagePerRank * (rank - 1);
const BLAST_DELAY = config.blastDelay ?? 0.5;

// Compute exact scheduled timestamp for each thrust so damage & VFX share the same pacing,
// including the longer windup gap between the light thrusts and the final heavy thrust.
function thrustScheduleTime(index, totalHits) {
  if (index <= 0) return 0;
  const interval = config.multiInterval;
  if (totalHits > 1 && index === totalHits - 1) {
    const finalDelay = config.multiFinalDelay ?? interval;
    return (totalHits - 2) * interval + finalDelay;
  }
  return index * interval;
}

export function registerSpearStab(native, coneEffect) {
  class SpearStab extends withDynamicCards(native.MeleeSkill) {
    multi() { return this.formTalent("knightMultiPierce") > 0; }
    // Extra thrusts only exist once Spear Stab has become a series.
    aspects() { return this.multi() ? ["dmg", "cd", "area", "count"] : ["dmg", "cd", "area"]; }
    countUnit() { return "estocada"; }
    countCardCap() { return config.multiCardThrusts; }
    targetInfo() { return "area"; }
    areaScale(game) { return game.stats.areaMult * (1 + (this.mod(game).area ?? 0)); }
    halfWidth(game) { return config.halfWidth * this.areaScale(game); }
    aim(game) {
      const target = this.pick(game, 1)[0];
      return target ? { kind: "enemy", e: target, all: [target] } : null;
    }

    // Executes the single-thrust crimson blast immediately (called directly or via schedule).
    executeThrustBlast(game, rank, damage, x, y, direction, scale, areaMult) {
      const radius = config.blastRadius * scale * areaMult;
      const length = config.blastTrailLength * scale * areaMult;
      const halfWidth = config.blastTrailHalfWidth * scale * areaMult;
      const outerOffset = radius * 0.75;
      const bx = x + direction.x * outerOffset;
      const by = y + direction.y * outerOffset;
      const victims = new Set(enemiesInCircle(game, bx, by, radius));
      for (const enemy of enemiesInLine(game, bx, by, direction, length, halfWidth)) {
        victims.add(enemy);
      }
      showPiercingBlast(game, { x: bx, y: by, radius, direction, length, halfWidth });
      for (const enemy of victims) {
        game.damageEnemy(enemy, damage * blastRatio(rank),
          derivedHit(this.hitOpts(game), "Piercing Blast", bx, by, { knock: 0 }));
      }
    }

    // Single-thrust delayed crimson blast (non-multi, non-sweep mode).
    blast(game, rank, damage, x, y, direction, scale, areaMult) {
      const stage = game.stageId;
      const fire = () => {
        if (!stillFighting(game, stage) || !game.weapons.includes(this)) return;
        this.executeThrustBlast(game, rank, damage, x, y, direction, scale, areaMult);
      };
      if (typeof game.schedule === "function") game.schedule(BLAST_DELAY, fire);
      else fire();
    }

    // Multi-thrust charged scatter burst: scales radius with both totalHits and area upgrades.
    scatterBlast(game, rank, damage, x, y, direction, totalHits, areaMult) {
      const stage = game.stageId;
      const hitMult = 1 + (totalHits - 1) * 0.2;
      const rangeMult = 1 + (totalHits - 1) * 0.18;
      const scatterRadius = config.blastTrailLength * rangeMult * areaMult;
      const halfAngle = Math.PI / 4; // 90-degree forward fan matching spear_stab_scatter_red.png
      const fire = () => {
        if (!stillFighting(game, stage) || !game.weapons.includes(this)) return;
        showSpearStabScatter(game, { x, y, direction, radius: scatterRadius, totalHits });
        const victims = enemiesInCone(game, x, y, direction, scatterRadius, halfAngle, false);
        const burstDmg = damage * blastRatio(rank) * hitMult;
        for (const enemy of victims) {
          game.damageEnemy(enemy, burstDmg,
            derivedHit(this.hitOpts(game), "Piercing Blast", x, y, { knock: 0 }));
        }
      };
      if (typeof game.schedule === "function") game.schedule(0.6, fire);
      else fire();
    }

    thrust(game, direction, damage, knock, index, totalHits, scale, rank, multi, deferredBlasts = null) {
      const player = game.player, length = this.reach(game), halfWidth = this.halfWidth(game);
      const areaMult = this.areaScale(game);
      const along = enemy => (enemy.x - player.x) * direction.x + (enemy.y - player.y) * direction.y;
      const victims = enemiesInLine(game, player.x, player.y, direction, length, halfWidth);
      const farthest = victims.reduce((best, enemy) => !best || along(enemy) > along(best) ? enemy : best, null);
      const impact = farthest && { x: farthest.x, y: farthest.y };
      // Always place the multi-thrust charging orb at the actual spear tip.
      const tipPos = {
        x: player.x + direction.x * length,
        y: player.y + direction.y * length
      };

      showSpearStabThrust(game, { x: player.x, y: player.y, direction, length, halfWidth, index, totalHits });
      native.sound.play("hit_sword", 0.4);
      const hit = this.hitOpts(game);
      for (const enemy of victims) {
        game.damageEnemy(enemy, damage, { ...hit, fromX: player.x, fromY: player.y, knock });
      }

      if (!rank) return;
      if (multi) {
        const nextGap = index < totalHits - 1
          ? thrustScheduleTime(index + 1, totalHits) - thrustScheduleTime(index, totalHits)
          : config.multiInterval;
        showSpearStabOrb(game, {
          x: tipPos.x,
          y: tipPos.y,
          hitIndex: index,
          totalHits,
          duration: Math.max(0.22, nextGap * 1.15)
        });
        // Final thrust releases the charged orb into a wide fan scatter burst from the spear tip.
        if (index === totalHits - 1) {
          this.scatterBlast(game, rank, damage, tipPos.x, tipPos.y, direction, totalHits, areaMult);
        }
      } else if (impact) {
        if (deferredBlasts) {
          // Sweep talent active: hold the thrust deity blast so thrust + sweep detonate together at the end.
          deferredBlasts.push({ x: impact.x, y: impact.y, damage, scale, areaMult });
        } else {
          this.blast(game, rank, damage, impact.x, impact.y, direction, scale, areaMult);
        }
      }
    }

    sweep(game, direction, rank, deferredBlasts = null) {
      const player = game.player, radius = this.reach(game) * config.sweepRadius;
      const damage = this.hitDamage(game) * config.sweepDamage;
      showSpearSweep(game, { x: player.x, y: player.y, direction, radius, halfAngle: Math.PI / 2 });
      const hit = derivedHit(this.hitOpts(game), "Spear Sweep", player.x, player.y, { knock: config.sweepKnock });
      for (const enemy of enemiesInCone(game, player.x, player.y, direction, radius, Math.PI / 2, false)) {
        game.damageEnemy(enemy, damage, hit);
      }
      if (!rank) return;
      // Match the outer crimson semicircle VFX origin & radius (already scaled by reach/area).
      const baseBlastRadius = radius * config.sweepBlastScale;
      const outerOffset = baseBlastRadius * 0.14;
      const bx = player.x + direction.x * outerOffset;
      const by = player.y + direction.y * outerOffset;
      const outerRadius = baseBlastRadius * 1.28;
      const stage = game.stageId;
      const fire = () => {
        if (!stillFighting(game, stage) || !game.weapons.includes(this)) return;
        // Detonate both the held thrust blast(s) and the sweep semicircle blast together: 刺 -> 揮 -> 同時炸.
        for (const pending of deferredBlasts ?? []) {
          this.executeThrustBlast(game, rank, pending.damage, pending.x, pending.y, direction, pending.scale, pending.areaMult);
        }
        showPiercingBlast(game, { x: bx, y: by, radius: outerRadius, direction, length: 0, halfAngle: Math.PI / 2 });
        for (const enemy of enemiesInCone(game, bx, by, direction, outerRadius, Math.PI / 2, false)) {
          game.damageEnemy(enemy, damage * blastRatio(rank),
            derivedHit(this.hitOpts(game), "Piercing Blast", bx, by, { knock: 0 }));
        }
      };
      if (typeof game.schedule === "function") game.schedule(BLAST_DELAY, fire);
      else fire();
    }

    fire(game, aim) {
      if (game.mochiVisualOnly || !wieldsSpear(game)) return false;
      const target = aim?.kind === "enemy" && alive(aim.e) ? aim.e : this.pick(game, 1)[0];
      if (!target) return false;
      const player = game.player, stage = game.stageId;
      const direction = unit(target.x - player.x, target.y - player.y, player.facingX, player.facingY);
      this.shot = { kind: "enemy", e: target, all: [target] };
      native.faceTarget(game, target.x, target.y);
      native.animateAttack(game, this);
      const ext = game.stats.ext, rank = deityRank(game, SPEAR_STAB_ID);
      const multi = ext.knightMultiPierce > 0;
      const hasSweep = ext.knightSpearSweep > 0;
      const thrusts = multi
        ? config.multiThrusts + Math.min(config.multiCardThrusts, Math.max(0, Math.round(this.mod(game).count)))
        : 1;
      const ratio = multi ? config.multiDamage : 1, scale = multi ? config.multiBlastScale : 1;
      const active = () => stillFighting(game, stage) && game.weapons.includes(this);
      const deferredBlasts = hasSweep && !multi && rank > 0 ? [] : null;
      for (let index = 0; index < thrusts; index++) {
        // Knockback only on the final thrust keeps enemies inside the earlier ones.
        const knock = index === thrusts - 1 ? config.knock : 0;
        const strike = () => this.thrust(game, direction, this.hitDamage(game) * ratio, knock, index, thrusts, scale, rank, multi, deferredBlasts);
        const delay = thrustScheduleTime(index, thrusts);
        if (delay <= 0) strike();
        else game.schedule(delay, () => { if (active()) strike(); });
      }
      if (hasSweep) {
        const lastThrustAt = thrustScheduleTime(thrusts - 1, thrusts);
        game.schedule(lastThrustAt + config.sweepDelay,
          () => { if (active()) this.sweep(game, direction, rank, deferredBlasts); });
      }
      return true;
    }
  }

  // Spanish is the native source language; the other tables need the card unit.
  for (const lang of KNIGHT_LANGUAGES) {
    if (lang === "es") continue;
    Object.assign(native.translations[lang], {
      "+{0} estocada": knightMessage(lang, "card.thrust"),
      "+{0} estocadas": knightMessage(lang, "card.thrusts")
    });
  }

  defineKnightSkill(native, {
    id: SPEAR_STAB_ID, icon: "kn_spearstab", type: "aoe",
    tags: ["melee", "area", "physical", "neutral"], cooldown: config.cooldown,
    deity: [native.deityDamage(0.15), native.deityArea(0.15, 0.03),
      deityText(native, SPEAR_STAB_ID, rank => ({ p: percent(blastRatio(rank)) }))],
    describe: rank => rank === 1
      ? message(native, "skill.pierce")
      : message(native, "level.damage", { n: percent(config.damagePerLevel) }),
    create: skillId => new SpearStab(skillId, {
      cd: native.constant(config.cooldown),
      dmg: native.relativeScale(config.damage, config.damagePerLevel),
      range: native.constant(config.range),
      cone: { pct: 1, angle: 0, fx: coneEffect }
    })
  });
  if (!ALLOW_ANY_WEAPON_FOR_TEST) {
    native.skills[SPEAR_STAB_ID].weapons = SPEAR;
  }
}
