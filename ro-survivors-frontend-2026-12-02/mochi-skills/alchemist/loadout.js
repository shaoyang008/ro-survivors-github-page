export const HOMUNCULUS_IDS=Object.freeze(["homun_filir","homun_vanilmirth","homun_amistr","homun_lif"]);
export const isPet=id=>HOMUNCULUS_IDS.includes(id);
export const homunculusMode=game=>[2,4].includes(game.stats?.ext?.mochiHomunMode) ? game.stats.ext.mochiHomunMode : 1;
export const isSummon=id=>isPet(id)||id==="summon_flora"||id==="call_homunculus";
export const canChooseHomunculus=game=>!game.weapons.some(w=>isPet(w.id))&&game.maxSkills-game.slots.length>=homunculusMode(game);
export function addHomunculusGroup(game) {
  if (!canChooseHomunculus(game)) return false;
  const count=homunculusMode(game);
  // Native auto-pick and noninteractive start/test routes use the historical
  // Vanilmirth fallback, adding distinct forms rather than displaying a picker.
  const chosen=count===4 ? HOMUNCULUS_IDS : [...new Set([
    ...(game.mochiHomunculusChoices??[]),game.mochiHomunculusSheet,"homun_vanilmirth",...HOMUNCULUS_IDS
  ].filter(isPet))].slice(0,count);
  if (chosen.length!==count) return false;
  for (const id of chosen) game.addWeapon(id);
  delete game.mochiHomunculusChoices;
  delete game.mochiHomunculusSheet;
  return true;
}
export function grantArmyAtStart(game) {
  if (homunculusMode(game)===4) addHomunculusGroup(game);
}
