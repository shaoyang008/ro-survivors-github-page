// Crusader rework: native integration.
import { registerBasicAttackSpeedBonus } from "../engine/basic-attack.js";
import { resetCrusaderState } from "./mechanics.js";
import {
  registerTrust,
  installTrustElementHook,
  trustDamageMult,
  trustHurt,
  trustOnHit,
  trustTick
} from "./skills/trust.js";
import { registerGrandCross } from "./skills/grand_cross.js";
import {
  registerAutoGuard,
  autoGuardDamageMult,
  autoGuardHurt
} from "./skills/auto_guard.js";
import { registerShieldCharge } from "./skills/shield_charge.js";
import { installCrusaderFx } from "./vfx-hooks.js";
import {
  registerSpearQuicken,
  installFlurryBasic,
  spearBasicLineCast,
  spearQuickenAttackSpeed,
  spearQuickenCast,
  spearQuickenHurt,
  spearQuickenTick
} from "./skills/spear_quicken.js";
import { registerHolyCross, holyCrossBrandHit } from "./skills/holy_cross.js";

const installed = new WeakSet();

export function installCrusaderHooks(native) {
  const hooks = native.hooks;
  if (installed.has(hooks)) return;
  installed.add(hooks);
  hooks.start.push(game => {
    resetCrusaderState(game);
    installTrustElementHook(game);
    installFlurryBasic(game, native);
  });
  hooks.tick.push(game => spearQuickenTick(game, native));
  hooks.tick.push(game => trustTick(game, native));
  hooks.cast.push(spearBasicLineCast);
  hooks.cast.push(spearQuickenCast);
  hooks.hurt.push(autoGuardHurt);
  hooks.hurt.push(spearQuickenHurt);
  hooks.hurt.push(trustHurt);
  hooks.damageMult.push(trustDamageMult);
  hooks.damageMult.push(autoGuardDamageMult);
  hooks.hit.push((game, enemy, dmg, hit) => {
    trustOnHit(game, enemy, dmg, hit, native);
    holyCrossBrandHit(game, enemy, dmg, hit);
  });
  registerBasicAttackSpeedBonus(spearQuickenAttackSpeed);
}

export function registerCrusader(native) {
  const coneEffect = native.skills.brandish_spear?.create?.().cfg?.cone?.fx;
  installCrusaderFx(native, coneEffect);
  registerTrust(native);
  registerGrandCross(native);
  registerAutoGuard(native);
  registerShieldCharge(native, coneEffect);
  registerSpearQuicken(native);
  registerHolyCross(native);
  installCrusaderHooks(native);
}

const appliedStats = new WeakSet();
export function applyCrusaderStats(game, stats) {
  if (appliedStats.has(stats)) return;
  appliedStats.add(stats);
}
