// src/content/api.js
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
function validateMetadata(definition, kind) {
  const { id: id2, name, description } = definition;
  if (definition.schemaVersion !== 1) throw new Error("Unsupported skill schema version");
  if (typeof id2 !== "string" || !/^[a-z][a-z0-9_]*$/.test(id2) || typeof definition.job !== "string" || !definition.job || typeof definition.icon !== "string" || !definition.icon || !Number.isInteger(definition.maxLevel) || definition.maxLevel < 1 || !name || typeof name.en !== "string" || !name.en || typeof name["zh-TW"] !== "string" || !name["zh-TW"] || !description || !["en", "zh-TW"].every((language) => {
    const value = description[language];
    return typeof value === "string" ? !!value : Array.isArray(value) && value.length > 0 && value.every((text) => typeof text === "string" && !!text);
  })) {
    throw new Error(`Invalid ${kind} metadata`);
  }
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
      registerPassive(
        id2,
        name.en,
        definition.icon,
        definition.maxLevel,
        () => definition.descriptionKey,
        (stats, rank) => {
          for (const effect of effects) stats[effect.stat] += effect.perRank * rank;
        }
      );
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
        register(
          id2,
          name.en,
          definition.icon,
          (level) => descriptionKeysValid ? definition.descriptionKeys[level === 1 ? 0 : 1] : definition.descriptionKey(level, definition),
          (skillId) => definition.behavior(skillId, api, definition),
          definition.maxLevel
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
      register(
        id2,
        name.en,
        definition.icon,
        (level) => description.en[level === 1 ? 0 : 1],
        (skillId) => definition.behavior(skillId, api, definition),
        definition.maxLevel
      );
    }
  };
  return api;
}

// src/classes/thief/talents/blade.js
var doubleAttackMastery = {
  attacks: 5,
  duration: 5,
  doubleChance: 0.5
};
var translations = {
  "Double Attack damage": "二刀連擊強化",
  "Quick Combo": "快速連擊",
  "Precise Combo": "精準連擊",
  "Continuous Slash": "連續斬擊",
  "Stacking Blades": "疊刃",
  "Double Attack Mastery": "二刀連擊精通",
  "Double Attack: +{0} haste.": "二刀連擊：急速 +{0}。",
  "Double Attack: +{0}% critical chance.": "二刀連擊：暴擊率 +{0}%。",
  "Double Attack: +{0} base hit.": "二刀連擊：基礎段數 +{0}。",
  "Double Attack: +{0}% damage per previous successful hit.": "二刀連擊：每次先前成功命中使傷害 +{0}%。",
  "The first successful base hit grants +50% Double Chance to the next 5 basic attacks for up to 5 seconds.": "首次成功基礎命中後，接下來 5 次普攻的雙重施放機率 +50 個百分點，最長 5 秒。"
};
var names = {
  toxicology: ["Toxicology", "毒物學"],
  poison: ["Concentrated Poison", "濃縮毒素"],
  double_attack: ["Double Attack damage", "二刀連擊強化"],
  envenom_dmg: ["Toxic Blade", "劇毒之刃"],
  thief_eye: ["Thief's Eye", "盜賊之眼"],
  envenom_cd: ["Quick Stabs", "快速刺擊"],
  dagger: ["Blade Mastery", "刀刃精通"],
  fumes: ["Toxic Fumes", "毒性煙霧"],
  edp: ["Poison Duration", "毒素持續"],
  fan: ["Spread of Daggers", "短劍散射"],
  double_attack_haste: ["Quick Combo", "快速連擊"],
  quick_hands: ["Quick Hands", "快手"],
  double_attack_crit: ["Precise Combo", "精準連擊"],
  potent: ["Potent Poisons", "強效毒素"],
  double_attack_hits: ["Continuous Slash", "連續斬擊"],
  crit_blow: ["True Edge", "真實之刃"],
  poison_react: ["Toxic Reaction", "毒性反應"],
  double_attack_finisher: ["Stacking Blades", "疊刃"],
  venom_mix: ["Combined Venoms", "混合毒素"],
  poison_crit: ["Critical Venom", "致命毒素"],
  venom_splasher: ["Poison Mastery", "施毒精通"],
  double_attack_mastery: ["Double Attack Mastery", "二刀連擊精通"]
};
var node = (key, row, col, nameKey, icon, maxRank, effect, prerequisite, ultimate2) => ({
  id: `thief.0.${key}`,
  position: { row, col },
  nameKey,
  name: { en: names[key][0], "zh-TW": names[key][1] },
  icon,
  maxRank,
  effect,
  prerequisites: prerequisite ? [`thief.0.${prerequisite}`] : [],
  ...ultimate2 ? { ultimate: ultimate2 } : {}
});
var stat = (name, perRank) => ({ type: "stat", stat: name, perRank });
var skillDamage = (skill6, perRank) => ({ type: "skillDamage", skill: skill6, perRank });
var cooldown = (skill6, perRank) => ({ type: "cooldown", skill: skill6, perRank });
var hit = (skill6, modifier, perRank, description) => ({ type: "hitModifier", skill: skill6, modifier, perRank, description });
var ultimate = { requiredBranchPoints: 30, exclusiveGroup: "job-stage-1" };
var bladeBranch = {
  id: "blade",
  job: "thief",
  index: 0,
  nameKey: "Filo de ladrón",
  icon: "tf_poison",
  descriptionKey: "Envenom y ataques precisos: cada herida acerca a la derrota.",
  nodes: [
    node("toxicology", 0, 0, "Toxicología", "asc_cdp", 5, stat("poisonDamage", 0.04)),
    node(
      "poison",
      0,
      1,
      "Veneno concentrado",
      "as_enchantpoison",
      5,
      hit("envenom", "poisonMult", 0.05, (rank, effect) => `El veneno de Envenom hace un +${effect.perRank * 100 * Math.max(1, rank)}% de daño.`)
    ),
    node("double_attack", 0, 2, "Double Attack damage", "tf_double", 5, skillDamage("double_attack_active", 0.06)),
    node("envenom_dmg", 0, 3, "Hoja tóxica", "tf_poison", 3, stat("poisonSlow", 0.02)),
    node("thief_eye", 1, 0, "Ojo de ladrón", "tf_miss", 5, stat("criticalChance", 0.01)),
    node("envenom_cd", 1, 1, "Puñaladas rápidas", "as_right", 3, cooldown("envenom", 0.05)),
    node("dagger", 1, 2, "Maestría con la hoja", "tf_double", 5, {
      type: "custom",
      damagePerRank: 0.04,
      basicScalingPerRank: 0.05,
      weapons: ["단검", "카타르"],
      create(runtime, talent) {
        const spec = runtime.icon(runtime.skillDamage(talent.nameKey, "basic", this.damagePerRank, talent.maxRank), talent.icon);
        const { basicScalingPerRank, weapons: weapons2 } = this;
        return {
          ...spec,
          gearStat: { weapons: weapons2, stat: (stats, rank) => {
            stats.basicExpBonus += basicScalingPerRank * rank;
          } },
          desc: (rank) => `${spec.desc(rank)} ${runtime.translate(`Con daga o katar, tu ataque básico escala un ${Math.round(basicScalingPerRank / 0.5 * 100 * Math.max(1, rank))}% mejor con el ATK.`)}`
        };
      }
    }),
    node("fumes", 1, 3, "Vapores tóxicos", "as_venomdust", 5, stat("area", 0.02)),
    node("edp", 2, 0, "Duración del veneno", "tf_poison", 5, stat("poisonDuration", 1)),
    node(
      "fan",
      2,
      1,
      "Puñales en abanico",
      "as_grimtooth",
      1,
      { type: "count", skill: "envenom", perRank: 1, unit: "objetivo" },
      "envenom_cd"
    ),
    node("double_attack_haste", 2, 2, "Quick Combo", "tf_double", 3, {
      type: "skillModifier",
      skill: "double_attack_active",
      modifiers: { cd: 0.06 },
      description: (rank, effect) => `Double Attack: +${effect.modifiers.cd * 100 * rank} haste.`
    }, "double_attack"),
    node("quick_hands", 2, 3, "Manos rápidas", "tf_double", 5, cooldown("basic", 0.02)),
    node(
      "double_attack_crit",
      3,
      1,
      "Precise Combo",
      "tf_double",
      3,
      hit("double_attack_active", "critBonus", 0.03, (rank, effect) => `Double Attack: +${effect.perRank * 100 * rank}% critical chance.`),
      "double_attack"
    ),
    node("venom_mix", 3, 0, "Combined Venoms", "tf_poison", 1, {
      type: "custom",
      create(runtime, talent) {
        const description = 'Poisons from different skills deal damage simultaneously.';
        runtime.translations.en[description] = description;
        runtime.translations["zh-TW"][description] = '不同技能來源的毒素可同時造成傷害。';
        return {name: talent.nameKey, icon: talent.icon, maxRank: talent.maxRank,
          stat: (stats) => { stats.poisonStack += 1; },
          desc: () => runtime.translate(description)};
      }
    }),
    node("potent", 3, 3, "Venenos potentes", "gc_venompressure", 3, stat("poisonFast", 0.1)),
    node(
      "double_attack_hits",
      4,
      1,
      "Continuous Slash",
      "tf_double",
      1,
      hit("double_attack_active", "doubleAttackHits", 1, (rank, effect) => `Double Attack: +${effect.perRank * rank} base hit.`),
      "double_attack_haste"
    ),
    node("crit_blow", 5, 0, "Filo certero", "tf_double", 2, stat("criticalDamage", 0.1)),
    node("poison_react", 5, 1, "Reacción tóxica", "as_poisonreact", 3, stat("poisonVulnerability", 0.01)),
    node(
      "double_attack_finisher",
      5,
      2,
      "Stacking Blades",
      "tf_double",
      2,
      hit(
        "double_attack_active",
        "doubleAttackStacking",
        0.05,
        (rank, effect) => `Double Attack: +${effect.perRank * 100 * rank}% damage per previous successful hit.`
      ),
      "double_attack_crit"
    ),
    node("poison_crit", 6, 0, "Critical Venom", "tf_poison", 1, {
      type: "custom",
      create(runtime, talent) {
        const description = 'Each poison damage pulse can critically hit using your critical chance and critical damage.';
        runtime.translations.en[description] = description;
        runtime.translations["zh-TW"][description] = '每次毒素傷害結算皆可依自身爆擊率與爆擊傷害獨立爆擊。';
        return {name: talent.nameKey, icon: talent.icon, maxRank: talent.maxRank,
          stat: (stats) => { stats.ext.poisonCrit = 1; },
          desc: () => runtime.translate(description)};
      }
    }),
    { ...node("venom_splasher", 6, 1, "Maestría venenosa", "tf_poison", 1, {
      type: "custom",
      create(runtime, talent) {
        return {
          name: talent.nameKey,
          icon: talent.icon,
          maxRank: talent.maxRank,
          stat: (stats) => {
            stats.poisonSpread += 1;
          },
          desc: () => runtime.translate("Cuando muere un enemigo, el veneno de Envenom se transmite a un enemigo no envenenado a 2 m. No provoca explosiones ni propaga otros venenos.")
        };
      }
    }, "poison_react", ultimate), learnSkill: "envenom" },
    node("double_attack_mastery", 6, 2, "Double Attack Mastery", "tf_double", 1, {
      type: "custom",
      create(runtime, talent) {
        return {
          name: talent.nameKey,
          icon: talent.icon,
          maxRank: talent.maxRank,
          stat: (stats) => {
            stats.ext.doubleAttackMastery = 1;
          },
          desc: () => `The first successful base hit grants +${doubleAttackMastery.doubleChance * 100}% Double Chance to the next ${doubleAttackMastery.attacks} basic attacks for up to ${doubleAttackMastery.duration} seconds.`
        };
      }
    }, void 0, ultimate)
  ]
};

