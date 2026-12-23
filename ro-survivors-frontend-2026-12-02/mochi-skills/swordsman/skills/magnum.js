import { flamingWeaponConfig } from "../mechanics/config.js";
import { preloadFlamingWeaponFx, showFlamingWeaponEnchant } from "../vfx-hooks.js";

export function registerMagnum(native, effects) {
  native.hooks.start.push(game => {
    if (native.getJobLineage(game.classDef.id).includes("swordsman")) preloadFlamingWeaponFx(game, native);
  });
  return native.registerSkill("magnum", "Magnum Break", "sm_magnum",
    rank => rank === 1
      ? "Explosión de fuego a tu alrededor que repele enemigos."
      : "+20% daño y +12% área.",
    rank => new native.AuraSkill(rank, {
      halo: 16752704,
      cd: native.constant(4),
      dmg: native.relativeScale(28 * 1.3, 0.2),
      radius: native.relativeScale(115 * 1.25, 0.12),
      hit: () => ({ knock: 260 }),
      sound: "ef_magnumbreak",
      fx: (game, x, y) => (effects.explosion(game, x, y), null),
      cast: (game, radius) => {
        effects.ring(game, game.player, radius, 16752704);
        effects.burst(game, game.player, radius, 16752704);
        if (game.runItems.deityLevel("magnum")) {
          effects.ring(game, game.player, radius * 1.15, 16738848, 520);
          game.addBuff("flamingWeapon", 1, flamingWeaponConfig.duration, "magnum");
          preloadFlamingWeaponFx(game, native);
          showFlamingWeaponEnchant(game, { x: game.player.x, y: game.player.y, duration: flamingWeaponConfig.duration });
        }
      }
    }));
}
