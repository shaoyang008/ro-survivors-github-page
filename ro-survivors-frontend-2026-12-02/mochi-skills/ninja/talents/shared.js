var talentNode = (branch64, key, row, col, nameKey, icon, maxRank, effect, prerequisite, extra = {}) => ({
  id: `ninja.${branch64}.${key}`,
  position: { row, col },
  nameKey,
  icon,
  maxRank,
  effect,
  prerequisites: prerequisite ? [`ninja.${branch64}.${prerequisite}`] : [],
  ...extra
});
var customTalent = (create, skill154) => ({ type: "custom", create, skill: skill154 });
var ultimateTalent = { requiredBranchPoints: 30, exclusiveGroup: "job-stage-1" };

export { talentNode, customTalent, ultimateTalent };
