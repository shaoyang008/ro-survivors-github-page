import { migrateLegacyTalentId } from "./legacy-moves.js";

// Save restoration: preserve first-match order, sorting and conflict retention.
export function createTalentMigration(native, { canAllocateTalent }, { ultimateConflictGroups, attachUltimateConflicts }) {
  function restoreTalentPoints(entries, job, level, route) {
    const requested = entries
      .map(([id, rank]) => [migrateLegacyTalentId(id, native), rank])
      .filter(([id, rank]) => native.talentNodes[id] && Number.isInteger(rank) && rank > 0);

    requested.sort(([left], [right]) =>
      (native.getClassDefinition(native.talentNodes[left].job).rank ?? 1)
      - (native.getClassDefinition(native.talentNodes[right].job).rank ?? 1)
      || native.talentNodes[left].row - native.talentNodes[right].row);

    const conflicts = ultimateConflictGroups(Object.fromEntries(requested), job);
    const restored = {};
    // Iterate to a fixed point so prerequisites can be allocated on a later pass.
    for (let changed = true; changed;) {
      changed = false;
      for (const [id, rank] of requested) {
        while ((restored[id] ?? 0) < rank && canAllocateTalent(native.talentNodes[id], job, level, restored, route)) {
          restored[id] = (restored[id] ?? 0) + 1;
          changed = true;
        }
      }
    }

    // Existing conflicting ultimate selections are preserved for explicit resolution.
    if (conflicts.length) {
      for (const conflict of conflicts) for (const id of conflict.ids) {
        const rank = requested.reduce((max, [candidate, value]) => candidate === id ? Math.max(max, value) : max, 0);
        if (rank > 0 && native.talentNodes[id]) restored[id] = Math.min(rank, native.talentNodes[id].maxRank);
      }
      return attachUltimateConflicts(restored, job);
    }
    return restored;
  }

  return { restoreTalentPoints };
}
