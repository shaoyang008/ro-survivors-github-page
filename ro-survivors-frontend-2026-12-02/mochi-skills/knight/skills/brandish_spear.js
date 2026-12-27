import { brandishSpearConfig as config } from "../config.js";
import { alive, enemiesInCone, facing } from "../mechanics/geometry.js";
import { knightState } from "../mechanics/state.js";
import { deityRank, derivedHit, stillFighting, withDynamicCards } from "../mechanics/skill.js";
import {
  dismissWingRiderPhantoms,
  ensureWingRiderPhantoms,
  showBrandishSlam,
  showLanceDanceSwing,
  showSkirmishZone,
  showWingRiderSwing
} from "../vfx-hooks.js";
import { defineKnightSkill, deityText, message, percent } from "./shared.js";

export const BRANDISH_ID = "brandish_spear";
// 騎乘攻擊限定裝備長槍（單手矛 / 雙手矛）
const SPEAR_WEAPONS = ["창", "양손창", "한손창"];
export const wieldsSpear = game => SPEAR_WEAPONS.includes(game.loadout?.weapon?.wtype);
const wingRatio = rank => config.wingDamage + config.wingDamagePerRank * (rank - 1);

// Skirmish burst wave interval (seconds): resets `seen` so bosses / stationary targets
// can take repeated burst waves within a single cast as duration scales up.
const skirmishHitInterval = () => config.skirmishHitInterval ?? 0.4;
// Caps duration card scaling so duration cards do not overflow infinitely past cooldown.
const DURATION_CARD_CAP = config.durationCardCap ?? 4;
const MAX_DURATION_BONUS = config.maxDurationBonus ?? 1.2;

// 幻影騎兵（Wing Rider）站位：可在 config.js 的 brandishSpearConfig 調整
// wingLateralOffset（左右展開距離）與 wingRearOffset（後方距離）
const wingLateralOffset = () => config.wingLateralOffset ?? 115;
const wingRearOffset = () => config.wingRearOffset ?? 58;
// 幻影騎兵固定在玩家左右兩側平移跟隨，轉向時只轉角色與出招方向、不繞玩家公轉甩動
const wingOrigin = (player, flank, lateralOffset, rearOffset) => ({
  x: player.x + lateralOffset * flank,
  y: player.y + rearOffset
});

const slamHalfAngle = () => config.slamHalfAngle ?? (38 * Math.PI / 180);

function pointInPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y;
    const xj = pts[j].x, yj = pts[j].y;
    const intersect = ((yi > py) !== (yj > py)) &&
      (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

// Builds one flanking right-angle triangle matching the rider's left/right scoop:
//   A = back-inner (slightly behind rider, beside the center lane)
//   B = front-tip  (straight ahead along the inner edge, parallel to heading)
//   C = back-outer (slightly behind rider, wide out to the flank)
function buildFlankTriangle(origin, heading, radius, sideSign) {
  const hLen = Math.hypot(heading.x, heading.y) || 1;
  const hx = heading.x / hLen, hy = heading.y / hLen;
  const px = -hy, py = hx;
  const innerGap = config.triangleInnerGap ?? 14;
  const rear = radius * (config.triangleRearRatio ?? 0.28);
  const front = radius * (config.triangleFrontRatio ?? 1.12);
  const width = radius * (config.triangleWidthRatio ?? 0.72);
  const a = {
    x: origin.x - hx * rear + px * (sideSign * innerGap),
    y: origin.y - hy * rear + py * (sideSign * innerGap)
  };
  const b = {
    x: origin.x + hx * front + px * (sideSign * innerGap),
    y: origin.y + hy * front + py * (sideSign * innerGap)
  };
  const c = {
    x: origin.x - hx * rear + px * (sideSign * (innerGap + width)),
    y: origin.y - hy * rear + py * (sideSign * (innerGap + width))
  };
  return [a, b, c];
}

// Builds the forward crescent / curved-shield polygon for Skirmish (matching brandish_skirmish.png):
//   - Smooth convex outer arc arching forward to ~1.04 * radius
//   - Nearly straight left/right side edges dropping back to sharp flank horns
//   - Smooth concave inner arch curving forward in front of the rider
function buildSkirmishCrescent(origin, heading, radius) {
  const hLen = Math.hypot(heading.x, heading.y) || 1;
  const hx = heading.x / hLen, hy = heading.y / hLen;
  const px = -hy, py = hx;
  const toWorld = (fwd, lat) => ({
    x: origin.x + hx * fwd + px * lat,
    y: origin.y + hy * fwd + py * lat
  });

  const halfW = radius * 0.86;
  const outerShoulderFwd = radius * 0.48;
  const outerPeakFwd = radius * 1.04;
  const hornFwd = -radius * 0.02;
  const innerPeakFwd = radius * 0.30;
  const steps = 10;
  const pts = [];

  // Outer convex dome from left (-halfW) to right (+halfW)
  for (let i = 0; i <= steps; i++) {
    const t = -1 + 2 * (i / steps);
    const lat = t * halfW;
    const arch = Math.sqrt(Math.max(0, 1 - t * t));
    const fwd = outerShoulderFwd + (outerPeakFwd - outerShoulderFwd) * arch;
    pts.push(toWorld(fwd, lat));
  }
  // Inner concave arch from right horn (+halfW) back to left horn (-halfW)
  for (let i = 0; i <= steps; i++) {
    const t = 1 - 2 * (i / steps);
    const lat = t * halfW;
    const arch = Math.sqrt(Math.max(0, 1 - t * t));
    const fwd = hornFwd + (innerPeakFwd - hornFwd) * Math.pow(arch, 0.85);
    pts.push(toWorld(fwd, lat));
  }
  return pts;
}

function enemiesInPolygon(game, pts) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const boundR = Math.hypot(maxX - cx, maxY - cy);
  const hit = [];
  for (const enemy of game.enemiesInRadius(cx, cy, boundR + 24)) {
    if (!alive(enemy)) continue;
    if (pointInPolygon(enemy.x, enemy.y, pts)) hit.push(enemy);
  }
  return hit;
}

function sweepCone(game, origin, direction, radius, halfAngle, damage, options, seen) {
  for (const enemy of enemiesInCone(game, origin.x, origin.y, direction, radius, halfAngle, false)) {
    if (seen?.has(enemy)) continue;
    seen?.add(enemy);
    game.damageEnemy(enemy, damage, options);
  }
}

function sweepPolygon(game, points, damage, options, seen) {
  for (const enemy of enemiesInPolygon(game, points)) {
    if (seen?.has(enemy)) continue;
    seen?.add(enemy);
    game.damageEnemy(enemy, damage, options);
  }
}

// One attack pass: the rider, then the Wing Riders repeating the same pattern from
// both rear flanks.
function attack(game, skill, heading, direction, ratio, knock, seen, show, { variant = "slam", sideSign = 0, halfAngle = config.halfAngle, phantomUntil = null } = {}) {
  const player = game.player, radius = skill.reach(game), damage = skill.hitDamage(game) * ratio;
  const lateralOffset = wingLateralOffset(), rearOffset = wingRearOffset();
  const isTriangle = variant === "dance" && sideSign !== 0;
  const isCrescent = variant === "skirmish";

  if (isTriangle || isCrescent) {
    const buildPoly = origin => isTriangle
      ? buildFlankTriangle(origin, heading, radius, sideSign)
      : buildSkirmishCrescent(origin, heading, radius);
    const points = buildPoly(player);
    const shape = { direction: heading, radius, heading, sideSign, points };
    if (show) show(game, { x: player.x, y: player.y, ...shape });
    sweepPolygon(game, points, damage,
      { ...skill.hitOpts(game), fromX: player.x, fromY: player.y, knock }, seen?.main);
    const rank = deityRank(game, BRANDISH_ID);
    if (!rank) return;
    [1, -1].forEach((flank, index) => {
      const origin = wingOrigin(player, flank, lateralOffset, rearOffset);
      const wingPoints = buildPoly(origin);
      if (show) {
        showWingRiderSwing(game, {
          ...origin,
          direction: heading,
          radius,
          heading,
          sideSign,
          points: wingPoints,
          variant,
          flank,
          lateralOffset,
          rearOffset,
          until: phantomUntil
        });
      }
      sweepPolygon(game, wingPoints, damage * wingRatio(rank),
        derivedHit(skill.hitOpts(game), "Wing Rider", origin.x, origin.y, { knock: 0 }), seen?.wings[index]);
    });
    return;
  }

  const shape = { direction, radius, halfAngle, heading, sideSign };
  if (show) show(game, { x: player.x, y: player.y, ...shape });
  sweepCone(game, player, direction, radius, halfAngle, damage,
    { ...skill.hitOpts(game), fromX: player.x, fromY: player.y, knock }, seen?.main);
  const rank = deityRank(game, BRANDISH_ID);
  if (!rank) return;
  [1, -1].forEach((flank, index) => {
    const origin = wingOrigin(player, flank, lateralOffset, rearOffset);
    if (show) {
      showWingRiderSwing(game, {
        ...origin,
        ...shape,
        variant,
        flank,
        lateralOffset,
        rearOffset,
        until: phantomUntil
      });
    }
    sweepCone(game, origin, direction, radius, halfAngle, damage * wingRatio(rank),
      derivedHit(skill.hitOpts(game), "Wing Rider", origin.x, origin.y, { knock: 0 }), seen?.wings[index]);
  });
}

