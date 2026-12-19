// Ordered save-ID compatibility rules. First applicable move wins.
const LEGACY_ARCHER_SIEGE_TALENTS = /* @__PURE__ */ new Set(["field", "siege_stance", "camouflage", "shower_dmg", "shower_volley", "mark_prey", "repel_dmg", "repel_cd", "repel_wide", "arrow_crafting", "siege_rain"]);
const LEGACY_ARCHER_PRECISION_TALENTS = /* @__PURE__ */ new Set(["haste", "flow", "improve_concentration"]);
const LEGACY_ACOLYTE_HOLY_TALENTS = /* @__PURE__ */ new Set(["demon_bane", "holy_dmg", "crucis_dmg", "holy_cd", "crucis_area", "lex_divina", "holy_count", "purify", "condemn", "faith", "lex_aeterna", "crucis_dur", "judgement", "divine_judgement"]);
const LEGACY_ACOLYTE_BLESSING_TALENTS = /* @__PURE__ */ new Set(["mace_mastery", "bless_proc", "increase_agi", "holy_sweep", "faith_power"]);
const LEGACY_ACOLYTE_GUARD_TALENTS = /* @__PURE__ */ new Set(["angelus", "heal_dmg", "aqua_dmg", "divine_protection", "heal_area", "heal_cd", "aqua_area", "meditatio", "grace_dmg", "aqua_heal", "assumptio", "aqua_slow", "mana_recharge", "basilica", "fountain"]);
const LEGACY_ACOLYTE_BLESSING_MOVES = /* @__PURE__ */ new Set(["bless_dur", "bless_haste", "decagi_area", "sin", "zeal", "suffragium"]);
const LEGACY_THIEF_POISON_MOVES = /* @__PURE__ */ new Set(["double_attack", "thief_eye", "dagger", "quick_hands", "crit_blow"]);
const LEGACY_THIEF_AGILITY_TALENTS = /* @__PURE__ */ new Set(["improve_dodge", "stealth", "hiding_cd", "breath", "hiding_dur", "backslide", "tough", "opportunist", "instinct", "ambush"]);
const LEGACY_MERCHANT_COMMERCE_TALENTS = /* @__PURE__ */ new Set(["strength", "mammo_dmg", "uproar_cd", "weapon_research", "mammo_cd", "uproar_dur", "aim", "overthrust", "hammerfall", "crit_hit"]);
const LEGACY_SWORDSMAN_SWORD_TALENTS = /* @__PURE__ */ new Set(["brutality", "charge", "double_slash", "frenzy", "auto_berserk", "bloodthirst", "relentless", "cleave"]);
const LEGACY_SWORDSMAN_DEFENSE_TALENTS = /* @__PURE__ */ new Set(["hard_skin", "stance", "endure_cd", "recovery", "provoke_area", "endure_heal", "moving_recovery", "guard_up", "taunt", "presence", "immovable", "wall", "last_breath"]);
const LEGACY_TALENT_BRANCH_MOVES = [
  { from: "mage.2.", to: "mage.0.", keys: new Set(["lightning_dmg","lightning_bolts","storm_dmg","storm_area","storm_cd","lord_of_storms","wind_infusion","arcane_power"]) },
  { from: "mage.0.", to: "mage.1.", keys: new Set(["warmth","heat_wave"]) },
  { from: "mage.2.", to: "mage.1.", keys: new Set(["quick_cast"]) },
  { from: "mage.1.", to: "mage.2.", keys: new Set(["frost_dmg","energy_coat"]) },
  { from: "archer.2.", to: "archer.1.", keys: LEGACY_ARCHER_SIEGE_TALENTS },
  { from: "archer.2.", to: "archer.0.", keys: /* @__PURE__ */ new Set(["improve_concentration"]) },
  { from: "archer.1.", to: "archer.0.", keys: LEGACY_ARCHER_PRECISION_TALENTS },
  { from: "acolyte.0.", to: "acolyte.2.", keys: LEGACY_ACOLYTE_GUARD_TALENTS },
  { from: "acolyte.0.", to: "acolyte.1.", keys: /* @__PURE__ */ new Set(["bless_dur", "bless_haste"]) },
  { from: "acolyte.0.", to: "acolyte.1.", keys: /* @__PURE__ */ new Set(["ruwach_dmg", "ruwach_count", "ruwach_cd"]) },
  { from: "acolyte.1.", to: "acolyte.0.", keys: LEGACY_ACOLYTE_HOLY_TALENTS },
  { from: "acolyte.1.", to: "acolyte.1.", keys: LEGACY_ACOLYTE_BLESSING_MOVES },
  { from: "acolyte.2.", to: "acolyte.1.", keys: /* @__PURE__ */ new Set(["ruwach_dmg", "ruwach_count", "ruwach_cd"]) },
  { from: "acolyte.2.", to: "acolyte.1.", keys: LEGACY_ACOLYTE_BLESSING_TALENTS },
  { from: "thief.1.", to: "thief.0.", keys: LEGACY_THIEF_POISON_MOVES },
  { from: "thief.2.", to: "thief.1.", keys: LEGACY_THIEF_AGILITY_TALENTS },
  { from: "merchant.2.", to: "merchant.0.", keys: LEGACY_MERCHANT_COMMERCE_TALENTS },
  { from: "swordsman.1.", to: "swordsman.0.", keys: LEGACY_SWORDSMAN_SWORD_TALENTS },
  { from: "swordsman.2.", to: "swordsman.1.", keys: LEGACY_SWORDSMAN_DEFENSE_TALENTS }
];

// Match only the first applicable rule, even if the destination does not exist.
export function migrateLegacyTalentId(id, native) {
  for (const move of LEGACY_TALENT_BRANCH_MOVES) {
    if (!id.startsWith(move.from)) continue;
    const key = id.slice(move.from.length);
    if (!move.keys.has(key)) continue;
    const next = move.to + key;
    if (!native.talentNodes[id] && native.talentNodes[next]) return next;
    break;
  }
  return id;
}
