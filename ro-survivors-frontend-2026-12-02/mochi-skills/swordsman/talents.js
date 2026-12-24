import { bashMomentumConfig, swordMasteryConfig } from "./mechanics/config.js";
import { swordsmanText, translateSwordsmanMessage, translateSwordsmanSupplement } from "./talent-i18n.js";

// Native talent declarations; compiled lazily at the original engine registration site.
export const createTalentTree = native => {
  const hasteSkills = {
    sword_haste: "sword_mastery", berserk_haste: "auto_berserk",
    bash_haste: "bash", magnum_haste: "magnum", endure_haste: "endure",
    recovery_haste: "hp_recovery", provoke_haste: "provoke"
  };
  const arrowRoutes = {
    combat_toughness: "near-left"
  };
  const p = (row, col, key, spec, prerequisite) => {
    const localized = { ...spec, name: `mochi.swordsman.talent.${key}` };
    if (key in arrowRoutes) localized.reqRoute = arrowRoutes[key];
    if (key in hasteSkills) {
      localized.desc = rank => translateSwordsmanSupplement(native.settings.lang, "skillHaste", {
        skill: swordsmanText(native.settings.lang, `mochi.swordsman.skill.${hasteSkills[key]}`),
        n: 6 * Math.max(1, rank)
      });
    } else if (key === "combat_haste" || key === "basic_attack") {
      localized.desc = rank => translateSwordsmanSupplement(native.settings.lang, key, {
        n: (key === "combat_haste" ? 4 : 8) * Math.max(1, rank)
      });
    }
    return native.talentPosition(row, col, key, localized, prerequisite);
  };
  const message = (key, vars) => translateSwordsmanMessage(native.settings.lang, key, vars);
  const start = (skill, spec) => native.withStartingSkill(skill, spec);
  return [
  { name: "Swordsmanship", icon: "sm_sword", desc: "Sword Mastery and berserk specialization.", talents: [
    p(0,4,"tempered",native.standardTalent("Sharpened Blade","kn_onehand",native.criticalChanceStat(0.01),3)),
    p(0,1,"sword_advance",native.withIcon(native.skillDamageTalent("Sword Mastery Training","sword_mastery",0.06,4),"sm_sword")),
    p(0,2,"berserk_advance",{name:"Berserk Reinforcement",icon:"sm_autoberserk",maxRank:3,stat:(t,e)=>t.ext.autoBerserkDamage=(t.ext.autoBerserkDamage??0)+0.02*e,desc:t=>message("Auto Berserk physical damage bonus +{n} percentage points.",{n:2*Math.max(1,t)})}),
    p(0,0,"march",native.standardTalent("March","cr_spearquicken",native.movementSpeedStat(0.03),2)),
    p(1,3,"basic_attack",native.withIcon(native.skillDamageTalent("Basic Attack Training",native.basicAttackKey,0.08,3),"lg_moonslasher")),
    p(1,1,"sword_haste",native.withIcon(native.cooldownTalent("Sword Mastery Haste","sword_mastery",0.06,2),"sm_sword"),"sword_advance"),
    p(1,2,"berserk_duration",native.withIcon({name:"Long Berserk",icon:"sm_autoberserk",maxRank:2,stat:(t,e)=>t.ext.autoBerserkDuration=(t.ext.autoBerserkDuration??0)+e,desc:t=>message("Auto Berserk lasts {n} s longer.",{n:Math.max(1,t)})},"sm_autoberserk"),"berserk_advance"),
    p(1,4,"deep_cut",native.standardTalent("Deep Cut","lk_headcrush",native.criticalDamageStat(0.10),2),"tempered"),
    p(2,0,"weapon_training",native.standardTalent("Weapon Proficiency","kn_pierce",native.meleePowerStat(0.025),2)),
    p(2,1,"continuous_sword",native.withIcon({name:"Continuous Sword","icon":"sm_bash",maxRank:swordMasteryConfig.maxTalentHits,stat:(t,e)=>t.ext.swordMasteryHits=(t.ext.swordMasteryHits??0)+e,desc:t=>message("Sword Mastery: +{n} combo hits.",{n:Math.max(1,t)})},"sm_sword"),"sword_haste"),
    p(2,2,"berserk_haste",native.withIcon(native.cooldownTalent("Quick Berserk","auto_berserk",0.06,2),"sm_autoberserk"),"berserk_duration"),
    p(3,0,"one_hand",native.withWeaponRestriction(native.standardTalent("One-Handed Sword","kn_onehand",native.damageStat(0.03),2),["검"]),"weapon_training"),
    p(3,1,"precise_sword",native.withIcon(native.hitModifierTalent("Precise Sword","sword_mastery",t=>({critBonus:0.03*t}),t=>message("Sword Mastery critical chance +{n}%.",{n:3*Math.max(1,t)}),2),"sm_sword"),"continuous_sword"),
    p(3,2,"battle_frenzy",{...native.standardTalent("Battle Frenzy","lg_rageburst",native.lowHpDamageStat(0.08)),maxRank:1,gearStat:{weapons:["양손검"],stat:(t,e)=>{native.lowHpDamageStat(0.08).apply(t,e);native.meleeReachStat(0.25).apply(t,1);}},desc:()=>message("+8% damage at low HP. With a two-handed sword, another +8% and +25% melee reach.")},"berserk_haste"),
    p(3,3,"sweep",native.basicAttackConeTalent("Sweep","lg_cannonspear"),"basic_attack"),
    p(4,0,"two_hand",native.withWeaponRestriction(native.standardTalent("Two-Handed Weapon","sm_twohand",native.areaStat(0.04),2),["양손검","양손창"]),"one_hand"),
    p(5,3,"bloodthirst",native.standardTalent("Bloodthirst","rk_deathbound",native.lowHpBleedStat(0.15),2),"sweep"),
    p(5,0,"weapon_reach",native.compositeTalent("Weapon Reach","kn_spearstab",[native.meleeReachStat(0.10)],1),"two_hand"),
    p(6,1,"sword_mastery_ramp",start("sword_mastery",{name:"Sword Mastery Ramp","icon":"sm_sword",maxRank:1,stat:t=>t.ext.swordMasteryRamp=1,desc:()=>message("Each successful hit on the original target increases the next base Sword Mastery hit by 15%.")}),"precise_sword"),
    p(6,2,"adversity",start("auto_berserk",{name:"Adversity","icon":"sm_autoberserk",maxRank:1,stat:t=>t.ext.adversity=1,desc:()=>message("Auto Berserk physical damage scales with current HP.")}),"battle_frenzy")
  ]},
  { name:"Combat Arts",icon:"sm_bash",desc:"Bash and Magnum Break combat techniques.",talents:[
    p(0,0,"combat_training",native.standardTalent("Combat Training","sm_bash",native.damageStat(0.02),4)),
    p(0,1,"bash_dmg",native.withIcon(native.skillDamageTalent("Enhanced Bash","bash",0.06,4),"sm_bash")),
    p(0,2,"magnum_dmg",native.withIcon(native.skillDamageTalent("Enhanced Magnum Break","magnum",0.06,4),"rk_ignitionbreak")),
    p(0,3,"combat_haste",native.standardTalent("Combat Haste","cr_spearquicken",native.hasteStat(0.04),4)),
    p(1,3,"giant_slayer",native.standardTalent("Giant Slayer","rk_giantgrowth",native.bossEliteDamageStat(0.04),3)),
    p(1,1,"bash_stun",native.withIcon(native.hitModifierTalent("Fatal Strike","bash",native.stunHitModifier(0.05),t=>message("Bash stun chance +{n}%.",{n:5*Math.max(1,t)}),3),"sm_fatalblow"),"bash_dmg"),
    p(1,2,"magnum_spread",native.withIcon(native.skillModifierTalent("Magnum Spread","rk_windcutter","magnum",{area:0.08},t=>message("Magnum Break area +{n}%.",{n:8*Math.max(1,t)}),3),"rk_windcutter"),"magnum_dmg"),
    p(2,0,"combat_mastery",{name:"Combat Mastery",icon:"sm_twohand",maxRank:5,stat:(t,e)=>t.ext.swordsmanPhysicalSkillDamage=(t.ext.swordsmanPhysicalSkillDamage??0)+0.03*e,desc:t=>message("Physical skill damage +{n}%.",{n:3*Math.max(1,t)})},"combat_training"),
    p(2,1,"bash_haste",native.withIcon(native.cooldownTalent("Quick Bash","bash",0.06,2),"sm_bash"),"bash_stun"),
    p(2,2,"magnum_haste",native.withIcon(native.cooldownTalent("Quick Magnum","magnum",0.06,2),"rk_ignitionbreak"),"magnum_spread"),
    p(2,3,"double_slash",native.standardTalent("Double Slash","rk_hundredspear",native.doubleChanceStat(0.02),2)),
    p(3,1,"bash_count",native.withIcon(native.countTalent("Heavy Strike","bash",1,1,"objetivo"),"lk_jointbeat"),"bash_haste"),
    p(3,3,"fire_training",native.skillModifierTalent("Fire Training","rk_ignitionbreak","elem:fire",{dmg:0.04},t=>message("Fire damage +{n}%.",{n:4*Math.max(1,t)}),3)),
    p(4,3,"technique_reach",native.standardTalent("Combat Reach","kn_spearstab",native.areaStat(0.06),3)),
    p(5,1,"bash_reach",native.withIcon(native.rangeTalent("Bash Reach","bash",0.10,2),"sm_bash"),"bash_count"),
    p(5,2,"magnum_mark",native.withIcon(native.hitModifierTalent("Magnum Mark","magnum",(t)=>({mark:0.05*t,markTime:4}),t=>message("Enemies hit by Magnum Break receive +{n}% damage for 4 s.",{n:5*Math.max(1,t)}),2),"rk_enchantblade"),"magnum_haste"),
    p(6,1,"bash_mastery",start("bash",{name:"Bash Mastery",icon:"sm_bash",maxRank:1,stat:t=>t.ext.bashMomentum=1,desc:()=>message("Other direct physical attacks build Momentum, up to {max} stacks. The next Bash consumes all stacks for +{n}% damage per stack.",{max:bashMomentumConfig.maxStacks,n:Math.round(bashMomentumConfig.damagePerStack*100)})}),"bash_reach"),
    p(6,2,"inferno_magnum",start("magnum",{name:"Inferno Magnum","icon":"mh_magma_flow",maxRank:1,mod:{skill:"magnum",per:{area:0.5}},stat:t=>t.ext.magnumInferno=1,desc:()=>message("Magnum Break direct damage -75%, 250% burning damage over 5 s, and 50% more area.")}),"magnum_mark")
  ]},
  { name:"Defense",icon:"sm_endure",desc:"Health, armor, recovery and provoke.",talents:[
    p(0,0,"hard_skin",native.standardTalent("Hardy Constitution","rk_stonehardskin",native.percentMaxHpStat(0.03),5)),
    p(0,1,"endure_duration",{name:"Endure Duration",icon:"sm_endure",maxRank:3,stat:(t,e)=>t.ext.endureSecs=(t.ext.endureSecs??0)+e,desc:t=>message("Endure duration +{n} s.",{n:Math.max(1,t)})}),
    p(0,2,"hp_recovery_reinforce",{name:"Recovery Reinforcement",icon:"sm_recovery",maxRank:3,stat:(t,e)=>t.ext.hpRecoveryPerRank=(t.ext.hpRecoveryPerRank??0)+0.001*e,desc:t=>message("HP Recovery restores +{n} percentage points of Max HP per second.",{n:(0.1*Math.max(1,t)).toFixed(1)})}),
    p(0,3,"war_cry",native.withIcon(native.rangeTalent("War Cry","provoke",0.12,2),"pa_pressure")),
    p(1,4,"tough_body",native.standardTalent("Tough Body","cr_autoguard",native.armorStat(0.4),5)),
    p(1,1,"endure_heal",{name:"Resolve",icon:"lk_tensionrelax",maxRank:2,stat:(t,e)=>t.ext.endureHeal=(t.ext.endureHeal??0)+0.05*e,desc:t=>message("Activating Endure restores {n}% of missing HP.",{n:5*Math.max(1,t)})},"endure_duration"),
    p(1,0,"natural_recovery",native.standardTalent("Natural Recovery","sm_recovery",native.regenerationStat(0.24),2),"hard_skin"),
    p(1,3,"provoke_dmg",native.withIcon(native.hitModifierTalent("Improved Provoke","provoke",(t)=>({mark:0.06*t}),t=>message("Provoke targets receive +{n}% damage.",{n:6*Math.max(1,t)}),2),"pa_pressure"),"war_cry"),
    p(2,4,"guard_stance",{name:"Fortitude",icon:"cr_defender",maxRank:3,stat:(t,e)=>t.ext.guardUp=(t.ext.guardUp??0)+0.15*e,desc:t=>message("After 3 s without being hit, reduce the next hit by {n}%.",{n:15*Math.max(1,t)})},"tough_body"),
    p(2,1,"endure_haste",native.withIcon(native.cooldownTalent("Quick Endure","endure",0.06,2),"sm_endure"),"endure_heal"),
    p(2,2,"recovery_haste",native.withIcon(native.cooldownTalent("Quick Recovery","hp_recovery",0.06,2),"sm_recovery"),"hp_recovery_reinforce"),
    p(2,3,"provoke_haste",native.withIcon(native.cooldownTalent("Quick Provoke","provoke",0.06,2),"pa_pressure"),"provoke_dmg"),
    p(3,0,"moving_recovery",native.standardTalent("Moving Recovery","sm_movingrecovery",native.movingRegenerationStat(0.36),2),"natural_recovery"),
    p(3,2,"recovery_duration",{name:"Extended Recovery",icon:"sm_recovery",maxRank:2,stat:(t,e)=>t.ext.hpRecoveryDuration=(t.ext.hpRecoveryDuration??0)+e,desc:t=>message("HP Recovery duration +{n} s.",{n:Math.max(1,t)})},"recovery_haste"),
    p(3,3,"provoke_duration",{name:"Persistent Provoke",icon:"pa_pressure",maxRank:2,stat:(t,e)=>t.ext.provokeDuration=(t.ext.provokeDuration??0)+e,desc:t=>message("Provoke duration +{n} s.",{n:Math.max(1,t)})},"provoke_haste"),
    p(4,0,"immovable",native.standardTalent("Immovable","rk_refresh",native.stationaryRegenerationStat(0.6),2)),
    p(4,4,"pressure",native.standardTalent("Pressure","lg_prestige",native.stunChanceStat(0.05),2)),
    p(5,4,"combat_toughness",{name:"Combat Toughness",icon:"lk_tensionrelax",maxRank:2,stat:(t,e)=>t.ext.wallRage=(t.ext.wallRage??0)+0.05*e,desc:t=>message("Hits taken increase damage dealt +{n}%, up to 2 layers for 10 s.",{n:5*Math.max(1,t)})}),
    p(6,1,"endure_mastery",start("endure",{name:"Endure Mastery","icon":"sm_endure",maxRank:1,stat:t=>t.ext.endureMastery=1,desc:()=>message("Activation grants 10% damage reduction; each hit adds 5%, up to 3 layers.")}),"endure_haste"),
    p(6,2,"survival_instinct",start("hp_recovery",{name:"Survival Instinct","icon":"sm_recovery",maxRank:1,stat:t=>t.ext.survivalInstinct=1,desc:()=>message("Below 80% HP, HP Recovery efficiency rises linearly to 2x at 20% HP.")}),"recovery_duration")
  ]}
  ].map((branch, index) => ({ ...branch, name: `mochi.swordsman.branch.${index}`, desc: `mochi.swordsman.branchDesc.${index}` }));
};
