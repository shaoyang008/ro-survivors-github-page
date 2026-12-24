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
