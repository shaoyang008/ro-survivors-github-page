import { autoBerserkConfig as config } from "../mechanics/config.js";
import { recoveryMultiplier } from "../mechanics/recovery.js";
import { preloadAutoBerserkFx, showAutoBerserkStatus, showBloodFissure } from "../vfx-hooks.js";

const id = "auto_berserk";
const key = "autoBerserk";

export function registerAutoBerserk(native) {
  native.hooks.start.push(game => {
    if (native.getJobLineage(game.classDef.id).includes("swordsman")) preloadAutoBerserkFx(game, native);
  });
  native.referenceCooldowns[id] = config.cooldown;
  native.targeting[id] = "buff";
  native.skillTags[id] = ["buff"];
  native.skillUpgrades[id] = [];
  native.deityEffects[id] = [{
    text: () => "Blood Fissure: moving during Auto Berserk releases physical shockwaves.",
    mod() {}
  }];
  native.registerSkill(id, "Auto Berserk", "sm_autoberserk",
    () => "Gain +25% physical damage and +20% attack speed for 8 s. Costs 2% Max HP per second.",
    skillId => new native.BuffSkill(skillId, native.constant(config.cooldown), (game, _level, skill) => {
      if (game.hp <= game.stats.maxHp * config.stopHpPct || game.buffValue(key)) return false;
      const duration = config.duration * skill.dur(game) + (game.stats.ext.autoBerserkDuration ?? 0);
      game.player.cast();
      native.sound.play("ef_endure", 0.4);
      game.addBuff(key, 1, duration, skill.id);
      Object.assign(game.buffs.get(key), { nextCost: game.time + 1, distance: 0 });
      preloadAutoBerserkFx(game, native);
      showAutoBerserkStatus(game, {
        x: game.player.x, y: game.player.y, duration, hpRatio: game.hp / game.stats.maxHp
      });
      return true;
    }));
}

function multiplier(game) {
  if (!game.buffValue(key) || game.hp <= game.stats.maxHp * config.stopHpPct) return 0;
  return game.stats.ext.adversity ? recoveryMultiplier(game.hp / game.stats.maxHp) : 1;
}

export function basicAttackSpeed(game) {
  return 1 + (game.stats.ext.basicAttackSpeed ?? 0) + config.attackSpeed * multiplier(game);
}

export function berserkDamage(game) {
  return (config.physicalDamage + (game.stats.ext.autoBerserkDamage ?? 0)) * multiplier(game);
}

export function updateBerserk(game) {
  const buff = game.buffs.get(key);
  if (!buff) return;
  const floor = game.stats.maxHp * config.stopHpPct;
  // Charge through the expiry instant, even if a frame spans multiple whole seconds.
  while (game.hp > floor && buff.nextCost <= Math.min(game.time + 1e-9, buff.until)) {
    game.hp = Math.max(floor, game.hp - game.stats.maxHp * config.selfDamagePerSecondPct);
    buff.nextCost++;
  }
  if (game.hp <= floor || game.time + 1e-9 >= buff.until) game.clearBuff(key);
  else showAutoBerserkStatus(game, {
    x: game.player.x, y: game.player.y, duration: buff.until - game.time,
    hpRatio: game.hp / game.stats.maxHp
  });
}

export function moveBerserk(game, fromX, fromY, unitsPerMeter) {
  const buff = game.buffs.get(key);
  if (!buff || !multiplier(game)) return;
  const rank = game.runItems.deityLevel(id);
  if (!rank) return;
  const dx = game.player.x - fromX, dy = game.player.y - fromY;
  const length = Math.hypot(dx, dy);
  if (!length) return;
  const threshold = config.bloodFissureTriggerDistance * unitsPerMeter;
  const radius = (config.bloodFissureRadius + (rank - 1) * config.bloodFissureRadiusPerRank) * unitsPerMeter;
  buff.distance += length;
  while (buff.distance + 1e-9 >= threshold) {
    buff.distance = Math.max(0, buff.distance - threshold);
    const x = game.player.x - dx * buff.distance / length;
    const y = game.player.y - dy * buff.distance / length;
    const damage = game.stats.atk * (config.bloodFissureDamage + (rank - 1) * config.bloodFissureDamagePerRank);
    showBloodFissure(game, { x, y, radius, rank });
    for (const enemy of game.enemiesInRadius(x, y, radius)) {
      game.damageEnemy(enemy, damage, {
        src: id, part: "Blood Fissure", elementOverride: "neutral",
        fromX: x, fromY: y, knock: config.bloodFissureKnockback
      });
    }
  }
}
