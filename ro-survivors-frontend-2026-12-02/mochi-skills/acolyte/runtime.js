export function installAcolyteHooks(native){ native.hooks.hit.push((t, e, a, o) => {
  if (o.src !== "holy_light" || o.holyLightSplash || !native.talentValue(t, "holyLightMastery")) return;
  for (const n of t.enemiesInRadius(e.x, e.y, 2 * native.unitsPerMeter)) n !== e && !n.dead && !n.removed && t.damageEnemy(n, a * 0.35, { ...o, part: "Holy Light splash", holyLightSplash: true, final: true, finalExact: true });
}); native.hooks.damageMult.push((t, e, a) => a.src === t.basicAttack && t.buffValue("blessing") > 0 && native.talentValue(t, "blessingMastery") > 0 ? 1.2 : 1); }
