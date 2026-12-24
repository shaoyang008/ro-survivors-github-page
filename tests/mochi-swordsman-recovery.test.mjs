import { test } from "node:test";
import assert from "node:assert/strict";
import { recoveryMultiplier, recordRecoveryDamage, recoverOnHit, updateRecovery } from "../ro-survivors-frontend-2026-12-02/mochi-skills/swordsman/mechanics/recovery.js";
import { damageNativeSweep, installEndureHook, installSwordsmanHooks } from "../ro-survivors-frontend-2026-12-02/mochi-skills/swordsman/runtime.js";
import { registerMagnum } from "../ro-survivors-frontend-2026-12-02/mochi-skills/swordsman/skills/magnum.js";
import { basicAttackSpeed, berserkDamage, registerAutoBerserk, updateBerserk } from "../ro-survivors-frontend-2026-12-02/mochi-skills/swordsman/skills/auto_berserk.js";
import { createUltimateRules } from "../ro-survivors-frontend-2026-12-02/mochi-skills/rules/talents/ultimate.js";
import { createTalentProgression } from "../ro-survivors-frontend-2026-12-02/mochi-skills/rules/talents/progression.js";
import { createTalentMigration } from "../ro-survivors-frontend-2026-12-02/mochi-skills/rules/talents/migration.js";
import { createTalentTree } from "../ro-survivors-frontend-2026-12-02/mochi-skills/swordsman/talents.js";
import { swordsmanTalentLocales } from "../ro-survivors-frontend-2026-12-02/mochi-skills/swordsman/talent-locales.js";
import { swordsmanText, translateSwordsmanMessage } from "../ro-survivors-frontend-2026-12-02/mochi-skills/swordsman/talent-i18n.js";

function gameFixture() {
  const game = {
    time: 0, hp: 50, stats: { maxHp: 100, ext: {} }, player: { x: 0, y: 0 },
    buffs: new Map([["regen", { skill: "hp_recovery", until: 20, mochiRecoveryBase: 1 }]]),
    deity: 1, runItems: { deityLevel: () => game.deity },
    healPlayer(amount) { this.hp = Math.min(this.stats.maxHp, this.hp + amount); },
    buffValue(name) { const buff = this.buffs.get(name); return buff && buff.until > this.time ? buff.value : 0; }
  };
  return game;
}

test("berserk charges through expiry, stops at the floor and cannot heal incoming damage", () => {
  const game = gameFixture();
  game.player.cast = () => {};
  game.addBuff = (key, value, duration) => game.buffs.set(key, { value, until: game.time + duration });
  game.clearBuff = key => game.buffs.delete(key);
  let cast;
  registerAutoBerserk({
    hooks: { start: [] },
    translations: { "zh-TW": {}, en: {}, "pt-BR": {}, ja: {}, es: null },
    referenceCooldowns: {}, targeting: {}, skillTags: {}, skillUpgrades: {}, deityEffects: {},
    sound: { play() {} }, constant: n => () => n,
    registerSkill(id, _name, _icon, _desc, create) { create(id); },
    BuffSkill: class {
      constructor(id, _cooldown, fire) { cast = () => fire(game, 1, { id, dur: () => 1 }); }
    }
  });
  assert.equal(cast(), true);
  game.time = 8.5;
  updateBerserk(game);
  assert.equal(game.hp, 34);
  assert.equal(game.buffs.has("autoBerserk"), false);
  game.hp = 11;
  cast();
  game.time += 2;
  updateBerserk(game);
  assert.equal(game.hp, 10);
  assert.equal(cast(), false);
  game.hp = 20;
  cast();
  game.hp = 7;
  updateBerserk(game);
  assert.equal(game.hp, 7);
  assert.equal(game.buffs.has("autoBerserk"), false);
});

test("berserk and adversity only affect physical damage, not attack speed", () => {
  const game = gameFixture();
  game.stats.ext.basicAttackSpeed = 0.1;
  game.buffs.set("autoBerserk", { value: 1, until: 10 });
  assert.equal(basicAttackSpeed(game), 1.1);
  assert.equal(berserkDamage(game), 0.25);
  game.stats.ext.adversity = 1;
  assert.equal(basicAttackSpeed(game), 1.1);
  assert.equal(berserkDamage(game), 0.375);
  game.hp = 20;
  assert.equal(basicAttackSpeed(game), 1.1);
  assert.equal(berserkDamage(game), 0.5);
});

