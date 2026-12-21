// Engine-facing adapters. Native values are resolved only at the existing registration sites.
export function createNinjaSkillContext(native) {
  return {
    skills: native.skills,
    translations: native.translations,
    targeting: native.targeting,
    referenceCooldowns: native.referenceCooldowns,
    tags: native.skillTags,
    deities: native.deityEffects,
    upgrades: native.skillUpgrades,
    castMetadata: native.castMetadata,
    register: native.registerSkill,
    registerPassive: native.registerPassive,
    hooks: native.hooks,
    language: () => native.settings.lang,
    constructors: { Container: native.Container, Sprite: native.Sprite },
    deity: {
      damage: native.deityDamage, area: native.deityArea, count: native.deityCount,
      pierce: () => native.deityPierceEffect, splash: native.deitySplash, percent: native.formatPercent
    },
    engine: {
      ProjectileSkill: native.ProjectileSkill, TargetedStrikeSkill: native.TargetedStrikeSkill,
      spawnProjectile: native.spawnProjectile, combatRandom: native.combatRandom,
      unitsPerMeter: native.unitsPerMeter,
      AuraSkill: native.AuraSkill, BuffSkill: native.BuffSkill, constant: native.constant,
      relativeScale: native.relativeScale, steppedCount: native.steppedCount,
      tintedSpriteModel: native.tintedSpriteModel, hitEffect: native.hitEffect,
      sprite: native.spriteEffect, followEffect: native.followEffect, talentValue: native.talentValue,
      faceTarget: native.faceTarget, animateAttack: native.animateAttack,
      playSound: (...args) => native.sound.play(...args),
      ringBurstEffect: (x, y, r, color, lift) =>
        native.liftEffect(native.ringBurstEffect(x, y, r, color), lift)
    }
  };
}

export function createNinjaTalentContext(native) {
  return {
    translations: native.translations, register: native.registerTalentTree,
    position: native.talentPosition,
    helpers: {
      standard: native.standardTalent, composite: native.compositeTalent,
      skillDamage: native.skillDamageTalent, cooldown: native.cooldownTalent,
      range: native.rangeTalent, count: native.countTalent, pierce: native.pierceTalent,
      hitModifier: native.hitModifierTalent, icon: native.withIcon, stat: native.standardTalent,
      combo: native.comboTalent, damage: native.damageStat, projectileSpeed: native.projectileSpeedStat,
      // Preserve the original helper alias: "chest" previously resolved to the zeny gain stat.
      chest: native.zenyGainStat, area: native.areaStat, haste: native.hasteStat,
      castHaste: native.castHasteStat, criticalChance: native.criticalChanceStat,
      criticalDamage: native.criticalDamageStat, movementSpeed: native.movementSpeedStat,
      bossUndeadDamage: native.bossUndeadDamageStat, damageReduction: native.damageReductionStat,
      flee: native.fleeStat, doubleChance: native.doubleChanceStat, formatNumber: native.formatNumber
    }
  };
}
