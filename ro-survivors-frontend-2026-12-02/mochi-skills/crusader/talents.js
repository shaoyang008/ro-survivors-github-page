import {
  CRUSADER_JOB, CRUSADER_SKILL_IDS, SPEAR_WEAPONS,
  trustConfig as trust, grandCrossConfig as gc,
  autoGuardConfig as guard, shieldChargeConfig as shield,
  spearQuickenConfig as quicken, holyCrossConfig as hc
} from "./config.js";
import { crusaderKey, crusaderMessage } from "./i18n.js";

// Full Crusader second-job talent tree (3 branches, 6 base skills, 12 paths).
// Layout per branch (matching Knight's 5-column second-job grid):
//   col 0-1: the two final-talent paths of skill 1 (rows 1, 3, 6, final 9)
//   col 2:   shared talents (rows 0, 1, 2, 4, 5, 7, 8)
//   col 3-4: the two final-talent paths of skill 2 (rows 4, 6, 7, final 9)
export const createTalentTree = native => {
  const percent = value => Math.round(value * 1000) / 10;
  const text = (key, values) => crusaderMessage(native.settings.lang, key, values);
  const skillName = id => native.skills[id].name;
  const at = (row, col, key, spec, prerequisite, prerequisite2) =>
    native.talentPosition(row, col, key, { ...spec, name: crusaderKey("talent", key) }, prerequisite, prerequisite2);
  const learn = (row, col, key, skill) => native.talentPosition(row, col, key, {
    name: crusaderKey("skill", skill), icon: native.skills[skill].icon, maxRank: 1, learn: skill,
    desc: () => `${native.translate("Aprendes la skill {skill}", { skill: skillName(skill) })}: ${native.skills[skill].desc(1)}`
  });
  const icon = (spec, id) => native.withIcon(spec, id);
  const stat = (id, value, maxRank = 5) => native.standardTalent("", id, value, maxRank);
  const extra = (id, maxRank, field, perRank, describe) => ({
    name: "", icon: id, maxRank,
    stat: (stats, rank) => { stats.ext[field] = (stats.ext[field] ?? 0) + perRank * rank; },
    desc: rank => describe(Math.max(1, rank))
  });
  const hit = (id, skill, maxRank, modifier, describe) =>
    icon(native.hitModifierTalent("", skill, modifier, rank => describe(Math.max(1, rank)), maxRank), id);
  const mod = (id, skill, maxRank, per, describe) =>
    native.skillModifierTalent("", id, skill, per, rank => describe(Math.max(1, rank)), maxRank);
  const damage = (id, skill) => icon(native.skillDamageTalent("", skill, 0.06, 3), id);
  const haste = (id, skill) => icon(native.cooldownTalent("", skill, 0.06, 3), id);
  const area = (id, skill) => icon(native.rangeTalent("", skill, 0.08, 3), id);
  const onPath = (skill, route, spec) => ({
    ...spec, icon: native.skills[skill].icon, path: `${skill}.${route}`
  });
  const final = (skill, route, id, field, describe) => ({
    ...onPath(skill, route, extra(id, 1, field, 1, describe)),
    isUltimate: true, exclusiveGroup: `crusader-${skill}`, ultimatePointRequirement: 45
  });
  const pathNames = ids => Object.fromEntries(ids.map(id =>
    [id, { name: crusaderKey("path", id), desc: crusaderKey("pathDesc", id) }]));
  const branch = (index, id, pathIds, talents) => ({
    name: crusaderKey("branch", index), icon: id, desc: crusaderKey("branchDesc", index),
    paths: pathNames(pathIds), talents
  });

  const tree = [
    // =========================================================================
    // Branch 0: Holy (Trust + Grand Cross)
    // =========================================================================
    branch(0, "cr_grandcross", ["trust.demon_bane", "trust.divine_protection", "grand_cross.consecrated_ground", "grand_cross.golden_cross"], [
      learn(0, 0, "learn_trust", "trust"),
      learn(3, 3, "learn_grand_cross", "grand_cross"),
      at(0, 2, "holy_power", stat("cr_trust", native.damageStat(0.025))),
      at(1, 2, "holy_vitality", stat("lg_piety", native.percentMaxHpStat(0.02))),
      at(2, 2, "holy_haste", stat("cd_mediale_votum", native.hasteStat(0.02))),
      at(4, 2, "holy_area", stat("lg_rayofgenesis", native.areaStat(0.03))),
      at(5, 2, "holy_judgment", stat("hn_mega_sonic_blow", native.bossEliteDamageStat(0.03))),
      at(7, 2, "holy_ward", stat("cr_providence", native.damageReductionStat(0.015))),

      // Trust Path A: Demon Bane
      at(1, 0, "bane_dmg", onPath("trust", "demon_bane", damage("cr_trust", "trust")), "learn_trust"),
      at(3, 0, "bane_stacks", onPath("trust", "demon_bane", extra("al_demonbane", 3, "crusaderBaneStacks", 1,
        rank => text("talent.bane_stacks", { n: percent(trust.baneBonusPerRank * rank) }))), "bane_dmg"),
      at(6, 0, "bane_boss", onPath("trust", "demon_bane", extra("lg_banishingpoint", 3, "crusaderBaneBoss", trust.baneBossPerRank,
        rank => text("talent.bane_boss", { n: percent(trust.baneBossPerRank * rank) }))), "bane_stacks"),
      at(9, 0, "demon_bane", final("trust", "demon_bane", "al_demonbane", "crusaderDemonBane",
        () => text("talent.demon_bane", { max: trust.baneMaxStacks, n: percent(trust.baneBonusPerStack), b: trust.baneBossMult, p: percent(trust.smiteDamage) })), "bane_boss"),

      // Trust Path B: Divine Protection
      at(1, 1, "protect_dur", onPath("trust", "divine_protection", mod("cr_trust", "trust", 3, { duration: 0.08 },
        rank => text("mod.duration", { skill: skillName("trust"), n: 8 * rank }))), "learn_trust"),
      at(3, 1, "protect_haste", onPath("trust", "divine_protection", haste("cr_devotion", "trust")), "protect_dur"),
      at(6, 1, "protect_guard", onPath("trust", "divine_protection", extra("al_dp", 3, "crusaderProtectGuard",
        0.02, rank => text("talent.protect_guard", { n: 2 * rank }))), "protect_haste"),
      at(9, 1, "divine_protection", final("trust", "divine_protection", "al_dp", "crusaderDivineProtection",
        () => text("talent.divine_protection", { s: percent(trust.shieldCapRatio), r: percent(trust.guardReduction) })), "protect_guard"),

      // Grand Cross Path A: Consecrated Ground
      at(4, 3, "gc_area", onPath("grand_cross", "consecrated_ground", area("cr_grandcross", "grand_cross")), "learn_grand_cross"),
      at(6, 3, "gc_duration", onPath("grand_cross", "consecrated_ground", mod("cr_grandcross", "grand_cross", 3, { duration: 0.1 },
        rank => text("mod.duration", { skill: skillName("grand_cross"), n: 10 * rank }))), "gc_area"),
      at(7, 3, "gc_tick_dmg", onPath("grand_cross", "consecrated_ground", damage("lg_rayofgenesis", "grand_cross")), "gc_duration"),
      at(9, 3, "consecrated_ground", final("grand_cross", "consecrated_ground", "cr_grandcross", "crusaderConsecratedGround",
        () => text("talent.consecrated_ground", { d: gc.groundDuration, p: percent(gc.groundDamageRatio) })), "gc_tick_dmg"),

      // Grand Cross Path B: Golden Cross
      at(4, 4, "gc_power", onPath("grand_cross", "golden_cross", damage("cr_grandcross", "grand_cross")), "learn_grand_cross"),
      at(6, 4, "gc_crit", onPath("grand_cross", "golden_cross", hit("gd_hawkeyes", "grand_cross", 3,
        rank => ({ critBonus: 0.04 * rank }), rank => text("hit.crit", { skill: skillName("grand_cross"), n: 4 * rank }))), "gc_power"),
      at(7, 4, "gc_crit_dmg", onPath("grand_cross", "golden_cross", hit("gd_kafracontract", "grand_cross", 3,
        rank => ({ critDmg: 0.1 * rank }), rank => text("hit.critDamage", { skill: skillName("grand_cross"), n: 10 * rank }))), "gc_crit"),
      at(9, 4, "golden_cross", final("grand_cross", "golden_cross", "ig_imperial_pressure", "crusaderGoldenCross",
        () => text("talent.golden_cross", { c: percent(gc.goldenHpCostRatio), p: percent(gc.goldenDamageBonus) })), "gc_crit_dmg")
    ]),

    // =========================================================================
    // Branch 1: Shield (Auto Guard + Shield Charge)
    // =========================================================================
    branch(1, "cr_autoguard", ["auto_guard.reflect_shield", "auto_guard.shield_of_light", "shield_charge.heavy_shield", "shield_charge.shield_boomerang"], [
      learn(0, 0, "learn_auto_guard", "auto_guard"),
      learn(3, 3, "learn_shield_charge", "shield_charge"),
      at(0, 2, "shield_armor", stat("cr_autoguard", native.armorStat(0.5))),
      at(1, 2, "shield_hp", stat("lg_piety", native.percentMaxHpStat(0.025))),
      at(2, 2, "shield_dr", stat("rk_millenniumshield", native.damageReductionStat(0.015))),
      at(4, 2, "shield_stun", stat("lg_prestige", native.stunChanceStat(0.03))),
      at(5, 2, "shield_haste", stat("dk_vigor", native.hasteStat(0.02))),
      at(7, 2, "shield_phys", extra("kn_spearmastery", 5, "swordsmanPhysicalSkillDamage", 0.03,
        rank => text("physicalSkillDamage", { n: 3 * rank }))),

      // Auto Guard Path A: Reflect Shield
      at(1, 0, "reflect_chance", onPath("auto_guard", "reflect_shield", extra("cr_autoguard", 3, "crusaderGuardChance",
        0.03, rank => text("talent.guard_chance", { n: 3 * rank }))), "learn_auto_guard"),
      at(3, 0, "reflect_power", onPath("auto_guard", "reflect_shield", extra("cr_reflectshield", 3, "crusaderReflectPower",
        0.2, rank => text("talent.reflect_power", { n: 20 * rank }))), "reflect_chance"),
      at(6, 0, "reflect_area", onPath("auto_guard", "reflect_shield", area("lg_reflectdamage", "auto_guard")), "reflect_power"),
      at(9, 0, "reflect_shield", final("auto_guard", "reflect_shield", "cr_reflectshield", "crusaderReflectShield",
        () => text("talent.reflect_shield", { p: percent(guard.reflectRatio) })), "reflect_area"),

      // Auto Guard Path B: Shield of Light
      at(1, 1, "light_dur", onPath("auto_guard", "shield_of_light", mod("cr_autoguard", "auto_guard", 3, { duration: 0.08 },
        rank => text("mod.duration", { skill: skillName("auto_guard"), n: 8 * rank }))), "learn_auto_guard"),
      at(3, 1, "light_heal", onPath("auto_guard", "shield_of_light", extra("cr_defender", 3, "crusaderLightHeal",
        0.01, rank => text("talent.light_heal", { n: rank }))), "light_dur"),
      at(6, 1, "light_guard", onPath("auto_guard", "shield_of_light", extra("ig_guard_stance", 3, "crusaderLightGuard",
        0.02, rank => text("talent.light_guard", { n: 2 * rank }))), "light_heal"),
      at(9, 1, "shield_of_light", final("auto_guard", "shield_of_light", "cr_defender", "crusaderShieldOfLight",
        () => text("talent.shield_of_light", { h: percent(guard.lightHealRatio), p: percent(guard.lightPhysBonusPerStack), max: guard.lightMaxStacks })), "light_guard"),

      // Shield Charge Path A: Heavy Shield Impact
      at(4, 3, "heavy_dmg", onPath("shield_charge", "heavy_shield", damage("cr_shieldcharge", "shield_charge")), "learn_shield_charge"),
      at(6, 3, "heavy_stun", onPath("shield_charge", "heavy_shield", hit("lg_trample", "shield_charge", 3,
        native.stunHitModifier(0.08), rank => text("hit.stun", { skill: skillName("shield_charge"), n: 8 * rank }))), "heavy_dmg"),
      at(7, 3, "heavy_mark", onPath("shield_charge", "heavy_shield", hit("rk_crushstrike", "shield_charge", 3,
        rank => ({ mark: 0.04 * rank, markTime: 4 }), rank => text("hit.mark", { skill: skillName("shield_charge"), n: 4 * rank }))), "heavy_stun"),
      at(9, 3, "heavy_shield", final("shield_charge", "heavy_shield", "lg_earthdrive", "crusaderHeavyShield",
        () => text("talent.heavy_shield", { p: percent(shield.heavyBonusDamage), c: percent(shield.heavyStunBonus) })), "heavy_mark"),

      // Shield Charge Path B: Shield Boomerang (inherits Shield Charge CC)
      at(4, 4, "boom_area", onPath("shield_charge", "shield_boomerang", area("cr_shieldboomerang", "shield_charge")), "learn_shield_charge"),
      at(6, 4, "boom_haste", onPath("shield_charge", "shield_boomerang", haste("cr_shieldboomerang", "shield_charge")), "boom_area"),
      at(7, 4, "boom_speed", onPath("shield_charge", "shield_boomerang", mod("dk_stormslash", "shield_charge", 3, { speed: 0.1 },
        rank => text("mod.speed", { skill: skillName("shield_charge"), n: 10 * rank }))), "boom_haste"),
      at(9, 4, "shield_boomerang", final("shield_charge", "shield_boomerang", "cr_shieldboomerang", "crusaderShieldBoomerang",
        () => text("talent.shield_boomerang")), "boom_speed")
    ]),

    // =========================================================================
    // Branch 2: Agility Spear (Spear Quicken + Holy Cross)
    // =========================================================================
    branch(2, "cr_holycross", ["spear_quicken.peerless_flurry", "spear_quicken.peco_guard", "holy_cross.penta_cross", "holy_cross.cross_projection"], [
      learn(0, 0, "learn_spear_quicken", "spear_quicken"),
      // Independent 1-point Grand Peco mount talent ("crusader.2.p0" -> renders Crusader's own crusader_peco sprite).
      // Required prerequisite for the entire Peco Guard path.
      at(0, 1, "p0", {
        name: "", icon: "kn_riding", maxRank: 1,
        stat: stats => {
          stats.ext.crusaderGrandPeco = 1;
          stats.speedMult = (stats.speedMult ?? 1) + 0.2;
        },
        desc: () => text("talent.p0", { n: 20 })
      }),
      learn(3, 3, "learn_holy_cross", "holy_cross"),
      at(0, 2, "spear_speed", extra("cr_spearquicken", 5, "basicAttackSpeed", 0.03,
        rank => text("basic.speed", { n: 3 * rank }))),
      at(0, 3, "spear_line_basic", extra("kn_pierce", 1, "crusaderSpearLineBasic", 1,
        () => text("talent.spear_line_basic"))),
      at(1, 2, "spear_crit", stat("lk_fury", native.criticalChanceStat(0.01))),
      at(2, 2, "spear_crit_dmg", stat("ig_overslash", native.criticalDamageStat(0.08))),
      at(4, 2, "spear_edge", native.withWeaponRestriction(stat("kn_spearmastery", native.damageStat(0.03)), [...SPEAR_WEAPONS])),
      at(5, 2, "spear_move", stat("kn_cavaliermastery", native.movementSpeedStat(0.02))),
      at(7, 2, "spear_phys", extra("kn_spearmastery", 5, "swordsmanPhysicalSkillDamage", 0.03,
        rank => text("physicalSkillDamage", { n: 3 * rank }))),

      // Spear Quicken Path A: Peerless Flurry (無雙亂舞：近揮基傷+、遠刺爆率+、滿目標舉槍旋轉)
      at(1, 0, "flurry_dur", onPath("spear_quicken", "peerless_flurry", mod("cr_spearquicken", "spear_quicken", 3, { duration: 0.08 },
        rank => text("mod.duration", { skill: skillName("spear_quicken"), n: 8 * rank }))), "learn_spear_quicken"),
      at(3, 0, "flurry_haste", onPath("spear_quicken", "peerless_flurry", haste("cr_spearquicken", "spear_quicken")), "flurry_dur"),
      at(6, 0, "flurry_crit", onPath("spear_quicken", "peerless_flurry", hit("gc_counterslash", native.basicAttackKey, 3,
        rank => ({ critBonus: 0.02 * rank }), rank => text("basic.crit", { n: 2 * rank }))), "flurry_haste"),
      at(9, 0, "peerless_flurry", final("spear_quicken", "peerless_flurry", "hn_doublebowlingbash", "crusaderPeerlessFlurry",
        () => text("talent.peerless_flurry", { p: percent(quicken.flurrySweepDmgBonus), crit: percent(quicken.flurryThrustCritBonus), gap: quicken.flurryHitGap, n: quicken.flurryFinisherTargets })), "flurry_crit"),

      // Spear Quicken Path B: Peco Guard (大嘴鳥守護：必須先點「神聖大嘴鳥 p0」與「長矛加速術」才能點此路線)
      at(1, 1, "peco_hp", onPath("spear_quicken", "peco_guard", stat("lg_piety", native.percentMaxHpStat(0.025), 3)), "p0", "learn_spear_quicken"),
      at(3, 1, "peco_armor", onPath("spear_quicken", "peco_guard", stat("rk_abundance", native.armorStat(0.5), 3)), "peco_hp"),
      at(6, 1, "peco_dr", onPath("spear_quicken", "peco_guard", extra("ml_autoguard", 3, "crusaderPecoDr",
        0.02, rank => text("talent.peco_dr", { n: 2 * rank }))), "peco_armor"),
      at(9, 1, "peco_guard", final("spear_quicken", "peco_guard", "sl_crusader", "crusaderPecoGuard",
        () => text("talent.peco_guard", { r: percent(quicken.pecoDamageReduction) })), "peco_dr", "p0"),

      // Holy Cross Path A: Five-Hit Cross (米字五連擊)
      at(4, 3, "hc_dmg", onPath("holy_cross", "penta_cross", damage("cr_holycross", "holy_cross")), "learn_holy_cross"),
      at(6, 3, "hc_haste", onPath("holy_cross", "penta_cross", haste("cr_holycross", "holy_cross")), "hc_dmg"),
      at(7, 3, "hc_crit_dmg", onPath("holy_cross", "penta_cross", hit("gd_kafracontract", "holy_cross", 3,
        rank => ({ critDmg: 0.08 * rank }), rank => text("hit.critDamage", { skill: skillName("holy_cross"), n: 8 * rank }))), "hc_haste"),
      at(9, 3, "penta_cross", final("holy_cross", "penta_cross", "cr_holycross", "crusaderPentaCross",
        () => text("talent.penta_cross", { n: hc.pentaHits, p: percent(hc.pentaFinisherDamage) })), "hc_crit_dmg"),

      // Holy Cross Path B: Cross Projection (光之投影：延遲十字貫穿光刃)
      at(4, 4, "proj_area", onPath("holy_cross", "cross_projection", area("lg_hesperuslit", "holy_cross")), "learn_holy_cross"),
      at(6, 4, "proj_haste", onPath("holy_cross", "cross_projection", haste("cr_holycross", "holy_cross")), "proj_area"),
      at(7, 4, "proj_dmg", onPath("holy_cross", "cross_projection", damage("dk_dragonic_pierce", "holy_cross")), "proj_haste"),
      at(9, 4, "cross_projection", final("holy_cross", "cross_projection", "ig_imperial_cross", "crusaderCrossProjection",
        () => text("talent.cross_projection", { p: percent(hc.projectionDamageMult ?? 0.85) })), "proj_dmg")
    ])
  ];

  if (native.learnableSkills) native.learnableSkills[CRUSADER_JOB] = [...CRUSADER_SKILL_IDS];
  return tree;
};