test("recovery multiplier is continuous at both thresholds", () => {
  assert.equal(recoveryMultiplier(0.8), 1);
  assert.equal(recoveryMultiplier(0.5), 1.5);
  assert.equal(recoveryMultiplier(0.2), 2);
  assert.equal(recoveryMultiplier(0), 2);
  const game = gameFixture();
  game.stats.ext.survivalInstinct = 1;
  updateRecovery(game);
  assert.equal(game.buffs.get("regen").value, 1.5);
});

test("recoverable HP requires deity and enemy damage, expires, and respects cap and interval", () => {
  const game = gameFixture(), enemy = {};
  game.deity = 0;
  recordRecoveryDamage(game, 100, enemy);
  game.deity = 1;
  recordRecoveryDamage(game, 100, null);
  assert.equal(game.recoverableHp, undefined);
  recordRecoveryDamage(game, 100, enemy);
  assert.equal(game.recoverableHp.amount, 35);
  recoverOnHit(game, enemy, 40, { src: "bash" });
  assert.equal(game.hp, 60);
  assert.equal(game.recoverableHp.amount, 25);
  recoverOnHit(game, enemy, 40, { src: "bash" });
  assert.equal(game.hp, 60);
  game.time = 0.2;
  recoverOnHit(game, enemy, 200, { src: "bash" });
  assert.equal(game.hp, 85);
  assert.equal(game.recoverableHp.amount, 0);
  recordRecoveryDamage(game, 20, enemy);
  game.time = 8.2;
  recoverOnHit(game, enemy, 100, { src: "bash" });
  assert.equal(game.hp, 85);
  updateRecovery(game);
  assert.equal(game.recoverableHp.amount, 0);
});

test("flaming weapon is enabled on cast for five seconds and does not recurse", () => {
  let factory;
  class AuraSkill { constructor(_rank, cfg) { this.cfg = cfg; } }
  const native = {
    hooks: { start: [] },
    AuraSkill, constant: n => () => n, relativeScale: n => () => n,
    registerSkill(_id, _name, _icon, _description, create) { factory = create; }
  };
  registerMagnum(native, { ring() {}, burst() {}, explosion() {} });
  const game = gameFixture();
  game.runItems.deityLevel = id => id === "magnum" ? 1 : 0;
  game.addBuff = function (id, value, duration, skill) { this.buffs.set(id, { value, until: this.time + duration, skill }); };
  game.time = 10;
  factory(1).cfg.cast(game, 100);
  assert.equal(game.buffs.get("flamingWeapon").until, 15);
  const hooks = { tick: [], hit: [], hurt: [], damageMult: [] };
  installEndureHook({ hooks, skills: {}, talentValue: () => 0 });
  installSwordsmanHooks({ hooks, skills: {}, talentValue: () => 0 });
  let attacks = 0;
  game.schedule = (_delay, action) => action();
  game.damageEnemy = (enemy, damage, options) => {
    attacks++;
    assert.equal(damage, 45);
    assert.equal(options.elementOverride, "fire");
    assert.equal(options.mochiFinalExact, true);
    for (const hook of hooks.hit) hook(game, enemy, damage, options);
  };
  const enemy = { hp: 1000, x: 1, y: 1 };
  for (const hook of hooks.hit) hook(game, enemy, 100, { src: "bash" });
  assert.equal(attacks, 1);
  game.time = 15;
  for (const hook of hooks.hit) hook(game, enemy, 100, { src: "bash" });
  assert.equal(attacks, 1);
});

