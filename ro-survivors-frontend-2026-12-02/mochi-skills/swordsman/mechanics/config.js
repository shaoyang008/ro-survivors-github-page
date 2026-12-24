export const swordMasteryConfig = Object.freeze({
  cooldown: 4,
  hitCount: 2,
  maxTalentHits: 2,
  maxCardHits: 2,
  hitInterval: 0.15,
  damagePerHit: 1,
  rampPerHit: 0.15,
  finisherDamage: 3.5,
  swordWaveDamagePerRemainingHit: 0.75,
  swordWaveRadius: 120,
  swordWaveSpeed: 520,
  swordWaveLife: 0.9
});

export const autoBerserkConfig = Object.freeze({
  duration: 8,
  cooldown: 20,
  selfDamagePerSecondPct: 0.02,
  stopHpPct: 0.10,
  physicalDamage: 0.25,
  lowHpPhysicalMaxMultiplier: 2,
  bloodFissureTriggerDistance: 2,
  bloodFissureRadius: 1.5,
  bloodFissureRadiusPerRank: 0.25,
  bloodFissureDamage: 0.9,
  bloodFissureDamagePerRank: 0.3,
  bloodFissureKnockback: 35
});

// Provisional values.
export const bashMomentumConfig = Object.freeze({
  maxStacks: 8,
  damagePerStack: 0.15
});

// Ratios of the Bash hit that triggered the launch. Provisional values.
export const bashCrashConfig = Object.freeze({
  airTime: 0.45,
  liftHeight: 70,
  landingDamage: 1,
  landingDamagePerRank: 0.25,
  splashDamage: 0.5,
  splashDamagePerRank: 0.1,
  splashRadius: 90,
  splashKnock: 30
});

export const magnumInfernoConfig = Object.freeze({
  directDamageMultiplier: 0.25,
  burnDuration: 5,
  burnDamageRatio: 2.5,
  areaMultiplier: 1.5
});

export const flamingWeaponConfig = Object.freeze({
  duration: 5,
  instantFireDamageRatio: 0.45,
  visualDamageRatio: 0.45
});

export const recoveryDeityConfig = Object.freeze({
  recoverableDamageRatio: 0.50,
  attackRecoverRatio: 0.25,
  hpBarColor: 0x70d1ff,
  maxCapPct: 0.35,
  expireSeconds: 8,
  minTriggerInterval: 0.20
});
