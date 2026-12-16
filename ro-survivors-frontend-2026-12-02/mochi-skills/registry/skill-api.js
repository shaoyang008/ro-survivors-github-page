import { validateMetadata, registerActive, registerPassive as registerPassiveDefinition } from "./index.js";

var weapons = { dagger: "단검" };
var passiveStats = /* @__PURE__ */ new Set(["doubleChance", "flee", "speedMult", "extraGemChance"]);
function createDeityEffects(deity, helpers) {
  if (!deity || typeof deity.effects !== "function") throw new Error("Invalid deity effects definition");
  const effects = deity.effects(helpers, deity);
  if (!Array.isArray(effects) || !effects.length || effects.some((effect) => typeof effect.text !== "function" || typeof effect.mod !== "function")) {
    throw new Error("Invalid deity effects");
  }
  return effects;
}
function legacySkillType(classification) {
  if (classification.type === "buff" && classification.targeting === "self") return "buff";
  if (classification.type === "projectile" && classification.targeting === "single") return "projectile";
  if (classification.type === "melee" && classification.targeting === "single") return "single";
  if (classification.type === "melee" && classification.targeting === "area") return "aoe";
  throw new Error("Unsupported skill classification");
}
function createContentAPI({ skills: skills2, translations: translations3, targeting, referenceCooldowns, tags, deities, upgrades, register, registerPassive, runtime }) {
  const api = {
    runtime: {
      Skill: runtime.Skill,
      ProjectileSkill: runtime.ProjectileSkill,
      BuffSkill: runtime.BuffSkill,
      faceTarget: runtime.faceTarget,
      animateAttack: runtime.animateAttack,
      hitEffect: runtime.hitEffect,
      particleEffect: runtime.particleEffect,
      poisonArrow: runtime.poisonArrow,
      sandstorm: runtime.sandstorm,
      coneEffect: runtime.coneEffect,
      cosAngle: runtime.cosAngle,
      sinAngle: runtime.sinAngle,
      sprite: runtime.sprite,
      stoneShatter: runtime.stoneShatter,
      stoneRicochet: runtime.stoneRicochet,
      playSound: runtime.playSound,
      talentEnabled: runtime.talentEnabled,
      hidingFan: runtime.hidingFan,
      hidingDeity: runtime.hidingDeity
    },
    scale(specification) {
      if (specification?.type === "constant" && Number.isFinite(specification.value)) {
        if (typeof runtime.constant !== "function") throw new Error("Missing runtime capability: constant");
        return runtime.constant(specification.value);
      }
      if (specification?.type === "relativePerLevel" && Number.isFinite(specification.base) && Number.isFinite(specification.perLevel)) {
        if (typeof runtime.relativeScale !== "function") throw new Error("Missing runtime capability: relativeScale");
        return runtime.relativeScale(specification.base, specification.perLevel);
      }
      throw new Error("Unsupported scaling specification");
    },
    meleeStats(stats) {
      const damage = stats.damageUsesDivisor ? stats.damage / runtime.damageDivisor : stats.damage;
      return {
        cd: runtime.constant(stats.cooldown),
        dmg: stats.damagePerLevel === void 0 ? runtime.constant(damage) : runtime.relativeScale(damage, stats.damagePerLevel),
        range: stats.rangePerLevel === void 0 ? runtime.constant(stats.range) : runtime.relativeScale(stats.range, stats.rangePerLevel)
      };
    },
    projectileStats(stats) {
      const damage = stats.damageUsesDivisor ? stats.damage / runtime.damageDivisor : stats.damage;
      return {
        cd: runtime.constant(stats.cooldown),
        dmg: runtime.relativeScale(damage, stats.damagePerLevel),
        count: runtime.constant(stats.count),
        speed: stats.speed,
        aim: stats.aim,
        radius: stats.radius,
        life: stats.lifetime,
        spin: stats.spin,
        sound: stats.sound,
        openFan: stats.openFan,
        countCards: stats.countCards,
        targetCards: stats.targetCards,
        aspects: stats.aspects
      };
    },
    weaponAllowed(game, allowed) {
      return allowed.some((weapon) => game.loadout.weapon?.wtype === weapons[weapon]);
    },
    registerPassive(definition) {
      const { id: id2, name, description, classification, effects } = definition;
      validateMetadata(definition, "passive");
      if (typeof description.en !== "string" || typeof description["zh-TW"] !== "string" || typeof definition.descriptionKey !== "string" || !definition.descriptionKey) {
        throw new Error("Invalid passive metadata");
      }
      if (skills2[id2]) throw new Error(`Skill ID is already registered: ${id2}`);
      if (!classification || classification.type !== "passive" || classification.targeting !== "self" || !Array.isArray(effects) || !effects.length || effects.some((effect) => effect.type !== "stat" || !passiveStats.has(effect.stat) || !Number.isFinite(effect.perRank))) {
        throw new Error(`Unsupported passive effect: ${id2}`);
      }
      if (typeof registerPassive !== "function") throw new Error("Missing runtime capability: registerPassive");
      for (const language of ["en", "zh-TW"]) {
        if (!translations3[language]) throw new Error(`Unsupported language: ${language}`);
      }
      for (const language of ["en", "zh-TW"]) {
        translations3[language][name.en] = name[language];
        translations3[language][definition.descriptionKey] = description[language];
      }
      registerPassiveDefinition(registerPassive, definition, name.en, () => definition.descriptionKey);
    },
    registerSkill(definition) {
      const { id: id2, name, description, classification, requirements, stats, deity } = definition;
      validateMetadata(definition, "skill");
      if (typeof definition.behavior !== "function") {
        throw new Error("Invalid skill metadata");
      }
      if (skills2[id2]) throw new Error(`Skill ID is already registered: ${id2}`);
      if (definition.registryMetadata === "source") {
        const descriptionKeysValid = Array.isArray(definition.descriptionKeys) && definition.descriptionKeys.length === 2 && definition.descriptionKeys.every((key) => typeof key === "string" && !!key);
        const expectedType = classification ? legacySkillType(classification) : void 0;
        if (!descriptionKeysValid && typeof definition.descriptionKey !== "function" || !classification || !["melee", "projectile", "buff"].includes(classification.type) || !expectedType || classification.type === "projectile" && classification.targeting !== "single" || classification.type === "buff" && classification.targeting !== "self" || classification.damageType !== (classification.type === "buff" ? "none" : "physical") || !["neutral", "earth"].includes(classification.element) || !Array.isArray(classification.tags) || targeting[id2] !== expectedType || JSON.stringify(tags[id2]) !== JSON.stringify(classification.tags) || !requirements || !Array.isArray(requirements.weapons) || requirements.weapons.length !== 0 || !stats || !Number.isFinite(stats.cooldown) || stats.cooldown < 0 || !Number.isFinite(stats.referenceCooldown) || referenceCooldowns[id2] !== stats.referenceCooldown || classification.type !== "buff" && (!Number.isFinite(stats.damage) || stats.damage < 0 || typeof stats.damageUsesDivisor !== "boolean" || !Number.isFinite(stats.damagePerLevel)) || classification.type === "melee" && (!Number.isFinite(stats.range) || stats.range < 0) || stats.rangePerLevel !== void 0 && !Number.isFinite(stats.rangePerLevel) || !Array.isArray(definition.upgrades) || upgrades[id2] !== definition.upgrades || definition.upgrades.some((card) => typeof card.key !== "string" || !card.key || typeof card.label !== "string" || !card.label || !Number.isFinite(card.base) || !Number.isFinite(card.step) || !["pct", "s"].includes(card.fmt)) || new Set(definition.upgrades.map((card) => card.key)).size !== definition.upgrades.length || typeof deity?.effects !== "function" || !Array.isArray(deities[id2])) {
          throw new Error(`Invalid source-backed skill definition: ${id2}`);
        }
        if (!Array.isArray(definition.requiredCapabilities) || definition.requiredCapabilities.some((capability) => typeof runtime[capability] !== "function") || !Number.isFinite(runtime.damageDivisor) || runtime.damageDivisor <= 0) {
          throw new Error(`Missing runtime capabilities: ${id2}`);
        }
        if (typeof definition.validate !== "function") throw new Error(`Missing custom validation: ${id2}`);
        definition.validate(definition);
        registerActive(register, definition, name.en,
          (level) => descriptionKeysValid ? definition.descriptionKeys[level === 1 ? 0 : 1] : definition.descriptionKey(level, definition),
          (skillId) => definition.behavior(skillId, api, definition)
        );
        return;
      }
      if (!Array.isArray(description.en) || description.en.length !== 2 || !Array.isArray(description["zh-TW"]) || description["zh-TW"].length !== 2) {
        throw new Error(`Invalid localized metadata: ${id2}`);
      }
      if (!classification || classification.type !== "melee" || classification.targeting !== "single" || classification.damageType !== "physical" || classification.element !== "neutral" || !Array.isArray(classification.tags) || classification.tags.some((tag) => typeof tag !== "string")) {
        throw new Error(`Unsupported skill classification: ${id2}`);
      }
      if (!requirements || !Array.isArray(requirements.weapons) || !requirements.weapons.length || requirements.weapons.some((weapon) => !Object.prototype.hasOwnProperty.call(weapons, weapon))) {
        throw new Error(`Unsupported weapon requirement: ${id2}`);
      }
      if (!stats || !Number.isFinite(stats.damage) || stats.damage < 0 || typeof stats.damageUsesDivisor !== "boolean" || !Number.isFinite(stats.cooldown) || stats.cooldown < 0 || !Number.isFinite(stats.range) || stats.range < 0 || !Number.isFinite(stats.referenceCooldown) || stats.referenceCooldown < 0 || !Number.isInteger(stats.hitCount) || stats.hitCount < 1) {
        throw new Error(`Invalid skill stats: ${id2}`);
      }
      if (!Array.isArray(definition.upgrades) || definition.upgrades.some((card) => !card.key || !card.labelKey || !card.name || !card.name.en || !card.name["zh-TW"] || !Number.isFinite(card.base) || !Number.isFinite(card.step) || !Array.isArray(card.byRarity) || card.byRarity.length !== 5 || card.byRarity.some((value) => !Number.isFinite(value)) || card.fmt !== "pct") || new Set(definition.upgrades.map((card) => card.key)).size !== definition.upgrades.length) {
        throw new Error(`Invalid upgrades: ${id2}`);
      }
      if (!deity || !deity.name || !deity.name.en || !deity.name["zh-TW"] || !deity.description || !deity.description.en || !deity.description["zh-TW"] || typeof deity.descriptionKey !== "string" || !deity.descriptionKey) {
        throw new Error(`Invalid deity: ${id2}`);
      }
      if (definition.validate !== void 0) {
        if (typeof definition.validate !== "function") throw new Error(`Invalid custom validation: ${id2}`);
        definition.validate(definition);
      }
      if (!definition.translations || typeof definition.translations !== "object") {
        throw new Error(`Invalid translations: ${id2}`);
      }
      for (const language of [...Object.keys(definition.translations), "zh-TW"]) {
        if (!translations3[language]) throw new Error(`Unsupported language: ${language}`);
      }
      if (!translations3.en) throw new Error("Unsupported language: en");
      for (const card of definition.upgrades) {
        for (const language of ["en", "zh-TW"]) {
          const labelKey = card.languageLabelKeys?.[language] || card.labelKey;
          const label = definition.translations[language]?.[labelKey] ?? translations3[language][labelKey];
          if (label !== card.name[language]) throw new Error(`Upgrade label does not match ${language}: ${card.key}`);
        }
      }
      for (const capability of ["Skill", "constant", "getLanguage", "faceTarget", "animateAttack", "hitEffect"]) {
        if (typeof runtime[capability] !== "function") throw new Error(`Missing runtime capability: ${capability}`);
      }
      if (!Number.isFinite(runtime.damageDivisor) || runtime.damageDivisor <= 0) {
        throw new Error("Invalid runtime damage divisor");
      }
      const legacyUpgrades = definition.upgrades.map(({ name: cardName, labelKey, languageLabelKeys, ...card }) => {
        if (!languageLabelKeys) return { ...card, label: labelKey };
        return { ...card, get label() {
          return languageLabelKeys[runtime.getLanguage()] || labelKey;
        } };
      });
      for (const [language, entries] of Object.entries(definition.translations)) {
        Object.assign(translations3[language], entries);
      }
      translations3.en[deity.descriptionKey] = deity.description.en;
      translations3["zh-TW"][deity.descriptionKey] = deity.description["zh-TW"];
      for (let i = 0; i < description.en.length; i++) {
        translations3["zh-TW"][description.en[i]] = description["zh-TW"][i];
      }
      translations3["zh-TW"][name.en] = name["zh-TW"];
      targeting[id2] = classification.targeting;
      referenceCooldowns[id2] = stats.referenceCooldown;
      tags[id2] = classification.tags;
      deities[id2] = [{ text: () => deity.descriptionKey, mod: () => {
      } }];
      upgrades[id2] = legacyUpgrades;
      registerActive(register, definition, name.en,
        (level) => description.en[level === 1 ? 0 : 1],
        (skillId) => definition.behavior(skillId, api, definition)
      );
    }
  };
  return api;
}

export { legacySkillType, createContentAPI, createDeityEffects };