// Finals are mutually exclusive. Defensively choose one mode if an old save has both.
const attackMode = ext => ext.knightLanceDance > 0 ? "dance" : ext.knightSkirmish > 0 ? "skirmish" : "instant";

const danceInterval = game => Math.max(config.danceMinInterval,
  config.danceInterval / Math.max(1, game.stats.speedMult * (1 + game.buffValue("speed"))));

export function registerBrandishSpear(native, coneEffect) {
  class BrandishSpear extends withDynamicCards(native.MeleeSkill) {
    sustained() { return this.formTalent("knightLanceDance") > 0 || this.formTalent("knightSkirmish") > 0; }
    // An instant sweep has no duration to extend.
    aspects() { return this.sustained() ? ["dmg", "cd", "area", "duration"] : ["dmg", "cd", "area"]; }
    durationCardCap() { return DURATION_CARD_CAP; }
    targetInfo() { return "area"; }
    ready(game) {
      if (!wieldsSpear(game)) return false;
      const player = game.player, ext = game.stats.ext, heading = facing(player), radius = this.reach(game);
      const mode = attackMode(ext);
      const usesTriangles = mode === "dance" || (mode === "instant" && ext.knightDualSweep > 0);
      if (usesTriangles) {
        return [1, -1].some(sideSign =>
          enemiesInPolygon(game, buildFlankTriangle(player, heading, radius, sideSign)).length > 0);
      }
      if (mode === "skirmish") {
        return enemiesInPolygon(game, buildSkirmishCrescent(player, heading, radius)).length > 0;
      }
      return enemiesInCone(game, player.x, player.y, heading, radius, slamHalfAngle(), false).length > 0;
    }
    aim(game) { return this.ready(game) ? { kind: "self", r: 0 } : null; }

    // Attacks where the rider is facing. It never turns toward an enemy.
    fire(game) {
      if (game.mochiVisualOnly || !this.ready(game)) return false;
      const ext = game.stats.ext, stage = game.stageId, player = game.player;
      const mode = attackMode(ext), dance = mode === "dance", skirmish = mode === "skirmish";
      native.animateAttack(game, this);
      native.sound.play("hit_sword", 0.45);
      if (dance || skirmish) {
        const durBonus = Math.min(MAX_DURATION_BONUS, this.mod(game).duration ?? 0);
        const duration = (dance ? config.danceDuration : config.skirmishDuration) * (1 + durBonus);
        const run = knightState(game), current = run.brandish;
        // Both final talents share this one state; a second cast only extends it.
        if (current && current.skill === this && current.mode === mode && current.stage === stage && current.until > game.time) {
          current.until = Math.max(current.until, game.time + duration);
          // A new cast refreshes one Skirmish burst wave immediately, never creates another tick loop.
          if (skirmish) {
            current.cycle = 0;
            current.seen = null;
            current.nextSwing = 0;
            current.nextCheck = 0;
          }
        } else {
          run.brandish = { skill: this, stage, mode, until: game.time + duration, nextSwing: 0, nextCheck: 0, cycle: 0, seen: null };
        }
        if (deityRank(game, BRANDISH_ID) > 0) {
          ensureWingRiderPhantoms(game, {
            lateralOffset: wingLateralOffset(),
            rearOffset: wingRearOffset(),
            until: run.brandish.until
          });
        }
        return true;
      }
      const dual = ext.knightDualSweep > 0;
      if (dual) {
        const dualUntil = game.time + config.dualGap + 0.42;
        [1, -1].forEach((sideSign, index) => {
          const swing = () => {
            const heading = facing(player);
            attack(game, this, heading, heading, config.dualDamage, config.knock, null, showLanceDanceSwing, {
              variant: "dance", sideSign, phantomUntil: Math.max(dualUntil, game.time + 0.42)
            });
          };
          if (index === 0) swing();
          else game.schedule(index * config.dualGap, () => {
            if (stillFighting(game, stage) && game.weapons.includes(this)) swing();
          });
        });
      } else {
        const heading = facing(player);
        attack(game, this, heading, heading, 1, config.knock, null, showBrandishSlam, {
          variant: "slam", halfAngle: slamHalfAngle(), phantomUntil: game.time + 0.42
        });
      }
      return true;
    }
  }

  defineKnightSkill(native, {
    id: BRANDISH_ID, icon: "kn_brandishspear", type: "aoe",
    tags: ["melee", "area", "physical", "neutral"], cooldown: config.cooldown,
    deity: [native.deityDamage(0.15), native.deityArea(0.15, 0.03),
      deityText(native, BRANDISH_ID, rank => ({ p: percent(wingRatio(rank)) }))],
    describe: rank => rank === 1
      ? message(native, "skill.brandish_spear")
      : message(native, "level.damage", { n: percent(config.damagePerLevel) }),
    create: skillId => new BrandishSpear(skillId, {
      cd: native.constant(config.cooldown),
      dmg: native.relativeScale(config.damage, config.damagePerLevel),
      range: native.constant(config.range),
      // Ninja reuses this native cone visual through the skill registry.
      cone: { pct: 1, angle: config.halfAngle * 360 / Math.PI, fx: coneEffect }
    })
  });
  native.skills[BRANDISH_ID].weapons = [...SPEAR_WEAPONS];
}

