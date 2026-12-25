import { bowlingBashConfig as config } from "../config.js";
import { activeLaunch, canLaunch, endFlight, launchEnemy, remainingDistance } from "../../engine/launch.js";
import { alive, enemiesInCircle, enemiesInCone, side, unit } from "../mechanics/geometry.js";
import { knightState } from "../mechanics/state.js";
import { deityRank, equipped, exactHit, talent } from "../mechanics/skill.js";
import {
  showBowlingBashCollision, showBowlingBashLaunch, showBowlingBashSwing,
  showClashShockwave, showInertiaTransfer
} from "../vfx-hooks.js";
import { defineKnightSkill, deityText, message, percent } from "./shared.js";

export const BOWLING_ID = "bowling_bash";
const shockRatio = rank => config.clashShockDamage + config.clashShockDamagePerRank * (rank - 1);
const shockRadiusRatio = config.clashShockRadiusMultiplier ?? 1.3;

// Collision-class damage (a collision or a Clash shockwave) lands on an enemy at
// most once per cast, so damage grows linearly with the number of enemies.
function collisionDamage(cast, source, enemy, amount, part) {
  if (cast.damaged.has(enemy) || !alive(enemy)) return false;
  cast.damaged.add(enemy);
  cast.game.damageEnemy(enemy, amount, exactHit(BOWLING_ID, part, source.x, source.y));
  return true;
}

function launch(cast, enemy, direction, distance, data) {
  const flight = launchEnemy(cast.game, enemy, {
    dirX: direction.x, dirY: direction.y, distance,
    duration: config.launchDuration * distance / cast.distance,
    radius: config.collisionRadius, onCollide, data
  });
  if (!flight) return null;
  cast.flown.add(enemy);
  showBowlingBashLaunch(cast.game, {
    x: enemy.x, y: enemy.y, direction, distance, duration: flight.left
  });
  return flight;
}

function onCollide(game, flyer, other, flight, step) {
  const { cast, damage, transfers } = flight.data;
  if (!alive(other)) return false;
  const otherFlight = activeLaunch(game, other);
  // Adjacent enemies launched in the same direction are not a head-on clash.
  // Ignore parallel/crosswise contacts rather than instantly stopping the wave.
  if (otherFlight) {
    const dot = flight.dirX * otherFlight.dirX + flight.dirY * otherFlight.dirY;
    if (dot >= 0) return false;
    // Even opposing directions can be moving away from one another (a radial
    // fan). Use the start of this swept step, not its already-crossed endpoint.
    const dx = other.x - (step?.fromX ?? flyer.x), dy = other.y - (step?.fromY ?? flyer.y);
    const relativeX = otherFlight.dirX * otherFlight.speed - flight.dirX * flight.speed;
    const relativeY = otherFlight.dirY * otherFlight.speed - flight.dirY * flight.speed;
    if (dx * relativeX + dy * relativeY > 0) return false;
  }
  const fresh = collisionDamage(cast, flyer, other, damage * cast.collision, "Collision");
  if (fresh) showBowlingBashCollision(game, { x: other.x, y: other.y, radius: config.collisionRadius });
  // The first valid, damaging collision consumes the deity wave for this cast.
  // Set the flag before rendering or applying damage to guard re-entry.
  if (cast.rank && fresh && !cast.shockTriggered) {
    cast.shockTriggered = true;
    const x = (flyer.x + other.x) / 2, y = (flyer.y + other.y) / 2;
    const radius = cast.shockRadius;
    showClashShockwave(game, { x, y, radius });
    for (const enemy of enemiesInCircle(game, x, y, radius)) {
      // Native enemiesInRadius also includes a monster's body-radius margin.
      // For this shockwave use the exact visible circle (enemy ground center).
      const dx = enemy.x - x, dy = enemy.y - y;
      if (dx * dx + dy * dy > radius * radius) continue;
      collisionDamage(cast, { x, y }, enemy, damage * shockRatio(cast.rank), "Clash");
    }
  }
  // Two flying enemies stop each other. Neither hands its momentum to the other.
  if (otherFlight) {
    if (activeLaunch(game, other) === otherFlight) endFlight(game, other);
    return true;
  }
  // A boss can be struck but never becomes a projectile: it is a wall.
  if (!canLaunch(other)) return alive(other);
  const settle = () => {
    if (!fresh || !alive(other)) return;
    // Apply ordinary control only if this enemy does not become the next flyer.
    // Native stun can suppress the movement needed for momentum transfer.
    game.applyStatus(other, { knock: config.collisionKnock, fromX: flyer.x, fromY: flyer.y });
    game.applyStatus(other, { stun: config.collisionStun });
  };
  if (!cast.transfer || cast.flown.has(other) || transfers >= config.maxTransfers) {
    settle();
    return false;
  }
  const distance = remainingDistance(flight) * config.transferRatio;
  if (distance < config.collisionRadius) {
    settle();
    return true;
  }
  const direction = { x: flight.dirX, y: flight.dirY };
  // The original stops and the new enemy flies: the number of flyers never grows.
  // The new flyer starts inside the enemy that struck it and must not strike back.
  const next = launch(cast, other, direction, distance, { cast, damage, transfers: transfers + 1 });
  if (!next) {
    settle();
    return false;
  }
  next.seen.add(flyer);
  showInertiaTransfer(game, { x: other.x, y: other.y, direction, distance });
  return true;
}

