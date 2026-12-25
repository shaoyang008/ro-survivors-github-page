import { ridingConfig as config } from "../config.js";
import { canLaunch } from "../../engine/launch.js";
import { alive, enemiesInCircle, enemiesInLine, side, unit } from "../mechanics/geometry.js";
import { knightState } from "../mechanics/state.js";
import { deityRank, derivedHit, equipped, talent } from "../mechanics/skill.js";
import {
  showIronQuake, showLanceCharge, showRidingCollision, showRidingMount, showWingCurrent
} from "../vfx-hooks.js";
import { defineKnightSkill, deityText, message, percent } from "./shared.js";

export const RIDING_ID = "riding";
const buff = "mochiRiding";

export const ridingActive = game => game.buffValue(buff) > 0;
const movingNow = (game, state) => game.time - state.movedAt <= config.movingGrace;

export function registerRiding(native) {
  class Riding extends native.BuffSkill {
    // Collision damage always exists, so damage cards always do something.
    aspects() { return ["dmg", "cd", "duration"]; }
    upgradeAspects() { return this.aspects(); }
    collisionDamage(game) {
      return config.collisionDamage * (1 + config.collisionDamagePerLevel * (this.level - 1)) *
        (1 + this.mod(game).dmg);
    }
    hitOpts(game) {
      return { ...this.mod(game).hit, power: this.power(game), poisonX: this.poisonX(game) };
    }
  }

  defineKnightSkill(native, {
    id: RIDING_ID, icon: "kn_riding", type: "buff",
    tags: ["buff", "melee", "physical", "neutral"], cooldown: config.cooldown,
    deity: [native.deityHaste(0.12), native.deityDuration(0.25, 0.25),
      deityText(native, RIDING_ID, () => ({ n: config.wingInterval }))],
    describe: rank => rank === 1
      ? message(native, "skill.riding", {
        d: config.duration, r: percent(config.damageReduction), i: config.stuckInterval
      })
      : message(native, "level.riding", { n: percent(config.collisionDamagePerLevel) }),
    create: skillId => new Riding(skillId, native.constant(config.cooldown), (game, _level, skill) => {
      if (game.mochiVisualOnly) return false;
      const duration = config.duration * skill.dur(game);
      game.player.cast();
      native.sound.play("ef_endure", 0.4);
      // Refreshing replaces the buff. Timers live in the run state, not in the buff.
      game.addBuff(buff, 1, duration, skill.id);
      const barding = talent(game, "knightHeavyBarding");
      if (barding > 0) game.addBuff("armor", barding * config.heavyArmorPerRank, duration, skill.id);
      knightState(game).riding.active = true;
      showRidingMount(game, { x: game.player.x, y: game.player.y, duration });
      return true;
    })
  });
}

function collide(game, skill, enemy, base) {
  const player = game.player;
  const light = talent(game, "knightLightStacks"), trample = talent(game, "knightHeavyTrample");
  const knock = config.collisionKnock *
    Math.max(0.2, 1 + light * config.lightKnockPerRank + trample * config.heavyKnockPerRank);
  showRidingCollision(game, { x: enemy.x, y: enemy.y });
  game.damageEnemy(enemy, base, {
    ...skill.hitOpts(game), src: RIDING_ID, fromX: player.x, fromY: player.y, knock, mochiDirect: true
  });
  // Knock first: a stunned enemy ignores native knockback.
  if (trample > 0 && alive(enemy)) {
    game.applyStatus(enemy, { stun: config.heavyStun, stunChance: trample * config.heavyStunChancePerRank });
  }
}

function collisionBase(game, skill) {
  const effectiveSpeed = game.stats.speedMult * (1 + game.buffValue("speed"));
  const speed = Math.max(0, effectiveSpeed - 1) * talent(game, "knightLightSpeedDamage");
  const impact = talent(game, "knightHeavyImpact");
  const armor = impact > 0
    ? Math.min(config.heavyArmorDamageCap,
      Math.max(0, game.stats.armor + game.buffValue("armor")) * config.heavyArmorDamage * impact)
    : 0;
  return skill.collisionDamage(game) * (1 + Math.min(config.lightSpeedDamageCap, speed)) *
    (1 + impact * config.heavyDamagePerRank + armor);
}

