import { spearBoomerangConfig as config } from "../config.js";
import { alive } from "../mechanics/geometry.js";
import { knightState } from "../mechanics/state.js";
import { deityRank, talent } from "../mechanics/skill.js";
import { showBattlefieldLine, showCloudPiercerGrowth, showSpearMarker, showSpearRecall } from "../vfx-hooks.js";
import { defineKnightSkill, deityText, message, percent } from "./shared.js";

export const BOOMERANG_ID = "spear_boomerang";
const lineRatio = rank => config.lineDamage + config.lineDamagePerRank * (rank - 1);

export function registerSpearBoomerang(native, nativeSpear) {
  class SpearBoomerang extends native.ProjectileSkill {
    constructor(skillId) {
      super(skillId, {
        cd: native.constant(config.cooldown),
        dmg: native.relativeScale(config.damage, config.damagePerLevel),
        count: native.constant(1), speed: config.speed, aim: "spread",
        pierce: native.constant(99), returns: false, radius: config.radius, life: config.flightTime,
        spin: 0, orient: 0, view: nativeSpear.view, hit: nativeSpear.hit, sound: nativeSpear.sound,
        mochiProjectileCreate: (game, context) => this.created(game, context),
        mochiProjectileHit: (game, context) => this.pierced(game, context),
        mochiProjectileTurnaround: (game, { projectile }) => boomerangLanding(game, projectile)
      });
      this.landing = null;
    }

    fire(game, aim) {
      if (game.mochiVisualOnly) return false;
      // The native return starts at half life: doubling it keeps the outbound range.
      const recall = talent(game, "knightSpearRecall") > 0;
      this.cfg.returns = recall;
      this.cfg.life = config.flightTime * (recall ? 2 : 1);
      // One landing point per cast, whatever the number of spears thrown.
      this.landing = { claimed: false, rank: deityRank(game, BOOMERANG_ID) };
      return super.fire(game, aim);
    }

    created(game, { projectile, metadata }) {
      metadata.damage = projectile.damage;
      metadata.radius = projectile.radius;
      metadata.scaleX = projectile.view.scale.x;
      metadata.scaleY = projectile.view.scale.y;
      metadata.pierced = 0;
      const landing = this.landing;
      if (!landing?.rank || landing.claimed) return;
      landing.claimed = true;
      knightState(game).boomerang.tracked.push({
        projectile, damage: projectile.damage, rank: landing.rank, stage: game.stageId,
        expires: game.time + this.cfg.life + 1
      });
    }

    // Cloud Piercer grows on the way out only, for the rest of the flight.
    pierced(game, { projectile, metadata }) {
      if (projectile.returning || !talent(game, "knightCloudPiercer")) return;
      metadata.pierced++;
      const scale = 1 + Math.min(config.cloudSizeCap, metadata.pierced * config.cloudSizePerEnemy);
      projectile.damage = metadata.damage *
        (1 + Math.min(config.cloudDamageCap, metadata.pierced * config.cloudDamagePerEnemy));
      projectile.radius = metadata.radius * scale;
      projectile.view.scale.set(metadata.scaleX * scale, metadata.scaleY * scale);
      showCloudPiercerGrowth(game, { projectile, scale });
    }
  }

  defineKnightSkill(native, {
    id: BOOMERANG_ID, icon: "kn_spearboomerang", type: "projectile",
    tags: ["melee", "projectile", "pierce", "physical", "neutral"], cooldown: config.cooldown,
    deity: [native.deityDamage(0.15), native.deityArea(0.1, 0.02),
      deityText(native, BOOMERANG_ID, rank => ({ p: percent(lineRatio(rank)), t: config.markerLifetime }))],
    describe: rank => rank === 1
      ? message(native, "skill.spear_boomerang")
      : message(native, "level.damage", { n: percent(config.damagePerLevel) }),
    create: skillId => new SpearBoomerang(skillId)
  });
}

function land(game, state, { projectile, damage, rank }) {
  // Projectiles fly 30 units above the ground position used for collisions.
  const x = projectile.x, y = projectile.y + 30;
  const marker = state.marker;
  if (marker && marker.until > game.time && marker.stage === game.stageId) {
    showBattlefieldLine(game, { fromX: marker.x, fromY: marker.y, toX: x, toY: y, halfWidth: config.lineHalfWidth });
    for (const enemy of game.enemiesOnSegment(marker.x, marker.y, x, y, config.lineHalfWidth)) {
      if (!alive(enemy)) continue;
      game.damageEnemy(enemy, damage * lineRatio(rank), {
        src: BOOMERANG_ID, part: "Battlefield Spear", mochiDerived: true, fromX: marker.x, fromY: marker.y
      });
    }
  }
  // Only the latest landing point is kept: lines can never accumulate.
  state.marker = { x, y, until: game.time + config.markerLifetime, stage: game.stageId };
  showSpearMarker(game, state.marker);
  if (projectile.returning) showSpearRecall(game, { x, y });
}

// Called at the actual outbound-to-return transition or removal in the native
// projectile loop. The tick fallback below also supports older integrations.
export function boomerangLanding(game, projectile) {
  const state = knightState(game).boomerang;
  const index = state.tracked.findIndex(entry => entry.projectile === projectile);
  if (index < 0) return;
  const [spear] = state.tracked.splice(index, 1);
  if (spear.stage === game.stageId && game.time <= spear.expires) land(game, state, spear);
}

// The outbound flight ends when the spear turns around or expires.
export function boomerangTick(game) {
  const state = knightState(game).boomerang;
  if (!state.tracked.length) return;
  const flying = [];
  for (const spear of state.tracked) {
    const projectile = spear.projectile;
    // A spear removed by a scene change never lands.
    if (spear.stage !== game.stageId || game.time > spear.expires) continue;
    if (projectile.returning || projectile.dead || projectile.life <= 0) land(game, state, spear);
    else flying.push(spear);
  }
  state.tracked = flying;
}
