import { spearStabConfig as config } from "../config.js";
import { knightMessage } from "../i18n.js";
import { KNIGHT_LANGUAGES } from "../locales.js";
import { alive, enemiesInCircle, enemiesInCone, enemiesInLine, unit } from "../mechanics/geometry.js";
import { deityRank, derivedHit, stillFighting, withDynamicCards } from "../mechanics/skill.js";
import { showPiercingBlast, showSpearStabThrust, showSpearSweep } from "../vfx-hooks.js";
import { defineKnightSkill, deityText, message, percent } from "./shared.js";

// The persistent ID is still "pierce": Pierce is now the multi-thrust final talent.
export const SPEAR_STAB_ID = "pierce";
const blastRatio = rank => config.blastDamage + config.blastDamagePerRank * (rank - 1);

export function registerSpearStab(native, coneEffect) {
  class SpearStab extends withDynamicCards(native.MeleeSkill) {
    multi() { return this.formTalent("knightMultiPierce") > 0; }
    // Extra thrusts only exist once Spear Stab has become a series.
    aspects() { return this.multi() ? ["dmg", "cd", "area", "count"] : ["dmg", "cd", "area"]; }
    countUnit() { return "estocada"; }
    countCardCap() { return config.multiCardThrusts; }
    targetInfo() { return "area"; }
    halfWidth(game) { return config.halfWidth * game.stats.areaMult * (1 + this.mod(game).area); }
    aim(game) {
      const target = this.pick(game, 1)[0];
      return target ? { kind: "enemy", e: target, all: [target] } : null;
    }

    // One blast per attack segment, however many enemies the segment hit.
    blast(game, rank, damage, x, y, direction, scale) {
      const radius = config.blastRadius * scale, length = config.blastTrailLength * scale;
      const victims = new Set(enemiesInCircle(game, x, y, radius));
      for (const enemy of enemiesInLine(game, x, y, direction, length, config.blastTrailHalfWidth * scale)) {
        victims.add(enemy);
      }
      showPiercingBlast(game, { x, y, radius, direction, length });
      for (const enemy of victims) {
        game.damageEnemy(enemy, damage * blastRatio(rank),
          derivedHit(this.hitOpts(game), "Piercing Blast", x, y, { knock: 0 }));
      }
    }

    thrust(game, direction, damage, knock, index, scale, rank) {
      const player = game.player, length = this.reach(game), halfWidth = this.halfWidth(game);
      const along = enemy => (enemy.x - player.x) * direction.x + (enemy.y - player.y) * direction.y;
      const victims = enemiesInLine(game, player.x, player.y, direction, length, halfWidth);
      const farthest = victims.reduce((best, enemy) => !best || along(enemy) > along(best) ? enemy : best, null);
      const impact = farthest && { x: farthest.x, y: farthest.y };
      showSpearStabThrust(game, { x: player.x, y: player.y, direction, length, halfWidth, index });
      native.sound.play("hit_sword", 0.4);
      const hit = this.hitOpts(game);
      for (const enemy of victims) {
        game.damageEnemy(enemy, damage, { ...hit, fromX: player.x, fromY: player.y, knock });
      }
      if (rank && impact) this.blast(game, rank, damage, impact.x, impact.y, direction, scale);
    }

    sweep(game, direction, rank) {
      const player = game.player, radius = this.reach(game) * config.sweepRadius;
      const damage = this.hitDamage(game) * config.sweepDamage;
      showSpearSweep(game, { x: player.x, y: player.y, direction, radius, halfAngle: Math.PI / 2 });
      const hit = derivedHit(this.hitOpts(game), "Spear Sweep", player.x, player.y, { knock: config.sweepKnock });
      for (const enemy of enemiesInCone(game, player.x, player.y, direction, radius, Math.PI / 2, false)) {
        game.damageEnemy(enemy, damage, hit);
      }
      if (!rank) return;
      const blastRadius = radius * config.sweepBlastScale;
      showPiercingBlast(game, { x: player.x, y: player.y, radius: blastRadius, direction, length: 0 });
      for (const enemy of enemiesInCone(game, player.x, player.y, direction, blastRadius, Math.PI / 2, false)) {
        game.damageEnemy(enemy, damage * blastRatio(rank),
          derivedHit(this.hitOpts(game), "Piercing Blast", player.x, player.y, { knock: 0 }));
      }
    }

    fire(game, aim) {
      if (game.mochiVisualOnly) return false;
      const target = aim?.kind === "enemy" && alive(aim.e) ? aim.e : this.pick(game, 1)[0];
      if (!target) return false;
      const player = game.player, stage = game.stageId;
      const direction = unit(target.x - player.x, target.y - player.y, player.facingX, player.facingY);
      this.shot = { kind: "enemy", e: target, all: [target] };
      native.faceTarget(game, target.x, target.y);
      native.animateAttack(game, this);
      const ext = game.stats.ext, rank = deityRank(game, SPEAR_STAB_ID);
      const multi = ext.knightMultiPierce > 0;
      const thrusts = multi
        ? config.multiThrusts + Math.min(config.multiCardThrusts, Math.max(0, Math.round(this.mod(game).count)))
        : 1;
      const ratio = multi ? config.multiDamage : 1, scale = multi ? config.multiBlastScale : 1;
      const active = () => stillFighting(game, stage) && game.weapons.includes(this);
      for (let index = 0; index < thrusts; index++) {
        // Knockback only on the final thrust keeps enemies inside the earlier ones.
        const knock = index === thrusts - 1 ? config.knock : 0;
        const strike = () => this.thrust(game, direction, this.hitDamage(game) * ratio, knock, index, scale, rank);
        if (index === 0) strike();
        else game.schedule(index * config.multiInterval, () => { if (active()) strike(); });
      }
      if (ext.knightSpearSweep > 0) {
        game.schedule((thrusts - 1) * config.multiInterval + config.sweepDelay,
          () => { if (active()) this.sweep(game, direction, rank); });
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
}
