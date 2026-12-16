// Native talent declarations; compiled lazily at the original engine registration site.
export const createTalentTree = native => [
  { name: "Sagrado", icon: "al_holylight", desc: "Holy Light y Signum Crucis: purifica y marca a los enemigos.", talents: [
    native.talentPosition(0, 0, "demon_bane", native.standardTalent("Demon Bane", "al_demonbane", native.bossUndeadDamageStat(0.03), 5)),
    native.talentPosition(0, 1, "holy_dmg", native.withIcon(native.skillDamageTalent("Luz cegadora", "holy_light", 0.04, 5), "cd_arbitrium")),
    native.talentPosition(0, 2, "crucis_dmg", native.withIcon(native.skillDamageTalent("Cruz ardiente", "signum_crucis", 0.06, 5), "iq_first_brand")),
    native.talentPosition(1, 1, "holy_cd", native.withIcon(native.cooldownTalent("Plegaria rápida", "holy_light", 0.05), "cd_presens_acies"), "holy_dmg"),
    native.talentPosition(1, 2, "crucis_area", native.withIcon(native.rangeTalent("Cruz extendida", "signum_crucis", 0.08), "iq_third_consecration"), "crucis_dmg"),
    native.talentPosition(2, 0, "lex_divina", { name: "Lex Divina", icon: "pr_lexdivina", maxRank: 2, mod: { skill: "holy_light", per: {}, hit: native.stunHitModifier(0.1) }, desc: (t) => `Holy Light aturde 1 s con un ${10 * Math.max(1, t)}% de probabilidad.` }),
    native.talentPosition(2, 1, "holy_count", native.withIcon(native.countTalent("Doble luz", "holy_light", 1, 1), "cd_argutus_telum"), "holy_cd"),
    native.talentPosition(3, 0, "purify", native.extendedStatTalent("Purificación", "pr_turnundead", "purify", 0.1, (t) => native.translateDynamic(`Holy Light, Ruwach y tus ataques básicos hacen un ${Math.round(t * 100)}% más de daño a los ralentizados`), 2)),
    native.talentPosition(3, 2, "condemn", native.withIcon(native.hitModifierTalent("Condena", "signum_crucis", (t) => ({ mark: 0.04 * t, markTime: 2 }), (t) => `Los que alcanza Signum Crucis reciben además un ${4 * Math.max(1, t)}% más de daño de todo durante 2 s.`), "cd_effligo"), "crucis_area"),
    native.talentPosition(4, 0, "faith", native.standardTalent("Fe", "iq_firm_faith", native.criticalChanceStat(0.01), 5)),
    native.talentPosition(4, 1, "lex_aeterna", native.withStartingSkill("holy_light", native.extendedStatTalent("Lex Aeterna", "pr_lexaeterna", "lexAeterna", 0.05, (t) => native.translateDynamic(`Holy Light hace un ${Math.round(t * 100)}% más de daño a los marcados por Signum Crucis`))), "holy_count"),
    native.talentPosition(5, 2, "crucis_dur", { name: "Suelo consagrado", icon: "pr_aspersio", maxRank: 3, mod: { skill: "signum_crucis", also: ["aqua_benedicta"], per: { duration: 0.15 } }, stat: (t, e) => t.ext.groundDur = (t.ext.groundDur ?? 0) + 0.15 * e, desc: (t) => `Todo tu suelo sagrado (Signum Crucis, Aqua Benedicta y los charcos de Fuente de vida) dura un ${15 * Math.max(1, t)}% más.` }),
    native.talentPosition(5, 3, "judgement", native.standardTalent("Juicio", "iq_judge", native.criticalDamageStat(0.1), 2)),
    native.talentPosition(6, 1, "divine_judgement", { name: "Maestría de Luz Sagrada", icon: "al_holylight", maxRank: 1, stat: (t) => t.ext.holyLightMastery = 1, desc: () => native.translateDynamic("Cuando Holy Light golpea a un enemigo, inflige un 35% de su daño a los enemigos cercanos en un radio de 2 m. Este efecto no puede activarse otra vez.") }, "crucis_dur")
  ] },
  { name: "Bendición", icon: "al_blessing", desc: "Ruwach, Blessing y ataques de maza: combina magia y apoyo.", talents: [
    native.talentPosition(0, 0, "mace_mastery", native.withWeaponRestriction(native.withIcon(native.skillDamageTalent("Entrenamiento con maza", native.basicAttackKey, 0.06, 5), "al_blessing"), native.acolyteWeapons)),
    native.talentPosition(0, 2, "ruwach_dmg", native.withIcon(native.skillDamageTalent("Orbes ardientes", "ruwach", 0.05, 5), "cd_argutus_vita")),
    native.talentPosition(1, 0, "bless_proc", native.withWeaponRestriction({ name: "Oración de combate", icon: "al_blessing", maxRank: 3, stat: (t, e) => {
  t.ext.blessProc = (t.ext.blessProc ?? 0) + 0.02 * e, t.ext.blessCrit = (t.ext.blessCrit ?? 0) + 0.02 * e;
}, desc: (t) => native.translateDynamic(`Tus ataques básicos tienen un ${2 * Math.max(1, t)}% de probabilidad de lanzarte Blessing (aunque no la hayas aprendido). Mientras dura Blessing, tus ataques básicos tienen un +${2 * Math.max(1, t)}% de probabilidad de crítico.`) }, native.acolyteWeapons), "mace_mastery"),
    native.talentPosition(1, 1, "increase_agi", native.compositeTalent("Increase AGI", "al_incagi", [native.movementSpeedStat(0.015), native.hasteStat(0.01)], 5)),
    native.talentPosition(1, 2, "bless_dur", native.skillModifierTalent("Bendición duradera", "cd_benedictum", "blessing", { duration: 0.15 }, (t) => `Blessing dura un ${15 * t}% más.`)),
    native.talentPosition(1, 3, "decagi_area", native.withIcon(native.rangeTalent("Lentitud divina", "decrease_agi", 0.1, 2), "iq_second_judgement")),
    native.talentPosition(2, 0, "holy_sweep", native.withWeaponRestriction(native.basicAttackConeTalent("Barrido de maza", "al_blessing"), native.acolyteWeapons), "bless_proc"),
    native.talentPosition(2, 1, "ruwach_count", native.withIcon(native.countTalent("Más orbes", "ruwach", 1, 1, "orbe"), "cd_fidus_animus"), "ruwach_dmg"),
    native.talentPosition(2, 3, "sin", native.withIcon(native.hitModifierTalent("Peso del pecado", "decrease_agi", (t) => ({ slow: 0.5 * t }), (t) => `Decrease AGI ralentiza ${native.formatNumber(0.5 * Math.max(1, t))} s más.`, 2), "iq_third_punish")),
    native.talentPosition(3, 0, "ruwach_cd", native.withStartingSkill("ruwach", native.skillModifierTalent("Orbes veloces", "iq_will_of_faith", "ruwach", { speed: 0.15 }, (t) => `Los orbes de Ruwach giran un ${15 * t}% más rápido.`, 1)), "ruwach_count"),
    native.talentPosition(3, 2, "bless_haste", native.extendedStatTalent("Bendición compartida", "pr_gloria", "blessHaste", 15, (t) => native.translateDynamic(`Blessing da además +${Math.round(t)} de Celeridad mientras dura`), 1), "bless_dur"),
    native.talentPosition(3, 3, "zeal", native.compositeTalent("Celo", "iq_powerful_faith", [native.damageStat(0.02), native.hasteStat(0.04)], 2)),
    native.talentPosition(4, 3, "suffragium", native.standardTalent("Suffragium", "pr_suffragium", native.castHasteStat(0.05))),
    native.talentPosition(5, 2, "faith_power", native.withWeaponRestriction(native.standardTalent("Fuerza de la fe", "iq_first_faith_power", native.meleePowerStat(0.06), 2), native.acolyteWeapons)),
    native.talentPosition(6, 1, "blessing_mastery", { name: "Maestría de bendición", icon: "al_blessing", maxRank: 1, stat: (t) => t.ext.blessingMastery = 1, desc: () => native.translateDynamic("Mientras dura Blessing, tus ataques básicos hacen un 20% más de daño.") }, "bless_haste")
  ] },
  { name: "Guardián", icon: "al_heal", desc: "Heal, Aqua Benedicta y protección: cuida y resiste en medio de la horda.", talents: [
    native.talentPosition(0, 0, "angelus", native.standardTalent("Angelus", "al_angelus", native.armorStat(0.3), 5)),
    native.talentPosition(0, 1, "heal_dmg", native.withIcon(native.skillDamageTalent("Sanación divina", "heal", 0.06, 5), "cd_dilectio_heal")),
    native.talentPosition(0, 2, "aqua_dmg", native.withIcon(native.skillDamageTalent("Agua bendita", "aqua_benedicta", 0.06, 5), "iq_oleum_sanctum")),
    native.talentPosition(1, 0, "divine_protection", native.compositeTalent("Divine Protection", "al_dp", [native.flatMaxHpStat(4), native.damageReductionStat(5e-3)], 5)),
    native.talentPosition(1, 1, "heal_area", native.withIcon(native.rangeTalent("Pulso amplio", "heal", 0.08), "cd_mediale_votum"), "heal_dmg"),
    native.talentPosition(2, 1, "heal_cd", native.withIcon(native.cooldownTalent("Heal rápido", "heal", 0.06), "al_cure"), "heal_area"),
    native.talentPosition(2, 2, "aqua_area", native.withIcon(native.rangeTalent("Charco extenso", "aqua_benedicta", 0.08), "cd_religio"), "aqua_dmg"),
    native.talentPosition(3, 0, "meditatio", native.standardTalent("Meditatio", "hp_meditatio", native.regenerationStat(0.3))),
    native.talentPosition(3, 1, "grace_dmg", native.extendedStatTalent("Gracia desbordante", "cd_divinus_flos", "graceDmg", 0.25, (t) => native.translateDynamic(`La Gracia de Heal hace un ${Math.round(t * 100)}% más de daño`), 2)),
    native.talentPosition(3, 2, "aqua_heal", native.extendedStatTalent("Agua viva", "cd_reparatio", "aquaHeal", 0.05, (t) => native.translateDynamic(`Aqua Benedicta cura un ${Math.round(t * 100)}% más`))),
    native.talentPosition(4, 0, "assumptio", native.standardTalent("Assumptio", "hp_assumptio", native.damageReductionStat(0.02))),
    native.talentPosition(4, 2, "aqua_slow", native.withStartingSkill("aqua_benedicta", native.withIcon(native.hitModifierTalent("Charco sagrado", "aqua_benedicta", (t) => ({ slow: 0.5 * t }), (t) => `Aqua Benedicta ralentiza ${native.formatNumber(0.5 * Math.max(1, t))} s a los que lo pisan.`, 2), "pr_slowpoison"))),
    native.talentPosition(4, 3, "mana_recharge", native.standardTalent("Mana Recharge", "hp_manarecharge", native.hasteStat(0.02), 5)),
    native.talentPosition(5, 1, "basilica", native.extendedStatTalent("Basilica", "hp_basilica", "basilicaHp", 4, (t) => native.translateDynamic(`Cada Heal que te cura te da +${Math.round(t)} de vida máxima durante 4 s`))),
    native.talentPosition(6, 1, "fountain", { name: "Fuente de vida", icon: "ab_convenio", maxRank: 1, start: { skill: "heal", level: 1 }, stat: (t) => t.ext.fountain = 1, desc: () => "Empiezas la partida con Heal. Con la vida llena, Heal cae sobre el grupo de enemigos más grande a tiro en vez de sobre ti, y gana mejoras de +objetivo: cada una es un pulso más sobre otro grupo. Cada Heal deja donde cae un charco de Aqua Benedicta, igual que el tuyo (con sus talentos y sus mejoras de la partida), aunque no la lleves." }, "basilica")] }];
