export function makeCompanion(engine, spec) {
  return new class extends engine.BuffSkill {
    constructor() {
      super(spec.id, engine.constant(spec.cd), (game, level, weapon) => weapon.act(game), spec.cards);
    }
    countUnit() { return spec.unit ?? super.countUnit(); }
    targetInfo() { return spec.unit === "objetivo" ? {n: spec.baseTargets ?? 1, grows: true} : super.targetInfo(); }
    finalCooldown(game) {
      const base = super.finalCooldown(game) / (1 + engine.talentValue(game, "homunHaste"));
      const evolution = spec.evolution;
      return this.deityRank(game) && evolution.replace ? base * evolution.cd / spec.cd : base;
    }
    deityRank(game) { return game.runItems?.deityLevel(this.id) ?? 0; }
    ensurePet(game) {
      const sheet = this.id + (this.deityRank(game) > 0 ? "_h" : "");
      if (this.petSheet === sheet && this.pet?.alive && !this.pet.effect.view.destroyed && game.fx.includes(this.pet.effect)) return this.pet;
      this.retire(game);
      this.petSheet = sheet;
      this.pet = engine.summonCreature(game, {
        sheet, controlled: true, scale: 1.125, x: game.player.x - 40, y: game.player.y + 18,
        life: Infinity, every: 1, follow: true
      });
      return this.pet;
    }
    retire(game) {
      if (!this.pet) return;
      if (this.pet.lure && this.pet.lure === game.lure) game.lure = null;
      this.pet.alive = false;
    }
    update(seconds, game) {
      this.ensurePet(game);
      super.update(seconds, game);
      const rank = this.deityRank(game);
      if (!rank || spec.evolution.replace || !spec.evolution.act || game.time < (this.evolutionReadyAt ?? 0)) return;
      const context = this.context(game);
      if (context.active() && spec.evolution.act(context)) {
        // The extra ability uses the same cooldown modifiers as the original skill.
        this.evolutionReadyAt = game.time + spec.evolution.cd * this.finalCooldown(game) / spec.cd;
      }
    }
    destroy(game) { this.retire(game); super.destroy(game); }
    context(game) {
      const pet = this.ensurePet(game);
      const stage = game.stageId;
      const active = () => pet.alive && game.state !== "over" && game.stageId === stage && !game.player.dead && game.weapons.includes(this);
      const nearby = radius => game.enemiesInRadius(pet.x, pet.y, radius).filter(e => !e.dead && !e.removed);
      const mod = this.mod(game);
      // Like native single/multi skills, objetivo is the COUNT card unit, not a hit count.
      const deityRank = this.deityRank(game);
      const baseTargets = deityRank && spec.evolution.replace
        ? (spec.evolution.baseTargets ?? spec.baseTargets ?? 1) : (spec.baseTargets ?? 1);
      const targetCount = Math.max(1, Math.round(baseTargets + mod.count + (mod.targets ?? 0) + (this.up?.targets ?? 0)));
      return {game, pet, weapon: this, engine, nearby, targetCount, active, deityRank};
    }
    act(game) {
      const context = this.context(game);
      if (!context.active()) return false;
      return context.deityRank && spec.evolution.replace
        ? spec.evolution.act(context) : spec.act(context);
    }
  };
}
