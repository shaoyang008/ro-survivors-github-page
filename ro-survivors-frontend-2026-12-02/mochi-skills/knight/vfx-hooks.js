// Independent visual hooks for every Knight skill, final talent and deity.
// This round ships combat mechanics only: hooks draw native placeholder shapes
// (a cone or a ring) or nothing. Visual failures never reach combat code.
import { showBashCollision, showBashLaunch } from "../swordsman/vfx-hooks.js";

let primitives = null;

export function installKnightFx(native, coneEffect) {
  primitives = {
    cone: coneEffect,
    ring: (x, y, radius, color) => native.liftEffect(native.ringBurstEffect(x, y - 25, radius, color), 25)
  };
}

function draw(game, create) {
  if (!primitives || typeof game.addFx !== "function" || (typeof game.fxRoom === "function" && !game.fxRoom())) return;
  try {
    const effect = create(primitives);
    if (effect) game.addFx(effect);
  } catch (error) {
    console.warn("[knight-fx]", error);
  }
}

const angle = direction => Math.atan2(direction.y, direction.x);
const cone = (game, { x, y, direction, radius, halfAngle }) =>
  draw(game, fx => fx.cone(game, x, y, angle(direction), radius, halfAngle));
const ring = (game, { x, y, radius }, color) => draw(game, fx => fx.ring(x, y, radius, color));

// Two-Hand Quicken
export function showQuickenCast(game, { x, y, duration }) {}
export function showRiposte(game, { x, y, targetX, targetY }) {}
export function showFocusSlash(game, { x, y, index }) {}
export function showRiftScar(game, { x, y, direction, radius, halfAngle, lifetime }) {}
export function showRiftBurst(game, scar) {
  if (scar.kind === "point") ring(game, scar, 0x9fd0ff);
  else cone(game, scar);
}

// Bowling Bash
export function showBowlingBashSwing(game, swing) { cone(game, swing); }
export function showBowlingBashLaunch(game, { x, y, direction, distance, duration }) {
  showBashLaunch(game, { x, y, facingX: direction.x, facingY: direction.y, distance, duration });
}
export function showBowlingBashCollision(game, { x, y, radius }) {
  showBashCollision(game, { x, y, radius });
}
export function showInertiaTransfer(game, { x, y, direction, distance }) {}
export function showClashShockwave(game, burst) { ring(game, burst, 0xffd27a); }

// Spear Stab
export function showSpearStabThrust(game, { x, y, direction, length, halfWidth, index }) {}
export function showSpearSweep(game, sweep) { cone(game, sweep); }
export function showPiercingBlast(game, burst) { ring(game, burst, 0xfff0b0); }

// Spear Boomerang
export function showSpearRecall(game, { x, y }) {}
export function showCloudPiercerGrowth(game, { projectile, scale }) {}
export function showSpearMarker(game, marker) { ring(game, { ...marker, radius: 36 }, 0x9fd0ff); }
export function showBattlefieldLine(game, { fromX, fromY, toX, toY, halfWidth }) {
  ring(game, { x: fromX, y: fromY, radius: halfWidth }, 0x9fd0ff);
  ring(game, { x: toX, y: toY, radius: halfWidth }, 0x9fd0ff);
}

// Riding
export function showRidingMount(game, { x, y, duration }) {}
export function showRidingCollision(game, { x, y }) {}
export function showLanceCharge(game, { x, y, direction, length, halfWidth }) {
  ring(game, { x: x + direction.x * length / 2, y: y + direction.y * length / 2, radius: halfWidth }, 0xffffff);
}
export function showIronQuake(game, burst) { ring(game, burst, 0xc8b08a); }
export function showWingCurrent(game, { x, y, direction, range }) {}

// Brandish Spear
export function showBrandishSwing(game, swing) { cone(game, swing); }
export function showWingRiderSwing(game, swing) { cone(game, swing); }
export function showSkirmishZone(game, zone) { cone(game, zone); }
