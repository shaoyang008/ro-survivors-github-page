export function mochiProjectileImpact(projectile, enemy, startX, startY) {
  const dx = projectile.x - startX, dy = projectile.y + 30 - startY;
  const a = dx * dx + dy * dy;
  if (a === 0) return { x: startX, y: startY };
  const x = startX - enemy.x, y = startY - enemy.y;
  const radius = projectile.radius + enemy.def.radius * 0.6;
  const b = x * dx + y * dy;
  const discriminant = b * b - a * (x * x + y * y - radius * radius);
  const t = Math.max(0, Math.min(1, (-b - Math.sqrt(Math.max(0, discriminant))) / a));
  return { x: startX + dx * t, y: startY + dy * t };
}

export function steerMochiLockedProjectile(projectile, target, delta) {
  const steering = projectile.mochiHoming;
  const dx = target.x - projectile.x, dy = target.y - (projectile.y + 30);
  const distance = Math.hypot(dx, dy), speed = Math.hypot(projectile.vx, projectile.vy);
  if (distance > 0 && speed > 0) {
    const distanceScale = Math.min(1, distance / (speed * steering.duration));
    const lateral = Math.tan(steering.angleOffset * distanceScale) *
      Math.max(0, 1 - steering.elapsed / steering.duration);
    // The tangent of a quadratic whose control point is offset from the midpoint.
    const length = Math.hypot(1, lateral);
    projectile.vx = (dx - dy * lateral) / distance / length * speed;
    projectile.vy = (dy + dx * lateral) / distance / length * speed;
  }
  steering.elapsed += delta;
  if (steering.elapsed >= steering.duration) delete projectile.mochiHoming;
}

// Native projectiles use a shared hit-options object for a whole volley.
export function initializeMochiProjectile(game, skill, projectile, target) {
  const { mochiProjectileCreate, mochiProjectileHit, mochiLockTarget } = skill.cfg;
  if ((!mochiProjectileCreate && !mochiProjectileHit && !mochiLockTarget) || game.mochiVisualOnly) return;
  if (mochiLockTarget) {
    if (!target) throw new Error("Locked projectile requires a selected target");
    projectile.mochiLockedTarget = target;
    projectile.pierce = 0;
  }
  const metadata = {};
  projectile.mochiMetadata = metadata;
  projectile.hitOpts = { ...projectile.hitOpts };
  if (mochiProjectileCreate) {
    mochiProjectileCreate(game, { projectile, metadata, hit: projectile.hitOpts, target });
  }
  if (mochiProjectileHit) {
    const previous = projectile.hitOpts.afterHit;
    projectile.mochiHitContext = true;
    projectile.hitOpts.afterHit = function (run, enemy, damage, hit) {
      const direct = hit.mochiProjectile === projectile;
      const coefficient = hit.mochiDamageCoefficient;
      const source = hit.src;
      const speed = Math.hypot(projectile.vx, projectile.vy);
      const impact = hit.mochiImpact;
      const dx = speed ? projectile.vx / speed : 0, dy = speed ? projectile.vy / speed : 0;
      delete hit.mochiProjectile;
      delete hit.mochiDamageCoefficient;
      delete hit.mochiImpact;
      if (previous) previous.call(this, run, enemy, damage, hit);
      if (!direct || damage <= 0) return;
      mochiProjectileHit(run, {
        projectile, metadata, enemy, source,
        impact,
        direction: { x: dx, y: dy },
        damageCoefficient: coefficient, resolvedDamage: damage
      });
    };
  }
}

export function spawnMochiProjectile(game, options, Projectile, createSprite) {
  if (game.mochiVisualOnly) throw new Error("Cannot spawn combat projectiles from ghost playback");
  const { position, direction, speed, damageCoefficient, sprite, source, pierce, lifetime,
    radius, tint = 0xffffff, alpha = 1, scale = 1, spin = 0, orient = 0,
    hit = {}, metadata = {}, excludeEnemy, lockedTarget, homing, onVisualCreate } = options;
  if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y) ||
      !direction || !Number.isFinite(direction.x) || !Number.isFinite(direction.y) ||
      !Number.isFinite(speed) || speed <= 0 || !Number.isFinite(damageCoefficient) || damageCoefficient < 0 ||
      typeof sprite !== "string" || !sprite || typeof source !== "string" || !source ||
      !Number.isInteger(pierce) || pierce < 0 || !Number.isFinite(lifetime) || lifetime <= 0 ||
      !Number.isFinite(radius) || radius <= 0 || !Number.isInteger(tint) || tint < 0 || tint > 0xffffff ||
      !Number.isFinite(alpha) || alpha < 0 || alpha > 1 || !Number.isFinite(scale) || scale <= 0 ||
      !Number.isFinite(spin) || !(orient === null || Number.isFinite(orient)) ||
      !hit || typeof hit !== "object" || Array.isArray(hit) ||
      !metadata || typeof metadata !== "object" || Array.isArray(metadata) ||
      (onVisualCreate !== undefined && typeof onVisualCreate !== "function") ||
      (lockedTarget !== undefined && (!lockedTarget || typeof lockedTarget !== "object")) ||
      (lockedTarget !== undefined && pierce !== 0) ||
      (homing !== undefined && (!lockedTarget || !homing || typeof homing !== "object" ||
        !Number.isFinite(homing.angleOffset) || Math.abs(homing.angleOffset) >= Math.PI / 2 ||
        !Number.isFinite(homing.duration) || homing.duration <= 0))) {
    throw new TypeError("Invalid Mochi child projectile options");
  }
  if ("afterHit" in hit || "mochiProjectile" in hit || "mochiDamageCoefficient" in hit || "mochiImpact" in hit) {
    throw new TypeError("Child projectile hit metadata cannot contain callbacks or internal context");
  }
  const length = Math.hypot(direction.x, direction.y);
  if (!Number.isFinite(length) || length === 0) throw new TypeError("Invalid projectile direction");
  const x = position.x, y = position.y, vx = direction.x / length * speed, vy = direction.y / length * speed;
  const hitOpts = { ...hit, src: source };
  const ownMetadata = structuredClone(metadata);
  const ownHoming = homing && { angleOffset: homing.angleOffset, duration: homing.duration, elapsed: 0 };
  game.queueMochiProjectile(() => {
    const view = createSprite(sprite, scale, false, tint);
    view.alpha = alpha;
    const projectile = new Projectile(view, x, y - 30, vx, vy, damageCoefficient, {
      pierce, life: lifetime, radius, spin, orient, hitOpts
    });
    projectile.mochiMetadata = ownMetadata;
    if (excludeEnemy) projectile.mochiExcludeEnemy = excludeEnemy;
    if (lockedTarget) projectile.mochiLockedTarget = lockedTarget;
    if (ownHoming) projectile.mochiHoming = ownHoming;
    if (onVisualCreate) {
      try {
        onVisualCreate(projectile);
      } catch (error) {
        console.error("Mochi child projectile visual failed.", error);
      }
    }
    return projectile;
  });
}
