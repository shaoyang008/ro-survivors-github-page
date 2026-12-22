import { CHUNIN_TALENT_BALANCE } from "../chunin-balance.js";
import { forEachNinjaStatus, trackNinjaStatus, untrackNinjaStatus } from "./active-status.js";
import { burnDamageNumberColor } from "../../engine/damage-numbers.js";

var NINJA_MARK_IDS = Object.freeze({
  burn: "ninja_burn_mark",
  conduction: "ninja_conduction_mark",
  frost: "ninja_frost_mark"
});
var ninjaMarkVisualConfig = Object.freeze({
  burn: Object.freeze({ color: 16738877, minIntensity: 0.35, maxIntensity: 0.95 }),
  burnDamageColor: burnDamageNumberColor,
  conduction: Object.freeze({ color: 8191823, intensity: 0.85 }),
  frost: Object.freeze({ color: 6740479, minIntensity: 0.35, maxIntensity: 0.95 }),
  maxStacks: 10
});
var ninjaMarkConfig = Object.freeze({
  burn: Object.freeze({
    maxStacks: 10,
    duration: 10,
    damageTakenPerStack: 0.15
  }),
  conduction: Object.freeze({
    duration: 6,
    damageTaken: 0.15
  }),
  frost: Object.freeze({
    maxStacks: 10,
    duration: 6,
    slowPerStack: 0.03,
    maxSlow: 0.3,
    bossSlowMultiplier: 0.5
  }),
  crimsonPetalScatter: Object.freeze({
    baseDpsRatio: 0.125,
    duration: 4,
    baseRadius: 150,
    rankDpsStep: 0.05,
    rankRadiusStep: 0.05,
    tickInterval: 0.5
  })
});
var crimsonPetalScatterDeathProcessed = /* @__PURE__ */ new WeakSet();
function activeSoul(game) {
  return !!game && typeof game.buffValue === "function" && game.buffValue("strInt") > 0;
}
var NINJA_MARKS_UNLOCK_TALENT = "ninjutsu_secret_art";
function unlockedNinjutsu(game, talentValue) {
  return typeof talentValue === "function" && talentValue(game, NINJA_MARKS_UNLOCK_TALENT) > 0;
}
function ninjaMarksEnabled(game, talentValue) {
  return activeSoul(game) && unlockedNinjutsu(game, talentValue);
}
function liveMark(mark, game) {
  return !!mark && mark.until > game.time;
}
function applyNinjaBurnMark(game, enemy, _sourceCoefficient, talentValue, unconditional = false) {
  if ((!unconditional && !ninjaMarksEnabled(game, talentValue)) || !enemy || enemy.dead || enemy.removed) return false;
  const now = game.time;
  const existing = enemy.ninjaBurnMark;
  const stacks = existing && existing.until > now ? Math.min(ninjaMarkConfig.burn.maxStacks, existing.stacks + 1) : 1;
  enemy.ninjaBurnMark = {
    stacks,
    until: now + ninjaMarkConfig.burn.duration
  };
  trackNinjaStatus(game, "marks", enemy);
  return true;
}
function queryNinjaBurnMark(game, enemy) {
  const mark = enemy?.ninjaBurnMark;
  if (mark && mark.until <= game.time) {
    delete enemy.ninjaBurnMark;
    return null;
  }
  return liveMark(mark, game) ? {
    stacks: mark.stacks,
    until: mark.until
  } : null;
}
function ninjaBurnDamageMultiplier(game, enemy) {
  const mark = queryNinjaBurnMark(game, enemy);
  return 1 + (mark?.stacks ?? 0) * ninjaMarkConfig.burn.damageTakenPerStack;
}
function consumeNinjaBurnMark(enemy) {
  const mark = enemy?.ninjaBurnMark ?? null;
  if (enemy) delete enemy.ninjaBurnMark;
  return mark;
}
function applyNinjaConductionMark(game, enemy, talentValue, unconditional = false, duration = ninjaMarkConfig.conduction.duration) {
  if ((!unconditional && !ninjaMarksEnabled(game, talentValue)) || !enemy || enemy.dead || enemy.removed) return false;
  // Native addMark increases all damage. Keep this mark on the existing Ninja timer only.
  if (!Number.isFinite(duration) || duration <= 0) throw new RangeError("Invalid Ninja Conduction duration");
  enemy.ninjaConductionMarkUntil = Math.max(enemy.ninjaConductionMarkUntil ?? 0, game.time + duration);
  trackNinjaStatus(game, "marks", enemy);
  return true;
}
function conductionDamageMultiplier(game, enemy, hit, skillTags) {
  if (!(enemy?.ninjaConductionMarkUntil > game.time) || enemy.dead || enemy.removed || typeof hit?.src !== "string") return 1;
  const tags = skillTags?.[hit.src];
  return Array.isArray(tags) && tags.includes("magic") ? 1 + ninjaMarkConfig.conduction.damageTaken : 1;
}
function applyNinjaFrostMark(game, enemy, talentValue, unconditional = false) {
  if ((!unconditional && !ninjaMarksEnabled(game, talentValue)) || !enemy || enemy.dead || enemy.removed) return false;
  const now = game.time;
  const existing = enemy.ninjaFrostMark;
  const stacks = existing && existing.until > now ? Math.min(ninjaMarkConfig.frost.maxStacks, existing.stacks + 1) : 1;
  enemy.ninjaFrostMark = {
    stacks,
    until: now + ninjaMarkConfig.frost.duration
  };
  trackNinjaStatus(game, "marks", enemy);
  return true;
}
function queryNinjaFrostMark(game, enemy) {
  const mark = enemy?.ninjaFrostMark;
  if (mark && mark.until <= game.time) {
    delete enemy.ninjaFrostMark;
    return null;
  }
  return liveMark(mark, game) ? { stacks: mark.stacks, until: mark.until } : null;
}
function refreshNinjaFrostMark(game, enemy, talentValue) {
  return applyNinjaFrostMark(game, enemy, talentValue);
}
function consumeNinjaFrostMark(enemy) {
  const mark = enemy?.ninjaFrostMark ?? null;
  if (enemy) delete enemy.ninjaFrostMark;
  return mark;
}
function blendMarkTint(normalTint, markColor, intensity) {
  const normal = Number.isFinite(normalTint) ? normalTint : 16777215;
  const r = normal >> 16 & 255;
  const g = normal >> 8 & 255;
  const b = normal & 255;
  const mr2 = markColor >> 16 & 255;
  const mg2 = markColor >> 8 & 255;
  const mb2 = markColor & 255;
  const mix = (value) => Math.max(0, Math.min(255, Math.round(value)));
  return mix(r + (mr2 - r) * intensity) << 16 | mix(g + (mg2 - g) * intensity) << 8 | mix(b + (mb2 - b) * intensity);
}
function ninjaMarkVisualTint(enemy, time) {
  if (!enemy) return null;
  const normalTint = enemy.def?.tint ?? 16777215;
  const frost = enemy.ninjaFrostMark;
  if (frost && frost.until > time) {
    const stacks = Math.max(1, Math.min(ninjaMarkVisualConfig.maxStacks, frost.stacks));
    const intensity = ninjaMarkVisualConfig.frost.minIntensity + (ninjaMarkVisualConfig.frost.maxIntensity - ninjaMarkVisualConfig.frost.minIntensity) * stacks / ninjaMarkVisualConfig.maxStacks;
    return blendMarkTint(normalTint, ninjaMarkVisualConfig.frost.color, intensity);
  }
  const crimsonPetalScatter = enemy.ninjaCrimsonPetalScatterBurn;
  if (crimsonPetalScatter && crimsonPetalScatter.until > time) {
    return blendMarkTint(
      normalTint,
      ninjaMarkVisualConfig.burn.color,
      ninjaMarkVisualConfig.burn.maxIntensity
    );
  }
  const burn = enemy.ninjaBurnMark;
  if (burn && burn.until > time) {
    const stacks = Math.max(1, Math.min(ninjaMarkVisualConfig.maxStacks, burn.stacks));
    const intensity = ninjaMarkVisualConfig.burn.minIntensity + (ninjaMarkVisualConfig.burn.maxIntensity - ninjaMarkVisualConfig.burn.minIntensity) * stacks / ninjaMarkVisualConfig.maxStacks;
    return blendMarkTint(normalTint, ninjaMarkVisualConfig.burn.color, intensity);
  }
  if (enemy.ninjaConductionMarkUntil > time) {
    return blendMarkTint(
      normalTint,
      ninjaMarkVisualConfig.conduction.color,
      ninjaMarkVisualConfig.conduction.intensity
    );
  }
  return null;
}
function ninjaFrostMovementMultiplier(game, enemy) {
  const mark = queryNinjaFrostMark(game, enemy);
  const resistance = enemy.def?.boss ? ninjaMarkConfig.frost.bossSlowMultiplier : 1;
  const frostReduction = mark ? Math.min(
    ninjaMarkConfig.frost.maxSlow,
    mark.stacks * ninjaMarkConfig.frost.slowPerStack * resistance
  ) : 0;
  const water = CHUNIN_TALENT_BALANCE.wateryEvasion;
  let waterReduction = enemy.ninjaWaterSlowUntil > game.time
    ? water.slowFraction + (game.stats.ext.ninja_chunin_water_slow ?? 0) : 0;
  if (waterReduction > 0 && game.stats.ext.ninja_chunin_deepwater_pressure && enemy.ninjaWaterPressure) {
    const pressureSlow = enemy.ninjaWaterPressure.stacks * water.pressureSlowPerStack *
      (enemy.def?.boss ? water.pressureBossSlowMultiplier : 1);
    waterReduction = Math.max(waterReduction, Math.min(water.pressureWaterSlowCap, waterReduction + pressureSlow));
  }
  return 1 - Math.max(frostReduction, waterReduction);
}
function advanceNinjaCrimsonPetalScatterBurn(game, enemy, delta, acceleration = 1) {
  const burn = enemy?.ninjaCrimsonPetalScatterBurn;
  if (!burn) return;
  const tickInterval = ninjaMarkConfig.crimsonPetalScatter.tickInterval;
  const tickEnd = Math.min(game.time, burn.until);
  const lastTickAt = Number.isFinite(burn.lastTickAt) ? burn.lastTickAt : game.time;
  const elapsed = Math.min(
    Math.max(0, delta),
    Math.max(0, tickEnd - lastTickAt)
  );
  const remaining = burn.remainingTime ?? Math.max(0, burn.until - lastTickAt);
  const settled = Math.min(remaining, elapsed * acceleration);
  burn.remainingTime = Math.max(0, remaining - settled);
  burn.tickAcc += settled;
  burn.acceleration = acceleration;
  burn.lastTickAt = tickEnd;
  while (burn.tickAcc + 1e-9 >= tickInterval) {
    burn.tickAcc = Math.max(0, burn.tickAcc - tickInterval);
    burn.tickActive = true;
    game.damageEnemy(
      enemy,
      burn.dpsPerSecond * tickInterval * ninjaBurnDamageMultiplier(game, enemy),
      {
        src: "flaming_petals",
        part: "Flaming Petals Burn",
        power: 1,
        final: true,
        numColor: ninjaMarkVisualConfig.burnDamageColor,
        mochiBurnDamage: true,
        ninjaCrimsonPetalScatterDot: true
      }
    );
    burn.tickActive = false;
    if (enemy.dead || enemy.removed) break;
  }
  if ((game.time >= burn.until || burn.remainingTime <= 1e-9) &&
      enemy.ninjaCrimsonPetalScatterBurn === burn) {
    delete enemy.ninjaCrimsonPetalScatterBurn;
  }
}
function applyNinjaCrimsonPetalScatterBurn(game, enemy, sourceCoefficient, deityRank, totalDamageRatio = 0.5) {
  if (!enemy || enemy.dead || enemy.removed || !Number.isFinite(sourceCoefficient) || sourceCoefficient <= 0 || !Number.isInteger(deityRank) || deityRank < 0) return false;
  if (!Number.isFinite(totalDamageRatio) || totalDamageRatio <= 0) throw new RangeError("Invalid Ninja burn damage ratio");
  const currentBurn = enemy.ninjaCrimsonPetalScatterBurn;
  if (currentBurn && enemy.hp > 0) {
    advanceNinjaCrimsonPetalScatterBurn(
      game,
      enemy,
      Math.max(0, game.time - (Number.isFinite(currentBurn.lastTickAt) ? currentBurn.lastTickAt : game.time)),
      currentBurn.acceleration ?? 1
    );
    if (enemy.dead || enemy.removed) return false;
  }
  const rankMultiplier = deityRank > 0
    ? 1 + ninjaMarkConfig.crimsonPetalScatter.rankDpsStep * (deityRank - 1)
    : 1;
  const radiusMultiplier = deityRank > 0
    ? 1 + ninjaMarkConfig.crimsonPetalScatter.rankRadiusStep * (deityRank - 1)
    : 1;
  const dpsPerSecond = sourceCoefficient * totalDamageRatio / ninjaMarkConfig.crimsonPetalScatter.duration * rankMultiplier;
  const radius = ninjaMarkConfig.crimsonPetalScatter.baseRadius * radiusMultiplier;
  const existing = enemy.ninjaCrimsonPetalScatterBurn;
  const refreshedDps = existing && existing.until > game.time ? Math.max(existing.dpsPerSecond, dpsPerSecond) : dpsPerSecond;
  enemy.ninjaCrimsonPetalScatterBurn = {
    dpsPerSecond: refreshedDps,
    radius: Math.max(existing && existing.until > game.time ? existing.radius : 0, radius),
    until: game.time + ninjaMarkConfig.crimsonPetalScatter.duration,
    remainingTime: ninjaMarkConfig.crimsonPetalScatter.duration,
    tickAcc: existing && existing.until > game.time ? existing.tickAcc : 0,
    lastTickAt: existing && existing.until > game.time
      ? existing.lastTickAt
      : game.time,
    spreadOnDeath: deityRank > 0 || !!(existing && existing.until > game.time && existing.spreadOnDeath)
  };
  trackNinjaStatus(game, "marks", enemy);
  return true;
}
function queryNinjaCrimsonPetalScatterBurn(game, enemy) {
  const burn = enemy?.ninjaCrimsonPetalScatterBurn;
  if (!burn || (burn.tickActive !== true &&
      (burn.until <= game.time || (burn.remainingTime <= 1e-9 &&
        burn.tickAcc + 1e-9 < ninjaMarkConfig.crimsonPetalScatter.tickInterval)))) {
    if (enemy) delete enemy.ninjaCrimsonPetalScatterBurn;
    return null;
  }
  return {
    dpsPerSecond: burn.dpsPerSecond,
    radius: burn.radius,
    until: burn.until,
    spreadOnDeath: burn.spreadOnDeath === true
  };
}
function remainingNinjaBurnDamage(game, enemy) {
  const burn = enemy?.ninjaCrimsonPetalScatterBurn;
  if (!burn || burn.until <= game.time || !(burn.dpsPerSecond > 0)) return 0;
  const remaining = burn.remainingTime ?? Math.max(0, burn.until - game.time);
  const lastTickAt = Number.isFinite(burn.lastTickAt) ? burn.lastTickAt : game.time;
  const available = Math.max(0, burn.until - lastTickAt) * (burn.acceleration ?? 1);
  const time = Math.min(remaining, available) + (burn.tickAcc ?? 0);
  const interval = ninjaMarkConfig.crimsonPetalScatter.tickInterval;
  const payableTime = Math.floor((time + 1e-9) / interval) * interval;
  return burn.dpsPerSecond * payableTime * ninjaBurnDamageMultiplier(game, enemy);
}
function consumeNinjaCrimsonPetalScatterBurn(enemy) {
  const burn = enemy?.ninjaCrimsonPetalScatterBurn ?? null;
  if (enemy) delete enemy.ninjaCrimsonPetalScatterBurn;
  return burn;
}
function spreadNinjaCrimsonPetalScatter(game, enemy, burn) {
  if (!burn) return;
  for (const target of game.enemiesInRadius(enemy.x, enemy.y, burn.radius * game.stats.areaMult)) {
    if (target === enemy || target.dead || target.removed) continue;
    queryNinjaCrimsonPetalScatterBurn(game, target);
    const existing = target.ninjaCrimsonPetalScatterBurn;
    target.ninjaCrimsonPetalScatterBurn = {
      dpsPerSecond: Math.max(
        existing && existing.until > game.time ? existing.dpsPerSecond : 0,
        burn.dpsPerSecond
      ),
      radius: Math.max(
        existing && existing.until > game.time ? existing.radius : 0,
        burn.radius
      ),
      until: game.time + ninjaMarkConfig.crimsonPetalScatter.duration,
      remainingTime: ninjaMarkConfig.crimsonPetalScatter.duration,
      tickAcc: existing && existing.until > game.time ? existing.tickAcc : 0,
      lastTickAt: existing && existing.until > game.time ? existing.lastTickAt : game.time,
      spreadOnDeath: true
    };
    trackNinjaStatus(game, "marks", target);
  }
}
function spreadNinjaBurnMark(game, enemy, sourceMark) {
  if (!sourceMark) return;
  const spreadStacks = Math.ceil(sourceMark.stacks / 2);
  if (spreadStacks <= 0) return;
  for (const target of game.enemiesInRadius(
    enemy.x,
    enemy.y,
    ninjaMarkConfig.crimsonPetalScatter.baseRadius * game.stats.areaMult
  )) {
    if (target === enemy || target.dead || target.removed) continue;
    const existing = target.ninjaBurnMark;
    target.ninjaBurnMark = {
      stacks: existing && existing.until > game.time ? Math.min(ninjaMarkConfig.burn.maxStacks, existing.stacks + spreadStacks) : spreadStacks,
      until: game.time + ninjaMarkConfig.burn.duration
    };
    trackNinjaStatus(game, "marks", target);
  }
}
function installNinjaMarkRuntimeHooks(hooks, helpers) {
  const { skillTags } = helpers;
  (hooks.damageMult ??= []).push((game, enemy, hit) => conductionDamageMultiplier(game, enemy, hit, skillTags));
  (hooks.enemyMovementModifiers ??= []).push(
    (game, enemy) => ninjaFrostMovementMultiplier(game, enemy)
  );
  hooks.tick.push((game, delta) => {
    forEachNinjaStatus(game, "marks", enemy => {
      if (enemy.dead || enemy.removed) {
        if (enemy.ninjaConductionMarkUntil) enemy.ninjaConductionMarkUntil = 0;
        delete enemy.ninjaBurnMark;
        delete enemy.ninjaFrostMark;
        delete enemy.ninjaWaterSlowUntil;
        delete enemy.ninjaCrimsonPetalScatterBurn;
        untrackNinjaStatus(game, "marks", enemy);
        return;
      }
      const burn = enemy.ninjaCrimsonPetalScatterBurn;
      if (burn) {
        const acceleration = helpers.burnAcceleration?.(game, enemy) ?? 1;
        if (!Number.isFinite(acceleration) || acceleration < 1) throw new RangeError("Invalid Ninja burn acceleration");
        advanceNinjaCrimsonPetalScatterBurn(game, enemy, delta, acceleration);
      }
      if (enemy.ninjaBurnMark) {
        if (enemy.ninjaBurnMark.until <= game.time) delete enemy.ninjaBurnMark;
      }
      if (enemy.ninjaFrostMark && enemy.ninjaFrostMark.until <= game.time) {
        delete enemy.ninjaFrostMark;
      }
      if (enemy.ninjaConductionMarkUntil && enemy.ninjaConductionMarkUntil <= game.time) {
        enemy.ninjaConductionMarkUntil = 0;
      }
      if (!enemy.ninjaBurnMark && !enemy.ninjaFrostMark && !enemy.ninjaConductionMarkUntil &&
          !(enemy.ninjaWaterSlowUntil > game.time) &&
          !enemy.ninjaCrimsonPetalScatterBurn) untrackNinjaStatus(game, "marks", enemy);
    });
  });
  hooks.kill.push((_game, enemy) => {
    if (!crimsonPetalScatterDeathProcessed.has(enemy)) {
      crimsonPetalScatterDeathProcessed.add(enemy);
      const crimsonPetalScatter = queryNinjaCrimsonPetalScatterBurn(_game, enemy);
      if (crimsonPetalScatter?.spreadOnDeath && _game.runItems.deityLevel("flaming_petals") > 0) {
        spreadNinjaCrimsonPetalScatter(_game, enemy, crimsonPetalScatter);
      }
      const burnMark = queryNinjaBurnMark(_game, enemy);
      if (burnMark && _game.runItems.deityLevel("flaming_petals") > 0 && ninjaMarksEnabled(_game, helpers.talentValue)) {
        const sourceMark = enemy.ninjaBurnMark;
        spreadNinjaBurnMark(_game, enemy, sourceMark);
      }
    }
    consumeNinjaBurnMark(enemy);
    consumeNinjaFrostMark(enemy);
    enemy.ninjaConductionMarkUntil = 0;
    consumeNinjaCrimsonPetalScatterBurn(enemy);
    if (enemy.ninjaWaterSlowUntil) trackNinjaStatus(_game, "marks", enemy);
    else untrackNinjaStatus(_game, "marks", enemy);
  });
}

export {
  ninjaMarkConfig, applyNinjaBurnMark, queryNinjaBurnMark, applyNinjaCrimsonPetalScatterBurn, remainingNinjaBurnDamage,
  applyNinjaFrostMark, queryNinjaFrostMark, applyNinjaConductionMark, ninjaMarkVisualTint,
  installNinjaMarkRuntimeHooks
};
