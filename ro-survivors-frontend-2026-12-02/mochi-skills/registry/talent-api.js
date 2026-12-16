function compileEffect(node3, runtime) {
  const effect = node3.effect;
  const name = node3.nameKey;
  if (effect.skill && effect.skill !== "basic" && !runtime.skills[effect.skill] || node3.learnSkill && !runtime.skills[node3.learnSkill]) {
    throw new Error(`Unknown talent skill: ${node3.id}`);
  }
  if (["skillDamage", "cooldown", "count", "range", "hitModifier"].includes(effect.type) && (!effect.skill || !Number.isFinite(effect.perRank))) {
    throw new Error(`Invalid talent skill effect: ${node3.id}`);
  }
  if (effect.type === "hitModifier" && (!effect.modifier || typeof effect.description !== "function")) {
    throw new Error(`Invalid talent hit effect: ${node3.id}`);
  }
  if (effect.type === "skillModifier" && (!effect.skill || !effect.modifiers || !Object.keys(effect.modifiers).length || Object.values(effect.modifiers).some((value) => !Number.isFinite(value)) || typeof effect.description !== "function")) {
    throw new Error(`Invalid talent modifier: ${node3.id}`);
  }
  let spec;
  switch (effect.type) {
    case "stat":
      if (typeof runtime.stats[effect.stat] !== "function" || !Number.isFinite(effect.perRank)) {
        throw new Error(`Unsupported talent stat: ${node3.id}`);
      }
      spec = runtime.stat(name, node3.icon, runtime.stats[effect.stat](effect.perRank), node3.maxRank);
      break;
    case "stats":
      if (!Array.isArray(effect.stats) || !effect.stats.length) throw new Error(`Invalid talent stats: ${node3.id}`);
      spec = runtime.compositeStat(name, node3.icon, effect.stats.map((item) => {
        if (typeof runtime.stats[item.stat] !== "function" || !Number.isFinite(item.perRank)) {
          throw new Error(`Unsupported talent stat: ${node3.id}`);
        }
        return runtime.stats[item.stat](item.perRank);
      }), node3.maxRank);
      break;
    case "skillDamage":
      spec = runtime.skillDamage(name, effect.skill, effect.perRank, node3.maxRank);
      break;
    case "cooldown":
      spec = runtime.cooldown(name, effect.skill, effect.perRank, node3.maxRank);
      break;
    case "count":
      spec = runtime.count(name, effect.skill, effect.perRank, node3.maxRank, effect.unit);
      break;
    case "range":
      spec = runtime.range(name, effect.skill, effect.perRank, node3.maxRank);
      break;
    case "skillModifier":
      spec = runtime.skillModifier(
        name,
        node3.icon,
        effect.skill,
        effect.modifiers,
        (rank) => effect.description(rank, effect),
        node3.maxRank
      );
      break;
    case "hitModifier":
      spec = runtime.hitModifier(
        name,
        effect.skill,
        (rank) => ({ [effect.modifier]: effect.perRank * rank }),
        (rank) => effect.description(rank, effect),
        node3.maxRank
      );
      break;
    case "custom":
      if (typeof effect.create !== "function") throw new Error(`Invalid custom talent: ${node3.id}`);
      spec = effect.create(runtime, node3);
      break;
    default:
      throw new Error(`Unsupported talent effect: ${node3.id}`);
  }
  if (!spec || spec.name !== name || spec.maxRank !== node3.maxRank || typeof spec.desc !== "function") {
    throw new Error(`Invalid compiled talent: ${node3.id}`);
  }
  if (node3.icon) spec = runtime.icon(spec, node3.icon);
  if (node3.learnSkill) spec = runtime.learn(node3.learnSkill, spec);
  if (node3.ultimate) {
    spec = {
      ...spec,
      isUltimate: true,
      exclusiveGroup: node3.ultimate.exclusiveGroup,
      ultimatePointRequirement: node3.ultimate.requiredBranchPoints
    };
  }
  return spec;
}
function registerTalentBranches(job, branches, runtime) {
  if (!Array.isArray(branches) || !branches.length || typeof runtime.register !== "function" || !runtime.skills || !runtime.stats) {
    throw new Error(`Invalid talent branches: ${job}`);
  }
  const ids = /* @__PURE__ */ new Set();
  const branchIds = /* @__PURE__ */ new Set();
  const translations3 = /* @__PURE__ */ new Map();
  const compiled = branches.map((branch, branchIndex) => {
    if (branch.job !== job || branch.index !== branchIndex || !branch.id || !branch.nameKey || branchIds.has(branch.id) || !branch.descriptionKey || !branch.icon || !Array.isArray(branch.nodes) || !branch.nodes.length) {
      throw new Error(`Invalid talent branch: ${job}.${branchIndex}`);
    }
    branchIds.add(branch.id);
    const positions = /* @__PURE__ */ new Set();
    const talents = branch.nodes.map((node3) => {
      const prefix = `${job}.${branchIndex}.`;
      const { row, col } = node3.position ?? {};
      if (typeof node3.id !== "string" || !node3.id.startsWith(prefix) || !/^[a-z][a-z0-9_]*$/.test(node3.id.slice(prefix.length)) || ids.has(node3.id) || !Number.isInteger(row) || row < 0 || !Number.isInteger(col) || col < 0 || positions.has(`${row}.${col}`) || !node3.nameKey || !node3.icon || !Number.isInteger(node3.maxRank) || node3.maxRank < 1 || !node3.effect || !Array.isArray(node3.prerequisites) || node3.prerequisites.length > 2 || node3.prerequisites.some((id2) => typeof id2 !== "string") || new Set(node3.prerequisites).size !== node3.prerequisites.length || node3.ultimate && (node3.maxRank !== 1 || node3.ultimate.exclusiveGroup !== "job-stage-1" || node3.ultimate.requiredBranchPoints !== 30)) {
        throw new Error(`Invalid talent node: ${node3.id}`);
      }
      ids.add(node3.id);
      positions.add(`${row}.${col}`);
      if (node3.name !== void 0) {
        if (!node3.name || typeof node3.name !== "object" || !runtime.translations?.en || !runtime.translations["zh-TW"] || !["en", "zh-TW"].every((language) => typeof node3.name[language] === "string" && node3.name[language])) {
          throw new Error(`Invalid talent name translations: ${node3.id}`);
        }
        const existing = translations3.get(node3.nameKey);
        if (existing && ["en", "zh-TW"].some((language) => existing[language] !== node3.name[language])) {
          throw new Error(`Conflicting talent name translations: ${node3.nameKey}`);
        }
        translations3.set(node3.nameKey, node3.name);
      }
      return {
        key: node3.id.slice(prefix.length),
        row,
        col,
        spec: compileEffect(node3, runtime),
        req: node3.prerequisites[0]?.slice(prefix.length),
        req2: node3.prerequisites[1]?.slice(prefix.length)
      };
    });
    for (const node3 of branch.nodes) {
      for (const prerequisite of node3.prerequisites) {
        if (!prerequisite.startsWith(`${job}.${branchIndex}.`) || !branch.nodes.some((other) => other.id === prerequisite && other.position.row < node3.position.row)) {
          throw new Error(`Invalid talent prerequisite: ${node3.id} -> ${prerequisite}`);
        }
      }
    }
    return { name: branch.nameKey, desc: branch.descriptionKey, icon: branch.icon, talents };
  });
  for (const [key, names3] of translations3) {
    for (const language of ["en", "zh-TW"]) runtime.translations[language][key] = names3[language];
  }
  runtime.register(job, compiled);
}

export { registerTalentBranches };
