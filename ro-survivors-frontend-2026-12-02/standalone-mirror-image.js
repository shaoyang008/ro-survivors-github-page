// Ninja's Mirror Image (分身術): a clone takes the Ninja's place. Every monster that
// would go for the Ninja goes for the clone instead, and its hits land on the clone,
// until the clone's time is up or it runs out of life. Bosses are not fooled.
//
// The clone is the Ninja's stand-in target: the battle asks decoyFor() whenever a
// monster picks the player (or a party member) to chase. In a party the Ninja's
// position updates carry the clone (decoyPayload), so the host steers monsters to it
// and teammates see it; its hits are still taken on the Ninja's own game, where the
// player's hits are taken too.

export const MIRROR_IMAGE_ID = "mirror_image";
export const MIRROR_IMAGE = Object.freeze({
  cooldown: 14,
  maxLevel: 6,
  secs: 4,
  secsPerLevel: 0.5,
  // Clone life, as a share of the Ninja's max HP.
  hp: 1,
  hpPerLevel: 0.2,
  // Needs a monster this close to be worth casting.
  castRange: 400,
  fadeMs: 250,
  flashMs: 120,
  alpha: 0.6,
  tint: 0xa8c8ff,
  offset: 18,
  // A teammate's clone is dropped if their position updates stop mentioning it.
  remoteStaleMs: 1500,
});

// The card uses the Ninja's clone, but has fixed stats and its own cooldown.
export const MARIONETTE_MIRROR = Object.freeze({ secs: 2, cooldown: 8 });

// Effect rows for the skill's level-up cards: a tougher clone.
export const MIRROR_IMAGE_EFFECTS = Object.freeze([
  { key: "hp", label: "Vida del clon", base: MIRROR_IMAGE.hp, step: 0.1, byRarity: [1, 1, 2, 2, 3], fmt: "pct" },
]);

const comma = n => String(n).replace(".", ",");
const pct = n => Math.round(n * 100);

export function mirrorImageDesc(level) {
  const m = MIRROR_IMAGE;
  return level === 1
    ? `Un clon ocupa tu lugar durante ${comma(m.secs)} s: los monstruos que iban a por ti van a por él y sus golpes le dan a él. Tiene un ${pct(m.hp)}% de tu vida máxima; los jefes no se dejan engañar.`
    : `+${comma(m.secsPerLevel)} s y +${pct(m.hpPerLevel)}% de vida del clon.`;
}

// hp is the effect value (base plus card upgrades); levels add on top.
export function mirrorImageStats(level, { hp = MIRROR_IMAGE.hp, maxHp = 100, durationMult = 1 } = {}) {
  const m = MIRROR_IMAGE, extra = Math.max(0, level - 1);
  return {
    secs: (m.secs + m.secsPerLevel * extra) * durationMult,
    hp: Math.max(1, Math.round(maxHp * (hp + m.hpPerLevel * extra))),
  };
}

// The battle's hook: who a monster chases instead of `target` (the player or a party
// member's avatar). Bosses always go for the real one.
export function decoyFor(enemy, target) {
  if (enemy?.def?.boss) return null;
  return activeDecoys(target)
    .filter(decoy => decoy.attractionRadius === undefined ||
      Math.hypot(enemy.x - decoy.x, enemy.y - decoy.y) <= decoy.attractionRadius)
    .sort((a, b) => Math.hypot(enemy.x - a.x, enemy.y - a.y) -
      Math.hypot(enemy.x - b.x, enemy.y - b.y))[0] ?? null;
}

// What the Ninja's position update says about the clone, if one is out.
export function decoyPayload(player) {
  const decoy = activeDecoys(player)[0];
  return decoy && !decoy.dead && !decoy.remote
    ? [Math.round(decoy.x), Math.round(decoy.y), ...(decoy.attractionRadius === undefined ? [] : [decoy.attractionRadius])]
    : undefined;
}

function activeDecoys(player) {
  const decoys = Array.isArray(player?.mirrorDecoys) ? player.mirrorDecoys : [player?.mirrorDecoy];
  return [...new Set(decoys)].filter(decoy => decoy && !decoy.dead);
}