function launchVictim(cast, enemy, damage) {
  if (!canLaunch(enemy) || cast.flown.has(enemy)) return;
  const dx = enemy.x - cast.x, dy = enemy.y - cast.y;
  const lateral = side(cast.direction, dx, dy);
  let direction = unit(dx, dy, cast.direction.x, cast.direction.y);
  if (cast.rank && Math.abs(lateral) > config.clashAxisWidth) {
    // Left of the swing flies right and right of the swing flies left.
    const sign = lateral > 0 ? -1 : 1;
    direction = { x: -cast.direction.y * sign, y: cast.direction.x * sign };
  }
  launch(cast, enemy, direction, cast.distance, { cast, damage, transfers: 0 });
}

export function registerBowlingBash(native, coneEffect) {
  class BowlingBash extends native.MeleeSkill {
    aspects() { return ["dmg", "cd", "area"]; }
    targetInfo() { return "area"; }
    aim(game) {
      const target = this.pick(game, 1)[0];
      return target ? { kind: "enemy", e: target, all: [target] } : null;
    }
    fire(game, aim) {
      if (game.mochiVisualOnly) return false;
      const target = aim?.kind === "enemy" && alive(aim.e) ? aim.e : this.pick(game, 1)[0];
      if (!target) return false;
      const player = game.player;
      const direction = unit(target.x - player.x, target.y - player.y, player.facingX, player.facingY);
      const radius = this.reach(game), damage = this.hitDamage(game), hit = this.hitOpts(game);
      const victims = enemiesInCone(game, player.x, player.y, direction, radius, config.halfAngle);
      this.shot = { kind: "enemy", e: target, all: victims.length ? victims : [target] };
      native.faceTarget(game, target.x, target.y);
      native.animateAttack(game, this);
      native.sound.play("ef_bash", 0.5);
      showBowlingBashSwing(game, { x: player.x, y: player.y, direction, radius, halfAngle: config.halfAngle });
      const cast = {
        game, x: player.x, y: player.y, direction,
        rank: deityRank(game, BOWLING_ID),
        shockTriggered: false,
        shockRadius: radius * shockRadiusRatio,
        transfer: talent(game, "knightInertia") > 0,
        distance: config.launchDistance * (1 + talent(game, "knightBowlingLaunch")),
        collision: config.collisionDamage * (1 + talent(game, "knightBowlingCollision")),
        damaged: new WeakSet(), flown: new WeakSet()
      };
      const previous = hit.afterHit;
      for (const enemy of victims) {
        game.damageEnemy(enemy, damage, {
          ...hit, fromX: player.x, fromY: player.y,
          afterHit(world, struck, resolved, options) {
            previous?.call(this, world, struck, resolved, options);
            // Native hit callbacks run before the kill check: a dying enemy is not launched.
            if (resolved > 0 && struck.hp > 0) launchVictim(cast, struck, resolved);
          }
        });
      }
      return true;
    }
  }

  defineKnightSkill(native, {
    id: BOWLING_ID, icon: "kn_bowlingbash", type: "aoe",
    tags: ["melee", "area", "physical", "neutral"], cooldown: config.cooldown,
    deity: [native.deityDamage(0.15), native.deityArea(0.15, 0.03),
      deityText(native, BOWLING_ID, rank => ({ p: percent(shockRatio(rank)), r: percent(shockRadiusRatio) }))],
    describe: rank => rank === 1
      ? message(native, "skill.bowling_bash", { n: percent(config.collisionDamage) })
      : message(native, "level.damage", { n: percent(config.damagePerLevel) }),
    create: skillId => new BowlingBash(skillId, {
      cd: native.constant(config.cooldown),
      dmg: native.relativeScale(config.damage, config.damagePerLevel),
      range: native.constant(config.range),
      cone: { pct: 1, angle: config.halfAngle * 360 / Math.PI, fx: coneEffect }
    })
  });
}

// A normal swing lands all of its direct hits in one step, so it counts once.
// Combo strikes, counters and derived slashes are not normal basic attacks.
export function bowlingRhythmHit(game, _enemy, damage, hit) {
  if (damage <= 0 || !talent(game, "knightBattleRhythm") || hit.src !== game.basicAttack ||
      hit.part || hit.final || hit.sourceCast || hit.mochiDerived) return;
  const state = knightState(game).bowling;
  if (state.rhythmAt === game.time) return;
  state.rhythmAt = game.time;
  const skill = equipped(game, BOWLING_ID);
  if (skill && !skill.waiting && !skill.isCasting() && skill.timer > 0) {
    skill.timer = Math.max(0, skill.timer - config.rhythmCooldownCut);
  }
}
