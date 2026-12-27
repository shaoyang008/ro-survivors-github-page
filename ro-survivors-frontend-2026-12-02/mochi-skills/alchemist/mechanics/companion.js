export function makeCompanion(engine, spec) {
  return new class extends engine.BuffSkill {
    constructor() {
      super(spec.id, engine.constant(spec.cd), (game, level, weapon) => weapon.act(game), spec.cards);
    }
    countUnit() { return spec.unit ?? super.countUnit(); }
    finalCooldown(game) { return super.finalCooldown(game) / (1 + engine.talentValue(game, "homunHaste")); }
    ensurePet(game) {
      if (this.pet?.alive && !this.pet.effect.view.destroyed && game.fx.includes(this.pet.effect)) return this.pet;
      this.retire(game);
      this.pet = engine.summonCreature(game, {
        sheet: this.id, controlled: true, scale: .9, x: game.player.x - 40, y: game.player.y + 18,
        life: Infinity, every: 1, follow: true
      });
      return this.pet;
    }
    retire(game) {
      if (!this.pet) return;
      if (this.pet.lure && this.pet.lure === game.lure) game.lure = null;
      this.pet.alive = false;
    }
    update(seconds, game) { this.ensurePet(game); super.update(seconds, game); }
    destroy(game) { this.retire(game); super.destroy(game); }
    act(game) {
      const pet = this.ensurePet(game);
      const active = () => pet.alive && !game.player.dead && game.weapons.includes(this);
      const nearby = radius => game.enemiesInRadius(pet.x, pet.y, radius).filter(e => !e.dead && !e.removed);
      const repeat = strike => {
        strike();
        const extra = Math.floor(this.mod(game).count);
        for (let i = 1; i <= extra; i++) game.schedule(.12 * i, () => { if (active()) strike(); });
      };
      return spec.act({game, pet, weapon: this, engine, nearby, repeat, active});
    }
  };
}
