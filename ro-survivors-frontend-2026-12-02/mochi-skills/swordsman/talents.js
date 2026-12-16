// Native talent declarations; compiled lazily at the original engine registration site.
export const createTalentTree = native => [
  { name: "Dominio de la espada", icon: "sm_bash", desc: "Bash, Magnum Break y el dominio de la espada.", talents: [
    native.talentPosition(0, 0, "tempered", native.standardTalent("Filo templado", "kn_onehand", native.criticalChanceStat(0.01))),
    native.talentPosition(0, 1, "bash_dmg", native.skillDamageTalent("Bash mejorado", "bash", 0.06, 5)),
    native.talentPosition(0, 2, "brutality", native.standardTalent("Brutalidad", "rk_fightingspirit", native.damageStat(0.02), 5)),
    native.talentPosition(0, 3, "relentless", native.withIcon(native.skillDamageTalent("Filo implacable", native.basicAttackKey, 0.08, 5), "lg_moonslasher")),
    native.talentPosition(1, 0, "deep_cut", native.standardTalent("Tajo profundo", "lk_headcrush", native.criticalDamageStat(0.1), 2), "tempered"),
    native.talentPosition(1, 1, "charge", native.standardTalent("Carga", "cr_spearquicken", native.movementSpeedStat(0.03), 2)),
    native.talentPosition(1, 2, "double_slash", native.standardTalent("Doble tajo", "rk_hundredspear", native.doubleChanceStat(0.02), 5)),
    native.talentPosition(1, 3, "cleave", native.basicAttackConeTalent("Tajos encadenados", "lg_cannonspear")),
    native.talentPosition(2, 0, "sword_mastery", native.withWeaponRestriction(native.standardTalent("Sword Mastery", "sm_sword", native.damageStat(0.03), 5), ["검"])),
    native.talentPosition(2, 1, "fatal_blow", native.withIcon(native.hitModifierTalent("Fatal Blow", "bash", native.stunHitModifier(0.05), (t) => `Bash tiene un ${5 * Math.max(1, t)}% de aturdir.`), "sm_fatalblow"), "bash_dmg"),
    native.talentPosition(2, 2, "two_hand", native.withWeaponRestriction(native.standardTalent("Two-Hand Mastery", "sm_twohand", native.areaStat(0.04), 5), ["양손검", "양손창"])),
    native.talentPosition(2, 3, "magnum_dmg", native.withIcon(native.skillDamageTalent("Magnum potenciado", "magnum", 0.06, 5), "rk_ignitionbreak")),
    native.talentPosition(3, 0, "frenzy", native.standardTalent("Frenesí", "lg_rageburst", native.meleePowerStat(0.025), 5)),
    native.talentPosition(3, 1, "auto_berserk", { ...native.standardTalent("Auto Berserk", "sm_autoberserk", native.lowHpDamageStat(0.08)), maxRank: 1, gearStat: { weapons: ["양손검"], stat: (t, e) => {
  native.lowHpDamageStat(0.08).apply(t, e), native.meleeReachStat(0.25).apply(t, 1);
} }, desc: (t) => native.translateDynamic(`+${8 * Math.max(1, t)}% de daño con poca vida. Con espada a dos manos, otro +${8 * Math.max(1, t)}% y +25% de alcance cuerpo a cuerpo.`) }),
    native.talentPosition(3, 2, "giant_slayer", native.standardTalent("Matagigantes", "rk_giantgrowth", native.bossEliteDamageStat(0.04))),
    native.talentPosition(3, 3, "magnum_cd", native.withIcon(native.cooldownTalent("Magnum rápido", "magnum", 0.06), "rk_windcutter"), "magnum_dmg"),
    native.talentPosition(4, 0, "weapon_mastery", native.standardTalent("Maestría del arma", "kn_pierce", native.meleePowerStat(0.03))),
    native.talentPosition(4, 1, "coup", native.withIcon(native.countTalent("Golpe de gracia", "bash", 1, 1, "objetivo"), "lk_jointbeat"), "fatal_blow"),
    native.talentPosition(4, 2, "warrior_reach", native.compositeTalent("Alcance del guerrero", "kn_spearstab", [native.meleeReachStat(0.1), native.damageStat(0.02)], 2), "giant_slayer"),
    native.talentPosition(4, 3, "magnum_mark", native.withStartingSkill("magnum", native.withIcon(native.hitModifierTalent("Llamas de Magnum", "magnum", (t) => ({ mark: 0.05 * t, markTime: 4 }), (t) => `Los enemigos que alcanza Magnum Break reciben un +${5 * Math.max(1, t)}% de daño durante 4 s.`, 2), "rk_enchantblade")), "magnum_cd"),
    native.talentPosition(5, 0, "lethal", native.compositeTalent("Precisión letal", "lk_concentration", [native.criticalChanceStat(0.01), native.criticalDamageStat(0.05)])),
    native.talentPosition(5, 1, "bloodthirst", native.standardTalent("Sed de sangre", "rk_deathbound", native.lowHpBleedStat(0.15), 2), "auto_berserk"),
    native.talentPosition(5, 2, "magnum_inferno", { name: "Magnum infernal", icon: "mh_magma_flow", maxRank: 1, mod: { skill: "magnum", per: { area: 0.5 } }, stat: (t) => t.ext.magnumInferno = 1, desc: () => native.translateDynamic("Magnum Break hace un 75% menos de daño al golpear, pero quema un 250% de su daño normal en 5 s y tiene un 50% más de área.") }),
    native.talentPosition(6, 1, "bowling_bash", native.withIcon({ ...native.comboTalent("Maestría en Bash", "bash", { reach: 0.3, cone: native.bashConeSplashFactor }), desc: () => native.translateDynamic("Bash llega un 30% más lejos. Es un mazazo contra el suelo: los enemigos de alrededor del objetivo reciben el 35% del daño.") }, "sm_bash"), "coup")
  ] },
  { name: "Defensa", icon: "sm_endure", desc: "Vida, armadura y recuperación. Provoke y Endure.", talents: [
    native.talentPosition(0, 0, "hard_skin", native.standardTalent("Piel dura", "rk_stonehardskin", native.percentMaxHpStat(0.03), 5)),
    native.talentPosition(0, 1, "stance", native.standardTalent("Postura firme", "cr_autoguard", native.armorStat(0.4), 5)),
    native.talentPosition(0, 3, "endure_cd", { name: "Resistencia", icon: "sm_endure", maxRank: 3, stat: (t, e) => t.ext.endureSecs = (t.ext.endureSecs ?? 0) + e, desc: (t) => `Endure dura ${Math.max(1, t)} s más.` }),
    native.talentPosition(1, 0, "recovery", native.standardTalent("Recuperación", "sm_recovery", native.regenerationStat(0.24)), "hard_skin"),
    native.talentPosition(1, 2, "provoke_area", native.rangeTalent("Grito de guerra", "provoke", 0.12)),
    native.talentPosition(1, 3, "endure_heal", native.withStartingSkill("endure", { name: "Tesón", icon: "lk_tensionrelax", maxRank: 2, stat: (t, e) => t.ext.endureHeal = (t.ext.endureHeal ?? 0) + 0.05 * e, desc: (t) => `Al activar Endure recuperas un ${5 * Math.max(1, t)}% de la vida que te falta.` }), "endure_cd"),
    native.talentPosition(2, 0, "moving_recovery", native.standardTalent("Moving HP Recovery", "sm_movingrecovery", native.movingRegenerationStat(0.36), 2), "recovery"),
    native.talentPosition(2, 1, "guard_up", { name: "Guardia alzada", icon: "cr_defender", maxRank: 3, stat: (t, e) => t.ext.guardUp = (t.ext.guardUp ?? 0) + 0.15 * e, desc: (t) => `Si llevas 3 s sin recibir golpes, el siguiente golpe se reduce un ${15 * Math.max(1, t)}%.` }),
    native.talentPosition(2, 2, "taunt", native.withIcon(native.hitModifierTalent("Provocación brutal", "provoke", (t) => ({ mark: 0.06 * t }), (t) => `Provoke aumenta un +${6 * Math.max(1, t)}% más el daño recibido.`, 2), "pa_pressure"), "provoke_area"),
    native.talentPosition(4, 2, "presence", native.standardTalent("Presencia", "lg_prestige", native.stunChanceStat(0.05), 2)),
    native.talentPosition(5, 0, "immovable", native.standardTalent("Inamovible", "rk_refresh", native.stationaryRegenerationStat(0.6), 2)),
    native.talentPosition(5, 1, "wall", { name: "Muro", icon: "lg_shieldpress", maxRank: 2, stat: (t, e) => t.ext.wallRage = (t.ext.wallRage ?? 0) + 0.05 * e, desc: (t) => `Cada golpe que recibes te da +${5 * Math.max(1, t)}% de daño durante 10 s (se acumula hasta 2 veces).` }),
    native.talentPosition(6, 1, "last_breath", { name: "Maestría en Endure", icon: "sm_endure", maxRank: 1, stat: (t) => t.ext.endureMastery = 1, desc: () => native.translateDynamic("Activar Endure otorga un 10% de reducción de daño. Cada golpe aumenta la reducción un 5%, hasta 3 acumulaciones. Se elimina al terminar Endure.") }, "wall")] }];
