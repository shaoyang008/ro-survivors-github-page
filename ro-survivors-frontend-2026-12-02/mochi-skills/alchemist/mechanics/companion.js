import {companionOffset,resonate} from "./synergy.js";

export function makeCompanion(engine, spec) {
  return new class extends engine.BuffSkill {
    constructor() {
      super(spec.id, engine.constant(spec.cd), (game, level, weapon) => weapon.act(game), spec.cards);
    }
    countUnit() { return spec.unit ?? super.countUnit(); }
    targetInfo() {
      const evolved = this.petSheet === this.id + "_h" && spec.evolution.replace;
      return spec.unit === "objetivo"
        ? {n: (evolved ? spec.evolution.baseTargets : undefined) ?? spec.baseTargets ?? 1, grows: true}
        : super.targetInfo();
    }
    finalCooldown(game) {
      const base = super.finalCooldown(game);
      const evolution = spec.evolution;
      return this.evolutionRank(game) && evolution.replace ? base * evolution.cd / spec.cd : base;
    }
    evolutionRank(game) { return engine.talentValue(game, "mochiHomunEvolution") ? 1 : 0; }
    ensurePet(game) {
      const sheet = this.id + (this.evolutionRank(game) > 0 ? "_h" : "");
      if (this.petSheet === sheet && this.pet?.alive && !this.pet.effect.view.destroyed && game.fx.includes(this.pet.effect)) return this.pet;
      this.retire(game);
      this.petSheet = sheet;
      this.pet = engine.summonCreature(game, {
        sheet, controlled: true, scale: 1.125, x: game.player.x - 40, y: game.player.y + 18,
        life: Infinity, every: 1, follow: true, followOffset: companionOffset(game,this.id)
      });
      return this.pet;
    }
    retire(game) {
      if (!this.pet) return;
      if (this.pet.lure && this.pet.lure === game.lure) game.lure = null;
      this.pet.alive = false;
    }
    startCooldown(game) {
      super.startCooldown(game);
      resonate(game,this,this.cdTotal,engine.combatRandom);
    }
    update(seconds, game) {
      this.ensurePet(game);
      super.update(seconds, game);
      const rank = this.evolutionRank(game);
      if (!rank || spec.evolution.replace || !spec.evolution.act || game.time < (this.evolutionReadyAt ?? 0)) return;
      const context = this.context(game);
      if (context.active() && spec.evolution.act(context)) {
        // The extra ability uses the same cooldown modifiers as the original skill.
        const cooldown = spec.evolution.cd * this.finalCooldown(game) / spec.cd;
        this.evolutionReadyAt = game.time + cooldown;
        resonate(game,this,cooldown,engine.combatRandom);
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
      const evolutionRank = this.evolutionRank(game);
      const baseTargets = evolutionRank && spec.evolution.replace
        ? (spec.evolution.baseTargets ?? spec.baseTargets ?? 1) : (spec.baseTargets ?? 1);
      const targetCount = Math.max(1, Math.round(baseTargets + mod.count + (mod.targets ?? 0) + (this.up?.targets ?? 0)));
      return {game, pet, weapon: this, engine, nearby, targetCount, active, evolutionRank};
    }
    act(game) {
      const context = this.context(game);
      if (!context.active()) return false;
      return context.evolutionRank && spec.evolution.replace
        ? spec.evolution.act(context) : spec.act(context);
    }
  };
}
