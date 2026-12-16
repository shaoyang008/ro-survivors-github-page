// Native helpers remain lazy; this module decides only custom allocation rules.
export function createTalentProgression(native, { ultimateLockReason, ultimateConflictGroups }) {
  function meetsTalentRow(node, points) {
    if (node.advanced) return true;
    const required = node.isUltimate
      ? node.ultimatePointRequirement ?? 30
      : native.talentRowRequirement(node.job, node.branch, node.row);
    return native.branchSpentPoints(node.job, node.branch, points)
      - native.pointsAtOrAboveTalentRow(node, points) >= required;
  }

  function canAllocateTalent(node, job, level, points, route) {
    return native.isTalentRouteAllowed(node, route)
      && native.meetsTalentPath(node, points)
      && !ultimateLockReason(node, points, job)
      && (points[node.id] ?? 0) < node.maxRank
      && native.availableTalentPoints(job, level, points, node.job) > 0
      && meetsTalentRow(node, points)
      && native.meetsTalentPrerequisites(node, points);
  }

  function validateTalentPoints(points) {
    return !ultimateConflictGroups(points).length && Object.keys(points).every(id => {
      const node = native.talentNodes[id];
      return !!node && meetsTalentRow(node, points)
        && native.meetsTalentPrerequisites(node, points)
        && native.meetsTalentPath(node, points);
    });
  }

  return { meetsTalentRow, canAllocateTalent, validateTalentPoints };
}
