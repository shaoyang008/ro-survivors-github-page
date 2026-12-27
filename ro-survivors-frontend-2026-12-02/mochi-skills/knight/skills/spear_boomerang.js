import { spearBoomerangConfig as config, SPEAR } from "../config.js";
import { alive } from "../mechanics/geometry.js";
import { knightState } from "../mechanics/state.js";
import { deityRank, stillFighting, talent } from "../mechanics/skill.js";
import {
  showCloudPiercerGrowth,
  showSpearFlight,
  showSpearMarker,
  showSpearRecall,
  showTriangleBurst,
  showTriangleTelegraph
} from "../vfx-hooks.js";
import { defineKnightSkill, deityText, message, percent } from "./shared.js";

export const BOOMERANG_ID = "spear_boomerang";
const ALLOW_ANY_WEAPON_FOR_TEST = false;
export const wieldsSpear = game =>
  ALLOW_ANY_WEAPON_FOR_TEST || SPEAR.includes(game.loadout?.weapon?.wtype);
const burstRatio = rank => config.triangleDamage + config.triangleDamagePerRank * (rank - 1);

function pointInTriangle(px, py, a, b, c) {
  const cross = (o, u, v) => (u.x - o.x) * (v.y - o.y) - (u.y - o.y) * (v.x - o.x);
  const d1 = cross(a, b, { x: px, y: py });
  const d2 = cross(b, c, { x: px, y: py });
  const d3 = cross(c, a, { x: px, y: py });
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

function hideNativeView(projectile) {
  const v = projectile?.view;
  if (!v || v.destroyed) return;
  v.visible = false;
  v.alpha = 0;
  v.renderable = false;
}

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
        mochiProjectileTurnaround: (game, { projectile }) => boomerangLanding(game, projectile)
      });
      this.landing = null;
      this.castAreaScale = 1;
      this.castOutboundLife = config.flightTime;
    }

    areaScale(game) {
      return game.stats.areaMult * (1 + (this.mod(game).area ?? 0));
    }

    fire(game, aim) {
      if (game.mochiVisualOnly || !wieldsSpear(game)) return false;
      // Area upgrades extend both projectile width (radius) and flight length (life).
      const areaScale = this.areaScale(game);
      const recall = talent(game, "knightSpearRecall") > 0;
      const outboundLife = config.flightTime * areaScale;
      this.castAreaScale = areaScale;
      this.castOutboundLife = outboundLife;
      this.cfg.returns = recall;
      this.cfg.life = outboundLife * (recall ? 2 : 1);
      // One landing point per cast, whatever the number of spears thrown.
      this.landing = { claimed: false, rank: deityRank(game, BOOMERANG_ID) };
      return super.fire(game, aim);
    }

    created(game, { projectile, metadata }) {
      const areaScale = this.castAreaScale ?? this.areaScale(game);
      const expectedRadius = config.radius * areaScale;
      if (projectile.radius < expectedRadius * 0.99) {
        projectile.radius = expectedRadius;
      }

      const speed = Math.hypot(projectile.vx ?? 0, projectile.vy ?? 0) || config.speed;
      const outboundLife = this.castOutboundLife ?? (config.flightTime * areaScale);

      metadata.damage = projectile.damage;
      metadata.radius = projectile.radius;
      metadata.areaScale = areaScale;
      metadata.scaleX = projectile.view?.scale?.x ?? 1;
      metadata.scaleY = projectile.view?.scale?.y ?? 1;
      metadata.startX = projectile.x;
      metadata.startY = projectile.y;
      metadata.maxDist = speed * outboundLife;
      metadata.lastGrowthScale = 1;

      // Pass unscaled config.radius so aura VFX reflects BOTH area upgrades and Cloud Piercer growth,
      // while the flying spear sprite itself stays at its normal size.
      metadata.hasFlightFx = Boolean(showSpearFlight(game, projectile, config.radius));
      if (metadata.hasFlightFx) hideNativeView(projectile);

      const landing = this.landing;
      const landable = Boolean(landing?.rank && !landing.claimed);
      if (landable) landing.claimed = true;

      const trackForDistance = talent(game, "knightCloudPiercer") > 0;
      if (!landable && !trackForDistance && !metadata.hasFlightFx) return;

      knightState(game).boomerang.tracked.push({
        projectile,
        metadata,
        damage: projectile.damage,
        rank: landing?.rank ?? 0,
        landable,
        landed: false,
        stage: game.stageId,
        expires: game.time + this.cfg.life + 1
      });
    }
  }

  defineKnightSkill(native, {
    id: BOOMERANG_ID, icon: "kn_spearboomerang", type: "projectile",
    tags: ["melee", "projectile", "pierce", "physical", "neutral"], cooldown: config.cooldown,
    deity: [native.deityDamage(0.15), native.deityArea(0.1, 0.02),
      deityText(native, BOOMERANG_ID, rank => ({ p: percent(burstRatio(rank)), t: config.markerLifetime }))],
    describe: rank => rank === 1
      ? message(native, "skill.spear_boomerang")
      : message(native, "level.damage", { n: percent(config.damagePerLevel) }),
    create: skillId => new SpearBoomerang(skillId)
  });
  if (!ALLOW_ANY_WEAPON_FOR_TEST) {
    native.skills[BOOMERANG_ID].weapons = SPEAR;
  }
}