function setPrimaryDecoy(player, decoy) {
  const decoys = activeDecoys(player);
  if (decoy && !decoy.dead) decoys.push(decoy);
  player.mirrorDecoys = [...new Set(decoys)];
  player.mirrorDecoy = player.mirrorDecoys[0] ?? null;
}

function unregisterDecoy(player, decoy) {
  player.mirrorDecoys = activeDecoys(player).filter(current => current !== decoy);
  player.mirrorDecoy = player.mirrorDecoys[0] ?? null;
}

// Builders the battle code provides: makeClone(character) for a character that looks
// like it, view() for an empty effect-layer view, puff(world, x, y) for the puff when a
// clone appears or vanishes, and sound() for the cast.
let builders = null;
export function setMirrorImageBuilders(value) { builders = value; }

// Cast from the skill: returns false (no cast, no cooldown) with no monster around,
// or while a clone is still out.
export function castMirrorImage(world, level, skill, deps = builders) {
  if (!canSummon(world.player) || !world.nearestEnemy(MIRROR_IMAGE.castRange)) return false;
  const stats = mirrorImageStats(level, { hp: skill.eff("hp"), maxHp: world.stats.maxHp, durationMult: skill.dur(world) });
  summonMirrorImage(world, stats, deps);
  return true;
}

export function castConfiguredMirrorImage(world, {
  hp, secs, attractionRadius, count = 1, attackDamageRatio = 0,
  attackSpeedMultiplier = 1, bladeDanceDamageRatio = attackDamageRatio,
  bladeDanceConeDegrees = 120, maxActive = 3, onUpdate, onEnd,
  onSpawn, onRemove, attackProfile, isAttackTarget, onAttack,
  visualAlpha, visualTint, fadeInMs
}, deps = builders) {
  const player = world.player;
  if (!player || player.dead || activeDecoys(player).length >= maxActive) return false;
  if (!Number.isFinite(hp) || hp <= 0 || !Number.isFinite(secs) || secs <= 0 ||
      !Number.isFinite(attractionRadius) || attractionRadius <= 0 ||
      !Number.isInteger(count) || count < 1 ||
      !Number.isFinite(attackDamageRatio) || attackDamageRatio < 0 ||
      !Number.isFinite(attackSpeedMultiplier) || attackSpeedMultiplier <= 0 ||
      !Number.isFinite(bladeDanceDamageRatio) || bladeDanceDamageRatio < 0 ||
      !Number.isFinite(bladeDanceConeDegrees) || bladeDanceConeDegrees <= 0 ||
      bladeDanceConeDegrees > 360 || !Number.isInteger(maxActive) || maxActive < 1 || maxActive > 3 ||
      (onUpdate !== undefined && typeof onUpdate !== "function") ||
      (onEnd !== undefined && typeof onEnd !== "function") ||
      [onSpawn, onRemove, attackProfile, isAttackTarget, onAttack]
        .some(callback => callback !== undefined && typeof callback !== "function") ||
      (visualAlpha !== undefined && (!Number.isFinite(visualAlpha) || visualAlpha < 0 || visualAlpha > 1)) ||
      (visualTint !== undefined && (!Number.isInteger(visualTint) || visualTint < 0 || visualTint > 0xffffff)) ||
      (fadeInMs !== undefined && (!Number.isFinite(fadeInMs) || fadeInMs < 0))) {
    throw new RangeError("Invalid configured Mirror Image");
  }
  if (!deps) throw new Error("Mirror Image builders are not initialized");
  const active = activeDecoys(player);
  const spawnCount = Math.min(count, maxActive - active.length);
  const positions = findClonePositions(world, player, spawnCount, active);
  if (!positions.length) return false;
  summonMirrorImage(world, {
    hp, secs, attractionRadius, attackDamageRatio, attackSpeedMultiplier,
    bladeDanceDamageRatio, bladeDanceConeDegrees, positions, onUpdate, onEnd,
    onSpawn, onRemove, attackProfile, isAttackTarget, onAttack, visualAlpha, visualTint, fadeInMs
  }, deps);
  return true;
}

