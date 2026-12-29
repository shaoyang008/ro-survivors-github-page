// World-space helpers shared by Knight skills. Enemy lists never include corpses.
export const alive = enemy => !!enemy && !enemy.dead && !enemy.removed && enemy.hp > 0;

export function unit(x, y, fallbackX = 1, fallbackY = 0) {
  const length = Math.hypot(x, y);
  if (length > 0 && Number.isFinite(length)) return { x: x / length, y: y / length };
  const fallback = Math.hypot(fallbackX, fallbackY);
  return fallback > 0 ? { x: fallbackX / fallback, y: fallbackY / fallback } : { x: 1, y: 0 };
}

export const facing = player => unit(player.facingX, player.facingY);

export function rotate(direction, angle) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return { x: direction.x * cos - direction.y * sin, y: direction.x * sin + direction.y * cos };
}

// Positive when the point lies to the left of the direction (counter-clockwise).
export const side = (direction, dx, dy) => direction.x * dy - direction.y * dx;

export function enemiesInCone(game, x, y, direction, radius, halfAngle, angularTolerance = true) {
  return game.enemiesInRadius(x, y, radius).filter(enemy => {
    if (!alive(enemy)) return false;
    const dx = enemy.x - x, dy = enemy.y - y, distance = Math.hypot(dx, dy);
    if (distance === 0) return true;
    const cos = Math.max(-1, Math.min(1, (dx * direction.x + dy * direction.y) / distance));
    // Same angular tolerance as native cones for enemies close to the origin.
    return Math.acos(cos) <= halfAngle + (angularTolerance ? Math.min(0.6, 22 / Math.max(1, distance)) : 0) + 1e-9;
  });
}

export function enemiesInLine(game, x, y, direction, length, halfWidth) {
  const centerX = x + direction.x * length / 2, centerY = y + direction.y * length / 2;
  return game.enemiesInRadius(centerX, centerY, length / 2 + halfWidth).filter(enemy => {
    if (!alive(enemy)) return false;
    const dx = enemy.x - x, dy = enemy.y - y;
    const along = dx * direction.x + dy * direction.y;
    return along >= 0 && along <= length && Math.abs(side(direction, dx, dy)) <= halfWidth;
  });
}

export function enemiesInCircle(game, x, y, radius) {
  return game.enemiesInRadius(x, y, radius).filter(alive);
}

<<<<<<< HEAD
// --- Skill helpers ---
=======
>>>>>>> origin/private-server
// Helpers shared by Knight skills.
export const talent = (game, key) => game.stats.ext[key] ?? 0;
export const deityRank = (game, id) => game.runItems.deityLevel(id) || 0;
export const equipped = (game, id) => game.weapons.find(weapon => weapon.id === id);
export const meleeBasic = game => game.weapons.find(weapon => weapon.id === game.basicAttack && weapon.has("melee"));

// Scheduled follow-ups must not land after the run, the stage or the player ended.
export const stillFighting = (game, stage) =>
  game.state !== "over" && !game.player.dead && game.stageId === stage;

// A hit that reuses an already resolved amount: no crit, element or damage multipliers again.
export const exactHit = (src, part, x, y, extra) =>
  ({ src, part, final: true, mochiFinalExact: true, mochiDerived: true, fromX: x, fromY: y, ...extra });

// A secondary hit that still runs through the normal damage pipeline.
export const derivedHit = (options, part, x, y, extra) =>
  ({ ...options, part, mochiDerived: true, fromX: x, fromY: y, ...extra });

// Native card eligibility intersects aspects() with a per-type table. Skills whose
// form changes with talents report exactly the aspects that currently do something.
export function withDynamicCards(Base) {
  return class extends Base {
    update(delta, game) {
      this.mochiGame = game;
      return super.update(delta, game);
    }
    // Native card generation passes the game even before the first update.
    rollUpgrade(game) {
      if (game) this.mochiGame = game;
      return super.rollUpgrade(game);
    }
    rollTower(rarity, game) {
      if (game) this.mochiGame = game;
      return super.rollTower(rarity, game);
    }
    upgradeAspects() {
      return this.aspects();
    }
    formTalent(key) {
      return this.mochiGame?.stats?.ext?.[key] ?? 0;
    }
  };
}

<<<<<<< HEAD
// --- State ---
=======
>>>>>>> origin/private-server
// Per-run Knight state. A WeakMap keeps it off the native game object and out of saves.
const states = new WeakMap();

function createState() {
  return {
    quicken: { riposteAt: 0, scars: [] },
    bowling: { rhythmAt: -1 },
<<<<<<< HEAD
    boomerang: { tracked: [], markers: [] },
=======
    boomerang: { tracked: [], marker: null },
>>>>>>> origin/private-server
    riding: {
      active: false, stepped: false, movedAt: -Infinity, heading: { x: 1, y: 0 },
      touching: new Set(), records: new WeakMap(),
      speedStacks: 0, speedUntil: 0, chargeDistance: 0, ironAt: 0, wingClock: 0
    },
    brandish: null
  };
}

export function knightState(game) {
  let state = states.get(game);
  if (!state) states.set(game, state = createState());
  return state;
}

export function resetKnightState(game) {
  states.delete(game);
}
