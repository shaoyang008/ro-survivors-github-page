import test from "node:test";
import assert from "node:assert/strict";
import { blazeShieldSkill, installBlazeShieldHooks } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/second-job/blaze_shield.js";
import { queryNinjaBurnMark } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/mechanics/elemental-marks.js";

function setup(enemies = [], deity = 0) {
  const scheduled = [], queries = [], hits = [];
  const game = {
    time: 1, enemies, cleanup: [], player: { x: 0, y: 0, cast() {}, die() {} },
    stats: { ext: {}, areaMult: 1 }, runItems: { deityLevel: () => deity },
    enemiesInRadius(x, y, radius) {
      queries.push([x, y, radius]);
      return this.enemies.filter(enemy => Math.hypot(enemy.x - x, enemy.y - y) <= radius);
    },
    schedule(delay, callback) { scheduled.push({ delay, callback }); },
    damageEnemy(enemy, damage, hit) { hits.push({ enemy, damage, hit }); }
  };
  const engine = {
    constant: value => () => value, unitsPerMeter: 50, playSound() {},
    BuffSkill: class {
      constructor(_id, _cooldown, cast, aspects) { this.cast = cast; this.aspects = aspects; }
      mod(game) { return { area: 0, dmg: 0, cd: 0, duration: game.durationBonus ?? 0, hit: {} }; }
      dur(game) { return 1 + this.mod(game).duration; }
      eff(key) { return key === "fieldDuration" ? this.legacyDuration ?? 0 : 0; }
      clearScene() {}
    }
  };
  const hooks = { tick: [] };
  installBlazeShieldHooks(hooks);
  const skill = blazeShieldSkill.behavior("blaze_field", engine, blazeShieldSkill);
  return { game, hooks, skill, scheduled, queries, hits };
}

test("fire field uses common percentage duration while preserving legacy bonuses", () => {
  const { game, skill, scheduled } = setup();
  assert.equal(blazeShieldSkill.classification.registryType, "zone");
  assert.ok(skill.aspects.includes("duration"));
  assert.equal(blazeShieldSkill.upgrades.find(card => card.key === "fieldDuration").when(game), false);
  skill.cast(game, 1, skill);
  assert.equal(scheduled.at(-1).delay, 4);
  scheduled.length = 0;
  game.durationBonus = 0.5;
  game.stats.ext.ninja_chunin_field_duration = 1;
  skill.legacyDuration = 2;
  skill.cast(game, 1, skill);
  assert.equal(scheduled.length, 18);
  assert.equal(scheduled.at(-1).delay, 9);
  game.cleanup.forEach(fn => fn());
});

test("duplicate fire fields share only their same-update mark query", () => {
  const enemy = { x: 0, y: 0, hp: 100, def: {} };
  const { game, hooks, skill, queries } = setup([enemy]);
  skill.cast(game, 1, skill);
  queries.length = 0;
  skill.cast(game, 1, skill);
  assert.equal(queries.length, 1);
  assert.equal(enemy.ninjaBurnMark.stacks, 1);
  game.player.x = 50;
  queries.length = 0;
  skill.cast(game, 1, skill);
  assert.equal(queries.length, 2);
  game.player.x = 0;
  game.stats.areaMult = 2;
  queries.length = 0;
  skill.cast(game, 1, skill);
  assert.equal(queries.length, 3);
  queries.length = 0;
  hooks.tick[0](game);
  assert.equal(queries.length, 3);
  game.cleanup.forEach(fn => fn());
});

test("overlapping fire fields independently apply their scheduled damage", () => {
  const enemy = { x: 0, y: 0, hp: 100, def: {} };
  const { game, skill, scheduled, hits } = setup([enemy]);
  skill.cast(game, 1, skill);
  skill.cast(game, 1, skill);
  game.time = 1.5;
  scheduled.filter(entry => entry.delay === 0.5).forEach(entry => entry.callback());
  assert.deepEqual(hits.map(hit => [hit.enemy, hit.damage, hit.hit.part]), [
    [enemy, 16, "Blaze Shield"], [enemy, 16, "Blaze Shield"]
  ]);
  game.cleanup.forEach(fn => fn());
});

