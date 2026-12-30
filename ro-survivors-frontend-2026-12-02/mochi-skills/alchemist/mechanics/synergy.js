import {HOMUNCULUS_IDS,isPet,isSummon,homunculusMode} from "../loadout.js";

// One retained identity per skill, not a slot number that changes at retirement.
const OFFSETS = [[-96,18],[96,18],[0,96],[0,-96]];
export function companionOffset(game,id) {
  return homunculusMode(game) === 1 && game.weapons.filter(w=>isPet(w.id)).length<=1 ? [-40,18] : OFFSETS[HOMUNCULUS_IDS.indexOf(id)] ?? [-40,18];
}

// Tunable P5 starting value; P6 balances coverage and uptime.
export const EROSION_PER_SOURCE = .08;
export const EROSION_SECONDS = 6;
export const RESONANCE_RATIO = .30;
const marks = new WeakMap();
function enemyMarks(game,enemy,create=false) {
  let enemies=marks.get(game);
  if (!enemies && create) marks.set(game,enemies=new WeakMap());
  let sources=enemies?.get(enemy);
  if (!sources && create) enemies.set(enemy,sources=new Map());
  return sources;
}
export function recordErosion(game,enemy,damage,hit) {
  if (!game.stats.ext?.mochiHomunErosion || !(damage>0) || enemy.dead || enemy.removed || enemy.hp<=0 ||
      hit.final || hit.mochiHomunSecondary || !isSummon(hit.src)) return;
  const sources=enemyMarks(game,enemy,true);
  // Legacy skill identity aliases Vanilmirth; never count the same pet twice.
  sources.set(hit.src==="call_homunculus"?"homun_vanilmirth":hit.src,game.time+EROSION_SECONDS);
}
export function erosionMultiplier(game,enemy,hit) {
  if (!game.stats.ext?.mochiHomunErosion || hit.final || !isSummon(hit.src)) return 1;
  const sources=enemyMarks(game,enemy); if (!sources) return 1;
  for (const [source,until] of sources) if (until<=game.time) sources.delete(source);
  return 1+sources.size*EROSION_PER_SOURCE;
}

export function resonate(game,source,fullCooldown,random) {
  if (!game.stats.ext?.mochiHomunResonance || !isPet(source.id) || !(fullCooldown>0) || !Number.isFinite(fullCooldown)) return;
  const eligible=game.weapons.filter(w=>w!==source && w.id!==source.id && isPet(w.id) &&
    ((!w.waiting && !w.isCasting?.() && w.timer>0) || (!w.fixedEvolutionCooldown && w.evolutionReadyAt>game.time)));
  if (!eligible.length) return;
  const target=eligible[Math.min(eligible.length-1,Math.floor(random(game)*eligible.length))];
  const reduction=fullCooldown*RESONANCE_RATIO;
  // Only one action clock per selected recipient; prefer its ordinary skill.
  // Native update performs the subsequent cast (never release recursively here).
  if (!target.waiting && !target.isCasting?.() && target.timer>0) target.timer=Math.max(0,target.timer-reduction);
  else target.evolutionReadyAt=Math.max(game.time,target.evolutionReadyAt-reduction);
  return target;
}
