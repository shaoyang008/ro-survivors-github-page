export const registerEndure = native => native.registerSkill(
  "endure",
  "Endure",
  "sm_endure",
  (rank) => `Aguantas los golpes: recibes -${20 + 4 * rank}% de da\u00f1o durante 8 s.`,
  (rank) => new native.BuffSkill(rank, native.constant(18), (game, _aim, options) => {
    if (!game.enemiesInRadius(game.player.x, game.player.y, 200).length) return false;
    native.sound.play("ef_endure", 0.5);
    game.player.cast();
    game.addFx(native.followEffect(native.endureVisualEffect(game.player.x, game.player.y), game.player));
    const duration = (8 + native.talentValue(game, "endureSecs")) * options.dur(game);
    const mastery = native.talentValue(game, "endureMastery");
    game.addBuff(
      "reduction",
      Math.min(native.reductionCap,
        options.eff("reduction") + game.stats.endureReduction + (mastery > 0 ? 0.1 : 0)),
      duration,
      options.id,
      mastery > 0 ? 0 : undefined
    );
    const healMissing = native.talentValue(game, "endureHeal");
    if (healMissing > 0 && game.hp < game.stats.maxHp) {
      game.healPlayer((game.stats.maxHp - game.hp) * healMissing);
    }
    const deityRank = game.runItems.deityLevel("endure");
    if (deityRank) game.raiseBastion(deityRank, duration);
    return true;
  }),
  6
);
