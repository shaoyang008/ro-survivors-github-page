// Compatibility facade consumed by engine/bridge.js. Job modules own content.
import { thiefContent } from "./thief/index.js";
import { metadata, constants as thiefConstants } from "./thief/native-metadata.js";
import { createTalentTree as swordsmanTree, createPool as swordsmanPool, registerEndure as endure, installEndureHook } from "./swordsman/index.js";
import { createTalentTree as archerTree, createPool as archerPool, hasExtraVolley } from "./archer/index.js";
import { createTalentTree as acolyteTree, createPool as acolytePool, registerSignumCrucis as signum_crucis, installAcolyteHooks } from "./acolyte/index.js";
import { createTalentTree as merchantTree, createPool as merchantPool, vendingMastery } from "./merchant/index.js";
import { createPool as thiefPool } from "./thief/pool.js";

export { thiefContent, metadata };
export { classMetadata, createThiefIntegration, registerThiefTree } from "./thief/runtime.js";
export { installEndureHook, installAcolyteHooks, hasExtraVolley };
export { doubleAttackMasteryBuff, doubleAttackMasteryChance, consumeDoubleAttackMastery } from "./thief/mechanics/double_attack_mastery.js";

export const trees=Object.freeze({
  "swordsman": swordsmanTree,
  "archer": archerTree,
  "acolyte": acolyteTree,
  "merchant": merchantTree
});
export const pools=Object.freeze({
  "swordsman": swordsmanPool,
  "archer": archerPool,
  "acolyte": acolytePool,
  "merchant": merchantPool,
  "thief": thiefPool
});
export const legacySkills=Object.freeze({
  "endure": endure,
  "signum_crucis": signum_crucis
});
export const constants=Object.freeze({...thiefConstants,NK:vendingMastery});
export const hasTree=id=>Object.hasOwn(trees,id);
export const isCustomSkill=id=>Object.hasOwn(thiefContent.skillsById,id);