// An actual dodge supplies the trigger, even if the attacker was outside the
// skill's search range. A blocked attempt never spends or extends the cooldown.
export function castMarionetteOnDodge(world, deps = builders) {
  if (!world.stats.ext.marionette || world.marionetteReadyAt > world.time || !canSummon(world.player)) return false;
  summonMirrorImage(world, { hp: world.stats.maxHp, secs: MARIONETTE_MIRROR.secs }, deps);
  world.marionetteReadyAt = world.time + MARIONETTE_MIRROR.cooldown;
  return true;
}

function canSummon(player) {
  return player && !player.dead && !player.mirrorDecoy;
}

function findClonePositions(world, player, count, active) {
  const walk = world.walk;
  if (typeof walk?.nearestWalkable !== "function") return [];
  const positions = [], existing = active.map(decoy => ({ x: decoy.x, y: decoy.y }));
  const [fx, fy] = facing(player);
  const baseAngle = Math.atan2(-fy, -fx);
  for (let attempt = 0; attempt < 36 && positions.length < count; attempt++) {
    const ring = 26 + Math.floor(attempt / 12) * 18;
    const angle = baseAngle + attempt * Math.PI / 6;
    const resolved = walk.nearestWalkable(
      player.x + Math.cos(angle) * ring,
      player.y + Math.sin(angle) * ring
    );
    if (!Array.isArray(resolved) || resolved.length < 2 ||
        !resolved.every(Number.isFinite)) continue;
    const candidate = { x: resolved[0], y: resolved[1] };
    const distance = Math.hypot(candidate.x - player.x, candidate.y - player.y);
    if (distance < 18 || distance > 80) continue;
    if ([...existing, ...positions].some(point => Math.hypot(point.x - candidate.x, point.y - candidate.y) < 14)) continue;
    if (typeof walk.lineClear === "function" &&
        !walk.lineClear(player.x, player.y, candidate.x, candidate.y)) continue;
    positions.push(candidate);
  }
  return positions;
}

function summonMirrorImage(world, stats, deps) {
  const player = world.player;
  player.cast();
  deps.sound?.();
  const positions = stats.positions ?? [null];
  for (const position of positions) {
    world.addFx(createMirrorImage(world, deps.makeClone(player), player, { ...stats, position }, deps));
  }
}

// Where a character faces, as a unit vector; standing still with no facing reads as
// facing the camera.
function facing(character) {
  const x = character.facingX || 0, y = character.facingY || 0, len = Math.hypot(x, y);
  return len ? [x / len, y / len] : [0, 1];
}

function placeClone(world, clone, from, x, y, deps, options = {}) {
  [clone.facingX, clone.facingY] = facing(from);
  clone.x = x;
  clone.y = y;
  clone.sprite.alpha = options.fadeInMs ? 0 : options.visualAlpha ?? MIRROR_IMAGE.alpha;
  clone.sprite.tint = options.visualTint ?? MIRROR_IMAGE.tint;
  world.entityLayer.addChild(clone.view);
  clone.update(0, 0, 0);
  if (!options.onSpawn) deps.puff?.(world, x, y);
}

// Fade the clone out, then report done (true) so the battle drops the effect.
function fadeStep(clone, fading, ms, alpha = MIRROR_IMAGE.alpha, onRemove) {
  clone.sprite.alpha = alpha * Math.max(0, 1 - fading / MIRROR_IMAGE.fadeMs);
  if (fading < MIRROR_IMAGE.fadeMs) { clone.update(ms / 1000, 0, 0); return false; }
  onRemove?.();
  clone.view.destroy?.({ children: true });
  return true;
}

