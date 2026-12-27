import {
  KNIGHT_JOB, KNIGHT_SKILL_IDS, TWO_HAND_SWORD,
  bowlingBashConfig as bowling, brandishSpearConfig as brandish, ridingConfig as riding,
  spearBoomerangConfig as boomerang, spearStabConfig as stab, twoHandQuickenConfig as quicken
} from "./config.js";
import { knightKey, knightMessage } from "./i18n.js";

// Native-style second-job tree. Branch order matches the native Knight (riding, spear,
// sword): the mounted sprite follows the talent "knight.0.p0" and saved specialization
// choices are branch indexes. Every other key is new, so retired talent points are
// dropped by the native save restoration and returned to the player.
//
// Layout per branch (the native second-job grid):
//   col 0-1: the two final-talent paths of skill 1 (rows 1, 3, 6, final 9)
//   col 2:   shared talents (rows 0, 1, 2, 4, 5, 7, 8)
//   col 3-4: the two final-talent paths of skill 2 (rows 4, 6, 7, final 9)
// Arrows only run down a column or from a learn node to its two paths.
export const createTalentTree = native => {
  const percent = value => Math.round(value * 1000) / 10;
  const text = (key, values) => knightMessage(native.settings.lang, key, values);
  const skillName = id => native.skills[id].name;
  const at = (row, col, key, spec, prerequisite) =>
    native.talentPosition(row, col, key, { ...spec, name: knightKey("talent", key) }, prerequisite);
  const learn = (row, col, key, skill) => native.talentPosition(row, col, key, {
    name: knightKey("skill", skill), icon: native.skills[skill].icon, maxRank: 1, learn: skill,
    desc: () => `${native.translate("Aprendes la skill {skill}", { skill: skillName(skill) })}: ${native.skills[skill].desc(1)}`
  });
  const icon = (spec, id) => native.withIcon(spec, id);
  const stat = (id, value, maxRank = 5) => native.standardTalent("", id, value, maxRank);
  // Talent state read by the Knight mechanics through stats.ext.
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
  // Same rules as the other reworked second job: 45 branch points, one final per skill.
  const final = (skill, route, id, field, describe) => ({
    ...onPath(skill, route, extra(id, 1, field, 1, describe)),
    isUltimate: true, exclusiveGroup: `knight-${skill}`, ultimatePointRequirement: 45
  });
  const pathNames = ids => Object.fromEntries(ids.map(id =>
    [id, { name: knightKey("path", id), desc: knightKey("pathDesc", id) }]));
  const branch = (index, id, pathIds, talents) => ({
    name: knightKey("branch", index), icon: id, desc: knightKey("branchDesc", index),
    paths: pathNames(pathIds), talents
  });

  const tree = [
    branch(0, "kn_riding", ["riding.light", "riding.heavy", "brandish_spear.dance", "brandish_spear.skirmish"], [
      // "p0" is the native riding talent ID: it also mounts the character sprite.
      learn(0, 0, "p0", "riding"),
      learn(3, 3, "learn_brandish_spear", "brandish_spear"),
      at(0, 2, "cavalier_mastery", stat("kn_cavaliermastery", native.movementSpeedStat(0.02))),
      at(1, 2, "war_saddle", stat("rk_abundance", native.armorStat(0.4))),
      at(2, 2, "armored_peco", stat("rk_millenniumshield", native.damageReductionStat(0.015))),
      at(5, 2, "vigor", stat("lg_piety", native.percentMaxHpStat(0.02))),
      at(7, 2, "spurs", stat("ra_wugrider", native.hasteStat(0.02))),
      at(8, 2, "long_ride", mod(native.skills.riding.icon, "riding", 5, { duration: 0.06 },
        rank => text("mod.duration", { skill: skillName("riding"), n: 6 * rank }))),

      at(1, 0, "light_gallop", onPath("riding", "light", stat("lg_banishingpoint", native.movementSpeedStat(0.03), 3)), "p0"),
      at(3, 0, "light_momentum", onPath("riding", "light", extra("gd_extension", 3, "knightLightSpeedDamage",
        riding.lightSpeedDamagePerRank, rank => text("talent.light_momentum", {
          n: percent(riding.lightSpeedDamagePerRank * rank), cap: percent(riding.lightSpeedDamageCap)
        }))), "light_gallop"),
      at(6, 0, "light_pursuit", onPath("riding", "light", extra("gd_leadership", 3, "knightLightStacks", 1,
        rank => text("talent.light_pursuit", {
          n: percent(riding.lightStackSpeedPerRank * rank), d: riding.lightStackDuration,
          max: riding.lightMaxStacks, k: percent(-riding.lightKnockPerRank * rank)
        }))), "light_momentum"),
      at(9, 0, "lance_charge", final("riding", "light", "kn_chargeatk", "knightLanceCharge",
        () => text("talent.lance_charge", { m: riding.chargeMeters, p: percent(riding.chargeDamage) })), "light_pursuit"),

      at(1, 1, "heavy_barding", onPath("riding", "heavy", extra("ml_autoguard", 3, "knightHeavyBarding", 1,
        rank => text("talent.heavy_barding", {
          r: percent(riding.heavyReductionPerRank * rank), a: Math.round(riding.heavyArmorPerRank * rank * 10) / 10
        }))), "p0"),
      at(3, 1, "heavy_impact", onPath("riding", "heavy", extra("lg_exeedbreak", 3, "knightHeavyImpact", 1,
        rank => text("talent.heavy_impact", {
          n: percent(riding.heavyDamagePerRank * rank), a: percent(riding.heavyArmorDamage * rank),
          cap: percent(riding.heavyArmorDamageCap)
        }))), "heavy_barding"),
      at(6, 1, "heavy_trample", onPath("riding", "heavy", extra("lg_trample", 3, "knightHeavyTrample", 1,
        rank => text("talent.heavy_trample", {
          k: percent(riding.heavyKnockPerRank * rank), c: percent(riding.heavyStunChancePerRank * rank),
          s: riding.heavyStun
        }))), "heavy_impact"),
      at(9, 1, "iron_cavalry", final("riding", "heavy", "lg_earthdrive", "knightIronCavalry",
        () => text("talent.iron_cavalry", {
          p: percent(riding.ironDamage), s: riding.ironStun, i: riding.ironInterval
        })), "heavy_trample"),

      at(4, 3, "brandish_power", onPath("brandish_spear", "dance", damage("lg_pinpointattack", "brandish_spear")), "learn_brandish_spear"),
      at(6, 3, "brandish_tempo", onPath("brandish_spear", "dance", haste("ms_bowlingbash", "brandish_spear")), "brandish_power"),
      at(7, 3, "brandish_fervor", onPath("brandish_spear", "dance", hit("gd_hawkeyes", "brandish_spear", 3,
        rank => ({ critBonus: 0.04 * rank }),
        rank => text("hit.crit", { skill: skillName("brandish_spear"), n: 4 * rank }))), "brandish_tempo"),
      at(9, 3, "lance_dance", final("brandish_spear", "dance", "ms_berserk", "knightLanceDance",
        () => text("talent.lance_dance", {
          d: brandish.danceDuration, p: percent(brandish.danceDamage), i: brandish.danceMinInterval
        })), "brandish_fervor"),

      at(4, 4, "brandish_reach", onPath("brandish_spear", "skirmish", area("ig_imperial_pressure", "brandish_spear")), "learn_brandish_spear"),
      at(6, 4, "brandish_mark", onPath("brandish_spear", "skirmish", hit("gd_glorywounds", "brandish_spear", 3,
        rank => ({ mark: 0.03 * rank, markTime: 4 }),
        rank => text("hit.mark", { skill: skillName("brandish_spear"), n: 3 * rank }))), "brandish_reach"),
      at(7, 4, "brandish_weaken", onPath("brandish_spear", "skirmish", hit("gd_gloryguild", "brandish_spear", 3,
        rank => ({ weaken: 0.05 * rank, weakenTime: 5 }),
        rank => text("hit.weaken", { skill: skillName("brandish_spear"), n: 5 * rank }))), "brandish_mark"),
      at(9, 4, "skirmish", final("brandish_spear", "skirmish", "ms_parrying", "knightSkirmish",
        () => text("talent.skirmish", { d: brandish.skirmishDuration, p: percent(brandish.skirmishDamage), i: brandish.skirmishHitInterval })), "brandish_weaken")
    ]),

    branch(1, "kn_spearmastery", ["pierce.multi", "pierce.sweep", "spear_boomerang.recall", "spear_boomerang.cloud"], [
      learn(0, 0, "learn_spear_stab", "pierce"),
      learn(3, 3, "learn_spear_boomerang", "spear_boomerang"),
      // Shared with the Swordsman lineage: physical skills, never basic attacks.
      at(0, 2, "spear_mastery", extra("kn_spearmastery", 5, "swordsmanPhysicalSkillDamage", 0.03,
        rank => text("physicalSkillDamage", { n: 3 * rank }))),
      at(1, 2, "tempered_tip", stat("lk_fury", native.criticalChanceStat(0.01))),
      at(2, 2, "spear_reach", stat("lg_hesperuslit", native.areaStat(0.03))),
      at(4, 2, "impetus", stat("dk_vigor", native.hasteStat(0.02))),
      at(5, 2, "sure_strike", stat("ig_overslash", native.criticalDamageStat(0.08))),
      at(7, 2, "lancer", stat("hn_mega_sonic_blow", native.bossEliteDamageStat(0.03))),
      at(8, 2, "fortitude", stat("kr_earth_bud", native.percentMaxHpStat(0.02))),

      at(1, 0, "stab_power", onPath("pierce", "multi", damage("rk_runemastery", "pierce")), "learn_spear_stab"),
      at(3, 0, "stab_haste", onPath("pierce", "multi", haste("gd_guardup", "pierce")), "stab_power"),
      at(6, 0, "stab_precision", onPath("pierce", "multi", hit("gd_kafracontract", "pierce", 3,
        rank => ({ critDmg: 0.08 * rank }),
        rank => text("hit.critDamage", { skill: skillName("pierce"), n: 8 * rank }))), "stab_haste"),
      at(9, 0, "multi_pierce", final("pierce", "multi", "kn_pierce", "knightMultiPierce",
        () => text("talent.multi_pierce", { n: stab.multiThrusts, p: percent(stab.multiDamage) })), "stab_precision"),

      at(1, 1, "stab_reach", onPath("pierce", "sweep", area("lg_rayofgenesis", "pierce")), "learn_spear_stab"),
      at(3, 1, "stab_break", onPath("pierce", "sweep", hit("rk_crushstrike", "pierce", 3,
        rank => ({ mark: 0.03 * rank, markTime: 4 }),
        rank => text("hit.mark", { skill: skillName("pierce"), n: 3 * rank }))), "stab_reach"),
      at(6, 1, "stab_bleed", onPath("pierce", "sweep", hit("dk_hackandslasher", "pierce", 3,
        rank => ({ bleed: 0.1 * rank }),
        rank => text("hit.bleed", { skill: skillName("pierce"), n: 10 * rank }))), "stab_break"),
      at(9, 1, "spear_sweep", final("pierce", "sweep", "kn_brandishspear", "knightSpearSweep",
        () => text("talent.spear_sweep", { p: percent(stab.sweepDamage) })), "stab_bleed"),

      at(4, 3, "throw_speed", onPath("spear_boomerang", "recall", mod("dk_stormslash", "spear_boomerang", 3, { speed: 0.1 },
        rank => text("mod.speed", { skill: skillName("spear_boomerang"), n: 10 * rank }))), "learn_spear_boomerang"),
      at(6, 3, "throw_haste", onPath("spear_boomerang", "recall", haste("dk_chargingpierce", "spear_boomerang")), "throw_speed"),
      at(7, 3, "throw_stun", onPath("spear_boomerang", "recall", hit("gd_restore", "spear_boomerang", 3,
        native.stunHitModifier(0.06),
        rank => text("hit.stun", { skill: skillName("spear_boomerang"), n: 6 * rank }))), "throw_haste"),
      at(9, 3, "spear_recall", final("spear_boomerang", "recall", "gd_regeneration", "knightSpearRecall",
        () => text("talent.spear_recall")), "throw_stun"),

      at(4, 4, "throw_power", onPath("spear_boomerang", "cloud", damage("dk_dragonic_pierce", "spear_boomerang")), "learn_spear_boomerang"),
      at(6, 4, "throw_size", onPath("spear_boomerang", "cloud", area("dk_madness_crusher", "spear_boomerang")), "throw_power"),
      at(7, 4, "throw_bleed", onPath("spear_boomerang", "cloud", hit("gd_soulcold", "spear_boomerang", 3,
        rank => ({ bleed: 0.1 * rank }),
        rank => text("hit.bleed", { skill: skillName("spear_boomerang"), n: 10 * rank }))), "throw_size"),
      at(9, 4, "cloud_piercer", final("spear_boomerang", "cloud", "hn_doublebowlingbash", "knightCloudPiercer",
        () => text("talent.cloud_piercer", {
          n: percent(boomerang.cloudDamagePerEnemy), cap: percent(boomerang.cloudDamageCap),
          s: percent(boomerang.cloudSizePerEnemy), sizeCap: percent(boomerang.cloudSizeCap)
        })), "throw_bleed")
    ]),

    branch(2, "kn_twohandquicken", ["two_hand_quicken.riposte", "two_hand_quicken.focus", "bowling_bash.rhythm", "bowling_bash.inertia"], [
      learn(0, 0, "learn_two_hand_quicken", "two_hand_quicken"),
      learn(3, 3, "learn_bowling_bash", "bowling_bash"),
      at(0, 2, "greatsword_edge", native.withWeaponRestriction(stat("dk_twohanddef", native.damageStat(0.03)), [TWO_HAND_SWORD])),
      // Basic attack speed stays in this branch; the spear branch has none.
      at(1, 2, "blade_rhythm", extra("gc_crossimpact", 5, "basicAttackSpeed", 0.03,
        rank => text("basic.speed", { n: 3 * rank }))),
      at(2, 2, "keen_edge", stat("kn_onehand", native.criticalChanceStat(0.01))),
      at(4, 2, "duelist", icon(native.skillDamageTalent("", native.basicAttackKey, 0.05, 5), "hn_breakinglimit")),
      at(5, 2, "high_guard", stat("ig_guard_stance", native.armorStat(0.5))),
      at(7, 2, "cold_blood", stat("lg_reflectdamage", native.criticalDamageStat(0.08))),
      at(8, 2, "temperance", stat("hn_overcoming_crisis", native.percentMaxHpStat(0.02))),

      at(1, 0, "quicken_duration", onPath("two_hand_quicken", "riposte", mod("lmn_se_book_s", "two_hand_quicken", 3, { duration: 0.08 },
        rank => text("mod.duration", { skill: skillName("two_hand_quicken"), n: 8 * rank }))), "learn_two_hand_quicken"),
      at(3, 0, "quicken_guard", onPath("two_hand_quicken", "riposte", extra("gc_weaponblocking", 3, "knightQuickenGuard",
        quicken.guardPerRank, rank => text("talent.quicken_guard", { n: percent(quicken.guardPerRank * rank) }))), "quicken_duration"),
      at(6, 0, "quicken_haste", onPath("two_hand_quicken", "riposte", haste("hn_selfstudy_tatics", "two_hand_quicken")), "quicken_guard"),
      at(9, 0, "riposte", final("two_hand_quicken", "riposte", "kn_autocounter", "knightRiposte",
        () => text("talent.riposte", { i: quicken.riposteInterval })), "quicken_haste"),

      at(1, 1, "quicken_speed", onPath("two_hand_quicken", "focus", extra("hn_rulebreak", 3, "knightQuickenSpeed",
        quicken.talentAttackSpeedPerRank,
        rank => text("talent.quicken_speed", { n: percent(quicken.talentAttackSpeedPerRank * rank) }))), "learn_two_hand_quicken"),
      at(3, 1, "quicken_crit", onPath("two_hand_quicken", "focus", hit("gc_counterslash", native.basicAttackKey, 3,
        rank => ({ critBonus: 0.02 * rank }), rank => text("basic.crit", { n: 2 * rank }))), "quicken_speed"),
      at(6, 1, "quicken_targets", onPath("two_hand_quicken", "focus",
        icon(native.countTalent("", native.basicAttackKey, 1, 1, "objetivo"), "kr_double_slash")), "quicken_crit"),
      at(9, 1, "blade_focus", final("two_hand_quicken", "focus", "hn_selfstudy_socery", "knightBladeFocus",
        () => text("talent.blade_focus", { n: quicken.focusMaxSlashes, p: percent(quicken.focusDamage) })), "quicken_targets"),

      at(4, 3, "bowling_power", onPath("bowling_bash", "rhythm", damage("dk_servantweapon", "bowling_bash")), "learn_bowling_bash"),
      at(6, 3, "bowling_haste", onPath("bowling_bash", "rhythm", haste("kr_chop_chop", "bowling_bash")), "bowling_power"),
      at(7, 3, "bowling_stun", onPath("bowling_bash", "rhythm", hit("dk_servant_w_phantom", "bowling_bash", 3,
        native.stunHitModifier(0.08),
        rank => text("hit.stun", { skill: skillName("bowling_bash"), n: 8 * rank }))), "bowling_haste"),
      at(9, 3, "battle_rhythm", final("bowling_bash", "rhythm", "hn_napalm_vulcan_strike", "knightBattleRhythm",
        () => text("talent.battle_rhythm", { s: bowling.rhythmCooldownCut })), "bowling_stun"),

      at(4, 4, "bowling_area", onPath("bowling_bash", "inertia", area("cr_shrink", "bowling_bash")), "learn_bowling_bash"),
      at(6, 4, "bowling_launch", onPath("bowling_bash", "inertia", extra("kr_claw_wave", 3, "knightBowlingLaunch",
        bowling.launchPerRank, rank => text("talent.bowling_launch", { n: percent(bowling.launchPerRank * rank) }))), "bowling_area"),
      at(7, 4, "bowling_collision", onPath("bowling_bash", "inertia", extra("dk_dragonic_breath", 3, "knightBowlingCollision",
        bowling.collisionPerRank, rank => text("talent.bowling_collision", { n: percent(bowling.collisionPerRank * rank) }))), "bowling_launch"),
      at(9, 4, "inertia_transfer", final("bowling_bash", "inertia", "ms_magnum", "knightInertia",
        () => text("talent.inertia_transfer", { p: percent(bowling.transferRatio), n: bowling.maxTransfers })), "bowling_collision")
    ])
  ];

  // Gear skill bonuses roll from this list: the retired skills must leave it.
  if (native.learnableSkills) native.learnableSkills[KNIGHT_JOB] = [...KNIGHT_SKILL_IDS];
  return tree;
};
