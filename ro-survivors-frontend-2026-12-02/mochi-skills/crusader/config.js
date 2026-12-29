// Provisional Crusader balance. Distances are world units, times are seconds,
// ratios are fractions of the named hit. Every value here is expected to be tuned.
const degrees = value => value * Math.PI / 180;

export const CRUSADER_JOB = "crusader";
export const ONE_HAND_SWORD = "검";
export const TWO_HAND_SWORD = "양손검";
export const ONE_HAND_SPEAR = "한손창";
export const TWO_HAND_SPEAR = "양손창";
export const SPEAR_WEAPONS = Object.freeze([ONE_HAND_SPEAR, TWO_HAND_SPEAR, "창"]);
export const SPEAR = SPEAR_WEAPONS;

export const CRUSADER_SKILL_IDS = Object.freeze([
  "trust", "grand_cross", "auto_guard", "shield_charge", "spear_quicken", "holy_cross"
]);

// --- Holy Branch ---
export const trustConfig = Object.freeze({
  cooldown: 30,
  duration: 20,
  holyDamageBonus: 0.1,
  holyDamagePerLevel: 0.02,
  // Talent A: Demon Bane (破邪印記 -> 天罰閃擊) - reserved
  baneMaxStacks: 5,
  baneBonusPerStack: 0.04,
  baneBossMult: 2,
  smiteDamage: 1.5,
  // Talent B: Divine Protection (再生型聖光護盾 + 常駐減傷) - reserved
  shieldCapRatio: 0.25,
  guardReduction: 0.08,
  // Deity: Sacred Manifestation (神聖顯化) - reserved
  manifestInterval: 1.5,
  manifestDamage: 1.0,
  manifestDamagePerRank: 0.2
});

export const grandCrossConfig = Object.freeze({
  cooldown: 9,
  castTime: 3.5,
  damage: 75, // Full base damage per strike.
  hitCount: 3,
  hitDelay: 0.50, // From cross appearance to full light and first damage, after native casting.
  hitInterval: 0.4,
  damagePerLevel: 0.2,
  range: 210,
  armHalfWidth: 42,
  diamondRadius: 72,
  // Talent A: Consecrated Ground (聖化之地)
  groundDuration: 4,
  groundTickInterval: 0.5,
  groundDamageRatio: 0.25,
  // Talent B: Golden Cross (黃金十字架)
  goldenHpCostRatio: 0.1,
  goldenDamageBonus: 0.5,
  // Deity: Converging Light (聖光歸一 - 頭頂光球) - reserved
  orbMaxCharge: 12,
  orbEliteWeight: 3,
  orbBossWeight: 6,
  orbRadius: 140,
  orbDamageRatio: 1.2,
  orbDamagePerRank: 0.2
});

// --- Shield Branch ---
export const autoGuardConfig = Object.freeze({
  cooldown: 28,
  duration: 18,
  blockChance: 0.25,
  blockChancePerLevel: 0.02,
  blockReduction: 0.5,
  // Talent A: Reflect Shield (反射盾) - reserved
  reflectRatio: 1.2,
  reflectConeRange: 165,
  reflectConeHalfAngle: degrees(50),
  // Talent B: Shield of Light (光之盾 - 需神祐之光才有物傷加成) - reserved
  lightHealRatio: 0.03,
  lightPhysBonusPerStack: 0.05,
  lightMaxStacks: 5,
  // Deity: Divine Grace (神祐之光) - reserved
  graceDuration: 5,
  graceBlockBonus: 0.15
});

export const shieldChargeConfig = Object.freeze({
  cooldown: 5.5,
  damage: 58,
  damagePerLevel: 0.2,
  range: 155,
  halfAngle: degrees(55),
  knock: 140,
  stunChance: 0.35,
  stunDuration: 0.8,
  // Talent A: Heavy Shield Impact (重盾衝擊)
  heavyBonusDamage: 0.35,
  heavyStunBonus: 0.4,
  heavyKnockMult: 1.35,
  // Talent B: Shield Boomerang (迴旋盾擊 - 沿途範圍傷害，最遠折返點吃 2 次傷害)
  boomerangSpeed: 540,
  boomerangRadius: 48,
  boomerangFlightTime: 0.9,
  // Deity: Sword & Shield Combo (劍盾合擊) - reserved
  comboSweepRadius: 170,
  comboBurstRadius: 140,
  comboBurstDamage: 1.1,
  comboBurstPerRank: 0.2
});

// --- Agility Spear Branch ---
// Shared top talent: Spear basic attacks become a piercing straight rectangle
export const spearBasicLineConfig = Object.freeze({
  lengthMult: 1.55,
  halfWidth: 42,
  damageMult: 1.0
});

export const spearQuickenConfig = Object.freeze({
  cooldown: 24,
  duration: 12,
  attackSpeed: 0.3,
  attackSpeedPerLevel: 0.02,
  // Talent A: Peerless Flurry (無雙亂舞：近揮基傷+、遠刺爆率+、滿目標舉槍 360° 旋轉)
  flurryBonusDamage: 0.25,
  flurrySweepRatio: 0.6,
  flurrySweepDmgBonus: 0.25,
  flurryThrustCritBonus: 0.2,
  flurryThrustLengthMult: 1.45,
  flurryThrustHalfWidth: 40,
  flurrySweepHalfAngle: 0.95,
  flurryFinisherTargets: 4,
  flurryFinisherDmgMult: 1.4,
  flurryFinisherKnock: 180,
  flurryHitGap: 0.16,
  // Talent B: Peco Guard (大嘴鳥守護：減傷＋定時/受擊振翅推開)
  pecoDamageReduction: 0.2,
  pecoWingRadius: 135,
  pecoWingCooldown: 1.5,
  pecoWingInterval: 3.5,
  pecoWingDamageMult: 1.1,
  pecoWingKnock: 160,
  // Deity: Cyclone Spear (旋風槍：槍身基礎旋風 / A 多發飛散 / B 貼身巨型羽翼風暴)
  cycloneEveryHits: 4,
  cycloneRadius: 95,
  cycloneDamageMult: 0.65,
  cycloneStormRadius: 175,
  cycloneStormDuration: 2.0,
  cycloneStormTick: 0.4,
  cycloneStormDmgMult: 0.55
});

export const holyCrossConfig = Object.freeze({
  cooldown: 3.5,
  damage: 1.0, // inherits basic attack damage
  damagePerLevel: 0.15,
  range: 155,
  hitCount: 2,
  hitInterval: 0.1,
  // Talent A: Five-Hit Cross (五連擊 / 米字終結)
  pentaHits: 5,
  pentaFinisherRadius: 95,
  pentaFinisherDamage: 1.6,
  // Talent B: Cross Projection (光之投影：延遲十字貫穿光刃)
  projectionLength: 220,
  projectionHalfWidth: 28,
  projectionDelay: 0.18,
  projectionDamageMult: 0.85,
  // Deity: Cross Brand (十字烙印：死亡或受聖傷連鎖引爆)
  brandDuration: 3.5,
  brandBlastRadius: 85,
  brandBlastHalfWidth: 26,
  brandDamageMult: 0.75
});
