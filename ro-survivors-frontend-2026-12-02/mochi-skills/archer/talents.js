// Native talent declarations; compiled lazily at the original engine registration site.
export const createTalentTree = native => [
  { name: "Precisión", icon: "ac_double", desc: "Tiro de precisión, críticos y Double Strafe.", talents: [
    native.talentPosition(0, 0, "owls_eye", native.standardTalent("Owl's Eye", "ac_owl", native.criticalChanceStat(0.01), 5)),
    native.talentPosition(0, 1, "ds_dmg", native.withIcon(native.skillDamageTalent("Flechas afiladas", "double_strafe", 0.06, 5), "ma_double")),
    native.talentPosition(0, 2, "bow_mastery", native.withIcon(native.skillDamageTalent("Maestría con el arco", native.basicAttackKey, 0.06), "ht_beastbane")),
    native.talentPosition(0, 3, "haste", native.standardTalent("Mente ágil", "ac_concentration", native.hasteStat(0.02), 5)),
    native.talentPosition(1, 0, "kiting", native.standardTalent("Paso de arquero", "st_preserve", native.movementSpeedStat(0.02), 5)),
    native.talentPosition(1, 1, "ds_cd", native.withIcon(native.cooldownTalent("Tensado rápido", "double_strafe", 0.05), "dc_throwarrow"), "ds_dmg"),
    native.talentPosition(1, 2, "improve_concentration", native.withIcon(native.skillModifierTalent("Concentración prolongada", "ac_concentration", "concentration", { duration: 0.15, cd: 0.05 }, (t) => `Improve Concentration dura un ${15 * t}% más y tiene un ${5 * t}% menos de enfriamiento.`), "ba_poembragi")),
    native.talentPosition(2, 1, "ds_count", native.withIcon(native.skillModifierTalent("Salva prolongada", "cg_arrowvulcan", "double_strafe", { targets: 1 }, () => "Double Strafe dispara a 1 enemigo más a la vez.", 1), "cg_arrowvulcan"), "ds_cd"),
    native.talentPosition(2, 2, "piercing", native.withIcon(native.pierceTalent("Flecha penetrante", native.basicAttackKey, 1), "ht_steelcrow"), "bow_mastery"),
    native.talentPosition(3, 0, "hunter", native.standardTalent("Mira precisa", "ht_detecting", native.bossEliteDamageStat(0.04))),
    native.talentPosition(3, 2, "serrated", native.withIcon(native.hitModifierTalent("Puntas dentadas", native.basicAttackKey, (t) => ({ critBonus: 0.03 * t }), (t) => `Tus ataques básicos tienen un +${3 * Math.max(1, t)}% de probabilidad de crítico.`), "ra_toothofwug"), "piercing"),
    native.talentPosition(4, 1, "ds_ramp", { name: "Presa marcada", icon: "sn_sight", maxRank: 2, stat: (t, e) => t.ext.preyMark = native.preyMarkConfig.dmg * e, desc: (t) => `Los enemigos alcanzados por tus ataques básicos quedan marcados ${native.preyMarkConfig.secs} s: Double Strafe les hace un ${Math.round(native.preyMarkConfig.dmg * 100) * Math.max(1, t)}% más de daño.` }),
    native.talentPosition(4, 2, "twin_arrows", native.skillModifierTalent("Flechas gemelas", "ma_chargearrow", native.basicAttackKey, { targets: 1 }, () => "Tus ataques básicos disparan a 1 enemigo más a la vez.", 1), "serrated"),
    native.talentPosition(5, 0, "vultures_eye", native.standardTalent("Vulture's Eye", "ac_vulture", native.projectileSpeedStat(0.05), 2)),
    native.talentPosition(5, 2, "flow", native.standardTalent("Flujo arcano", "ac_double", native.doubleChanceStat(0.02), 5)),
    native.talentPosition(5, 3, "weak_point", native.standardTalent("Punto débil", "sn_sharpshooting", native.criticalDamageStat(0.08), 5)),
    native.talentPosition(6, 1, "strafe_storm", { name: "Tormenta de salvas", icon: "sn_falconassault", maxRank: 1, start: { skill: "double_strafe", level: 1 }, stat: (t) => t.strafeOnCrit = 1, desc: () => native.translateDynamic(`Empiezas la partida con Double Strafe. Cada crítico de tu ataque básico tiene un ${Math.round(native.strafeOnCritConfig.chance * 100)}% de probabilidad de disparar gratis una salva de Double Strafe sobre ese enemigo con un ${Math.round(native.strafeOnCritConfig.dmg * 100)}% de su daño, sin gastar su enfriamiento.`) }, "ds_ramp")
  ] },
  { name: "Ataque de área", icon: "ac_shower", desc: "Arrow Shower y Arrow Repel: controla el campo con una lluvia de flechas.", talents: [
    native.talentPosition(0, 1, "shower_dmg", native.withIcon(native.skillDamageTalent("Abanico letal", "arrow_shower", 0.06, 5), "ba_musicalstrike")),
    native.talentPosition(1, 3, "repel_dmg", native.withIcon(native.skillDamageTalent("Flecha cargada", "arrow_repel", 0.06, 5), "ht_shockwave")),
    native.talentPosition(2, 0, "siege_stance", { name: "Posición de asedio", icon: "dc_dontforgetme", maxRank: 5, stat: (t, e) => t.stillDmg += 0.03 * e, desc: (t) => `Mientras estás quieto, haces un +${3 * Math.max(1, t)}% de daño.` }),
    native.talentPosition(2, 1, "mark_prey", native.withIcon(native.hitModifierTalent("Marcar presa", "arrow_shower", (t) => ({ mark: 0.05 * t, markTime: 3 }), (t) => `Los que alcanza Arrow Shower reciben un ${5 * Math.max(1, t)}% más de daño de todo durante 3 s.`, 3), "ht_flasher"), "shower_dmg"),
    native.talentPosition(2, 3, "repel_cd", native.withIcon(native.cooldownTalent("Recarga rápida", "arrow_repel", 0.06), "ht_springtrap"), "repel_dmg"),
    native.talentPosition(3, 0, "camouflage", native.standardTalent("Camuflaje", "ht_phantasmic", native.damageReductionStat(0.02))),
    native.talentPosition(4, 1, "shower_volley", native.withStartingSkill("arrow_shower", native.withIcon(native.countTalent("Andanada extra", "arrow_shower", 1, 1), "ba_frostjoker")), "mark_prey"),
    native.talentPosition(4, 2, "reach", native.standardTalent("Cobertura de tiro", "ac_shower", native.areaStat(0.03), 3)),
    native.talentPosition(4, 3, "repel_wide", native.withStartingSkill("arrow_repel", { name: "Saeta aturdidora", icon: "ht_sandman", maxRank: 3, mod: { skill: "arrow_repel", per: { area: 0.08 }, hit: native.stunHitModifier(0.06) }, desc: (t) => `Arrow Repel tiene un +${8 * Math.max(1, t)}% de área y aturde con un ${6 * Math.max(1, t)}% de probabilidad.` }), "repel_cd"),
    native.talentPosition(5, 0, "field", native.standardTalent("Campo de tiro", "ht_power", native.areaStat(0.02), 5)),
    native.talentPosition(5, 3, "arrow_crafting", { name: "Arrow Crafting", icon: "ac_makingarrow", maxRank: 1, stat: (t) => t.areaSkillDmg += 0.1, desc: () => "+10% de daño con las skills de área." }),
    native.talentPosition(6, 1, "siege_rain", { name: "Asedio total", icon: "ra_arrowstorm", maxRank: 1, stat: (t) => t.ext.mochiSiegeRain = 1, desc: () => native.translateDynamic("Arrow Shower termina con una andanada adicional que inflige un 50% de daño. La andanada no puede activar este talento.") }, "field")] }];
