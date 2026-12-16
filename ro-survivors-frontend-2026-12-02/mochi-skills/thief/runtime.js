import { translations } from "../translations.js";
import { thiefContent, registerThiefSkills, registerThiefPassives, registerThiefTalents } from "./index.js";
import { createContentAPI } from "../registry/skill-api.js";
import { createClassMetadata } from "../registry/class-api.js";

export function classMetadata(native){ installTranslations(native); return createClassMetadata(thiefContent.class, native.translations); }

export function createThiefIntegration(native){
let devDoubleAttackRegistered=false, thiefContentAPI;
function registerDevDoubleAttack() {
  if (devDoubleAttackRegistered) return;
  thiefContentAPI = createContentAPI({
    skills: native.skills,
    translations: native.translations,
    targeting: native.targeting,
    referenceCooldowns: native.referenceCooldowns,
    tags: native.skillTags,
    deities: native.deityEffects,
    upgrades: native.skillUpgrades,
    register: native.registerSkill,
    registerPassive: native.registerPassive,
    runtime: {
      Skill: native.MeleeSkill,
      ProjectileSkill: native.ProjectileSkill,
      BuffSkill: native.BuffSkill,
      constant: native.constant,
      relativeScale: native.relativeScale,
      damageDivisor: native.damageDivisor,
      getLanguage: () => native.settings.lang,
      faceTarget: native.faceTarget,
      animateAttack: native.animateAttack,
      hitEffect: native.hitEffect,
      particleEffect: (x, y, c) => native.particleEffect(x, y, native.effectTexture(c.texture), c.count, c.tint, c.duration, c.spread, c.scale),
      poisonArrow: (game, c) => new native.PoisonArrowEffect(game, c.scale, c.poisoned),
      sandstorm: native.sandstorm,
      coneEffect: native.coneEffect,
      cosAngle: native.cosAngle,
      sinAngle: native.sinAngle,
      sprite: native.tintedSpriteModel,
      stoneShatter: native.stoneShatter,
      stoneRicochet: (game, target, damage) => native.stoneRicochet(game, target, damage, native.stoneRicochetCount, /* @__PURE__ */ new Set([target])),
      playSound: (sound, volume) => native.sound.play(sound, volume),
      talentEnabled: native.talentValue,
      hidingFan: native.hidingFan,
      hidingDeity: (game) => {
        const player = game.player;
        game.addFx(native.groundParticleEffect(game, player.x, player.y, native.hidingSmokeRadius * 0.8, 1200, [10132132, 13158608, 6974068], 0.45));
        for (const enemy of game.enemiesInRadius(player.x, player.y, native.hidingSmokeRadius)) game.applyStatus(enemy, { blind: native.hidingSmokeBlindDuration, knock: thiefContent.skillsById.hiding.deity.smokeKnockback, fromX: player.x, fromY: player.y });
      }
    }
  });
  registerThiefSkills(thiefContentAPI, "initial");
  devDoubleAttackRegistered = true;
}
return {initial:registerDevDoubleAttack, attacks(){registerThiefSkills(thiefContentAPI,"attacks")}, buffs(){registerThiefSkills(thiefContentAPI,"buffs")}, passives(){registerThiefPassives(thiefContentAPI)}};
}

export function registerThiefTree(native){ registerThiefTalents({ register: native.registerTalentTree, skills: native.skills, translations: native.translations, stat: native.standardTalent, compositeStat: native.compositeTalent, skillDamage: native.skillDamageTalent, cooldown: native.cooldownTalent, count: native.countTalent, range: native.rangeTalent, skillModifier: native.skillModifierTalent, hitModifier: native.hitModifierTalent, icon: native.withIcon, learn: native.withStartingSkill, translate: native.translateDynamic, formatTime: native.formatNumber, stats: { poisonDamage: native.poisonDamageStat, poisonSlow: native.poisonSlowStat, criticalChance: native.criticalChanceStat, area: native.areaStat, poisonDuration: native.poisonDurationStat, poisonFast: native.poisonFasterStat, criticalDamage: native.criticalDamageStat, poisonVulnerability: native.poisonVulnerabilityStat, flee: native.fleeStat, movementSpeed: native.movementSpeedStat, regeneration: native.regenerationStat, haste: native.hasteStat, backslide: native.movingRegenerationStat, armor: native.armorStat, damage: native.damageStat } }); }

function installTranslations(native){for(const [lang,entries] of Object.entries(translations))Object.assign(native.translations[lang],entries);}
