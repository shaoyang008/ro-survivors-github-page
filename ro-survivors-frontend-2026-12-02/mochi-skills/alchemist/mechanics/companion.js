import {magicCircle} from "../vanilmirth-fx.js";
import {companionOffset,resonate} from "./synergy.js";

export function makeCompanion(engine, spec) {
  return new class extends engine.BuffSkill {
    constructor() {
      super(spec.id, engine.constant(spec.cd), (game, level, weapon) => weapon.act(game), spec.cards);
      this.formEvolved=false;
      this.fixedEvolutionCooldown=spec.evolution.fixedCooldown===true;
      if(spec.castTime) this.castTime=spec.castTime;
    }
    // Evolution is selected by the pre-run talent. Sync before native card
    // rolls, UI mod queries and combat, including before the first pet spawns.
    syncForm(game) {
      if(!game)return;
      this.formEvolved=!!this.evolutionRank(game);
      if(spec.evolution.type)this.type=this.formEvolved?spec.evolution.type:spec.type;
      if(spec.castTime) {
        this.castTime=this.formEvolved ? spec.evolution.castTime??spec.castTime : spec.castTime;
        this.castKind=this.formEvolved ? spec.evolution.castKind??"single" : "single";
      }
    }
    aspects() {return this.formEvolved&&spec.evolution.cards?spec.evolution.cards:super.aspects();}
    countUnit() { return (this.formEvolved && spec.evolution.unit) || spec.unit || super.countUnit(); }
    targetInfo() {
      if(this.formEvolved&&spec.evolution.unit==="pulso")return "area";
      const evolved = this.formEvolved && spec.evolution.replace;
      return spec.unit === "objetivo"
        ? {n: (evolved ? spec.evolution.baseTargets : undefined) ?? spec.baseTargets ?? 1, grows: true}
        : super.targetInfo();
    }
    usesTargetCharge() {
      // Target-specific temporary bonuses must not become pulse bonuses
      // merely because COUNT changes its unit.
      return !(this.formEvolved&&spec.evolution.unit==="pulso") && super.usesTargetCharge();
    }
    mod(game) {this.syncForm(game);return super.mod(game);}
    rollUpgrade(game) {this.syncForm(game);return super.rollUpgrade(game);}
    rollTower(rarity,game) {this.syncForm(game);return super.rollTower(rarity,game);}
    finalCastTime(game) {this.syncForm(game);return super.finalCastTime(game);}
    finalCooldown(game) {
      this.syncForm(game);
      const base = super.finalCooldown(game);
      const evolution = spec.evolution;
      return this.evolutionRank(game) && evolution.replace ? base * evolution.cd / spec.cd : base;
    }
    evolutionRank(game) { return engine.talentValue(game, "mochiHomunEvolution") ? 1 : 0; }
    ensurePet(game) {
      this.syncForm(game);
      const sheet = this.id + (this.formEvolved ? "_h" : "");
      if (this.petSheet === sheet && this.pet?.alive && !this.pet.effect.view.destroyed && game.fx.includes(this.pet.effect)) return this.pet;
      this.retire(game);
      this.petSheet = sheet;
      this.pet = engine.summonCreature(game, {
        sheet, controlled: true, scale: 1.125, x: game.player.x - 40, y: game.player.y + 18,
        life: Infinity, every: 1, follow: true, followOffset: companionOffset(game,this.id)
      });
      return this.pet;
    }
    aim(game) {
      if(!spec.castTime)return super.aim(game);
      const pet=this.ensurePet(game);
      if(!game.enemiesInRadius(pet.x,pet.y,spec.castRange).some(e=>!e.dead&&!e.removed&&!(e.hiddenUntil>game.time)))return null;
      // Selection still happens on release, when enemies can have moved.
      return {kind:"self",r:0};
    }
    beginCast(game) {
      if(!spec.castTime)return super.beginCast(game);
      const aim=this.aim(game);
      if(!aim)return this.idle();
      const total=this.finalCastTime(game);
      if(!(total>0))return this.idle();
      // Native Mn.tickCast / endCast / release / startCooldown own the clock.
      // Only the presentation endpoint differs: the caster is the companion.
      const st={aim,progress:0,done:false};
      this.casting={st,left:total,total};
      game.casts.push(st);
      const pet=this.pet;
      pet.holdUntil=Math.max(pet.holdUntil??0,game.time+total);
      engine.sound.play("ef_beginspell",.3,2);
      if(spec.id!=="homun_vanilmirth"||!magicCircle(game,engine,pet,46,total,()=>!st.done&&pet.alive&&this.pet===pet))
        engine.persistentGroundRing(game,pet,46,0x93c9ff,total*1000);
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
    syncFixedCooldown(game) {
      if(!this.fixedEvolutionCooldown)return;
      const now=game.time, last=this.fixedEvolutionLastTime;
      if(Number.isFinite(last)&&now>=last)
        this.fixedEvolutionRemaining=Math.max(0,(this.fixedEvolutionRemaining??0)-(now-last));
      this.fixedEvolutionLastTime=now;
      this.fixedEvolutionGame=game;
    }
    update(seconds, game) {
      this.ensurePet(game);
      // Game-time clock also elapses while the weapon is silenced, when
      // native updateRunWeapons does not invoke this weapon's update.
      this.syncFixedCooldown(game);
      super.update(seconds, game);
      const rank = this.evolutionRank(game);
      if (!rank || spec.evolution.replace || !spec.evolution.act ||
        (this.fixedEvolutionCooldown ? this.fixedEvolutionRemaining>0 : game.time < (this.evolutionReadyAt ?? 0))) return;
      const context = this.context(game);
      if (context.active() && spec.evolution.act(context)) {
        const cooldown = this.fixedEvolutionCooldown ? spec.evolution.cd : spec.evolution.cd * this.finalCooldown(game) / spec.cd;
        if(this.fixedEvolutionCooldown)this.fixedEvolutionRemaining=cooldown;
        else this.evolutionReadyAt = game.time + cooldown;
        // Emergency casts may still grant resonance to another companion,
        // but their own fixed timer is never a resonance recipient.
        resonate(game,this,cooldown,engine.combatRandom);
      }
    }
    saveState() {
      const save=super.saveState();
      if(this.fixedEvolutionGame)this.syncFixedCooldown(this.fixedEvolutionGame);
      if(this.fixedEvolutionCooldown && this.fixedEvolutionRemaining>0)save.mochiFixedEvolutionRemaining=this.fixedEvolutionRemaining;
      return save;
    }
    loadState(save) {
      super.loadState(save);
      if(this.fixedEvolutionCooldown) {
        this.fixedEvolutionRemaining=Number.isFinite(save.mochiFixedEvolutionRemaining)
          ?Math.max(0,Math.min(spec.evolution.cd,save.mochiFixedEvolutionRemaining)):0;
        this.fixedEvolutionLastTime=undefined;
        this.fixedEvolutionGame=undefined;
      }
    }
    destroy(game) {
      if(this.casting)this.clearScene(game);
      this.retire(game);
      super.destroy(game);
    }
    context(game) {
      const pet = this.ensurePet(game);
      const stage = game.stageId;
      const active = () => pet.alive && game.state !== "over" && game.stageId === stage && !game.player.dead && game.weapons.includes(this);
      const nearby = radius => game.enemiesInRadius(pet.x, pet.y, radius).filter(e => !e.dead && !e.removed);
      const mod = this.mod(game);
      const evolutionRank = this.evolutionRank(game);
      const baseTargets = evolutionRank && spec.evolution.replace
        ? (spec.evolution.baseTargets ?? spec.baseTargets ?? 1) : (spec.baseTargets ?? 1);
      const targetCount = evolutionRank && spec.evolution.unit==="pulso" ? 1 :
        Math.max(1, Math.round(baseTargets + mod.count + (mod.targets ?? 0) + (this.up?.targets ?? 0)));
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
