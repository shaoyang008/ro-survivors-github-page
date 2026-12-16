import { doubleAttackMastery } from "./config.js";

export function doubleAttackMasteryBuff(game) {
  const buff = game.buffs.get("doubleAttackMastery");
  if (!buff) return false;
  if (buff.until <= game.time || game.state === "over" || game.player.dead || buff.stageId !== game.stageId || !game.stats.ext.doubleAttackMastery || !game.weapons.includes(buff.weapon)) {
    game.clearBuff("doubleAttackMastery");
    return false;
  }
  return true;
}

export const doubleAttackMasteryChance=doubleAttackMastery.doubleChance;
export function consumeDoubleAttackMastery(skill,game,native){ if(!native.isBasicAttack(skill)||skill.id!==game.basicAttack||!doubleAttackMasteryBuff(game))return false;game.spendBuff("doubleAttackMastery");if(game.buffValue("doubleAttackMastery")<=0)game.clearBuff("doubleAttackMastery");return true; }
