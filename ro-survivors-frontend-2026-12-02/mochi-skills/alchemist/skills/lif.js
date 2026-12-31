// Reuse shared Potion Pitcher targeting/receipt delivery for emergency only.
import {partyPotionTarget, applyPartyPotion, nearbyMates} from "../../../standalone-party-healing.js";

import {lifHealMultiplier} from "../mechanics/deities.js";
import {lifDamagePulse,lifRegenerationFX,lifEmergencyFX} from "../lif-fx.js";

// Heal uses the native linear healing curve, not the tier-3 quadratic
// damage multiplier. Attribute input matches the native hybrid damage family.
const healingRate = (game, weapon) => weapon.eff("heal") * (1 + (game.stats.atkRanged + game.stats.matk) / 150) * (1 + (game.stats.ext?.mochiHomunHealing ?? 0)) * lifHealMultiplier(game);

// Native Heal's base damage/radius (12.6 / 140), without Grace or knockback.
function healingPulse(game, weapon, engine, points) {
  const radius = 140 * game.stats.areaMult * (1 + weapon.mod(game).area);
  const hit = new Set();
  for (const point of points) {
    if (!point) continue;
    lifDamagePulse(game,engine,point,radius);
    for (const enemy of game.enemiesInRadius(point.x, point.y, radius)) {
      if (enemy.dead || enemy.removed || hit.has(enemy)) continue;
      hit.add(enemy);
      game.damageEnemy(enemy, engine.skillDamage(game, weapon, 12.6),
        engine.skillHit(game, weapon, {fromX:point.x,fromY:point.y}));
    }
  }
}
export const lif = {
  id: "homun_lif", name: "Lif", zhName: "麗扶",
  description: "Grants regeneration to the owner and nearby allies. Cards improve healing per second, duration or frequency. Also deals a small amount of damage around recipients.",
  zhDescription: "為範圍內的主人與隊友施加持續回血。可提升每秒治療量、持續時間與施放頻率，並對治療目標周圍造成小範圍傷害。",
  type: "buff", cd: 9, tags: ["buff"], cards: ["cd", "duration"],
  effects: engine => engine.skillUpgrades.aqua_benedicta.filter(effect => effect.key === "heal").map(effect => ({...effect, base: 8})),
  evolution: {
    cd: 60, fixedCooldown: true,
    text: "Evolution: emergency heal for the most injured nearby party member below 50% HP. Fixed 60 s cooldown, unaffected by haste or resonance.",
    zhText: "進化：隊伍成員生命低於 50% 時，緊急治療範圍內生命比例最低者。固定60秒冷卻，不受任何冷卻加速與生命共鳴影響。",
    act({game, pet, weapon, engine, evolutionRank}) {
      const target = partyPotionTarget(game, .5);
      if (!target || target.hp >= target.maxHp * .5) return false;
      const rate = healingRate(game, weapon);
      applyPartyPotion(game, target, rate * 4.5, 0, weapon.id);
      const point = target.self ? game.player : (game.guildWar ?? game.coop)?.mates.get(target.mid)?.avatar;
      healingPulse(game, weapon, engine, [point]);
      pet.attack(point); engine.sound.play("heal", .65, 3);
      if(point)lifEmergencyFX(game,engine,point);
      return true;
    }
  },
  act({game, pet, weapon, engine}) {
    const rate = healingRate(game, weapon);
    const duration = 5 * (1 + weapon.mod(game).duration);
    const points = [];
    if (!game.player.dead && Math.hypot(game.player.x - pet.x, game.player.y - pet.y) <= 280) {
      points.push(game.player);
      game.addBuff("regen", rate, duration, weapon.id);
    }
    for (const [,mate] of nearbyMates(game,520)) {
      if (Math.hypot(mate.avatar.x-pet.x,mate.avatar.y-pet.y)<=280) points.push(mate.avatar);
    }
    // Native Blessing-style buff delivery: local addBuff, one area packet.
    for(const point of points)lifRegenerationFX(game,engine,point);
    healingPulse(game, weapon, engine, points);
    game.shareParty({src: weapon.id, area: [pet.x, pet.y, 280], buffs: [["regen", rate, duration]]});
    pet.attack(); engine.sound.play("heal", .5, 3);
    return true;
  }
};
