import { thiefContent } from "../../thief/index.js";

const ultimateTalentIds = () => new Set([
  "swordsman.0.sword_mastery_ramp",
  "swordsman.0.adversity",
  "swordsman.1.bash_mastery",
  "swordsman.1.inferno_magnum",
  "swordsman.2.endure_mastery",
  "swordsman.2.survival_instinct",
  "mage.0.pyromaniac",
  "mage.0.mochi_wind_crit",
  "mage.1.eternal_winter",
  "mage.1.mochi_earth_mud",
  "mage.2.mochi_basic_napalm",
  "archer.0.strafe_storm",
  "archer.1.siege_rain",
  "acolyte.0.divine_judgement",
  "acolyte.1.blessing_mastery",
  "acolyte.2.fountain",
  ...thiefContent.talentBranches.flatMap((branch) => branch.nodes.filter((node3) => node3.ultimate).map((node3) => node3.id)),
  "merchant.0.vending",
  "merchant.1.cart_termination",
  "taekwon.0.typhoon",
  "taekwon.1.celestial",
  "taekwon.2.soul_link",
  "ninja.0.blaze_shuriken",
  "ninja.1.ninjutsu_secret_art",
  "ninja.2.kunai_storm",
  "gunslinger.0.full_buster",
  "gunslinger.1.last_stand",
  "gunslinger.2.hammer_of_god"
]);

export function createUltimateRules(native) {
  const ids = ultimateTalentIds();
  function ultimateStageGroup(job) {
    const rank = native.getClassDefinition(job).rank ?? 1;
    if (rank === 1) return "job-stage-1";
    if (rank === 2 || rank === 3) return "job-stage-2";
    return null;
  }
  function ultimateConflictGroups(points, job) {
    const selected = Object.entries(points ?? {}).map(([id2, rank]) => ({ id: id2, rank, node: native.talentNodes[id2] })).filter((item) => item.rank > 0 && item.node?.isUltimate && item.node.exclusiveGroup && (!job || native.getJobLineage(job).includes(item.node.job))), byGroup = /* @__PURE__ */ new Map();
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
  function installUltimateRules(){
    native.translations.en["Bloqueado: {talent} ya es el talento definitivo elegido para esta etapa."] = "Locked: {talent} is already the ultimate selected for this stage.";
    native.translations["zh-TW"]["Bloqueado: {talent} ya es el talento definitivo elegido para esta etapa."] = "已鎖定：此階段已選擇終極天賦 {talent}。";
    for (const id2 of ids) {
      const node3 = native.talentNodes[id2];
      if (!node3) continue;
      const group = ultimateStageGroup(node3.job);
      if (!group && node3.job !== "swordsman") throw new Error(`Unsupported ultimate progression stage: ${node3.job}`);
      if (node3.maxRank !== 1) throw new Error(`Ultimate talent must be rank 1: ${id2}`);
      Object.assign(node3, {
        isUltimate: true,
        exclusiveGroup: node3.job === "swordsman" ? null : group,
        ultimatePointRequirement: 30
      });
    }
  }
  return { installUltimateRules, ultimateConflictGroups, ultimateLockReason, attachUltimateConflicts };
}