// src/classes/thief/skills/double_attack.js
var translations2 = { "zh-TW": { "Double Attack Haste": "急速", ...translations } };
var skill = {
  schemaVersion: 1,
  id: "double_attack_active",
  job: "thief",
  name: { en: "Double Attack", "zh-TW": "二刀連擊" },
  description: {
    en: ["A quick dagger technique that hits the nearest enemy twice.", "Each rank offers Damage, Haste, or Range upgrades."],
    "zh-TW": ["以短刀快速攻擊最近的敵人兩次。", "每級可選擇傷害、急速或射程升級。"]
  },
  icon: "tf_double",
  maxLevel: 8,
  classification: {
    type: "melee",
    targeting: "single",
    damageType: "physical",
    element: "neutral",
    tags: ["melee", "single", "physical", "neutral"]
  },
  requirements: { weapons: ["dagger"] },
  stats: {
    damage: 100,
    damageUsesDivisor: true,
    cooldown: 2,
    referenceCooldown: 2,
    range: 85,
    hitCount: 2,
    hitInterval: 0.1,
    knockback: 40,
    masteryAttacks: doubleAttackMastery.attacks,
    masteryDuration: doubleAttackMastery.duration
  },
  upgrades: [
    { key: "devDamage", name: { en: "Damage", "zh-TW": "傷害" }, labelKey: "Daño", base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct" },
    { key: "devHaste", name: { en: "Haste", "zh-TW": "急速" }, labelKey: "Celeridad", languageLabelKeys: { "zh-TW": "Double Attack Haste" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct" },
    { key: "devRange", name: { en: "Range", "zh-TW": "射程" }, labelKey: "Alcance", base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct" }
  ],
  deity: {
    name: { en: "Endless Combo", "zh-TW": "無盡連擊" },
    descriptionKey: "Endless Combo: cada golpe tiene un 25% de probabilidad de añadir otro, hasta 5 golpes extra y 5 enemigos por lanzamiento.",
    description: {
      en: "Endless Combo: each hit has a 25% chance to add another, up to 5 extra hits and 5 enemies per cast. When a target dies, extra hits can transfer to the nearest enemy within skill range of that target.",
      "zh-TW": "無盡連擊：每次命中有 25% 機率追加一擊，每次施放最多追加 5 擊並攻擊 5 個敵人。目標死亡時，追加攻擊可轉移至該目標周圍技能射程內最近的敵人。"
    },
    chance: 0.25,
    maxExtraHits: 5,
    maxTargets: 5,
    maxTransfers: 4
  },
  translations: translations2,
  validate: validateDoubleAttack,
  behavior: createDoubleAttack
};
function validateDoubleAttack({ id: id2, stats, deity }) {
  if (!Number.isFinite(stats.hitInterval) || stats.hitInterval < 0 || !Number.isFinite(stats.knockback) || stats.knockback < 0 || !Number.isInteger(stats.masteryAttacks) || stats.masteryAttacks < 1 || !Number.isFinite(stats.masteryDuration) || stats.masteryDuration <= 0) {
    throw new Error(`Invalid skill stats: ${id2}`);
  }
  if (!Number.isFinite(deity.chance) || deity.chance < 0 || deity.chance > 1 || !Number.isInteger(deity.maxExtraHits) || deity.maxExtraHits < 0 || !Number.isInteger(deity.maxTargets) || deity.maxTargets < 1 || !Number.isInteger(deity.maxTransfers) || deity.maxTransfers < 0 || deity.maxTransfers >= deity.maxTargets) {
    throw new Error(`Invalid deity: ${id2}`);
  }
}
function createDoubleAttack(id2, api, definition) {
  const { Skill, faceTarget, animateAttack, hitEffect } = api.runtime;
  const { stats, deity, requirements } = definition;
  class DoubleAttackSkill extends Skill {
    targets() {
      return 1;
    }
    aspects() {
      return [];
    }
    mod(game) {
      const mod = super.mod(game);
      return { ...mod, dmg: (1 + mod.dmg) * (1 + this.eff("devDamage")) - 1, cd: mod.cd + this.eff("devHaste"), reach: mod.reach + this.eff("devRange") };
    }
    pick(game) {
      return game.nearestEnemies(1, this.reach(game));
    }
    fire(game, aim) {
      return api.weaponAllowed(game, requirements.weapons) ? super.fire(game, aim) : false;
    }
  }
  const instance = new DoubleAttackSkill(id2, {
    ...api.meleeStats(stats),
    sound: "ef_hit2",
    hit: (level, weapon) => {
      const state = {
        active: true,
        stageId: null,
        target: null,
        rangeOrigin: null,
        baseRemaining: stats.hitCount - 1,
        successfulHits: 0,
        baseHitSeen: false,
        extraPending: 0,
        extraIssued: 0,
        transfers: 0,
        targets: /* @__PURE__ */ new Set()
      };
      const deityActive = (game) => game.runItems.deityLevel(definition.id) > 0;
      const isCurrentRun = (game) => state.active && game.state !== "over" && !game.player.dead && game.stageId === state.stageId && game.weapons.includes(weapon) && api.weaponAllowed(game, requirements.weapons);
      const isDead = (target) => !target || target.dead || target.hp <= 0;
      const isPresent = (game, target) => !!target && !target.removed && game.enemies.includes(target);
      const inRange = (game, target) => {
        const origin = state.rangeOrigin ?? game.player;
        return game.enemiesInRadius(origin.x, origin.y, weapon.reach(game)).includes(target);
      };
      const isValidTarget = (game, target) => !isDead(target) && isPresent(game, target);
      const finish = () => {
        state.active = false;
        state.extraPending = 0;
      };
      const findTransfer = (game) => {
        if (state.transfers >= deity.maxTransfers || state.targets.size >= deity.maxTargets) return null;
        const origin = state.target;
        const candidates = [...game.enemiesInRadius(origin.x, origin.y, weapon.reach(game))];
        candidates.sort((a, b) => Math.pow(a.x - origin.x, 2) + Math.pow(a.y - origin.y, 2) - Math.pow(b.x - origin.x, 2) - Math.pow(b.y - origin.y, 2));
        const target = candidates.find((enemy) => isValidTarget(game, enemy) && !state.targets.has(enemy));
        if (!target) return null;
        state.rangeOrigin = { x: origin.x, y: origin.y };
        state.transfers++;
        state.targets.add(target);
        return target;
      };
      let afterHit;
      const scheduleNext = (game) => {
        if (!isCurrentRun(game)) return finish();
        if (!deityActive(game)) state.extraPending = 0;
        if (state.baseRemaining > 0) {
          if (isValidTarget(game, state.target)) {
            if (!inRange(game, state.target)) return finish();
            state.baseRemaining--;
            game.schedule(stats.hitInterval, () => perform(game, "base"));
            return;
          }
          if (!isDead(state.target)) return finish();
          state.baseRemaining = 0;
        }
        if (state.extraPending <= 0) return finish();
        if (!isDead(state.target) && (!isValidTarget(game, state.target) || !inRange(game, state.target))) return finish();
        state.extraPending--;
        game.schedule(stats.hitInterval, () => perform(game, "bonus"));
      };
      const perform = (game, kind) => {
        if (!isCurrentRun(game)) return finish();
        if (kind === "bonus" && !deityActive(game)) {
          state.extraPending = 0;
          return finish();
        }
        let target = state.target;
        if (isDead(target)) {
          if (kind === "base") {
            state.baseRemaining = 0;
            return scheduleNext(game);
          }
          target = findTransfer(game);
          if (!target) return finish();
          state.target = target;
        } else if (!isValidTarget(game, target)) return finish();
        if (!inRange(game, target)) return finish();
        faceTarget(game, target.x, target.y);
        animateAttack(game, weapon);
        const hitOpts = weapon.hitOpts(game);
        hitOpts.afterHit = (game2, target2, damage, opts) => afterHit(game2, target2, damage, opts, kind);
        const player = game.player;
        const stacking = weapon.mod(game).hit.doubleAttackStacking ?? 0;
        game.damageEnemy(target, weapon.hitDamage(game) * (1 + state.successfulHits * stacking), { knock: stats.knockback, fromX: player.x, fromY: player.y, ...hitOpts });
      };
      afterHit = (game, target, damage, opts, kind = "base") => {
        if (!state.active || opts?.part) return;
        const first = state.stageId === null;
        if (first) {
          state.stageId = game.stageId;
          state.target = target;
          state.targets.add(target);
        }
        if (!isCurrentRun(game)) return finish();
        if (first) state.baseRemaining += Math.floor(weapon.mod(game).hit.doubleAttackHits ?? 0);
        if (damage > 0) {
          state.successfulHits++;
          if (kind === "base" && !state.baseHitSeen) {
            state.baseHitSeen = true;
            if (game.stats.ext.doubleAttackMastery) {
              game.addBuff("doubleAttackMastery", stats.masteryAttacks, stats.masteryDuration, weapon.id);
              Object.assign(game.buffs.get("doubleAttackMastery"), { stageId: game.stageId, weapon });
            }
          }
        }
        if (damage > 0 && deityActive(game) && state.extraIssued < deity.maxExtraHits && Math.random() < deity.chance) {
          state.extraIssued++;
          state.extraPending++;
        }
        scheduleNext(game);
      };
      return {
        sound: "ef_hit2",
        hitFx: (game, target) => hitEffect(game, target),
        afterHit
      };
    }
  });
  return instance;
}

// src/classes/thief/skills/envenom.js
var skill2 = {
  schemaVersion: 1,
  id: "envenom",
  job: "thief",
  name: { en: "Envenom", "zh-TW": "施毒" },
  description: {
    en: ["Quick stab that poisons (damage over time). With a bow, it fires a poison arrow.", "+20% damage and poison."],
    "zh-TW": ["帶毒的快速刺擊（持續傷害）。裝備弓時，改為射出毒箭。", "+20% 傷害與毒性。"]
  },
  descriptionKeys: [
    "Puñalada rápida que envenena (daño continuo). Con arco, dispara una flecha de veneno.",
    "+20% daño y veneno."
  ],
  icon: "tf_poison",
  maxLevel: 8,
  classification: {
    type: "melee",
    targeting: "single",
    damageType: "physical",
    element: "neutral",
    tags: ["melee", "single", "physical", "neutral"]
  },
  requirements: { weapons: [] },
  stats: {
    cooldown: 0.5,
    referenceCooldown: 2.5,
    damage: 92,
    damagePerLevel: 0.2,
    damageUsesDivisor: true,
    range: 85,
    poisonDamage: 37.95,
    hitEffect: { texture: "tex_pok1", count: 10, tint: 16757759, duration: 1e3, spread: 128, scale: 0.5 },
    arrow: { scale: 1, poisoned: true },
    sound: "ef_poisonattack"
  },
  upgrades: [{ key: "poison", label: "Daño del veneno", base: 1, step: 0.2, fmt: "pct" }],
  deity: {
    damagePerRank: 0.2,
    poisonBonusBase: 0.2,
    poisonBonusPerLevel: 0.05,
    poisonMaxStacks: 3,
    effects(helpers, config) {
      if (![config.damagePerRank, config.poisonBonusBase, config.poisonBonusPerLevel].every((value) => Number.isFinite(value) && value >= 0) || !Number.isInteger(config.poisonMaxStacks) || config.poisonMaxStacks < 0) {
        throw new Error("Invalid Envenom deity configuration");
      }
      return [
        helpers.damage(config.damagePerRank),
        {
          text: (rank) => `Toxina virulenta: cada puñalada de Envenom sobre un enemigo que ya tiene su veneno lo hace un ${helpers.percent(config.poisonBonusBase + config.poisonBonusPerLevel * (rank - 1))} más fuerte, hasta ${config.poisonMaxStacks} veces`,
          mod: () => {
          }
        }
      ];
    }
  },
  registryMetadata: "source",
  requiredCapabilities: ["Skill", "constant", "relativeScale", "particleEffect", "poisonArrow"],
  validate({ id: id2, stats }) {
    const effect = stats.hitEffect;
    if (!Number.isFinite(stats.poisonDamage) || stats.poisonDamage < 0 || !effect || typeof effect.texture !== "string" || !effect.texture || !Number.isInteger(effect.count) || effect.count < 0 || !Number.isFinite(effect.tint) || !Number.isFinite(effect.duration) || effect.duration < 0 || !Number.isFinite(effect.spread) || effect.spread < 0 || !Number.isFinite(effect.scale) || effect.scale < 0 || !stats.arrow || !Number.isFinite(stats.arrow.scale) || stats.arrow.scale < 0 || typeof stats.arrow.poisoned !== "boolean" || typeof stats.sound !== "string" || !stats.sound) {
      throw new Error(`Invalid skill-specific stats: ${id2}`);
    }
  },
  behavior(id2, api, definition) {
    const { stats } = definition;
    return new api.runtime.Skill(id2, {
      ...api.meleeStats(stats),
      hit: (level, weapon) => ({
        poison: stats.poisonDamage * weapon.eff("poison"),
        hitFx: (x, y) => api.runtime.particleEffect(x, y, stats.hitEffect)
      }),
      sound: stats.sound,
      bow: { model: (game) => api.runtime.poisonArrow(game, stats.arrow) }
    });
  }
};

// src/classes/thief/skills/sand_attack.js
var skill3 = {
  schemaVersion: 1,
  id: "sand_attack",
  job: "thief",
  name: { en: "Sand Attack", "zh-TW": "噴砂" },
  description: {
    en: ["You throw a fan of sand: it damages every enemy in front of you and blinds them for 2.3 s (blinded enemies wander without attacking)."],
    "zh-TW": ["撒出扇形沙子：傷害前方所有敵人並致盲 2.3 秒（致盲的敵人會四處遊蕩不攻擊）。"]
  },
  descriptionKey(level, definition) {
    const { blindBase, blindPerLevel } = definition.stats;
    const duration = String(Math.round((blindBase + blindPerLevel * level) * 10) / 10).replace(".", ",");
    return `Lanzas un puñado de arena en abanico: daña a todos los enemigos que tienes delante y los ciega ${duration} s (deambulan sin atacar).`;
  },
  icon: "tf_sprinklesand",
  maxLevel: 8,
  classification: {
    type: "melee",
    targeting: "area",
    damageType: "physical",
    element: "earth",
    tags: ["melee", "area", "physical", "earth"]
  },
  requirements: { weapons: [] },
  stats: {
    cooldown: 2.4,
    referenceCooldown: 7,
    damage: 22,
    damagePerLevel: 0.2,
    damageUsesDivisor: false,
    range: 180,
    rangePerLevel: 0.06,
    blindBase: 2,
    blindPerLevel: 0.3,
    knockback: 30,
    coneDamage: 1,
    coneAngle: 100,
    stormOffset: 0.6,
    stormRadius: 0.5,
    sound: "nj_throw",
    hitSound: "ef_hit2"
  },
  upgrades: [{ key: "blind", label: "Ceguera", base: 2.3, step: 0.3, fmt: "s" }],
  deity: {
    damagePerRank: 0.15,
    areaBase: 0.1,
    areaPerRank: 0.02,
    stormDuration: 3,
    blindDuration: 1.5,
    slowDuration: 3,
    effects(helpers, config) {
      if (![
        config.damagePerRank,
        config.areaBase,
        config.areaPerRank,
        config.stormDuration,
        config.blindDuration,
        config.slowDuration
      ].every((value) => Number.isFinite(value) && value >= 0)) {
        throw new Error("Invalid Sand Attack deity configuration");
      }
      return [
        helpers.damage(config.damagePerRank),
        helpers.area(config.areaBase, config.areaPerRank),
        {
          text: () => `Tormenta de arena: la arena se queda flotando ${config.stormDuration} s delante de ti; ciega a los que la cruzan y los ralentiza un 50% durante ${config.slowDuration} s`,
          mod: () => {
          }
        }
      ];
    }
  },
  registryMetadata: "source",
  requiredCapabilities: ["Skill", "constant", "relativeScale", "sandstorm", "coneEffect", "cosAngle", "sinAngle"],
  validate({ id: id2, stats }) {
    for (const key of ["blindBase", "blindPerLevel", "knockback", "coneDamage", "coneAngle", "stormOffset", "stormRadius"]) {
      if (!Number.isFinite(stats[key]) || stats[key] < 0) throw new Error(`Invalid skill-specific stats: ${id2}`);
    }
    if (!stats.sound || !stats.hitSound) throw new Error(`Invalid skill-specific stats: ${id2}`);
  },
  behavior(id2, api, definition) {
    const { stats } = definition;
    return new api.runtime.Skill(id2, {
      ...api.meleeStats(stats),
      sound: stats.sound,
      hit: (level, weapon) => ({ blind: weapon.eff("blind"), knock: stats.knockback, sound: stats.hitSound }),
      cone: {
        pct: stats.coneDamage,
        angle: stats.coneAngle,
        fx: (game, x, y, angle, radius, extra) => {
          if (game.runItems.deityLevel(definition.id)) {
            api.runtime.sandstorm(
              game,
              x + api.runtime.cosAngle(angle) * radius * stats.stormOffset,
              y + api.runtime.sinAngle(angle) * radius * stats.stormOffset,
              radius * stats.stormRadius
            );
          }
          return api.runtime.coneEffect(game, x, y, angle, radius, extra);
        }
      }
    });
  }
};

// src/classes/thief/skills/throw_stone.js
var skill4 = {
  schemaVersion: 1,
  id: "throw_stone",
  job: "thief",
  name: { en: "Throw Stone", "zh-TW": "投擲石頭" },
  description: {
    en: ["Throws a stone at the nearest enemy: a solid hit that stuns it.", "+25% damage and longer stun."],
    "zh-TW": ["向最近的敵人丟石頭：紮實的一擊並使其暈眩。", "+25% 傷害並延長暈眩。"]
  },
  descriptionKeys: [
    "Tira una piedra al enemigo más cercano: un buen golpe que lo aturde.",
    "+25% daño y aturdimiento más largo."
  ],
  icon: "tf_throwstone",
  maxLevel: 8,
  classification: {
    type: "projectile",
    targeting: "single",
    damageType: "physical",
    element: "neutral",
    tags: ["melee", "projectile", "single", "physical", "neutral"]
  },
  requirements: { weapons: [] },
  stats: {
    cooldown: 2.5,
    referenceCooldown: 6,
    damage: 32.4 * 1.05,
    damagePerLevel: 0.25,
    damageUsesDivisor: false,
    count: 1,
    speed: 560,
    aim: "spread",
    radius: 11,
    lifetime: 1.1,
    spin: 10,
    sprite: "tex_stone",
    spriteScale: 0.8,
    sound: "nj_throw",
    openFan: true,
    countCards: 3,
    targetCards: 1,
    aspects: ["dmg", "cd", "count", "targets"],
    stunChance: 1,
    hitSound: "ef_hit2"
  },
  upgrades: [{ key: "stun", label: "Aturdimiento", base: 1.15, step: 0.2, fmt: "s" }],
  deity: {
    damagePerRank: 0.15,
    ricochetCount: 2,
    ricochetDamage: 0.7,
    effects(helpers, config) {
      if (![config.damagePerRank, config.ricochetDamage].every((value) => Number.isFinite(value) && value >= 0) || !Number.isInteger(config.ricochetCount) || config.ricochetCount < 0) {
        throw new Error("Invalid Throw Stone deity configuration");
      }
      return [
        helpers.damage(config.damagePerRank),
        {
          text: () => `Rebote: la piedra rebota a ${config.ricochetCount} enemigos cercanos más con un ${helpers.percent(config.ricochetDamage)} de su daño y también los aturde`,
          mod: () => {
          }
        }
      ];
    }
  },
  registryMetadata: "source",
  requiredCapabilities: ["ProjectileSkill", "constant", "relativeScale", "sprite", "hitEffect", "stoneShatter", "stoneRicochet"],
  validate({ id: id2, stats }) {
    for (const key of ["count", "speed", "radius", "lifetime", "spin", "spriteScale", "countCards", "targetCards", "stunChance"]) {
      if (!Number.isFinite(stats[key]) || stats[key] < 0) throw new Error(`Invalid skill-specific stats: ${id2}`);
    }
    if (!stats.sprite || !stats.sound || !stats.hitSound || stats.aim !== "spread" || typeof stats.openFan !== "boolean" || !Array.isArray(stats.aspects) || stats.aspects.some((aspect) => typeof aspect !== "string")) {
      throw new Error(`Invalid skill-specific stats: ${id2}`);
    }
  },
  behavior(id2, api, definition) {
    const { stats } = definition;
    return new api.runtime.ProjectileSkill(id2, {
      ...api.projectileStats(stats),
      view: () => api.runtime.sprite(stats.sprite, stats.spriteScale),
      hit: (level, weapon) => ({
        stun: weapon.eff("stun"),
        stunChance: stats.stunChance,
        hitFx: api.runtime.hitEffect,
        sound: stats.hitSound,
        afterHit: (game, target, damage) => {
          api.runtime.stoneShatter(game, target, damage);
          if (game.runItems.deityLevel(definition.id)) api.runtime.stoneRicochet(game, target, damage);
        }
      })
    });
  }
};

// src/classes/thief/talents/agility.js
var hidingMastery = {
  duration: 3,
  haste: 15,
  criticalChance: 0.1
};
var criticalSplash = { pct: 0.3, m: 2, n: 2 };
var names2 = {
  improve_dodge: ["Improve Dodge", "殘影"],
  stealth: ["Stealth", "潛行"],
  sand_cd: ["Sand at Hand", "沙子在手"],
  hiding_cd: ["Quick Hiding", "快速隱匿"],
  breath: ["Breather", "喘息"],
  hiding_dur: ["Long Hiding", "持久隱匿"],
  opportunist: ["Opportunist", "機會主義者"],
  backslide: ["Back Step", "後跳"],
  stone_dmg: ["Stone Throw", "投石"],
  blind: ["Blindness", "致盲"],
  tough: ["Tanned Hide", "鞣製皮革"],
  sand_area: ["Long-Range Sand", "遠距撒沙"],
  reflexes: ["Reflexes", "反射神經"],
  stone_stun: ["Accurate Stone", "精準投石"],
  instinct: ["Instinct", "本能"],
  ambush: ["Ambush", "伏擊"],
  stone_count: ["Hail of Stones", "石雨"],
  hiding_mastery: ["Hiding Mastery", "隱匿精通"]
};
var node2 = (key, row, col, nameKey, icon, maxRank, effect, prerequisite, extra = {}) => ({
  id: `thief.1.${key}`,
  position: { row, col },
  nameKey,
  name: { en: names2[key][0], "zh-TW": names2[key][1] },
  icon,
  maxRank,
  effect,
  prerequisites: prerequisite ? [`thief.1.${prerequisite}`] : [],
  ...extra
});
var stat2 = (name, perRank) => ({ type: "stat", stat: name, perRank });
var cooldown2 = (skill6, perRank) => ({ type: "cooldown", skill: skill6, perRank });
var agilityBranch = {
  id: "agility",
  job: "thief",
  index: 1,
  nameKey: "Agilidad y sigilo",
  icon: "tf_hiding",
  descriptionKey: "Movilidad, sigilo, arena y piedras: sobrevive y castiga a la horda.",
  nodes: [
    node2("improve_dodge", 0, 0, "Improve Dodge", "tf_miss", 5, stat2("flee", 0.01)),
    node2("stealth", 0, 1, "Sigilo", "st_chasewalk", 5, stat2("movementSpeed", 0.015)),
    node2("sand_cd", 0, 2, "Arena a mano", "rg_graffiti", 3, cooldown2("sand_attack", 0.06)),
    node2("hiding_cd", 0, 3, "Ocultación rápida", "tf_hiding", 3, cooldown2("hiding", 0.06)),
    node2("breath", 1, 0, "Respiro", "tf_detoxify", 2, stat2("regeneration", 0.4)),
    node2("hiding_dur", 1, 2, "Ocultación larga", "as_cloaking", 3, {
      type: "skillModifier",
      skill: "hiding",
      modifiers: { duration: 0.15 },
      description: (rank, effect) => `El daño de más al salir de Hiding dura un +${effect.modifiers.duration * 100 * rank}%.`
    }, "hiding_cd"),
    node2("opportunist", 1, 3, "Oportunista", "sc_autoshadowspell", 3, stat2("haste", 0.02)),
    node2("backslide", 2, 0, "Paso atrás", "tf_backsliding", 3, stat2("backslide", 0.2)),
    node2(
      "stone_dmg",
      2,
      1,
      "Pedrada",
      "tf_throwstone",
      5,
      { type: "skillDamage", skill: "throw_stone", perRank: 0.06 }
    ),
    node2("blind", 2, 2, "Ceguera", "sc_bodypaint", 3, {
      type: "custom",
      perRank: 0.5,
      create(runtime, talent) {
        const { perRank } = this;
        return runtime.hitModifier(
          talent.nameKey,
          "sand_attack",
          (rank) => ({ blind: perRank * rank }),
          (rank) => `Sand Attack ciega ${runtime.formatTime(perRank * Math.max(1, rank))} s más.`,
          talent.maxRank
        );
      }
    }, "sand_cd"),
    node2("tough", 2, 3, "Piel curtida", "gc_weaponblocking", 3, {
      type: "stats",
      stats: [{ stat: "armor", perRank: 0.4 }, { stat: "damage", perRank: 0.01 }]
    }),
    node2(
      "sand_area",
      3,
      2,
      "Arena a distancia",
      "rg_tunneldrive",
      2,
      { type: "range", skill: "sand_attack", perRank: 0.1 },
      "blind",
      { learnSkill: "sand_attack" }
    ),
    node2("reflexes", 4, 0, "Reflejos", "as_sonicaccel", 3, stat2("flee", 0.01)),
    node2("stone_stun", 4, 1, "Piedra certera", "tf_pickstone", 2, {
      type: "custom",
      damagePerRank: 0.3,
      shatterPerRank: 0.2,
      create(runtime, talent) {
        const { damagePerRank, shatterPerRank } = this;
        return {
          name: talent.nameKey,
          icon: talent.icon,
          maxRank: talent.maxRank,
          mod: { skill: "throw_stone", per: { dmg: damagePerRank } },
          stat: (stats, rank) => {
            stats.ext.stoneShatter = (stats.ext.stoneShatter ?? 0) + shatterPerRank * rank;
          },
          desc: (rank) => `Throw Stone hace un +${100 * damagePerRank * Math.max(1, rank)}% de daño y la piedra revienta en esquirlas: los enemigos de alrededor se llevan un ${100 * shatterPerRank * Math.max(1, rank)}% del golpe.`
        };
      }
    }, "stone_dmg"),
    node2("instinct", 4, 2, "Instinto", "gc_hallucinationwalk", 3, stat2("criticalChance", 0.02)),
    node2("ambush", 5, 0, "Emboscada", "rg_closeconfine", 1, {
      type: "custom",
      create(runtime, talent) {
        return {
          name: talent.nameKey,
          icon: talent.icon,
          maxRank: talent.maxRank,
          stat: (stats) => {
            stats.ext.critSplash = criticalSplash.pct;
          },
          desc: () => runtime.translate(`Tus golpes críticos salpican: los ${criticalSplash.n} enemigos más cercanos al golpeado, a ${criticalSplash.m} m o menos, se llevan un ${Math.round(criticalSplash.pct * 100)}% del golpe.`)
        };
      }
    }, "instinct"),
    node2("stone_count", 5, 1, "Lluvia de piedras", "rg_flaggraffiti", 1, {
      type: "skillModifier",
      skill: "throw_stone",
      modifiers: { count: 2 },
      description: (rank, effect) => `Throw Stone lanza ${effect.modifiers.count} piedras más.`
    }, "stone_stun", { learnSkill: "throw_stone" }),
    node2("hiding_mastery", 6, 1, "Maestría de ocultación", "tf_hiding", 1, {
      type: "custom",
      create(runtime, talent) {
        return {
          name: talent.nameKey,
          icon: talent.icon,
          maxRank: talent.maxRank,
          stat: (stats) => {
            stats.ext.hidingMastery = 1;
          },
          desc: () => runtime.translate(`Al salir de Hiding, tus ataques básicos tienen +${hidingMastery.haste}% de Celeridad y +${hidingMastery.criticalChance * 100}% de crítico durante ${hidingMastery.duration} s. No lanza ataques adicionales.`)
        };
      }
    }, "hiding_dur", { ultimate: { requiredBranchPoints: 30, exclusiveGroup: "job-stage-1" } })
  ]
};

// src/classes/thief/skills/hiding.js
var skill5 = {
  schemaVersion: 1,
  id: "hiding",
  job: "thief",
  name: { en: "Hiding", "zh-TW": "隱匿" },
  description: {
    en: ["Every so often you hide for 1.8 s: enemies can't touch you and you move faster. When you come out you deal 10% more damage for 4 s."],
    "zh-TW": ["每隔一段時間隱身 1.8 秒：敵人碰不到你且你移動更快。現身後 4 秒內傷害提高 10%。"]
  },
  descriptionKey(level, definition) {
    const { hideDuration, ambushDuration } = definition.stats;
    return `Cada cierto tiempo te ocultas ${String(hideDuration).replace(".", ",")} s: los enemigos no te tocan y vas más rápido. Al salir haces un 10% más de daño durante ${ambushDuration} s.`;
  },
  icon: "tf_hiding",
  maxLevel: 6,
  classification: { type: "buff", targeting: "self", damageType: "none", element: "neutral", tags: ["buff"] },
  requirements: { weapons: [] },
  stats: {
    cooldown: 12,
    referenceCooldown: 20,
    activationRadius: 90,
    hideDuration: 1.8,
    ambushDuration: 4,
    masteryDuration: hidingMastery.duration,
    masteryHaste: hidingMastery.haste,
    masteryCrit: hidingMastery.criticalChance,
    durationNote: "del daño al salir",
    sound: "ef_hiding",
    soundVolume: 0.5
  },
  upgrades: [{ key: "dmg", label: "Daño al salir", base: 0.1, step: 0.02, fmt: "pct" }],
  deity: {
    hastePerRank: 0.12,
    durationBase: 0.25,
    durationPerRank: 0.25,
    smokeRadius: 160,
    smokeBlindDuration: 2,
    smokeKnockback: 160,
    effects(helpers, config) {
      if (![
        config.hastePerRank,
        config.durationBase,
        config.durationPerRank,
        config.smokeRadius,
        config.smokeBlindDuration,
        config.smokeKnockback
      ].every((value) => Number.isFinite(value) && value >= 0)) {
        throw new Error("Invalid Hiding deity configuration");
      }
      return [
        helpers.haste(config.hastePerRank),
        {
          ...helpers.duration(config.durationBase, config.durationPerRank),
          text: (rank) => `${helpers.formatModifier("duration", config.durationBase + config.durationPerRank * rank)} del daño al salir`
        },
        {
          text: () => `Bomba de humo: al ocultarte sueltas una nube de humo que ciega ${config.smokeBlindDuration} s a los enemigos de alrededor y los aparta`,
          mod: () => {
          }
        }
      ];
    }
  },
  registryMetadata: "source",
  requiredCapabilities: ["BuffSkill", "constant", "playSound", "talentEnabled", "hidingFan", "hidingDeity"],
  validate({ id: id2, stats }) {
    for (const key of ["activationRadius", "hideDuration", "ambushDuration", "masteryDuration", "masteryHaste", "masteryCrit", "soundVolume"]) {
      if (!Number.isFinite(stats[key]) || stats[key] < 0) throw new Error(`Invalid skill-specific stats: ${id2}`);
    }
    if (!stats.sound || !stats.durationNote) throw new Error(`Invalid skill-specific stats: ${id2}`);
  },
  behavior(id2, api, definition) {
    const { stats } = definition;
    const instance = new api.runtime.BuffSkill(id2, api.scale({ type: "constant", value: stats.cooldown }), (game, level, weapon) => {
      if (!game.enemiesInRadius(game.player.x, game.player.y, stats.activationRadius).length) return false;
      api.runtime.playSound(stats.sound, stats.soundVolume);
      game.hidePlayer(stats.hideDuration);
      game.schedule(stats.hideDuration, () => {
        game.addBuff("ambush", weapon.eff("dmg"), stats.ambushDuration * weapon.dur(game), weapon.id);
        if (api.runtime.talentEnabled(game, "hidingMastery")) {
          const duration = stats.masteryDuration * weapon.dur(game);
          game.addBuff("basicHaste", stats.masteryHaste, duration, weapon.id);
          game.addBuff("basicCrit", stats.masteryCrit, duration, weapon.id);
        }
      });
      if (game.stats.hideFan > 0) game.schedule(stats.hideDuration, () => api.runtime.hidingFan(game, game.stats.hideFan));
      if (game.runItems.deityLevel(definition.id)) api.runtime.hidingDeity(game);
      return true;
    });
    instance.durNote = stats.durationNote;
    return instance;
  }
};

// src/classes/thief/passives.js
var passives = [
  {
    schemaVersion: 1,
    id: "double_attack",
    job: "thief",
    name: { en: "Double Attack", "zh-TW": "二刀連擊" },
    description: { en: "+5% double cast.", "zh-TW": "+5% 雙重詠唱。" },
    descriptionKey: "+5% de doble casteo.",
    icon: "tf_double",
    maxLevel: 5,
    classification: { type: "passive", targeting: "self" },
    effects: [{ type: "stat", stat: "doubleChance", perRank: 0.05 }]
  },
  {
    schemaVersion: 1,
    id: "improve_dodge",
    job: "thief",
    name: { en: "Improve Dodge", "zh-TW": "殘影" },
    description: { en: "+4% Flee and +3% speed.", "zh-TW": "+4% 迴避與 +3% 速度。" },
    descriptionKey: "+4% de Flee y +3% de velocidad.",
    icon: "tf_miss",
    maxLevel: 5,
    classification: { type: "passive", targeting: "self" },
    effects: [
      { type: "stat", stat: "flee", perRank: 0.04 },
      { type: "stat", stat: "speedMult", perRank: 0.03 }
    ]
  },
  {
    schemaVersion: 1,
    id: "steal",
    job: "thief",
    name: { en: "Steal", "zh-TW": "偷竊" },
    description: { en: "+6% chance for a monster to drop extra EXP.", "zh-TW": "怪物有 +6% 機率額外掉落經驗。" },
    descriptionKey: "+6% de probabilidad de que un monstruo suelte EXP extra.",
    icon: "tf_steal",
    maxLevel: 5,
    classification: { type: "passive", targeting: "self" },
    effects: [{ type: "stat", stat: "extraGemChance", perRank: 0.06 }]
  }
];

// src/classes/thief/class.js
var thiefClass = {
  schemaVersion: 1,
  id: "thief",
  name: { en: "Thief", "zh-TW": "盜賊" },
  description: { en: "Very fast. Poisonous stabs.", "zh-TW": "非常快，刺擊帶毒。" },
  descriptionKey: "Muy rápido. Puñaladas que envenenan.",
  stats: { health: 90, speed: 175, armor: 0 },
  progression: { startSkill: "envenom", castAction: "attack", tier: "first", scaling: "melee" },
  skillPool: ["envenom", "sand_attack", "hiding", "throw_stone", "double_attack_active"]
};

// src/content/talent-api.js
function compileEffect(node3, runtime) {
  const effect = node3.effect;
  const name = node3.nameKey;
  if (effect.skill && effect.skill !== "basic" && !runtime.skills[effect.skill] || node3.learnSkill && !runtime.skills[node3.learnSkill]) {
    throw new Error(`Unknown talent skill: ${node3.id}`);
  }
  if (["skillDamage", "cooldown", "count", "range", "hitModifier"].includes(effect.type) && (!effect.skill || !Number.isFinite(effect.perRank))) {
    throw new Error(`Invalid talent skill effect: ${node3.id}`);
  }
  if (effect.type === "hitModifier" && (!effect.modifier || typeof effect.description !== "function")) {
    throw new Error(`Invalid talent hit effect: ${node3.id}`);
  }
  if (effect.type === "skillModifier" && (!effect.skill || !effect.modifiers || !Object.keys(effect.modifiers).length || Object.values(effect.modifiers).some((value) => !Number.isFinite(value)) || typeof effect.description !== "function")) {
    throw new Error(`Invalid talent modifier: ${node3.id}`);
  }
  let spec;
  switch (effect.type) {
    case "stat":
      if (typeof runtime.stats[effect.stat] !== "function" || !Number.isFinite(effect.perRank)) {
        throw new Error(`Unsupported talent stat: ${node3.id}`);
      }
      spec = runtime.stat(name, node3.icon, runtime.stats[effect.stat](effect.perRank), node3.maxRank);
      break;
    case "stats":
      if (!Array.isArray(effect.stats) || !effect.stats.length) throw new Error(`Invalid talent stats: ${node3.id}`);
      spec = runtime.compositeStat(name, node3.icon, effect.stats.map((item) => {
        if (typeof runtime.stats[item.stat] !== "function" || !Number.isFinite(item.perRank)) {
          throw new Error(`Unsupported talent stat: ${node3.id}`);
        }
        return runtime.stats[item.stat](item.perRank);
      }), node3.maxRank);
      break;
    case "skillDamage":
      spec = runtime.skillDamage(name, effect.skill, effect.perRank, node3.maxRank);
      break;
    case "cooldown":
      spec = runtime.cooldown(name, effect.skill, effect.perRank, node3.maxRank);
      break;
    case "count":
      spec = runtime.count(name, effect.skill, effect.perRank, node3.maxRank, effect.unit);
      break;
    case "range":
      spec = runtime.range(name, effect.skill, effect.perRank, node3.maxRank);
      break;
    case "skillModifier":
      spec = runtime.skillModifier(
        name,
        node3.icon,
        effect.skill,
        effect.modifiers,
        (rank) => effect.description(rank, effect),
        node3.maxRank
      );
      break;
    case "hitModifier":
      spec = runtime.hitModifier(
        name,
        effect.skill,
        (rank) => ({ [effect.modifier]: effect.perRank * rank }),
        (rank) => effect.description(rank, effect),
        node3.maxRank
      );
      break;
    case "custom":
      if (typeof effect.create !== "function") throw new Error(`Invalid custom talent: ${node3.id}`);
      spec = effect.create(runtime, node3);
      break;
    default:
      throw new Error(`Unsupported talent effect: ${node3.id}`);
  }
  if (!spec || spec.name !== name || spec.maxRank !== node3.maxRank || typeof spec.desc !== "function") {
    throw new Error(`Invalid compiled talent: ${node3.id}`);
  }
  if (node3.icon) spec = runtime.icon(spec, node3.icon);
  if (node3.learnSkill) spec = runtime.learn(node3.learnSkill, spec);
  if (node3.ultimate) {
    spec = {
      ...spec,
      isUltimate: true,
      exclusiveGroup: node3.ultimate.exclusiveGroup,
      ultimatePointRequirement: node3.ultimate.requiredBranchPoints
    };
  }
  return spec;
}
function registerTalentBranches(job, branches, runtime) {
  if (!Array.isArray(branches) || !branches.length || typeof runtime.register !== "function" || !runtime.skills || !runtime.stats) {
    throw new Error(`Invalid talent branches: ${job}`);
  }
  const ids = /* @__PURE__ */ new Set();
  const branchIds = /* @__PURE__ */ new Set();
  const translations3 = /* @__PURE__ */ new Map();
  const compiled = branches.map((branch, branchIndex) => {
    if (branch.job !== job || branch.index !== branchIndex || !branch.id || !branch.nameKey || branchIds.has(branch.id) || !branch.descriptionKey || !branch.icon || !Array.isArray(branch.nodes) || !branch.nodes.length) {
      throw new Error(`Invalid talent branch: ${job}.${branchIndex}`);
    }
    branchIds.add(branch.id);
    const positions = /* @__PURE__ */ new Set();
    const talents = branch.nodes.map((node3) => {
      const prefix = `${job}.${branchIndex}.`;
      const { row, col } = node3.position ?? {};
      if (typeof node3.id !== "string" || !node3.id.startsWith(prefix) || !/^[a-z][a-z0-9_]*$/.test(node3.id.slice(prefix.length)) || ids.has(node3.id) || !Number.isInteger(row) || row < 0 || !Number.isInteger(col) || col < 0 || positions.has(`${row}.${col}`) || !node3.nameKey || !node3.icon || !Number.isInteger(node3.maxRank) || node3.maxRank < 1 || !node3.effect || !Array.isArray(node3.prerequisites) || node3.prerequisites.length > 2 || node3.prerequisites.some((id2) => typeof id2 !== "string") || new Set(node3.prerequisites).size !== node3.prerequisites.length || node3.ultimate && (node3.maxRank !== 1 || node3.ultimate.exclusiveGroup !== "job-stage-1" || node3.ultimate.requiredBranchPoints !== 30)) {
        throw new Error(`Invalid talent node: ${node3.id}`);
      }
      ids.add(node3.id);
      positions.add(`${row}.${col}`);
      if (node3.name !== void 0) {
        if (!node3.name || typeof node3.name !== "object" || !runtime.translations?.en || !runtime.translations["zh-TW"] || !["en", "zh-TW"].every((language) => typeof node3.name[language] === "string" && node3.name[language])) {
          throw new Error(`Invalid talent name translations: ${node3.id}`);
        }
        const existing = translations3.get(node3.nameKey);
        if (existing && ["en", "zh-TW"].some((language) => existing[language] !== node3.name[language])) {
          throw new Error(`Conflicting talent name translations: ${node3.nameKey}`);
        }
        translations3.set(node3.nameKey, node3.name);
      }
      return {
        key: node3.id.slice(prefix.length),
        row,
        col,
        spec: compileEffect(node3, runtime),
        req: node3.prerequisites[0]?.slice(prefix.length),
        req2: node3.prerequisites[1]?.slice(prefix.length)
      };
    });
    for (const node3 of branch.nodes) {
      for (const prerequisite of node3.prerequisites) {
        if (!prerequisite.startsWith(`${job}.${branchIndex}.`) || !branch.nodes.some((other) => other.id === prerequisite && other.position.row < node3.position.row)) {
          throw new Error(`Invalid talent prerequisite: ${node3.id} -> ${prerequisite}`);
        }
      }
    }
    return { name: branch.nameKey, desc: branch.descriptionKey, icon: branch.icon, talents };
  });
  for (const [key, names3] of translations3) {
    for (const language of ["en", "zh-TW"]) runtime.translations[language][key] = names3[language];
  }
  runtime.register(job, compiled);
}

// src/classes/thief/index.js
var skillPhases = {
  initial: [skill, skill2],
  attacks: [skill3, skill4],
  buffs: [skill5]
};
var skills = Object.values(skillPhases).flat();
var skillsById = Object.fromEntries(skills.map((skill6) => [skill6.id, skill6]));
if (Object.keys(skillsById).length !== skills.length) throw new Error("Duplicate Thief skill ID");
var thiefContent = {
  id: "thief",
  class: thiefClass,
  skills,
  skillsById,
  passives,
  talentBranches: [bladeBranch, agilityBranch],
  criticalSplash,
  doubleAttackMastery
};
function registerThiefSkills(api, phase) {
  if (!Object.prototype.hasOwnProperty.call(skillPhases, phase)) throw new Error(`Unknown Thief registration phase: ${phase}`);
  for (const skill6 of skillPhases[phase]) api.registerSkill(skill6);
}
function registerThiefPassives(api) {
  for (const passive of thiefContent.passives) api.registerPassive(passive);
}
function registerThiefTalents(runtime) {
  Object.assign(runtime.translations["zh-TW"], {
    "Filo de ladrón": "刀刃",
    "Agilidad y sigilo": "敏捷潛行",
    "Envenom y ataques precisos: cada herida acerca a la derrota.": "施毒與精準攻擊：每次創傷都讓敵人更接近敗北。",
    "Movilidad, sigilo, arena y piedras: sobrevive y castiga a la horda.": "機動、隱匿、砂石：在生存之餘懲戒魔物群。"
  });
  Object.assign(runtime.translations.en, {
    "Filo de ladrón": "Blade",
    "Agilidad y sigilo": "Agility and Stealth",
    "Envenom y ataques precisos: cada herida acerca a la derrota.": "Envenom and precise attacks: every wound brings enemies closer to defeat.",
    "Movilidad, sigilo, arena y piedras: sobrevive y castiga a la horda.": "Mobility, stealth, sand, and stones: survive and punish the horde."
  });
  registerTalentBranches(thiefContent.id, thiefContent.talentBranches, runtime);
}

// src/content/class-api.js
function validateClass(definition) {
  const { id: id2, name, description, stats, progression, skillPool } = definition;
  if (definition.schemaVersion !== 1 || typeof id2 !== "string" || !/^[a-z][a-z0-9_]*$/.test(id2) || !name || typeof name.en !== "string" || !name.en || typeof name["zh-TW"] !== "string" || !name["zh-TW"] || !description || typeof description.en !== "string" || !description.en || typeof description["zh-TW"] !== "string" || !description["zh-TW"] || typeof definition.descriptionKey !== "string" || !definition.descriptionKey || !stats || !Number.isFinite(stats.health) || stats.health <= 0 || !Number.isFinite(stats.speed) || stats.speed <= 0 || !Number.isFinite(stats.armor) || !progression || typeof progression.startSkill !== "string" || !progression.startSkill || typeof progression.castAction !== "string" || !progression.castAction || typeof progression.tier !== "string" || !progression.tier || typeof progression.scaling !== "string" || !progression.scaling || !Array.isArray(skillPool) || !skillPool.length || skillPool.some((id3) => typeof id3 !== "string" || !/^[a-z][a-z0-9_]*$/.test(id3)) || new Set(skillPool).size !== skillPool.length || !skillPool.includes(progression.startSkill)) {
    throw new Error("Invalid class definition");
  }
}
function createClassMetadata(definition, translations3) {
  validateClass(definition);
  for (const language of ["en", "zh-TW"]) {
    if (!translations3?.[language]) throw new Error(`Unsupported language: ${language}`);
  }
  for (const language of ["en", "zh-TW"]) {
    translations3[language][definition.name.en] = definition.name[language];
    translations3[language][definition.descriptionKey] = definition.description[language];
  }
  return {
    id: definition.id,
    name: definition.name.en,
    desc: definition.descriptionKey,
    hp: definition.stats.health,
    speed: definition.stats.speed,
    armor: definition.stats.armor,
    start: definition.progression.startSkill,
    castAction: definition.progression.castAction,
    tier: definition.progression.tier,
    scaling: definition.progression.scaling
  };
}
function createClassPool(definition, skills2) {
  validateClass(definition);
  for (const id2 of definition.skillPool) {
    if (typeof skills2[id2]?.create !== "function") throw new Error(`Unknown class-pool skill: ${id2}`);
  }
  return [...definition.skillPool];
}


export { thiefContent, legacySkillType, createContentAPI, createDeityEffects, createClassMetadata, createClassPool, registerThiefSkills, registerThiefPassives, registerThiefTalents };
