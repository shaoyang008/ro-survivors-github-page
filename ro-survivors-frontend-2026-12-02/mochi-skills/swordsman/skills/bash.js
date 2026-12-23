import { bashDeityConfig as config } from "../mechanics/config.js";
import { showBashLaunch, showBashCollision } from "../vfx-hooks.js";

const flights = new WeakMap();

export function onBashHit(game, enemy, damage, hit) {
  if (hit.src !== "bash" || hit.part || hit.bashSplash || hit.final || damage <= 0 || enemy.hp <= 0 ||
      !game.runItems.deityLevel("bash")) return;
  if (enemy.def.boss || enemy.def.t3 || enemy.immuneLaunch || enemy.stopped(game.time)) {
    game.schedule(0, () => {
      if (!enemy.dead && !enemy.removed && enemy.hp > 0) {
        game.procDamage(enemy, damage * config.immuneExtraDamage, "bash", "Heavy Impact", 0xffffff);
      }
    });
    return;
  }
  const dx = enemy.x - game.player.x, dy = enemy.y - game.player.y;
  const length = Math.hypot(dx, dy);
  const facingX = length ? dx / length : 1, facingY = length ? dy / length : 0;
  const flight = {
    game, facingX, facingY, damage, left: config.launchDuration, collided: new WeakSet()
  };
  flights.set(enemy, flight);
  showBashLaunch(game, {
    x: enemy.x, y: enemy.y, facingX, facingY,
    distance: config.launchDistance, duration: config.launchDuration
  });
}

// Supply velocity for just this step. Native terrain and separation still resolve the endpoint.
export function advanceBashLaunch(game, enemy, delta) {
  const flight = flights.get(enemy);
  if (!flight || flight.game !== game || delta <= 0) return null;
  const step = Math.min(delta, flight.left);
  const speed = config.launchDistance / config.launchDuration * step / delta;
  enemy.kx = flight.facingX * speed;
  enemy.ky = flight.facingY * speed;
  flight.left -= step;
  return flight;
}

export function resolveBashLaunch(game, enemy, flight, x, y) {
  enemy.kx = enemy.ky = 0;
  if (flight.left <= 1e-9) flights.delete(enemy);
  if (enemy.x === x && enemy.y === y) return;
  for (const other of game.enemiesOnSegment(x, y, enemy.x, enemy.y, config.collisionRadius)) {
    if (other === enemy || other.dead || other.removed || flight.collided.has(other)) continue;
    flight.collided.add(other);
    game.procDamage(other, flight.damage * config.collisionDamage, "bash", "Collision", 0xffffff);
    game.applyStatus(other, { stun: config.collisionStun, knock: 20, fromX: enemy.x, fromY: enemy.y });
    showBashCollision(game, { x: other.x, y: other.y, radius: config.collisionRadius });
  }
}

export function registerBash(native, effects) {
  return native.registerSkill("bash", "Bash", "sm_bash",
    rank => rank === 1
      ? "Golpe potente al enemigo más cercano. Sus cartas de daño le dan probabilidad de aturdir."
      : "+3% daño y +10% alcance.",
    rank => {
      const skill = new native.MeleeSkill(rank, {
        cd: native.constant(0.9),
        dmg: native.relativeScale(183.75 / native.damageDivisor, 0.03),
        range: native.relativeScale(100, 0.1),
        hit: (_game, weapon) => effects.hit(weapon),
        sound: "ef_bash",
        fx: game => native.endureVisualEffect(game.player.x, game.player.y),
        slam: { r: effects.slamRadius, fx: effects.slamVisual }
      });
      skill.dmgRider = effects.damageRider;
      return skill;
    });
}
