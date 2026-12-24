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
