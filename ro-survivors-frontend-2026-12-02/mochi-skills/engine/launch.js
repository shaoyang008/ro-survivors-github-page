// Enemy launch flights. The native enemy loop asks for this step's velocity, resolves
// terrain and separation itself, then reports the previous position for collisions.
const flights = new WeakMap();

export function canLaunch(enemy) {
  return !!enemy && !enemy.dead && !enemy.removed && enemy.hp > 0 &&
    !enemy.def?.boss && !enemy.def?.t3 && !enemy.immuneLaunch;
}

export function isFlying(enemy) {
  return flights.has(enemy);
}

// Read the live flight without exposing the mutable WeakMap. This also avoids
// treating stale flights from a previous game as active contacts.
export function activeLaunch(game, enemy) {
  const flight = flights.get(enemy);
  return flight?.game === game && flight.left >= 0 ? flight : null;
}

// onCollide(game, enemy, other, flight, step) returns true to end the flight at this collision.
export function launchEnemy(game, enemy, { dirX, dirY, distance, duration, radius, onCollide, onEnd, data }) {
  const length = Math.hypot(dirX, dirY);
  if (!canLaunch(enemy) || ![length, distance, duration, radius].every(Number.isFinite) ||
      !(length > 0) || !(distance > 0) || !(duration > 0) || !(radius > 0) ||
      typeof onCollide !== "function") return null;
  const flight = {
    game, dirX: dirX / length, dirY: dirY / length, speed: distance / duration,
    left: duration, radius, onCollide, onEnd, data, seen: new WeakSet()
  };
  flights.get(enemy)?.onEnd?.(game, enemy, flights.get(enemy));
  flights.set(enemy, flight);
  return flight;
}

export function remainingDistance(flight) {
  return flight.speed * Math.max(0, flight.left);
}

export function endFlight(game, enemy) {
  const flight = flights.get(enemy);
  if (!flight) return;
  flights.delete(enemy);
  flight.left = 0;
  flight.onEnd?.(game, enemy, flight);
}

// Supply velocity for just this step. Native terrain and separation still resolve the endpoint.
export function advanceLaunch(game, enemy, delta) {
  const flight = flights.get(enemy);
  if (!flight || flight.game !== game || !Number.isFinite(delta) || delta <= 0) return null;
  if (!canLaunch(enemy) || flight.left <= 0) {
    endFlight(game, enemy);
    return null;
  }
  const step = Math.min(delta, flight.left);
  const speed = flight.speed * step / delta;
  enemy.kx = flight.dirX * speed;
  enemy.ky = flight.dirY * speed;
  flight.left -= step;
  return flight;
}

export function resolveLaunch(game, enemy, flight, x, y) {
  if (flights.get(enemy) !== flight || flight.game !== game) return;
  enemy.kx = enemy.ky = 0;
  if (!canLaunch(enemy)) {
    endFlight(game, enemy);
    return;
  }
  if (enemy.x !== x || enemy.y !== y) {
    const along = other => (other.x - x) * flight.dirX + (other.y - y) * flight.dirY;
    const struck = game.enemiesOnSegment(x, y, enemy.x, enemy.y, flight.radius)
      .filter(other => other !== enemy && !other.dead && !other.removed && other.hp > 0 && !flight.seen.has(other));
    if (struck.length > 1) struck.sort((left, right) => along(left) - along(right));
    const contact = { fromX: x, fromY: y };
    for (const other of struck) {
      // An earlier collision callback can kill a later candidate.
      if (other.dead || other.removed || !(other.hp > 0) || flight.seen.has(other)) continue;
      flight.seen.add(other);
      if (flight.onCollide(game, enemy, other, flight, contact)) {
        if (flights.get(enemy) === flight) endFlight(game, enemy);
        return;
      }
      if (flights.get(enemy) !== flight) return;
      if (!canLaunch(enemy)) {
        endFlight(game, enemy);
        return;
      }
    }
  }
  if (flight.left <= 1e-9) endFlight(game, enemy);
}
