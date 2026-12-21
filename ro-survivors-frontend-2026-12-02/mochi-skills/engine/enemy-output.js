const modifiers = [];

export function registerEnemyOutputModifier(modifier) {
  if (typeof modifier !== "function") throw new TypeError("Invalid enemy output modifier");
  modifiers.push(modifier);
}

export function enemyOutputDamage(game, attacker, target, damage, unavoidable = false) {
  if (!attacker) return damage;
  for (const modifier of modifiers) {
    const multiplier = modifier(game, attacker, target, unavoidable);
    if (!Number.isFinite(multiplier) || multiplier < 0) throw new RangeError("Invalid enemy output multiplier");
    damage *= multiplier;
  }
  return damage;
}
