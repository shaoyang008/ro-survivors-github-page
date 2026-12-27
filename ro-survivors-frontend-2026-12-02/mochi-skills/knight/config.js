// Provisional Knight balance. Distances are world units, times are seconds,
// ratios are fractions of the named hit. Every value here is expected to be tuned.
const degrees = value => value * Math.PI / 180;

export const KNIGHT_JOB = "knight";
export const TWO_HAND_SWORD = "양손검";
export const ONE_HAND_SPEAR = "한손창";
export const TWO_HAND_SPEAR = "양손창";
export const SPEAR_WEAPONS = Object.freeze([ONE_HAND_SPEAR, TWO_HAND_SPEAR, "창"]);
export const SPEAR = SPEAR_WEAPONS;
export const KNIGHT_SKILL_IDS = Object.freeze([
  "riding", "brandish_spear", "pierce", "spear_boomerang", "two_hand_quicken", "bowling_bash"
]);

export const twoHandQuickenConfig = Object.freeze({
  cooldown: 24,
  duration: 12,
  attackSpeed: 0.3,
  attackSpeedPerLevel: 0.02,
  talentAttackSpeedPerRank: 0.03,
  guardPerRank: 0.02,
  // Riposte
  riposteInterval: 0.6,
  riposteReach: 1.5,
  // Blade Focus
  focusDamage: 0.6,
  focusMaxSlashes: 3,
  focusInterval: 0.08,
  // Rift Slash (deity)
  riftSwings: 5,
  riftLifetime: 6,
  riftDamage: 0.8,
  riftDamagePerRank: 0.15,
  // Native single-target melee has no geometric hitbox. Echo at the original impact point.
  riftPointRadius: 22
});

export const bowlingBashConfig = Object.freeze({
  cooldown: 6,
  damage: 60,
  damagePerLevel: 0.2,
  range: 150,
  halfAngle: degrees(60),
  launchDistance: 180,
  launchDuration: 0.4,
  collisionRadius: 30,
  collisionDamage: 0.6,
  collisionStun: 0.5,
  collisionKnock: 20,
  launchPerRank: 0.1,
  collisionPerRank: 0.1,
  // Battle Rhythm
  rhythmCooldownCut: 0.5,
  // Inertia Transfer
  transferRatio: 0.7,
  maxTransfers: 3,
  // Clash (deity)
  clashAxisWidth: 12,
  // Shockwave radius scales with the actual Bowling Bash reach, including area cards.
  clashShockRadiusMultiplier: 1.3,
  clashShockDamage: 0.5,
  clashShockDamagePerRank: 0.1
});

export const spearStabConfig = Object.freeze({
  cooldown: 4.5,
  damage: 44,
  damagePerLevel: 0.2,
  range: 190,
  halfWidth: 34,
  knock: 60,
  // Pierce
  multiThrusts: 3,
  multiCardThrusts: 2,
  multiDamage: 0.5,
  multiInterval: 0.12,
  // Extra windup gap between the last light thrust and the final heavy thrust (both damage & VFX).
  multiFinalDelay: 0.26,
  // Spear Sweep
  sweepDamage: 0.8,
  sweepRadius: 0.75,
  sweepDelay: 0.6,
  sweepKnock: 90,
  // Piercing Blast (deity)
  blastRadius: 70,
  blastTrailLength: 120,
  blastTrailHalfWidth: 40,
  blastDamage: 0.5,
  blastDamagePerRank: 0.1,
  multiBlastScale: 0.6,
  sweepBlastScale: 1.25
});

export const spearBoomerangConfig = Object.freeze({
  cooldown: 7,
  damage: 30,
  damagePerLevel: 0.2,
  speed: 560,
  flightTime: 1.15,
  radius: 22,
  // Cloud Piercer (kept for existing talent text compatibility)
  cloudDamagePerEnemy: 0.08,
  cloudDamageCap: 0.8,
  cloudSizePerEnemy: 0.06,
  cloudSizeCap: 0.6,
  // Distance-based scaling (Cloud Piercer rework)
  cloudDamagePerMaxDist: 1.0,
  cloudSizePerMaxDist: 1.4,
  // Battlefield Spear (deity) - fast line draw -> pause -> triangle burst
  markerLifetime: 20,
  lineHalfWidth: 45,
  lineDamage: 1.2,
  lineDamagePerRank: 0.2,
  triangleLineDrawDuration: 0.22,
  trianglePauseDuration: 0.75,
  triangleDamage: 1.5,
  triangleDamagePerRank: 0.25
});

export const ridingConfig = Object.freeze({
  cooldown: 30,
  duration: 15,
  damageReduction: 0.1,
  damageReductionCap: 0.5,
  movingGrace: 0.25,
  collisionRadius: 46,
  collisionDamage: 22,
  collisionDamagePerLevel: 0.2,
  collisionKnock: 110,
  retriggerInterval: 0.3,
  stuckInterval: 0.8,
  // Light Cavalry
  lightSpeedDamagePerRank: 0.25,
  lightSpeedDamageCap: 0.6,
  lightStackSpeedPerRank: 0.02,
  lightMaxStacks: 5,
  lightStackDuration: 4,
  lightKnockPerRank: -0.15,
  chargeMeters: 6,
  chargeDamage: 2.5,
  chargeLength: 220,
  chargeHalfWidth: 60,
  chargeKnock: 160,
  // Heavy Cavalry
  heavyReductionPerRank: 0.02,
  heavyArmorPerRank: 0.6,
  heavyDamagePerRank: 0.08,
  heavyArmorDamage: 0.005,
  heavyArmorDamageCap: 0.3,
  heavyKnockPerRank: 0.2,
  heavyStunChancePerRank: 0.15,
  heavyStun: 0.6,
  ironRadius: 110,
  ironDamage: 1.2,
  ironStun: 0.8,
  ironInterval: 0.6,
  // Wing Current (deity)
  wingInterval: 0.5,
  wingRange: 260,
  wingInnerOffset: 40,
  wingOuterOffset: 200,
  wingPull: 0.7
});

export const brandishSpearConfig = Object.freeze({
  cooldown: 8,
  damage: 46,
  damagePerLevel: 0.2,
  range: 165,
  halfAngle: degrees(65),
  slamHalfAngle: degrees(38),
  knock: 150,
  // Left and Right Sweep (twin right-angle triangles flanking the rider)
  dualDamage: 0.7,
  dualAngle: degrees(50),
  dualGap: 0.15,
  triangleInnerGap: 14,
  triangleRearRatio: 0.28,
  triangleFrontRatio: 1.12,
  triangleWidthRatio: 0.72,
  // Galloping Lance Dance
  danceDuration: 3,
  danceInterval: 0.5,
  danceMinInterval: 0.25,
  danceDamage: 0.45,
  danceKnock: 40,
  // Skirmish
  skirmishDuration: 3,
  skirmishDamage: 1,
  skirmishHitInterval: 1,
  skirmishTick: 0.1,
  skirmishKnock: 60,
  // Wing Riders (deity)
  wingOffset: 90,
  wingLateralOffset: 115,
  wingRearOffset: 58,
  wingDamage: 0.4,
  wingDamagePerRank: 0.1
});
