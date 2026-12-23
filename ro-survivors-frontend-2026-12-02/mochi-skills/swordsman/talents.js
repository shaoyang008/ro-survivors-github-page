import { swordMasteryConfig } from "./mechanics/config.js";

// Native talent declarations; compiled lazily at the original engine registration site.
export const createTalentTree = native => {
  const p = (row, col, key, spec, prerequisite) => native.talentPosition(row, col, key, spec, prerequisite);
  const start = (skill, spec) => native.withStartingSkill(skill, spec);
  return [
  { name: "Swordsmanship", icon: "sm_sword", desc: "Sword Mastery and berserk specialization.", talents: [
    p(0,0,"tempered",native.standardTalent("Sharpened Blade","kn_onehand",native.criticalChanceStat(0.01),3)),
    p(0,1,"sword_advance",start("sword_mastery",native.withIcon(native.skillDamageTalent("Sword Mastery Mastery","sword_mastery",0.06,4),"sm_sword"))),
    p(0,2,"berserk_advance",start("auto_berserk",{name:"Berserk Reinforcement",icon:"sm_autoberserk",maxRank:3,stat:(t,e)=>t.ext.autoBerserkDamage=(t.ext.autoBerserkDamage??0)+0.02*e,desc:t=>`Auto Berserk physical damage bonus +${2*Math.max(1,t)} percentage points.`})),
    p(0,3,"march",native.standardTalent("March","cr_spearquicken",native.movementSpeedStat(0.03),2)),
    p(1,0,"basic_attack",native.withIcon(native.skillDamageTalent("Basic Attack Training",native.basicAttackKey,0.08,3),"lg_moonslasher")),
    p(1,1,"sword_haste",native.withIcon(native.cooldownTalent("Sword Mastery Haste","sword_mastery",0.06,2),"sm_sword")),
    p(1,2,"berserk_duration",native.withIcon({name:"Long Berserk",icon:"sm_autoberserk",maxRank:2,stat:(t,e)=>t.ext.autoBerserkDuration=(t.ext.autoBerserkDuration??0)+e,desc:t=>`Auto Berserk lasts ${1*t} s longer.`},"sm_autoberserk"),"berserk_advance"),
    p(1,3,"deep_cut",native.standardTalent("Deep Cut","lk_headcrush",native.criticalDamageStat(0.10),2),"tempered"),
    p(2,0,"swift_sword",{name:"Swift Sword",icon:"sm_sword",maxRank:3,stat:(t,e)=>t.ext.basicAttackSpeed=(t.ext.basicAttackSpeed??0)+0.03*e,desc:t=>`Basic attack speed +${3*Math.max(1,t)}%.`}),
    p(2,1,"continuous_sword",native.withIcon({name:"Continuous Sword","icon":"sm_bash",maxRank:swordMasteryConfig.maxTalentHits,stat:(t,e)=>t.ext.swordMasteryHits=(t.ext.swordMasteryHits??0)+e,desc:t=>native.translate("Maestría con espada: +{n} golpes de combo.",{n:Math.max(1,t)})},"sm_sword"),"sword_advance"),
    p(2,2,"berserk_haste",native.withIcon(native.cooldownTalent("Quick Berserk","auto_berserk",0.06,2),"sm_autoberserk")),
    p(2,3,"double_slash",native.standardTalent("Double Slash","rk_hundredspear",native.doubleChanceStat(0.02),2)),
    p(3,0,"weapon_training",native.standardTalent("Weapon Proficiency","kn_pierce",native.meleePowerStat(0.025),2)),
    p(3,1,"precise_sword",native.withIcon(native.hitModifierTalent("Precise Sword","sword_mastery",t=>({critBonus:0.03*t}),t=>`Sword Mastery critical chance +${3*Math.max(1,t)}%.`,2),"sm_sword"),"sword_advance"),
    p(3,2,"battle_frenzy",{...native.standardTalent("Battle Frenzy","lg_rageburst",native.lowHpDamageStat(0.08)),maxRank:1,gearStat:{weapons:["양손검"],stat:(t,e)=>{native.lowHpDamageStat(0.08).apply(t,e);native.meleeReachStat(0.25).apply(t,1);}},desc:()=>native.translateDynamic("+8% damage at low HP. With a two-handed sword, another +8% and +25% melee reach.")}),
    p(3,3,"sweep",native.basicAttackConeTalent("Sweep","lg_cannonspear"),"basic_attack"),
    p(4,0,"one_hand",native.withWeaponRestriction(native.standardTalent("One-Handed Sword","kn_onehand",native.damageStat(0.03),2),["검"]),"weapon_training"),
    p(4,1,"two_hand",native.withWeaponRestriction(native.standardTalent("Two-Handed Weapon","sm_twohand",native.areaStat(0.04),2),["양손검","양손창"]),"weapon_training"),
    p(4,2,"bloodthirst",native.standardTalent("Bloodthirst","rk_deathbound",native.lowHpBleedStat(0.15),2),"battle_frenzy"),
    p(5,0,"weapon_reach",native.compositeTalent("Weapon Reach","kn_spearstab",[native.meleeReachStat(0.10),native.damageStat(0.02)],1),"weapon_training"),
    p(6,1,"sword_mastery_ramp",start("sword_mastery",{name:"Sword Mastery Ramp","icon":"sm_sword",maxRank:1,stat:t=>t.ext.swordMasteryRamp=1,desc:()=>native.translateDynamic("Each successful hit on the original target increases the next base Sword Mastery hit by 15%.")}),"continuous_sword"),
    p(6,2,"adversity",start("auto_berserk",{name:"Adversity","icon":"sm_autoberserk",maxRank:1,stat:t=>t.ext.adversity=1,desc:()=>native.translateDynamic("Auto Berserk physical damage and attack speed scale with current HP.")}),"berserk_duration")
  ]},
  { name:"Combat Arts",icon:"sm_bash",desc:"Bash and Magnum Break combat techniques.",talents:[
    p(0,0,"combat_training",native.standardTalent("Combat Training","sm_bash",native.damageStat(0.02),4)),
    p(0,1,"bash_dmg",start("bash",native.withIcon(native.skillDamageTalent("Enhanced Bash","bash",0.06,4),"sm_bash"))),
    p(0,2,"magnum_dmg",start("magnum",native.withIcon(native.skillDamageTalent("Enhanced Magnum Break","magnum",0.06,4),"rk_ignitionbreak"))),
    p(0,3,"combat_haste",native.standardTalent("Combat Haste","cr_spearquicken",native.hasteStat(0.04),4)),
    p(1,0,"giant_slayer",native.standardTalent("Giant Slayer","rk_giantgrowth",native.bossEliteDamageStat(0.04),3)),
    p(1,1,"bash_stun",native.withIcon(native.hitModifierTalent("Fatal Strike","bash",native.stunHitModifier(0.05),t=>`Bash stun chance +${5*Math.max(1,t)}%.`,3),"sm_fatalblow"),"bash_dmg"),
    p(1,2,"magnum_spread",native.withIcon(native.skillModifierTalent("Magnum Spread","rk_windcutter","magnum",{area:0.08},t=>`Magnum Break area +${8*t}% .`,3),"rk_windcutter"),"magnum_dmg"),
    p(2,0,"combat_mastery",{name:"Combat Mastery",icon:"sm_twohand",maxRank:5,stat:(t,e)=>t.ext.swordsmanPhysicalSkillDamage=(t.ext.swordsmanPhysicalSkillDamage??0)+0.03*e,desc:t=>`Physical skill damage +${3*Math.max(1,t)}%.`},"combat_training"),
    p(2,1,"bash_haste",native.withIcon(native.cooldownTalent("Quick Bash","bash",0.06,2),"sm_bash")),
    p(2,2,"magnum_haste",native.withIcon(native.cooldownTalent("Quick Magnum","magnum",0.06,2),"rk_ignitionbreak"),"magnum_dmg"),
    p(3,1,"bash_count",native.withIcon(native.countTalent("Heavy Strike","bash",1,1,"target"),"lk_jointbeat"),"bash_stun"),
    p(3,2,"fire_training",native.skillModifierTalent("Fire Training","rk_ignitionbreak","elem:fire",{dmg:0.04},t=>`Fire damage +${4*Math.max(1,t)}%.`,3)),
    p(4,0,"technique_reach",native.standardTalent("Combat Reach","kn_spearstab",native.areaStat(0.06),2)),
    p(5,1,"bash_reach",native.withIcon(native.rangeTalent("Bash Reach","bash",0.10,2),"sm_bash"),"bash_dmg"),
    p(5,2,"magnum_mark",native.withIcon(native.hitModifierTalent("Magnum Mark","magnum",(t)=>({mark:0.05*t,markTime:4}),t=>`Enemies hit by Magnum receive +${5*t}% damage for 4 s.`,2),"rk_enchantblade"),"magnum_haste"),
    p(6,1,"bash_mastery",start("bash",native.withIcon({...native.comboTalent("Bash Mastery","bash",{reach:0.3,cone:native.bashConeSplashFactor}),desc:()=>native.translateDynamic("Bash range +30% and deals 35% splash damage around the target.")},"sm_bash")),"bash_count"),
    p(6,2,"inferno_magnum",start("magnum",{name:"Inferno Magnum","icon":"mh_magma_flow",maxRank:1,mod:{skill:"magnum",per:{area:0.5}},stat:t=>t.ext.magnumInferno=1,desc:()=>native.translateDynamic("Magnum direct damage -75%, 250% burning damage over 5 s, and 50% more area.")}),"magnum_spread")
  ]},
  { name:"Defense",icon:"sm_endure",desc:"Health, armor, recovery and provoke.",talents:[
    p(0,0,"hard_skin",native.standardTalent("Hardy Constitution","rk_stonehardskin",native.percentMaxHpStat(0.03),5)),
    p(0,1,"endure_duration",start("endure",{name:"Endure Duration",icon:"sm_endure",maxRank:3,stat:(t,e)=>t.ext.endureSecs=(t.ext.endureSecs??0)+e,desc:t=>`Endure duration +${1*t}s.`})),
    p(0,2,"hp_recovery_reinforce",start("hp_recovery",{name:"Recovery Reinforcement",icon:"sm_recovery",maxRank:3,stat:(t,e)=>t.ext.hpRecoveryPerRank=(t.ext.hpRecoveryPerRank??0)+0.001*e,desc:t=>`HP Recovery restores +${0.1*t} percentage points of Max HP per second.`})),
    p(0,3,"war_cry",start("provoke",native.withIcon(native.rangeTalent("War Cry","provoke",0.12,2),"pa_pressure"))),
    p(1,0,"tough_body",native.standardTalent("Tough Body","cr_autoguard",native.armorStat(0.4),5)),
    p(1,1,"endure_heal",native.withStartingSkill("endure",{name:"Resolve",icon:"lk_tensionrelax",maxRank:2,stat:(t,e)=>t.ext.endureHeal=(t.ext.endureHeal??0)+0.05*e,desc:t=>`Activating Endure restores ${5*t}% of missing HP.`}),"endure_duration"),
    p(1,2,"natural_recovery",native.standardTalent("Natural Recovery","sm_recovery",native.regenerationStat(0.24),2),"hard_skin"),
    p(1,3,"provoke_dmg",native.withIcon(native.hitModifierTalent("Improved Provoke","provoke",(t)=>({mark:0.06*t}),t=>`Provoke targets receive +${6*t}% damage.`,2),"pa_pressure"),"war_cry"),
    p(2,0,"guard_stance",{name:"Fortitude",icon:"cr_defender",maxRank:3,stat:(t,e)=>t.ext.guardUp=(t.ext.guardUp??0)+0.15*e,desc:t=>`After 3 s without being hit, reduce the next hit by ${15*Math.max(1,t)}%.`},"tough_body"),
    p(2,1,"endure_haste",native.withIcon(native.cooldownTalent("Quick Endure","endure",0.06,2),"sm_endure")),
    p(2,2,"recovery_haste",native.withIcon(native.cooldownTalent("Quick Recovery","hp_recovery",0.06,2),"sm_recovery")),
    p(2,3,"provoke_haste",native.withIcon(native.cooldownTalent("Quick Provoke","provoke",0.06,2),"pa_pressure")),
    p(3,0,"moving_recovery",native.standardTalent("Moving Recovery","sm_movingrecovery",native.movingRegenerationStat(0.36),2),"natural_recovery"),
    p(3,2,"recovery_duration",{name:"Extended Recovery",icon:"sm_recovery",maxRank:2,stat:(t,e)=>t.ext.hpRecoveryDuration=(t.ext.hpRecoveryDuration??0)+e,desc:t=>`HP Recovery duration +${Math.max(1,t)}s.`},"hp_recovery_reinforce"),
    p(3,3,"provoke_duration",{name:"Persistent Provoke",icon:"pa_pressure",maxRank:2,stat:(t,e)=>t.ext.provokeDuration=(t.ext.provokeDuration??0)+e,desc:t=>`Provoke duration +${Math.max(1,t)}s.`}),
    p(4,0,"immovable",native.standardTalent("Immovable","rk_refresh",native.stationaryRegenerationStat(0.6),2),"natural_recovery"),
    p(4,1,"pressure",native.standardTalent("Pressure","lg_prestige",native.stunChanceStat(0.05),2)),
    p(5,0,"combat_toughness",{name:"Combat Toughness",icon:"lk_tensionrelax",maxRank:2,stat:(t,e)=>t.ext.wallRage=(t.ext.wallRage??0)+0.05*e,desc:t=>`Hits taken increase damage dealt +${5*t}%, up to 2 layers for 10 s.`},"tough_body"),
    p(6,1,"endure_mastery",start("endure",{name:"Endure Mastery","icon":"sm_endure",maxRank:1,stat:t=>t.ext.endureMastery=1,desc:()=>native.translateDynamic("Activation grants 10% damage reduction; each hit adds 5%, up to 3 layers.")}),"endure_heal"),
    p(6,2,"survival_instinct",start("hp_recovery",{name:"Survival Instinct","icon":"sm_recovery",maxRank:1,stat:t=>t.ext.survivalInstinct=1,desc:()=>native.translateDynamic("Below 80% HP, HP Recovery efficiency rises linearly to 2x at 20% HP.")}),"recovery_duration")
  ]}
  ];
};
