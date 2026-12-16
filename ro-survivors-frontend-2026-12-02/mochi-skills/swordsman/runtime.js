export function installEndureHook(native){ native.hooks.hurt.push((t, e) => {
  if (e <= 0 || !native.talentValue(t, "endureMastery")) return e;
  const buff = t.buffs.get("reduction");
  if (!buff || buff.skill !== "endure" || buff.until <= t.time) return e;
  const stacks = buff.stacks ?? 0;
  if (stacks >= 3) return e;
  buff.stacks = stacks + 1;
  buff.value = Math.min(native.reductionCap, buff.value + 0.05);
  return e;
}); }
