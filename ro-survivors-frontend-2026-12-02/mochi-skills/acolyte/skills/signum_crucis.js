export const registerSkill = native => native.registerSkill("signum_crucis", "Signum Crucis", "al_crucis", (t) => t === 1 ? `Consagras el suelo a tu alrededor con un círculo sagrado durante ${native.signumConfig.secs} s: cada segundo daña a los enemigos que están dentro y los marca. Los marcados reciben más daño de todas tus skills sagradas (eficaz contra no-muertos y sombra).` : "+15% daño y más duración.", (t) => {
  let e = null;
  const a = new native.GroundZoneSkill(t, { cd: native.constant(15), dmg: native.relativeScale(10, 0.15), cells: native.constant(1), duration: native.relativeScale(native.signumConfig.secs, 0.06), tick: 1, cellRadius: native.signumConfig.r, single: true, sound: "ef_signum", at: (o) => native.signumCenter(e = o, native.signumConfig.r * o.stats.areaMult * (1 + a.mod(o).area)), hit: (o, s) => ({ hitFx: (n, r) => (e && native.signumHitEffect(e, n, r), null), afterHit: (n, r, i) => {
    const l = n.runItems.deityLevel("signum_crucis");
    native.applyHolyMark(n, r, s.eff("holy") + (l ? native.signumDeityMarkBonus : 0), native.signumConfig.mark, l ? i * native.signumDeityBurstScale(l) : 0);
  } }), fx: (o, s, n, r) => native.signumZoneEffect(o, s, n, native.signumConfig.r * o.stats.areaMult * (1 + a.mod(o).area), r), onTick: (o, s, n, r) => {
    o.addFx(native.groundPulseEffect(o, s, n, r, 16773296, 16760906, 420));
  } });
  return a;
});