test("flaming weapon applies once per native sweep target using its own resolved damage", () => {
  const game = gameFixture();
  game.basicAttack = "basic";
  game.buffs.set("flamingWeapon", { value: 1, until: 5 });
  const hooks = { tick: [], hit: [], hurt: [], damageMult: [] };
  installSwordsmanHooks({ hooks, skills: {}, talentValue: () => 0 });
  const scheduled = [], flames = [];
  game.schedule = (_delay, action) => scheduled.push(action);
  const dispatch = (enemy, damage, options) => {
    for (const hook of hooks.hit) hook(game, enemy, damage, options);
  };
  game.damageEnemy = (enemy, damage, options) => {
    if (options.src === "flaming_weapon") flames.push({ enemy, damage, options });
    dispatch(enemy, damage, options);
    if (options.part === "Cono") {
      dispatch(enemy, damage, options);
      dispatch(enemy, damage, { ...options });
    }
  };
  const primary = { hp: 1000 }, first = { hp: 1000 }, second = { hp: 1000 };
  dispatch(primary, 100, { src: game.basicAttack });
  const sweep = { src: game.basicAttack, part: "Cono" };
  damageNativeSweep(game, first, 80, sweep);
  damageNativeSweep(game, second, 40, sweep);
  dispatch(first, 80, sweep);
  dispatch(first, 80, { src: "bash", part: "Cono" });
  dispatch(first, 80, { src: game.basicAttack, part: "Bleed" });
  dispatch(first, 80, { src: game.basicAttack, final: true });
  while (scheduled.length) scheduled.shift()();
  assert.deepEqual(flames.map(({ enemy, damage }) => [enemy, damage]), [
    [primary, 45], [first, 36], [second, 18]
  ]);
  assert.ok(flames.every(({ options }) => options.mochiFinalExact && options.elementOverride === "fire"));
});

test("nonexclusive swordsman ultimates do not alter other classes' conflicts", () => {
  const node = (id, job, exclusiveGroup) => ({ id, job, isUltimate: true, exclusiveGroup });
  const talentNodes = {
    a: node("a", "swordsman", null), b: node("b", "swordsman", null),
    c: node("c", "mage", "job-stage-1"), d: node("d", "mage", "job-stage-1")
  };
  const rules = createUltimateRules({ talentNodes, getJobLineage: job => [job] });
  assert.deepEqual(rules.ultimateConflictGroups({ a: 1, b: 1 }), []);
  assert.equal(rules.ultimateLockReason(talentNodes.b, { a: 1 }), null);
  assert.deepEqual(rules.ultimateConflictGroups({ c: 1, d: 1 }), [{ group: "job-stage-1", ids: ["c", "d"] }]);
});