// Lance Dance alternates left/right flanking triangles at movement-speed-scaled intervals.
// Skirmish stays strictly forward with a crescent zone and fires repeated burst waves.
export function brandishTick(game) {
  const run = knightState(game), state = run.brandish;
  if (!state) return;
  const mode = attackMode(game.stats.ext), dance = mode === "dance", skirmish = mode === "skirmish";
  if (game.time >= state.until || !stillFighting(game, state.stage) || !wieldsSpear(game) ||
      !game.weapons.includes(state.skill) || state.mode !== mode || (!dance && !skirmish)) {
    run.brandish = null;
    dismissWingRiderPhantoms(game);
    return;
  }
  const fresh = state.cycle === 0 || game.time >= state.nextSwing;
  if (fresh) {
    state.cycle++;
    state.seen = { main: new Set(), wings: [new Set(), new Set()] };
    state.nextSwing = game.time + (dance ? danceInterval(game) : skirmishHitInterval());
  } else if (!skirmish || game.time < state.nextCheck) {
    return;
  }
  state.nextCheck = game.time + config.skirmishTick;
  const heading = facing(game.player);
  const sideSign = dance ? (state.cycle % 2 ? 1 : -1) : 0;
  const variant = dance ? "dance" : "skirmish";
  const show = fresh ? (dance ? showLanceDanceSwing : showSkirmishZone) : null;
  attack(game, state.skill, heading, heading,
    dance ? config.danceDamage : config.skirmishDamage,
    dance ? config.danceKnock : config.skirmishKnock, state.seen, show, {
      variant,
      sideSign,
      halfAngle: config.halfAngle,
      phantomUntil: state.until
    });
}
