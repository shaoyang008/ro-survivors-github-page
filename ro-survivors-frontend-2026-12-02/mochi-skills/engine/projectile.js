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

// Native projectiles use a shared hit-options object for a whole volley.
export function initializeMochiProjectile(game, skill, projectile) {
  const { mochiProjectileCreate, mochiProjectileHit } = skill.cfg;
  if ((!mochiProjectileCreate && !mochiProjectileHit) || game.mochiVisualOnly) return;
  const metadata = {};
  projectile.mochiMetadata = metadata;
  projectile.hitOpts = { ...projectile.hitOpts };
  if (mochiProjectileCreate) {
    mochiProjectileCreate(game, { projectile, metadata, hit: projectile.hitOpts });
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
    hit = {}, metadata = {}, excludeEnemy } = options;
  if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y) ||
      !direction || !Number.isFinite(direction.x) || !Number.isFinite(direction.y) ||
      !Number.isFinite(speed) || speed <= 0 || !Number.isFinite(damageCoefficient) || damageCoefficient < 0 ||
      typeof sprite !== "string" || !sprite || typeof source !== "string" || !source ||
      !Number.isInteger(pierce) || pierce < 0 || !Number.isFinite(lifetime) || lifetime <= 0 ||
      !Number.isFinite(radius) || radius <= 0 || !Number.isInteger(tint) || tint < 0 || tint > 0xffffff ||
      !Number.isFinite(alpha) || alpha < 0 || alpha > 1 || !Number.isFinite(scale) || scale <= 0 ||
      !Number.isFinite(spin) || !(orient === null || Number.isFinite(orient)) ||
      !hit || typeof hit !== "object" || Array.isArray(hit) ||
      !metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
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
  game.queueMochiProjectile(() => {
    const view = createSprite(sprite, scale, false, tint);
    view.alpha = alpha;
    const projectile = new Projectile(view, x, y - 30, vx, vy, damageCoefficient, {
      pierce, life: lifetime, radius, spin, orient, hitOpts
    });
    projectile.mochiMetadata = ownMetadata;
    if (excludeEnemy) projectile.hit.add(excludeEnemy);
    return projectile;
  });
}
