import test from "node:test";
import assert from "node:assert/strict";
import { windBladeSkill } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/wind_blade.js";

class TargetedStrikeSkill {
  constructor(id, cfg) {
    this.id = id;
    this.cfg = cfg;
    this.level = 1;
    this.casts = 1;
  }
  mod() { return { dmg: 0 }; }
  power() { return 1; }
  eff() { return this.chainBonus; }
}

function run({ rank, positions, talent = 0, card = 0, primaries = [0], onHit = () => {} }) {
  const enemies = positions.map((x, index) => ({ id: String.fromCharCode(65 + index), x, y: 0 }));
  const scheduled = [], hits = [];
  const game = {
    time: 1, enemies, player: { x: 0, y: 0 },
    runItems: { deityLevel: () => rank },
    buffValue: () => 0,
    schedule(delay, callback) { scheduled.push({ time: this.time + delay, callback }); },
    damageEnemy(enemy, damage) {
      hits.push({ enemy, damage });
      onHit({ game, enemies, hits, enemy });
    }
  };
  const engine = {
    TargetedStrikeSkill,
    constant: value => () => value,
    talentValue: (_game, key) => key === "windBladeChainTargets" ? talent : 0,
    sharedFxAvailable: () => false
  };
  const weapon = windBladeSkill.behavior("wind_blade", engine, windBladeSkill);
  weapon.chainBonus = card;
  for (const index of primaries) {
    const enemy = enemies[index];
    hits.push({ enemy, damage: 60 });
    weapon.cfg.hit().afterHit(game, enemy, 60);
    weapon.cfg.onStrike(game, enemy.x, enemy.y, 0, enemy);
  }
  while (scheduled.length) {
    scheduled.sort((a, b) => a.time - b.time);
    const next = scheduled.shift();
    game.time = next.time;
    next.callback();
  }
  return hits;
}

function result(hits) {
  return {
    targets: hits.map(hit => hit.enemy.id),
    percentages: hits.map(hit => Math.round(hit.damage / 60 * 100))
  };
}

test("normal chains decay to 40% and do not repeat targets", () => {
  const hits = run({ rank: 0, positions: [0, 10, 20, 30, 40, 50, 60], talent: 2, card: 4 });
  assert.deepEqual(result(hits), {
    targets: ["A", "B", "C", "D", "E", "F", "G"],
    percentages: [100, 80, 60, 40, 40, 40, 40]
  });
  assert.deepEqual(result(run({ rank: 0, positions: [0], card: 5 })).targets, ["A"]);
});

test("deity chains alternate targets, decay to 60% and retain the cast cap", () => {
  const hits = run({ rank: 5, positions: [0, 30], card: 20 });
  assert.deepEqual(result(hits), {
    targets: ["A", "B", "A", "B", "A", "B", "A", "B", "A", "B", "A", "B"],
    percentages: [100, 80, 60, 60, 60, 60, 60, 60, 60, 60, 60, 60]
  });
});

test("deity repeats a lone target at most five times, with 40% minimum damage", () => {
  const hits = run({ rank: 5, positions: [0, 500], talent: 2, card: 10 });
  assert.deepEqual(result(hits), {
    targets: ["A", "A", "A", "A", "A"],
    percentages: [100, 80, 60, 40, 40]
  });
});

test("the single-target cap includes earlier hits when another enemy dies", () => {
  const hits = run({
    rank: 5, positions: [0, 30], card: 10,
    onHit: ({ hits, enemies }) => { if (hits.length === 3) enemies[1].dead = true; }
  });
  assert.deepEqual(result(hits), {
    targets: ["A", "B", "A", "A", "A", "A"],
    percentages: [100, 80, 60, 40, 40, 40]
  });
});

test("the last survivor cannot be hit a sixth time after the previous target dies", () => {
  const hits = run({
    rank: 5, positions: [0, 30], card: 10,
    onHit: ({ hits, enemies }) => { if (hits.length === 10) enemies[1].dead = true; }
  });
  assert.deepEqual(result(hits), {
    targets: ["A", "B", "A", "B", "A", "B", "A", "B", "A", "B"],
    percentages: [100, 80, 60, 60, 60, 60, 60, 60, 60, 60]
  });
});

test("multiple primary hits share one chain and count toward each target's limit", () => {
  const hits = run({
    rank: 5, positions: [0, 30], primaries: [0, 1], card: 10,
    onHit: ({ hits, enemies }) => { if (hits.length === 3) enemies[1].dead = true; }
  });
  assert.deepEqual(result(hits), {
    targets: ["A", "B", "A", "A", "A", "A"],
    percentages: [100, 100, 80, 60, 40, 40]
  });
});

test("damage does not increase if another target enters range after self-repeats", () => {
  const hits = run({
    rank: 5, positions: [0, 500], card: 1,
    onHit: ({ hits, enemies }) => { if (hits.length === 4) enemies[1].x = 30; }
  });
  assert.deepEqual(result(hits), {
    targets: ["A", "A", "A", "A", "B", "A", "B", "A"],
    percentages: [100, 80, 60, 40, 40, 40, 40, 40]
  });
});
