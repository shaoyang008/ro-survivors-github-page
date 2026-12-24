// Basic attack speed shared by every Mochi job. Bonuses are additive.
const bonuses = new Set();

export function registerBasicAttackSpeedBonus(bonus) {
  if (typeof bonus !== "function") throw new TypeError("Invalid basic attack speed bonus");
  bonuses.add(bonus);
}

export function basicAttackSpeed(game) {
  let speed = 1 + (game.stats.ext.basicAttackSpeed ?? 0);
  for (const bonus of bonuses) speed += bonus(game);
  return speed;
}