// Both the skill and the card use this one local decoy slot and the same
// party synchronization. The clone stays a step behind the cast position.
export function createMirrorImage(world, clone, player, stats, deps = builders) {
  const m = MIRROR_IMAGE;
  const [fx, fy] = facing(player);
  const offset = stats.offset ?? m.offset;
  const position = stats.position ?? { x: player.x - fx * offset, y: player.y - fy * offset };
  placeClone(world, clone, player, position.x, position.y, deps, stats);

  let flash = 0, fading = -1, age = 0, removed = false;
  let nextAttackAt = world.time;
  const decoy = {
    x: clone.x,
    y: clone.y,
    dead: false,
    mirror: true,
    hp: stats.hp,
    maxHp: stats.hp,
    ...(stats.attractionRadius === undefined ? {} : { attractionRadius: stats.attractionRadius }),
    // A monster's hit on the clone, with the damage it would have done to the Ninja.
    hit(damage) {
      if (decoy.dead) return;
      decoy.hp -= Math.max(0, damage || 0);
      flash = m.flashMs;
      if (decoy.hp <= 0) end("defeated");
    },
  };
  const remove = () => {
    if (removed) return;
    removed = true;
    stats.onRemove?.(world, clone, decoy);
  };
  const end = reason => {
    if (decoy.dead) return;
    decoy.dead = true;
    unregisterDecoy(player, decoy);
    const handled = stats.onEnd?.(world, clone, decoy, reason);
    fading = 0;
    if (!handled) deps.puff?.(world, clone.x, clone.y);
  };
  decoy.dispose = () => {
    if (!decoy.dead) end("interrupted");
    remove();
    clone.view.destroy?.({ children: true });
  };
  setPrimaryDecoy(player, decoy);
  if (stats.onSpawn && !stats.onSpawn(world, clone, decoy)) deps.puff?.(world, clone.x, clone.y);

  if (stats.attackDamageRatio > 0) {
    const basicAttack = (damageRatio = stats.attackDamageRatio) => {
      const weapon = world.weapons?.find(candidate => candidate.id === world.basicAttack);
      if (!weapon || typeof weapon.cfg?.dmg !== "function" || typeof weapon.cfg?.cd !== "function" ||
          typeof weapon.mod !== "function" || typeof weapon.power !== "function") {
        throw new Error("Mirror Image requires the native basic attack damage and cooldown");
      }
      const modifiers = weapon.mod(world);
      const damage = weapon.cfg.dmg(weapon.level) * (1 + modifiers.dmg) *
        weapon.power(world) * damageRatio;
      const interval = weapon.cfg.cd(weapon.level) * Math.max(0.05, 1 - modifiers.cd) /
        stats.attackSpeedMultiplier;
      if (!Number.isFinite(damage) || damage < 0 || !Number.isFinite(interval) || interval <= 0) {
        throw new Error("Invalid native basic attack profile for Mirror Image");
      }
      const profile = { damage, interval, hit: { ...modifiers.hit } };
      return stats.attackProfile?.(world, weapon, profile, modifiers) ?? profile;
    };
    const strike = (enemy, profile, part) => {
      const hit = { ...profile.hit };
      delete hit.afterHit;
      world.damageEnemy(enemy, profile.damage, {
        ...hit, src: "illusionary_clone", part,
        attacker: decoy,
        fromX: decoy.x, fromY: decoy.y
      });
    };
    const targets = (profile) => world.enemiesInRadius(decoy.x, decoy.y, profile?.reach ?? decoy.attractionRadius)
      .filter(enemy => !enemy.dead && !enemy.removed && enemy.hp > 0 &&
        !(enemy.hiddenUntil > world.time) && (!stats.isAttackTarget || stats.isAttackTarget(world, decoy, enemy)));
    decoy.bladeDance = () => {
      if (decoy.dead) return;
      const nearby = targets();
      if (!nearby.length) return;
      const target = nearby.reduce((closest, enemy) =>
        Math.hypot(enemy.x - decoy.x, enemy.y - decoy.y) <
          Math.hypot(closest.x - decoy.x, closest.y - decoy.y) ? enemy : closest);
      const profile = basicAttack(stats.bladeDanceDamageRatio);
      const dx = target.x - decoy.x, dy = target.y - decoy.y, length = Math.hypot(dx, dy) || 1;
      const aimX = dx / length, aimY = dy / length;
      const minimumDot = Math.cos(stats.bladeDanceConeDegrees * Math.PI / 360);
      for (const enemy of nearby) {
        const ex = enemy.x - decoy.x, ey = enemy.y - decoy.y, enemyLength = Math.hypot(ex, ey);
        if (enemyLength === 0 || (ex * aimX + ey * aimY) / enemyLength >= minimumDot) {
          strike(enemy, profile, "Phantom Blade Dance");
        }
      }
    };
    decoy.attack = () => {
      if (decoy.dead || world.time < nextAttackAt) return;
      let profile = stats.attackProfile ? basicAttack() : null;
      if (profile && (!Number.isFinite(profile.damage) || profile.damage < 0 ||
          !Number.isFinite(profile.interval) || profile.interval <= 0 ||
          (profile.reach !== undefined && (!Number.isFinite(profile.reach) || profile.reach <= 0)))) {
        throw new Error("Invalid configured Mirror Image attack profile");
      }
      const nearby = targets(profile);
      const target = nearby.sort((a, b) =>
        Math.hypot(a.x - decoy.x, a.y - decoy.y) - Math.hypot(b.x - decoy.x, b.y - decoy.y))[0];
      if (!target) return;
      if (!profile) profile = basicAttack();
      nextAttackAt = world.time + profile.interval;
      if (stats.onAttack) {
        clone.facingX = target.x - decoy.x;
        clone.facingY = target.y - decoy.y;
        clone.attack();
        stats.onAttack(world, clone, decoy, target, nearby, profile, strike);
      } else {
        clone.setState?.("attack");
        clone.face?.(target.x - decoy.x, target.y - decoy.y);
        strike(target, profile, "Clone Attack");
      }
    };
  }

  return {
    // The battle puts every effect's view on its effect layer; the clone itself
    // stands on the entity layer so it sorts with the characters.
    view: deps.view(),
    decoy,
    update(ms) {
      if (removed) return true;
      age += ms;
      if (!decoy.dead && (player.dead || !activeDecoys(player).includes(decoy))) end("interrupted");
      else if (!decoy.dead && age >= stats.secs * 1000) end("expired");
      if (fading >= 0) return fadeStep(clone, (fading += ms), ms, stats.visualAlpha, remove);
      flash = Math.max(0, flash - ms);
      const movement = stats.onUpdate?.(world, clone, decoy, ms);
      clone.update(ms / 1000, movement?.[0] ?? 0, movement?.[1] ?? 0);
      decoy.attack?.();
      if (stats.fadeInMs) clone.sprite.alpha = (stats.visualAlpha ?? m.alpha) * Math.min(1, age / stats.fadeInMs);
      clone.sprite.tint = flash > 0 ? 0xffffff : stats.visualTint ?? m.tint;
      return false;
    },
  };
}