export function createTalentRules(native){
var LEGACY_ARCHER_SIEGE_TALENTS = /* @__PURE__ */ new Set(["field", "siege_stance", "camouflage", "shower_dmg", "shower_volley", "mark_prey", "repel_dmg", "repel_cd", "repel_wide", "arrow_crafting", "siege_rain"]), LEGACY_ARCHER_PRECISION_TALENTS = /* @__PURE__ */ new Set(["haste", "flow", "improve_concentration"]), LEGACY_ACOLYTE_HOLY_TALENTS = /* @__PURE__ */ new Set(["demon_bane", "holy_dmg", "crucis_dmg", "holy_cd", "crucis_area", "lex_divina", "holy_count", "purify", "condemn", "faith", "lex_aeterna", "crucis_dur", "judgement", "divine_judgement"]), LEGACY_ACOLYTE_BLESSING_TALENTS = /* @__PURE__ */ new Set(["mace_mastery", "bless_proc", "increase_agi", "holy_sweep", "faith_power"]), LEGACY_ACOLYTE_GUARD_TALENTS = /* @__PURE__ */ new Set(["angelus", "heal_dmg", "aqua_dmg", "divine_protection", "heal_area", "heal_cd", "aqua_area", "meditatio", "grace_dmg", "aqua_heal", "assumptio", "aqua_slow", "mana_recharge", "basilica", "fountain"]), LEGACY_ACOLYTE_BLESSING_MOVES = /* @__PURE__ */ new Set(["bless_dur", "bless_haste", "decagi_area", "sin", "zeal", "suffragium"]), LEGACY_THIEF_POISON_MOVES = /* @__PURE__ */ new Set(["double_attack", "thief_eye", "dagger", "quick_hands", "crit_blow"]), LEGACY_THIEF_AGILITY_TALENTS = /* @__PURE__ */ new Set(["improve_dodge", "stealth", "hiding_cd", "breath", "hiding_dur", "backslide", "tough", "opportunist", "instinct", "ambush"]), LEGACY_MERCHANT_COMMERCE_TALENTS = /* @__PURE__ */ new Set(["strength", "mammo_dmg", "uproar_cd", "weapon_research", "mammo_cd", "uproar_dur", "aim", "overthrust", "hammerfall", "crit_hit"]), LEGACY_SWORDSMAN_SWORD_TALENTS = /* @__PURE__ */ new Set(["brutality", "charge", "double_slash", "frenzy", "auto_berserk", "bloodthirst", "relentless"]), LEGACY_SWORDSMAN_DEFENSE_TALENTS = /* @__PURE__ */ new Set(["hard_skin", "stance", "endure_cd", "recovery", "provoke_area", "endure_heal", "moving_recovery", "guard_up", "taunt", "presence", "immovable", "wall", "last_breath"]), LEGACY_TALENT_BRANCH_MOVES = [{ from: "archer.2.", to: "archer.1.", keys: LEGACY_ARCHER_SIEGE_TALENTS }, { from: "archer.2.", to: "archer.0.", keys: /* @__PURE__ */ new Set(["improve_concentration"]) }, { from: "archer.1.", to: "archer.0.", keys: LEGACY_ARCHER_PRECISION_TALENTS }, { from: "acolyte.0.", to: "acolyte.2.", keys: LEGACY_ACOLYTE_GUARD_TALENTS }, { from: "acolyte.0.", to: "acolyte.1.", keys: /* @__PURE__ */ new Set(["bless_dur", "bless_haste"]) }, { from: "acolyte.0.", to: "acolyte.1.", keys: /* @__PURE__ */ new Set(["ruwach_dmg", "ruwach_count", "ruwach_cd"]) }, { from: "acolyte.1.", to: "acolyte.0.", keys: LEGACY_ACOLYTE_HOLY_TALENTS }, { from: "acolyte.1.", to: "acolyte.1.", keys: LEGACY_ACOLYTE_BLESSING_MOVES }, { from: "acolyte.2.", to: "acolyte.1.", keys: /* @__PURE__ */ new Set(["ruwach_dmg", "ruwach_count", "ruwach_cd"]) }, { from: "acolyte.2.", to: "acolyte.1.", keys: LEGACY_ACOLYTE_BLESSING_TALENTS }, { from: "thief.1.", to: "thief.0.", keys: LEGACY_THIEF_POISON_MOVES }, { from: "thief.2.", to: "thief.1.", keys: LEGACY_THIEF_AGILITY_TALENTS }, { from: "merchant.2.", to: "merchant.0.", keys: LEGACY_MERCHANT_COMMERCE_TALENTS }, { from: "swordsman.1.", to: "swordsman.0.", keys: LEGACY_SWORDSMAN_SWORD_TALENTS }, { from: "swordsman.2.", to: "swordsman.1.", keys: LEGACY_SWORDSMAN_DEFENSE_TALENTS }];
const ULTIMATE_TALENT_IDS=new Set(["swordsman.0.bowling_bash", "swordsman.1.last_breath", "mage.0.meteor", "mage.1.eternal_winter", "mage.2.soul_ward", "mage.2.lord_of_storms", "archer.0.strafe_storm", "archer.1.siege_rain", "acolyte.0.divine_judgement", "acolyte.1.blessing_mastery", "acolyte.2.fountain", ...thiefContent.talentBranches.flatMap((branch) => branch.nodes.filter((node3) => node3.ultimate).map((node3) => node3.id)), "merchant.0.vending", "merchant.1.cart_termination", "taekwon.0.typhoon", "taekwon.1.celestial", "taekwon.2.soul_link", "ninja.0.blaze_shuriken", "ninja.1.ninjutsu_secret_art", "ninja.2.kunai_storm", "gunslinger.0.full_buster", "gunslinger.1.last_stand", "gunslinger.2.hammer_of_god"]);
function ultimateStageGroup(job) {
  const rank = native.getClassDefinition(job).rank ?? 1;
  if (rank === 1) return "job-stage-1";
  if (rank === 2 || rank === 3) return "job-stage-2";
  return null;
}
function ultimateConflictGroups(points, job) {
  const selected = Object.entries(points ?? {}).map(([id2, rank]) => ({ id: id2, rank, node: native.talentNodes[id2] })).filter((item) => item.rank > 0 && item.node?.isUltimate && (!job || native.getJobLineage(job).includes(item.node.job))), byGroup = /* @__PURE__ */ new Map();
  for (const item of selected) {
    const list = byGroup.get(item.node.exclusiveGroup) ?? [];
    list.push(item);
    byGroup.set(item.node.exclusiveGroup, list);
  }
  const related = (left, right) => left.node.job === right.node.job || native.getJobLineage(left.node.job).includes(right.node.job) || native.getJobLineage(right.node.job).includes(left.node.job);
  return [...byGroup].map(([group, list]) => {
    const conflicting = job ? list : list.filter((item) => list.some((other) => other.id !== item.id && related(item, other))), ids = [...new Set(conflicting.map((item) => item.id))];
    return ids.length > 1 ? { group, ids } : null;
  }).filter(Boolean);
}
function ultimateLockReason(node3, points, job = node3.job) {
  if (!node3?.isUltimate || !node3.exclusiveGroup) return null;
  const jobs = native.getJobLineage(job);
  for (const [id2, rank] of Object.entries(points ?? {})) {
    const other = native.talentNodes[id2];
    if (id2 !== node3.id && rank > 0 && other?.isUltimate && other.exclusiveGroup === node3.exclusiveGroup && jobs.includes(other.job)) return { code: "ultimate-selected", id: other.id, group: node3.exclusiveGroup };
  }
  return null;
}
function attachUltimateConflicts(points, job) {
  Object.defineProperty(points, "ultimateConflicts", { configurable: true, enumerable: false, get: () => ultimateConflictGroups(points, job) });
  return points;
}
function o5(t, e) {
  if (t.advanced) return true;
  const required = t.isUltimate ? t.ultimatePointRequirement ?? 30 : native.talentRowRequirement(t.job, t.branch, t.row);
  return native.branchSpentPoints(t.job, t.branch, e) - native.pointsAtOrAboveTalentRow(t, e) >= required;
}
function KK(t, e, a, o, s) {
  return native.isTalentRouteAllowed(t, s) && native.meetsTalentPath(t, o) && !ultimateLockReason(t, o, e) && (o[t.id] ?? 0) < t.maxRank && native.availableTalentPoints(e, a, o, t.job) > 0 && o5(t, o) && native.meetsTalentPrerequisites(t, o);
}
function IQ(t, e, a, o) {
  const s = t.map(([r, i]) => {
    let id2 = r;
    for (const move of LEGACY_TALENT_BRANCH_MOVES) {
      if (!r.startsWith(move.from)) continue;
      const key = r.slice(move.from.length);
      if (!move.keys.has(key)) continue;
      const next = move.to + key;
      if (!native.talentNodes[r] && native.talentNodes[next]) id2 = next;
      break;
    }
    return [id2, i];
  }).filter(([r, i]) => native.talentNodes[r] && Number.isInteger(i) && i > 0);
  s.sort(([r], [i]) => (native.getClassDefinition(native.talentNodes[r].job).rank ?? 1) - (native.getClassDefinition(native.talentNodes[i].job).rank ?? 1) || native.talentNodes[r].row - native.talentNodes[i].row);
  const conflicts = ultimateConflictGroups(Object.fromEntries(s), e), n = {};
  for (let r = true; r; ) {
    r = false;
    for (const [i, l] of s) for (; (n[i] ?? 0) < l && KK(native.talentNodes[i], e, a, n, o); ) n[i] = (n[i] ?? 0) + 1, r = true;
  }
  if (conflicts.length) {
    for (const conflict of conflicts) for (const id2 of conflict.ids) {
      const rank = s.reduce((max, [candidate, value]) => candidate === id2 ? Math.max(max, value) : max, 0);
      if (rank > 0 && native.talentNodes[id2]) n[id2] = Math.min(rank, native.talentNodes[id2].maxRank);
    }
    return attachUltimateConflicts(n, e);
  }
  return n;
}
function HQ(t) {
  return !ultimateConflictGroups(t).length && Object.keys(t).every((e) => {
    const a = native.talentNodes[e];
    return !!a && o5(a, t) && native.meetsTalentPrerequisites(a, t) && native.meetsTalentPath(a, t);
  });
}
function install(){
native.translations.en["Bloqueado: {talent} ya es el talento definitivo elegido para esta etapa."] = "Locked: {talent} is already the ultimate selected for this stage.";
native.translations["zh-TW"]["Bloqueado: {talent} ya es el talento definitivo elegido para esta etapa."] = "已鎖定：此階段已選擇終極天賦 {talent}。";
for (const id2 of ULTIMATE_TALENT_IDS) {
  const node3 = native.talentNodes[id2];
  if (!node3) continue;
  const group = ultimateStageGroup(node3.job);
  if (!group) throw new Error(`Unsupported ultimate progression stage: ${node3.job}`);
  if (node3.maxRank !== 1) throw new Error(`Ultimate talent must be rank 1: ${id2}`);
  Object.assign(node3, { isUltimate: true, exclusiveGroup: group, ultimatePointRequirement: 30 });
}
}
return {install,o5,KK,IQ,HQ,ultimateLockReason,ultimateConflictGroups};
}
