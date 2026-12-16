export const registerSkill = native => native.registerSkill("endure", "Endure", "sm_endure", (t) => `Aguantas los golpes: recibes -${20 + 4 * t}% de daño durante 8 s.`, (t) => new native.BuffSkill(t, native.constant(18), (e, a, o) => {
  if (!e.enemiesInRadius(e.player.x, e.player.y, 200).length) return false;
  native.sound.play("ef_endure", 0.5), e.player.cast(), e.addFx(native.followEffect(native.endureVisualEffect(e.player.x, e.player.y), e.player));
  const s = (8 + native.talentValue(e, "endureSecs")) * o.dur(e), mastery = native.talentValue(e, "endureMastery");
  e.addBuff("reduction", Math.min(native.reductionCap, o.eff("reduction") + e.stats.endureReduction + (mastery > 0 ? 0.1 : 0)), s, o.id, mastery > 0 ? 0 : void 0);
  const n = native.talentValue(e, "endureHeal");
  n > 0 && e.hp < e.stats.maxHp && e.healPlayer((e.stats.maxHp - e.hp) * n);
  const r = e.runItems.deityLevel("endure");
  return r && e.raiseBastion(r, s), true;
}), 6);
