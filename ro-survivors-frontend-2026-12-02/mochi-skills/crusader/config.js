// 信任神祇「聖光武裝」 Sacred Armament。時間用秒，倍率 1 = 100%。
export const sacredArmamentConfig = Object.freeze({
  // 效果一：每輪優先瞄準不同目標，多出的箭集中射向最近的敵人。
  interval: 1.50,            // 固定齊射間隔（秒），不受傷害量或命中數影響
  arrowCount: 3,
  atkRatio: 1.50,            // 每箭基礎傷害 = ATK × atkRatio + MATK × matkRatio
  matkRatio: 1.50,
  range: 520,
  speed: 620,
  radius: 10,
  launchSpread: 18,          // 相鄰箭的起點間距

  // 效果二：聖屬性相剋倍率下限，保留更高的原生倍率。
  holyFloor: 1.25,

  // 沿用信任原有的神祇冷卻與持續時間加成
  hastePerRank: 0.12,
  durationBase: 0.25,
  durationPerRank: 0.25
});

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
  // Talent A: Demon Bane (破邪印記 -> 天罰閃擊)
  baneMaxStacks: 5,
  baneBonusPerStack: 0.04,
  baneBonusPerRank: 0.01,
  baneBossPerRank: 0.25,
  baneBossMult: 2,
  smiteDamage: 2.5, // 天罰閃擊基礎傷害 = (ATK + MATK) × 250%
  // Talent B: Divine Protection (再生型聖光護盾 + 常駐減傷)
  shieldCapRatio: 0.25,
  guardReduction: 0.08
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
  // Deity: Converging Light (聖光歸一 - 頭頂光球)
  // One burst per cast. The radius reaches the corners of the current cross.
  orbDamageRatio: 1.2,
  orbDamagePerRank: 0.2
});

// --- Shield Branch ---
export const autoGuardConfig = Object.freeze({
  cooldown: 28,
  duration: 18,
  blockChance: 0.20,
  blockStep: 0.02,         // 白卡，其他稀有度沿用引擎倍率
  blockCap: 0.60,
  blockReduction: 0.50,    // 成功格擋當下的減傷，獨立於常駐減傷
  reflectRatio: 1.50,      // ATK 倍率
  reflectPerVit: 0.01,     // 每點 VIT +1 個百分點
  reflectConeHalfAngle: degrees(22.5),
  lightReduction: 0.20,
  lightReductionStep: 0.04, // 霸體卡片未註冊時的後備值
  lightReductionPerVit: 0.001,
  lightReductionCap: 0.60,
  lightHealRatio: 0.01,
  lightHealStep: 0.005,
  lightHealPerVit: 0.0001,
  lightPhysBonusPerStack: 0.05,
  lightMaxStacks: 5,
  graceDuration: 5,
  graceBlockBonus: 0.15,
  graceMultiplier: 1.5     // 反傷、光之盾減傷與回血，減傷最後套用上限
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
  flurryHitGap: 0.50, // 首段立即出手，僅在末段趕不上下次普攻時縮短間隔（秒）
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