// Called once per voluntary movement step. Warps and forced movement never arrive
// here, so distance-based effects cannot be fed by teleports.
export function ridingMoved(game, fromX, fromY, unitsPerMeter) {
  if (!ridingActive(game)) return;
  const skill = equipped(game, RIDING_ID);
  if (!skill) return;
  const state = knightState(game).riding, player = game.player;
  const dx = player.x - fromX, dy = player.y - fromY, step = Math.hypot(dx, dy);
  // Pushing against a wall is not movement.
  if (!(step > 0)) return;
  state.movedAt = game.time;
  state.stepped = true;
  const heading = state.heading = unit(dx, dy);
  const charging = talent(game, "knightLanceCharge") > 0;
  if (charging) state.chargeDistance += step;

  const touching = new Set(), struck = [];
  let base;
  for (const enemy of game.enemiesOnSegment(fromX, fromY, player.x, player.y, config.collisionRadius)) {
    if (!alive(enemy)) continue;
    touching.add(enemy);
    const last = state.records.get(enemy);
    // A fresh contact triggers after the short interval. An enemy that never left
    // contact (a boss, or one pinned against a wall) uses the long interval instead,
    // so overlap can never deal damage every frame.
    const entered = !state.touching.has(enemy);
    if (last !== undefined &&
        game.time - last < (entered ? config.retriggerInterval : config.stuckInterval)) continue;
    state.records.set(enemy, game.time);
    base ??= collisionBase(game, skill);
    collide(game, skill, enemy, base);
    struck.push(enemy);
  }
  state.touching = touching;
  if (!struck.length) return;

  const stacks = talent(game, "knightLightStacks");
  if (stacks > 0) {
    state.speedUntil = game.time + config.lightStackDuration;
    if (state.speedStacks < config.lightMaxStacks) {
      state.speedStacks++;
      game.recomputeStats();
    }
  }
  const impact = { x: struck[0].x, y: struck[0].y };
  // Follow-ups reuse the collision amount; the base collision itself landed once above.
  if (charging && state.chargeDistance >= config.chargeMeters * unitsPerMeter) {
    state.chargeDistance = 0;
    showLanceCharge(game, {
      x: player.x, y: player.y, direction: heading,
      length: config.chargeLength, halfWidth: config.chargeHalfWidth
    });
    // Part enemies cleanly to both left & right flanks instead of straight-back knockback.
    const hit = derivedHit(skill.hitOpts(game), "Lance Charge", player.x, player.y,
      { src: RIDING_ID, knock: 0 });
    const victims = enemiesInLine(game, player.x, player.y, heading, config.chargeLength, config.chargeHalfWidth);
    const sidePush = Math.max(95, config.chargeHalfWidth * 1.45);
    const forwardPush = 24;
    victims.forEach((enemy, index) => {
      game.damageEnemy(enemy, base * config.chargeDamage, hit);
      if (!alive(enemy) || !canLaunch(enemy)) return;
      const lateral = side(heading, enemy.x - player.x, enemy.y - player.y);
      const dirSign = Math.abs(lateral) < 4 ? (index % 2 === 0 ? 1 : -1) : (lateral > 0 ? 1 : -1);
      game.pulls = (game.pulls ?? []).filter(pull => pull.e !== enemy);
      game.pulls.push({
        e: enemy,
        fx: enemy.x,
        fy: enemy.y,
        t: 0,
        tx: enemy.x - heading.y * (dirSign * sidePush) + heading.x * forwardPush,
        ty: enemy.y + heading.x * (dirSign * sidePush) + heading.y * forwardPush
      });
    });
  }
  if (talent(game, "knightIronCavalry") > 0 && game.time >= state.ironAt) {
    state.ironAt = game.time + config.ironInterval;
    showIronQuake(game, { ...impact, radius: config.ironRadius });
    const hit = derivedHit(skill.hitOpts(game), "Iron Cavalry", impact.x, impact.y, { src: RIDING_ID, knock: 0 });
    for (const enemy of enemiesInCircle(game, impact.x, impact.y, config.ironRadius)) {
      if (alive(enemy)) game.damageEnemy(enemy, base * config.ironDamage, hit);
      // Native stun skips bosses, which still take the damage above.
      if (alive(enemy)) game.applyStatus(enemy, { stun: config.ironStun });
    }
  }
}

export function ridingHurt(game, damage) {
  if (damage <= 0 || !ridingActive(game)) return damage;
  const state = knightState(game).riding;
  if (!movingNow(game, state)) return damage;
  const reduction = Math.min(config.damageReductionCap,
    config.damageReduction + talent(game, "knightHeavyBarding") * config.heavyReductionPerRank);
  return Math.max(1, Math.round(damage * (1 - reduction)));
}

// Draws the enemies on both flanks toward the line ahead. Their distance along
// the heading is kept, so nothing is pulled onto the player.
function wingCurrent(game, state) {
  const player = game.player, heading = state.heading;
  showWingCurrent(game, { x: player.x, y: player.y, direction: heading, range: config.wingRange });
  const reach = Math.hypot(config.wingRange, config.wingOuterOffset);
  for (const enemy of game.enemiesInRadius(player.x, player.y, reach)) {
    if (!canLaunch(enemy)) continue;
    const dx = enemy.x - player.x, dy = enemy.y - player.y;
    const along = dx * heading.x + dy * heading.y, lateral = side(heading, dx, dy);
    if (along <= 0 || along > config.wingRange ||
        Math.abs(lateral) < config.wingInnerOffset || Math.abs(lateral) > config.wingOuterOffset) continue;
    const pulled = lateral * (1 - config.wingPull);
    game.pulls = game.pulls.filter(pull => pull.e !== enemy);
    game.pulls.push({
      e: enemy, fx: enemy.x, fy: enemy.y, t: 0,
      tx: player.x + heading.x * along - heading.y * pulled,
      ty: player.y + heading.y * along + heading.x * pulled
    });
  }
}

export function ridingTick(game, delta) {
  const state = knightState(game).riding;
  const active = ridingActive(game);
  // True only on a step in which the rider actually moved.
  const stepped = state.stepped;
  state.stepped = false;
  if (state.speedStacks && (!active || game.time >= state.speedUntil)) {
    state.speedStacks = 0;
    game.recomputeStats();
  }
  if (!active) {
    if (state.active) {
      state.active = false;
      state.touching = new Set();
      state.chargeDistance = 0;
    }
    return;
  }
  // One clock per run: refreshing the buff cannot add a second timer.
  if (!movingNow(game, state)) {
    // Lance Charge needs continuous movement.
    state.chargeDistance = 0;
    return;
  }
  if (!deityRank(game, RIDING_ID) || !stepped) return;
  state.wingClock += delta;
  if (state.wingClock < config.wingInterval) return;
  state.wingClock = 0;
  wingCurrent(game, state);
}

export function ridingStats(game, stats) {
  const state = knightState(game).riding;
  if (state.speedStacks) {
    stats.speedMult += state.speedStacks * (stats.ext.knightLightStacks ?? 0) * config.lightStackSpeedPerRank;
  }
}
