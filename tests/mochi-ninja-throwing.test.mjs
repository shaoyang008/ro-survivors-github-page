import test from "node:test";
import assert from "node:assert/strict";
import { soulSkill, installSoulMasteryRuntimeHook } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/soul.js";
import { shurikenSkill } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/shuriken.js";
import { kunaiSkill } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/kunai.js";
import { throwingBranch } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/talents/throwing.js";

class ProjectileSkill {
  constructor(id, cfg) {
    this.id = id;
    this.cfg = cfg;
    this.level = 1;
    this.up = { count: 0 };
    this.countStep = 1;
  }
  mod(game) { return { ...game.mod, hit: {} }; }
  count(game) { return this.cfg.count(this.level) + game.stats.extraProjectiles + this.mod(game).count; }
  targets(game) { return 1 + game.mod.targets; }
  countLeft() { return this.countCardCap() - this.up.count; }
  rollPart(_rarity, _previous, _combined, _pierceRoom, _damageOnly, _banned, game) {
    return { remaining: this.countLeft(), game };
  }
  fire(game, aim) {
    return aim?.only ? aim.all : game.priorityEnemies(this.targets(game), 600);
  }
}

const engine = {
  ProjectileSkill,
  constant: value => () => value,
  steppedCount: (value, every) => rank => value + Math.floor((rank - 1) / every),
  tintedSpriteModel: () => ({}),
  hitEffect: () => {}
};

test("Soul's STR/INT card matches Concentration and adds to level and mastery bonuses", () => {
  const card = soulSkill.upgrades.find(upgrade => upgrade.key === "strInt");
  assert.deepEqual([card.base, card.step, card.byRarity], [0.12, 0.02, [1, 2, 3, 4, 5]]);
  let cast;
  const buffs = new Map();
  const game = {
    nearestEnemy: () => ({}), player: { x: 0, y: 0, cast() {} },
    buffs, addBuff: (key, value, duration, skill) => buffs.set(key, { value, duration, skill }),
    clearBuff: key => buffs.delete(key), buffValue: key => buffs.get(key)?.value ?? 0,
    stats: { ext: {} }, runItems: { deityLevel: () => 1 },
    addFx() {}, recomputeStats() {}, schedule() {}
  };
  const buffEngine = {
    BuffSkill: class {
      constructor(_id, _cd, fn, aspects) {
        assert.deepEqual(aspects, ["duration"]);
        cast = fn;
      }
    },
    constant: value => () => value, playSound() {}, sprite() {}, followEffect() {},
    talentValue: () => 0
  };
  soulSkill.behavior("ninja_soul", buffEngine, soulSkill);
  assert.equal(cast(game, 3, { id: "ninja_soul", eff: () => 0.18, dur: () => 1 }), true);
  assert.ok(Math.abs(buffs.get("strInt").value - 0.22) < 1e-9);
  buffs.get("soulMastery").value = 0.5;
  const hooks = { statModifiers: [], tick: [] };
  installSoulMasteryRuntimeHook(hooks);
  const stats = { str: 100, int: 100, ext: {} };
  hooks.statModifiers[0](game, stats);
  assert.ok(Math.abs(stats.str - 133) < 1e-9);
  assert.ok(Math.abs(stats.int - 133) < 1e-9);
});

test("throwing talent positions, ranks, and movement effects are consistent", () => {
  const node = key => throwingBranch.nodes.find(item => item.id.endsWith(`.${key}`));
  assert.ok(node("learn_shuriken").position.row > node("multi_target_throwing").position.row);
  assert.ok(node("learn_kunai").position.row > node("rapid_kunai").position.row);
  for (const [key, field] of [["multi_target_throwing", "targets"], ["rapid_kunai", "count"]]) {
    const talent = node(key);
    const spec = talent.effect.create(null, { ...talent, nameKey: key });
    assert.equal(talent.maxRank, 3);
    assert.equal(spec.mod.per[field] * talent.maxRank, 3);
  }
  const wrist = node("wrist");
  const stats = { speedMult: 1, projSpeedMult: 1 };
  wrist.effect.create(null, { ...wrist, nameKey: "wrist" }).stat(stats, 3);
  assert.equal(stats.speedMult, 1.15);
  assert.equal(stats.projSpeedMult, 1);
});

test("Shuriken uses nearest targets instead of priority targets", () => {
  const weapon = shurikenSkill.behavior("shuriken", engine, shurikenSkill);
  const near = { id: "near" }, far = { id: "far" };
  const game = {
    mod: { targets: 1 }, nearestEnemies: (count, range) => {
      assert.equal(count, 2);
      assert.equal(range, 600);
      return [near, far];
    },
    priorityEnemies: () => [far, near]
  };
  assert.deepEqual(weapon.fire(game), [near, far]);
  assert.deepEqual(weapon.fire(game, weapon.aim(game)), [near, far]);
  game.nearestEnemies = () => [];
  assert.equal(weapon.fire(game), false);
});

test("Kunai caps actual projectiles and stops offering count cards at eight", () => {
  const weapon = kunaiSkill.behavior("kunai", engine, kunaiSkill);
  const game = { stats: { extraProjectiles: 0, ext: {} }, mod: { count: 0 } };
  assert.ok(!weapon.cfg.aspects.includes("speed"));
  weapon.level = 8;
  weapon.up.count = 0;
  game.mod.count = 0;
  assert.equal(weapon.count(game), 7);
  assert.equal(weapon.rollPart(0, null, false, 1, false, null, game).remaining, 1);
  game.stats.extraProjectiles = 4;
  assert.equal(weapon.count(game), 8);
  assert.equal(weapon.rollPart(0, null, false, 1, false, null, game).remaining, 0);
  game.stats.extraProjectiles = 0;
  game.mod.count = 0;
  weapon.up.count = 0;
  weapon.level = 1;
  assert.equal(weapon.rollPart(0, null, false, 1, false, null, game).remaining, 5);
});
