import { recoveryDeityConfig as config } from "./config.js";
import { showRecoverableHpLayer, showRecoverableHpFeedback } from "../vfx-hooks.js";

const states = new WeakMap();

function activeRecovery(game) {
  const buff = game.buffs.get("regen");
  return buff?.skill === "hp_recovery" && buff.until > game.time ? buff : null;
}

function updateLayer(game, state) {
  const max = game.stats.maxHp * config.maxCapPct;
  game.recoverableHp = { amount: state.amount, max, expiresAt: state.expiresAt };
  showRecoverableHpLayer(game, { amount: state.amount, maxAmount: max, expiresAt: state.expiresAt });
}

function currentState(game) {
  const state = states.get(game);
  if (state && game.time >= state.expiresAt) {
    state.amount = 0;
  }
  return state;
}

export function recoveryMultiplier(ratio) {
  return 1 + Math.max(0, Math.min(1, (0.8 - ratio) / 0.6));
}

export function updateRecovery(game) {
  const buff = activeRecovery(game);
  if (!buff) {
    if (states.has(game)) {
      states.delete(game);
      game.recoverableHp = null;
      showRecoverableHpLayer(game, { amount: 0, maxAmount: game.stats.maxHp * config.maxCapPct, expiresAt: game.time });
    }
    return;
  }
  if (buff.mochiRecoveryBase !== undefined) {
    const multiplier = game.stats.ext.survivalInstinct
      ? recoveryMultiplier(game.hp / game.stats.maxHp)
      : 1;
    buff.value = buff.mochiRecoveryBase * multiplier;
  }
  const state = currentState(game);
  if (state) updateLayer(game, state);
}

export function recordRecoveryDamage(game, damage, enemy) {
  if (!enemy || damage <= 0 || !activeRecovery(game) || !game.runItems.deityLevel("hp_recovery")) return;
  const state = currentState(game) ?? { amount: 0, expiresAt: 0, lastHitAt: -Infinity };
  state.amount = Math.min(game.stats.maxHp * config.maxCapPct, state.amount + damage * config.recoverableDamageRatio);
  state.expiresAt = game.time + config.expireSeconds;
  states.set(game, state);
  updateLayer(game, state);
}

export function recoverOnHit(game, enemy, damage, hit) {
  if (damage <= 0 || !hit?.src || hit.part || !activeRecovery(game) || !game.runItems.deityLevel("hp_recovery")) return;
  const state = currentState(game);
  if (!state || state.amount <= 0 || game.time < state.lastHitAt + config.minTriggerInterval) return;
  const recovered = Math.min(state.amount, Math.max(0, game.stats.maxHp - game.hp), damage * config.attackRecoverRatio);
  if (recovered <= 0) return;
  state.lastHitAt = game.time;
  state.amount -= recovered;
  game.healPlayer(recovered);
  updateLayer(game, state);
  showRecoverableHpFeedback(game, { x: game.player.x, y: game.player.y, recovered, duration: 0.30 });
}