function land(game, state, spear) {
  if (!spear.landable || spear.landed) return;
  spear.landed = true;
  const { projectile, damage, rank } = spear;
  // Projectiles fly 30 units above the ground position used for collisions.
  const x = projectile.x, y = projectile.y + 30;
  const stage = game.stageId;
  state.markers = (state.markers ?? []).filter(m => m.until > game.time && m.stage === stage && !m.consumed);
  const marker = { x, y, until: game.time + config.markerLifetime, stage, consumed: false };
  state.markers.push(marker);
  showSpearMarker(game, marker);
  if (projectile.returning) showSpearRecall(game, { x, y });

  // Accumulate 2 markers, then rapidly draw the ground triangle -> pause -> detonate.
  if (state.markers.length < 2) return;
  const [m1, m2] = state.markers.splice(0, 2);
  const p = { x: game.player.x, y: game.player.y };
  const center = { x: (m1.x + m2.x + p.x) / 3, y: (m1.y + m2.y + p.y) / 3 };
  const radius = Math.max(
    Math.hypot(m1.x - center.x, m1.y - center.y),
    Math.hypot(m2.x - center.x, m2.y - center.y),
    Math.hypot(p.x - center.x, p.y - center.y)
  );

  const drawDuration = config.triangleLineDrawDuration ?? 0.16;
  const pauseDuration = config.trianglePauseDuration ?? 0.75;
  const totalDelay = drawDuration + pauseDuration;

  // Keep both phantom spear-flags visible through the telegraph pause.
  m1.until = Math.max(m1.until, game.time + totalDelay + 0.05);
  m2.until = Math.max(m2.until, game.time + totalDelay + 0.05);

  showTriangleTelegraph(game, {
    points: [m1, m2, p],
    drawDuration,
    pauseDuration,
    stage
  });

  const burstDamage = damage * burstRatio(rank);
  game.schedule(totalDelay, () => {
    m1.consumed = true;
    m2.consumed = true;
    if (!stillFighting(game, stage)) return;

    showTriangleBurst(game, { points: [m1, m2, p], center, radius });

    for (const enemy of game.enemiesInRadius(center.x, center.y, radius)) {
      if (!alive(enemy)) continue;
      if (!pointInTriangle(enemy.x, enemy.y, m1, m2, p)) continue;
      game.damageEnemy(enemy, burstDamage, {
        src: BOOMERANG_ID, part: "Battlefield Spear", mochiDerived: true, fromX: center.x, fromY: center.y
      });
    }
  });
}

// Called at the actual outbound-to-return transition or removal in the native projectile loop.
export function boomerangLanding(game, projectile) {
  const state = knightState(game).boomerang;
  const index = state.tracked.findIndex(entry => entry.projectile === projectile);
  if (index < 0) return;
  const spear = state.tracked[index];
  if (spear.stage === game.stageId && game.time <= spear.expires) {
    land(game, state, spear);
  }
  // Keep tracking distance-free flightFX hidden until the projectile finishes returning/exits.
  if (!spear.metadata?.hasFlightFx || projectile.dead || projectile.life <= 0) {
    state.tracked.splice(index, 1);
  }
}

// Distance scaling runs each outbound tick; fallback landing runs if turnaround wasn't fired.
export function boomerangTick(game) {
  const state = knightState(game).boomerang;
  if (!state.tracked.length) return;
  const cloudEnabled = talent(game, "knightCloudPiercer") > 0;
  const flying = [];
  for (const spear of state.tracked) {
    const projectile = spear.projectile;
    if (spear.stage !== game.stageId || game.time > spear.expires) continue;

    if (spear.metadata?.hasFlightFx) hideNativeView(projectile);

    if (cloudEnabled && !projectile.returning && spear.metadata) {
      const meta = spear.metadata;
      const dist = Math.hypot(projectile.x - meta.startX, projectile.y - meta.startY);
      const t = meta.maxDist > 0 ? Math.min(1, dist / meta.maxDist) : 0;
      const scale = 1 + t * config.cloudSizePerMaxDist;
      projectile.damage = meta.damage * (1 + t * config.cloudDamagePerMaxDist);
      // meta.radius already includes areaScale, so Cloud Piercer scales multiplicatively with area upgrades.
      projectile.radius = meta.radius * scale;
      if (projectile.view && !projectile.view.destroyed) {
        projectile.view.scale.set(meta.scaleX * scale, meta.scaleY * scale);
      }
      if (scale - (meta.lastGrowthScale ?? 1) >= 0.15) {
        meta.lastGrowthScale = scale;
        showCloudPiercerGrowth(game, { projectile, scale });
      }
    }

    if (!spear.landed && (projectile.returning || projectile.dead || projectile.life <= 0)) {
      land(game, state, spear);
    }

    if (!(projectile.dead || projectile.life <= 0) && (!spear.landed || spear.metadata?.hasFlightFx)) {
      flying.push(spear);
    }
  }
  state.tracked = flying;
}
