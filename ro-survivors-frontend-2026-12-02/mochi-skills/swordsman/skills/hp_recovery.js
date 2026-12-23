import { updateRecovery } from "../mechanics/recovery.js";

export function registerHpRecovery(native, config) {
  return native.registerSkill("hp_recovery", "Increase HP Recovery", "sm_recovery",
    () => `Regeneras un ${Math.round(config.pct * 100)}% de tu vida máxima por segundo durante ${config.secs} s. Solo se lanza con menos del ${Math.round(config.below * 100)}% de vida.`,
    rank => new native.BuffSkill(rank, native.constant(15), (game, _aim, skill) => {
      if (game.hp >= game.stats.maxHp * config.below) return false;
      native.sound.play("heal", 0.4);
      game.addFx(native.followEffect(
        native.particleEffect(game.player.x, game.player.y, native.effectTexture("tex_pok3"), 10, 12124088, 1100, 128, 0.3),
        game.player
      ));
      const duration = config.secs * skill.dur(game) + (game.stats.ext.hpRecoveryDuration ?? 0);
      const rate = game.stats.maxHp * (skill.eff("heal") + (game.stats.ext.hpRecoveryPerRank ?? 0));
      game.addBuff("regen", rate, duration, skill.id);
      game.buffs.get("regen").mochiRecoveryBase = rate;
      updateRecovery(game);
      return true;
    }),
    6);
}
