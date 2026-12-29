// Merged Crusader mechanics: geometry, skill helpers, and per-run WeakMap state.

// --- Geometry ---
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

export const side = (direction, dx, dy) => direction.x * dy - direction.y * dx;

export function enemiesInCone(game, x, y, direction, radius, halfAngle, angularTolerance = true) {
  return game.enemiesInRadius(x, y, radius).filter(enemy => {
    if (!alive(enemy)) return false;
    const dx = enemy.x - x, dy = enemy.y - y, distance = Math.hypot(dx, dy);
    if (distance === 0) return true;
    const cos = Math.max(-1, Math.min(1, (dx * direction.x + dy * direction.y) / distance));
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

// Grand Cross shape: horizontal + vertical arms unioned with a center diamond
export function enemiesInGrandCross(game, x, y, armLength, armHalfWidth, diamondRadius) {
  return game.enemiesInRadius(x, y, armLength + armHalfWidth).filter(enemy => {
    if (!alive(enemy)) return false;
    const dx = Math.abs(enemy.x - x);
    const dy = Math.abs(enemy.y - y);
    const inHorizontal = dx <= armLength && dy <= armHalfWidth;
    const inVertical = dy <= armLength && dx <= armHalfWidth;
    const inDiamond = dx + dy <= diamondRadius;
    return inHorizontal || inVertical || inDiamond;
  });
}

// --- Skill helpers ---
export const talent = (game, key) => game.stats.ext[key] ?? 0;
export const deityRank = (game, id) => game.runItems.deityLevel(id) || 0;
export const equipped = (game, id) => game.weapons.find(weapon => weapon.id === id);
export const meleeBasic = game => game.weapons.find(weapon => weapon.id === game.basicAttack && weapon.has("melee"));

export const stillFighting = (game, stage) =>
  game.state !== "over" && !game.player.dead && game.stageId === stage;

export const exactHit = (src, part, x, y, extra) =>
  ({ src, part, final: true, mochiFinalExact: true, mochiDerived: true, fromX: x, fromY: y, ...extra });

export const derivedHit = (options, part, x, y, extra) =>
  ({ ...options, part, mochiDerived: true, fromX: x, fromY: y, ...extra });

export function withDynamicCards(Base) {
  return class extends Base {
    update(delta, game) {
      this.mochiGame = game;
      return super.update(delta, game);
    }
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

// --- State ---
const states = new WeakMap();

function createState() {
  return {
    trust: { active: false, holyShield: 0, baneMarks: new WeakMap(), manifestClock: 0 },
    grandCross: { orbCharge: 0, grounds: [] },
    autoGuard: { active: false, graceUntil: 0, lightStacks: 0, lightUntil: 0 },
    shieldCharge: { comboMarked: new WeakSet() },
    spearQuicken: { active: false },
    holyCross: { cycloneUntil: 0, cycloneStacks: 0, cycloneRadius: 0 }
  };
}

export function crusaderState(game) {
  let state = states.get(game);
  if (!state) states.set(game, state = createState());
  return state;
}

export function resetCrusaderState(game) {
  states.delete(game);
}
