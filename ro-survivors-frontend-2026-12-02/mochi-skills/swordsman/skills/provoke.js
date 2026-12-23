export function registerProvoke(native, effects) {
  return native.registerSkill("provoke", "Provoke", "sm_provoke",
    rank => `Provoca a los enemigos cercanos: reciben +${15 + 5 * rank}% de daño durante 5 s.`,
    rank => {
      let durationBonus = 0;
      return new native.AuraSkill(rank, {
      halo: 16734790,
      cd: native.constant(6),
      dmg: native.constant(0),
      radius: native.relativeScale(170, 0.08),
      hit: (_game, skill) => ({
        mark: skill.eff("mark"),
        markTime: skill.eff("markTime") + durationBonus,
        hitFx: (game, enemy) => native.spriteEffect("str_provoke", game, enemy, 0.8, 0)
      }),
      sound: "swordman_provoke",
      fx: () => null,
      cast: (game, radius) => {
        durationBonus = game.stats.ext.provokeDuration ?? 0;
        effects.ring(game, game.player, radius, 16734790);
        if (game.runItems.deityLevel("provoke")) {
          game.chainProvoked(radius, (game.weapons.find(skill => skill.id === "provoke")?.eff("markTime") ?? 5) + durationBonus);
        }
      }
    }); },
    6);
}