test("pillar rank selects distinct targets in mark and HP priority order", () => {
  const enemies = [
    { x: -100, y: 0, hp: 100, def: {} },
    { x: 0, y: 0, hp: 200, def: {} },
    { x: 100, y: 0, hp: 50, def: {} }
  ];
  const { game, skill, scheduled, hits } = setup(enemies, 4);
  skill.cast(game, 1, skill);
  enemies.forEach((enemy, index) => {
    enemy.ninjaBurnMark = { stacks: [2, 2, 3][index], until: 10 };
  });
  game.time = 2;
  scheduled.filter(entry => entry.delay === 1).at(-1).callback();
  assert.deepEqual(hits.map(hit => hit.hit.fromX), [100, 0, -100]);
  assert.ok(hits.every(hit => hit.hit.part === "Inferno Pillars" && hit.damage === 30));
  game.cleanup.forEach(fn => fn());
});

test("pillars recheck live candidates after damage and stop when the scene clears", () => {
  const enemies = [
    { x: -100, y: 0, hp: 300, def: {} },
    { x: 0, y: 0, hp: 200, def: {} },
    { x: 100, y: 0, hp: 100, def: {} }
  ];
  const { game, skill, scheduled, hits, queries } = setup(enemies, 3);
  skill.cast(game, 1, skill);
  game.damageEnemy = (enemy, damage, hit) => {
    hits.push({ enemy, damage, hit });
    if (enemy === enemies[0]) enemies[1].hp = 0;
    else skill.clearScene(game);
  };
  game.time = 2;
  const before = queries.length;
  scheduled.filter(entry => entry.delay === 1).at(-1).callback();
  assert.deepEqual(hits.map(hit => hit.enemy), [enemies[0], enemies[2]]);
  assert.equal(queries.length - before, 4);
  game.cleanup.forEach(fn => fn());
});

for (const candidates of [
  [{ id: "a", hp: 100, stacks: 2 }, { id: "b", hp: 10, stacks: 3 }, { id: "c", hp: 200, stacks: 2 }],
  [{ id: "a", hp: 100, stacks: 2 }, { id: "b", hp: 200, stacks: 2 }, { id: "c", hp: 200, stacks: 2 }],
  [{ id: "a", hp: Infinity, stacks: 2 }, { id: "b", hp: 200, stacks: 2 }, { id: "c", hp: 5, stacks: 3 }],
  [{ id: "a", hp: 100, stacks: NaN }, { id: "b", hp: 200, stacks: 1 }, { id: "c", hp: 90, stacks: 2 }]
]) {
  test(`pillar selects the original sorted target: ${candidates.map(e => e.id + ":" + e.stacks).join(", ")}`, () => {
    const enemies = candidates.map((enemy, index) => ({
      ...enemy, x: index * 10, y: 0, def: {}, ninjaBurnMark: { stacks: enemy.stacks, until: 10 }
    }));
    const { game, skill, scheduled, queries } = setup(enemies, 1);
    skill.cast(game, 1, skill);
    enemies.forEach((enemy, index) => { enemy.ninjaBurnMark.stacks = candidates[index].stacks; });
    const expected = [...enemies].sort((a, b) =>
      (queryNinjaBurnMark(game, b)?.stacks ?? 0) - (queryNinjaBurnMark(game, a)?.stacks ?? 0) || b.hp - a.hp
    )[0];
    queries.length = 0;
    scheduled.filter(entry => entry.delay === blazeShieldSkill.stats.pillarInterval).at(-1).callback();
    assert.deepEqual(queries[1].slice(0, 2), [expected.x, expected.y]);
    game.cleanup.forEach(fn => fn());
  });
}

test("a lone pillar candidate does not consume an expired mark", () => {
  const enemy = { x: 0, y: 0, hp: 10, def: {} };
  const { game, skill, scheduled } = setup([enemy], 1);
  skill.cast(game, 1, skill);
  enemy.ninjaBurnMark = { stacks: 1, until: game.time };
  scheduled.filter(entry => entry.delay === blazeShieldSkill.stats.pillarInterval).at(-1).callback();
  assert.ok(enemy.ninjaBurnMark);
  game.cleanup.forEach(fn => fn());
});
