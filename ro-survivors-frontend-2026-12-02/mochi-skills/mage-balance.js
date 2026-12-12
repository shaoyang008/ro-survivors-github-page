// Mochi mage balance. Ordinary card rarities: common, uncommon, rare, epic.
export const mageTargetCardAmounts = Object.freeze([1, 1, 2, 4]);
const bolts = new Set(["firebolt", "coldbolt", "lightning"]);
const targetSkills = new Set(["soul_strike", ...bolts]);

export function allowMageDamageCard(id) {
  return bolts.has(id);
}

export function overrideMageTargetCard(skill, card, rarity, room) {
  if (!targetSkills.has(skill.id) || card?.aspect !== "count" || skill.countStep !== 1) return null;
  const requested = mageTargetCardAmounts[rarity];
  if (requested === undefined || room <= 0) return null;
  // Preserve the original cumulative objective-card limit.
  return { ...card, rarity, amount: Math.min(requested, Math.floor(room)) };
}