test("each swordsman branch can allocate both ultimates within fifty points", () => {
  const stat = () => ({ apply() {}, text() { return ""; } });
  const basic = (name, icon, _effect, maxRank = 3) => ({ name, icon, maxRank });
  const native = new Proxy({
    talentPosition: (row, col, key, spec, req) => ({ ...spec, row, col, key, req }),
    withIcon: (spec, icon) => ({ ...spec, icon }),
    withWeaponRestriction: spec => spec,
    withStartingSkill: (skill, spec) => ({ ...spec, start: { skill } }),
    standardTalent: basic, compositeTalent: basic,
    skillDamageTalent: basic, cooldownTalent: basic, rangeTalent: basic, countTalent: basic,
    hitModifierTalent: (name, icon, _effect, _desc, maxRank = 3) => ({ name, icon, maxRank }),
    skillModifierTalent: (name, icon, _skill, _per, _desc, maxRank = 3) => ({ name, icon, maxRank }),
    comboTalent: (name, icon) => ({ name, icon, maxRank: 1 }),
    basicAttackConeTalent: (name, icon) => ({ name, icon, maxRank: 1 }),
    basicAttackKey: "basic", bashConeSplashFactor: 0.35
  }, { get(target, key) { return key in target ? target[key] : stat; } });
  const branches = createTalentTree(native);
  assert.deepEqual(branches.map(tree => Math.max(...tree.talents.map(node => node.col)) + 1), [5, 4, 5]);
  const starts = branches.flatMap(tree => tree.talents.filter(node => node.start));
  assert.deepEqual(starts.map(node => [node.key, node.start.skill]), [
    ["sword_mastery_ramp", "sword_mastery"], ["adversity", "auto_berserk"],
    ["bash_mastery", "bash"], ["inferno_magnum", "magnum"],
    ["endure_mastery", "endure"], ["survival_instinct", "hp_recovery"]
  ]);
  assert.ok(starts.every(node => node.row === 6));
  for (const [branch, columns] of [
    [0, [
      [1, ["sword_advance", "sword_haste", "continuous_sword", "precise_sword", "sword_mastery_ramp"]],
      [2, ["berserk_advance", "berserk_duration", "berserk_haste", "battle_frenzy", "adversity"]]
    ]],
    [1, [
      [1, ["bash_dmg", "bash_stun", "bash_haste", "bash_count", "bash_reach", "bash_mastery"]],
      [2, ["magnum_dmg", "magnum_spread", "magnum_haste", "magnum_mark", "inferno_magnum"]]
    ]],
    [2, [
      [1, ["endure_duration", "endure_heal", "endure_haste", "endure_mastery"]],
      [2, ["hp_recovery_reinforce", "recovery_haste", "recovery_duration", "survival_instinct"]],
      [3, ["war_cry", "provoke_dmg", "provoke_haste", "provoke_duration"]]
    ]]
  ]) {
    const nodes = Object.fromEntries(branches[branch].talents.map(node => [node.key, node]));
    for (const [col, keys] of columns) {
      keys.forEach((key, index) => {
        assert.equal(nodes[key].col, col, key);
        assert.equal(nodes[key].req, index ? keys[index - 1] : undefined, key);
      });
    }
  }
  const sword = Object.fromEntries(branches[0].talents.map(node => [node.key, node]));
  assert.equal(sword.swift_sword, undefined);
  for (const [key, row, col, req] of [
    ["march", 0, 0, undefined],
    ["weapon_training", 2, 0, undefined], ["one_hand", 3, 0, "weapon_training"],
    ["two_hand", 4, 0, "one_hand"], ["weapon_reach", 5, 0, "two_hand"],
    ["sword_advance", 0, 1, undefined], ["sword_haste", 1, 1, "sword_advance"],
    ["continuous_sword", 2, 1, "sword_haste"], ["precise_sword", 3, 1, "continuous_sword"],
    ["sword_mastery_ramp", 6, 1, "precise_sword"],
    ["berserk_advance", 0, 2, undefined], ["berserk_duration", 1, 2, "berserk_advance"],
    ["berserk_haste", 2, 2, "berserk_duration"], ["battle_frenzy", 3, 2, "berserk_haste"],
    ["bloodthirst", 5, 3, "sweep"], ["adversity", 6, 2, "battle_frenzy"],
    ["basic_attack", 1, 3, undefined], ["sweep", 3, 3, "basic_attack"],
    ["tempered", 0, 4, undefined], ["deep_cut", 1, 4, "tempered"]
  ]) {
    assert.deepEqual([sword[key].row, sword[key].col, sword[key].req], [row, col, req], key);
  }
  assert.equal(branches[0].talents.filter(node => node.row < 6).reduce((sum, node) => sum + node.maxRank, 0), 38);
  for (const [branch, tree] of branches.entries()) {
    assert.equal(new Set(tree.talents.map(node => `${node.row}:${node.col}`)).size, tree.talents.length);
    const nodes = tree.talents.map(node => ({ ...node, id: node.key, job: "swordsman", branch, isUltimate: node.row === 6, ultimatePointRequirement: 30 }));
    const byId = Object.fromEntries(nodes.map(node => [node.id, node]));
    Object.assign(native, {
      talentNodes: byId,
      getJobLineage: job => [job],
      isTalentRouteAllowed: () => true,
      meetsTalentPath: () => true,
      talentRowRequirement: (_job, _branch, row) => row * 5,
      availableTalentPoints: (_job, _level, points) => 50 - Object.values(points).reduce((a, b) => a + b, 0),
      branchSpentPoints: (_job, _branch, points) => Object.values(points).reduce((a, b) => a + b, 0),
      pointsAtOrAboveTalentRow: (node, points) => nodes.filter(other => other.row >= node.row).reduce((sum, other) => sum + (points[other.id] ?? 0), 0),
      meetsTalentPrerequisites: (node, points) => !node.req || (points[node.req] ?? 0) >= byId[node.req].maxRank,
      getClassDefinition: () => ({ rank: 1 })
    });
    const rules = createUltimateRules(native);
    const progression = createTalentProgression(native, rules);
    const points = {};
    for (const node of nodes) {
      while (progression.canAllocateTalent(node, "swordsman", 50, points)) points[node.id] = (points[node.id] ?? 0) + 1;
    }
    const ultimates = nodes.filter(node => node.isUltimate);
    assert.deepEqual(ultimates.map(node => points[node.id]), [1, 1], `branch ${branch}`);
    assert.ok(Object.values(points).reduce((a, b) => a + b, 0) <= 50);
    assert.equal(progression.validateTalentPoints(points), true);
    const prerequisite = ultimates[0].req;
    assert.equal(progression.validateTalentPoints({ ...points, [prerequisite]: points[prerequisite] - 1 }), false);
    assert.equal(progression.validateTalentPoints({}), true);
    if (branch === 0) {
      const migration = createTalentMigration(native, progression, rules);
      const restored = migration.restoreTalentPoints(Object.entries({
        ...points, "swordsman.0.swift_sword": 3
      }), "swordsman", 50);
      assert.equal(restored["swordsman.0.swift_sword"], undefined);
      assert.deepEqual(restored, points);
      const oldBuild = { ...points, "swordsman.0.swift_sword": 3 };
      delete oldBuild.one_hand;
      delete oldBuild.battle_frenzy;
      const adjusted = migration.restoreTalentPoints(Object.entries(oldBuild), "swordsman", 50);
      assert.equal(adjusted.two_hand, undefined);
      assert.equal(adjusted.weapon_reach, undefined);
      assert.equal(adjusted.adversity, undefined);
      assert.equal(progression.validateTalentPoints(adjusted), true);
      const skipped = { ...points };
      delete skipped.sword_haste;
      delete skipped.berserk_duration;
      const restoredWithoutPrerequisites = migration.restoreTalentPoints(Object.entries(skipped), "swordsman", 50);
      for (const id of ["continuous_sword", "precise_sword", "sword_mastery_ramp",
        "berserk_haste", "battle_frenzy", "adversity"]) {
        assert.equal(restoredWithoutPrerequisites[id], undefined, id);
      }
      assert.equal(progression.validateTalentPoints(restoredWithoutPrerequisites), true);
    } else {
      const oldBuild = { ...points };
      delete oldBuild[branch === 1 ? "bash_haste" : "endure_haste"];
      const migration = createTalentMigration(native, progression, rules);
      const adjusted = migration.restoreTalentPoints(Object.entries(oldBuild), "swordsman", 50);
      assert.equal(adjusted[branch === 1 ? "bash_mastery" : "endure_mastery"], undefined);
      assert.equal(progression.validateTalentPoints(adjusted), true);
    }
  }
});

test("swordsman translations are complete and scoped to their own keys", () => {
  const expectedKeys = Object.keys(swordsmanTalentLocales.en.talentNamesByKey);
  assert.equal(expectedKeys.length, 59);
  for (const language of ["en", "zh-TW", "es", "pt-BR", "ja"]) {
    const locale = swordsmanTalentLocales[language];
    assert.deepEqual(Object.keys(locale.talentNamesByKey).sort(), [...expectedKeys].sort());
    for (const key of expectedKeys) assert.ok(swordsmanText(language, `mochi.swordsman.talent.${key}`));
    for (let index = 0; index < 3; index++) {
      assert.ok(swordsmanText(language, `mochi.swordsman.branch.${index}`));
      assert.ok(swordsmanText(language, `mochi.swordsman.branchDesc.${index}`));
    }
    for (const key of Object.keys(swordsmanTalentLocales.en.messages)) {
      assert.ok(locale.messages[key], `${language}: ${key}`);
      assert.doesNotMatch(translateSwordsmanMessage(language, key, { n: 2 }), /\{n\}/);
    }
    assert.equal(swordsmanText(language, "Defense"), undefined);
  }
});