export function triggerMirrorBladeDance(game) {
  for (const decoy of activeDecoys(game.player)) decoy.bladeDance?.();
}

// A teammate's position update: show, keep or drop their clone. avatar is the
// teammate's figure in this battle (avatar.player is the character drawn).
export function syncRemoteDecoy(world, avatar, payload, now = performance.now(), deps = builders) {
  const valid = Array.isArray(payload) && (payload.length === 2 || payload.length === 3) &&
    payload.every(n => typeof n === "number" && Number.isFinite(n)) &&
    (payload.length === 2 || payload[2] > 0);
  const current = avatar.mirrorDecoy;
  if (!valid) {
    if (current) current.dead = true, avatar.mirrorDecoy = null;
    return null;
  }
  if (current && !current.dead) {
    current.seenAt = now;
    if (payload.length === 3) current.attractionRadius = payload[2];
    else delete current.attractionRadius;
    return current;
  }
  const source = avatar.player;
  if (!source || !deps) return null;
  const decoy = { x: payload[0], y: payload[1], dead: false, mirror: true, remote: true, seenAt: now,
    ...(payload.length === 3 ? { attractionRadius: payload[2] } : {}) };
  avatar.mirrorDecoy = decoy;
  const clone = deps.makeClone(source);
  placeClone(world, clone, source, decoy.x, decoy.y, deps);
  let fading = -1;
  world.addFx({
    view: deps.view(),
    decoy,
    update(ms, at = performance.now()) {
      if (fading < 0 && (decoy.dead || avatar.mirrorDecoy !== decoy || at - decoy.seenAt > MIRROR_IMAGE.remoteStaleMs)) {
        decoy.dead = true;
        if (avatar.mirrorDecoy === decoy) avatar.mirrorDecoy = null;
        fading = 0;
        deps.puff?.(world, clone.x, clone.y);
      }
      if (fading >= 0) return fadeStep(clone, (fading += ms), ms);
      clone.update(ms / 1000, 0, 0);
      return false;
    },
  });
  return decoy;
}
