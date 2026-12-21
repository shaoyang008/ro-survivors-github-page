import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  installShadowSlashVisual,
  setShadowExecutionVisual,
  shadowSlashSkill
} from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/shadow_slash.js";
import { installNinjaBladeRuntimeHooks } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/soul.js";

class TargetedStrikeSkill {
  constructor(id, cfg) {
    this.id = id;
    this.cfg = cfg;
    this.level = 1;
  }
  mod(game) {
    return { dmg: 0, reach: 0, hit: {}, count: game.extraTargets, targets: 0 };
  }
  targetCount(game) {
    return this.cfg.count(this.level) + this.mod(game).count;
  }
  fire(game, aim) {
    const targets = aim?.only ? aim.all : this.pick(game, this.targetCount(game));
    const damage = this.cfg.dmg(this.level) * (1 + this.mod(game).dmg);
    for (const enemy of targets) {
      this.cfg.fx(game, enemy.x, enemy.y, 0);
      game.damageEnemy(enemy, damage, { src: this.id });
    }
    return targets.length > 0;
  }
}

function fixture(rank, extraTargets, enemies, StrikeSkill = TargetedStrikeSkill) {
  const hits = [], visuals = [];
  const engine = {
    TargetedStrikeSkill: StrikeSkill,
    constant: value => () => value,
    relativeScale: (value, step) => level => value * (1 + step * (level - 1)),
    sharedFxAvailable: () => false
  };
  const game = {
    time: 0,
    player: { x: 0, y: 0 },
    stats: { reachMult: 1, areaMult: 1 },
    runItems: { deityLevel: () => rank },
    extraTargets,
    sharedUpgrades: () => ({ up: { count: 0 }, rank: 0 }),
    nearestEnemies: (_count, reach) => enemies.filter(enemy => Math.hypot(enemy.x, enemy.y) <= reach),
    enemiesInRadius: (x, y, radius) => enemies.filter(enemy => Math.hypot(enemy.x - x, enemy.y - y) <= radius),
    damageEnemy: (enemy, damage, hit) => hits.push({ enemy: enemy.id, damage, part: hit.part })
  };
  setShadowExecutionVisual((_game, visual) => { visuals.push(visual); return true; });
  return { weapon: shadowSlashSkill.behavior("shadow_slash", engine, shadowSlashSkill), game, engine, hits, visuals };
}

const enemy = (id, x, y, hp) => ({ id, x, y, hp, maxHp: 100 });

test("deity honors extra primary targets and applies overlapping secondary damage once", () => {
  const enemies = [
    enemy("first", 100, 0, 10), enemy("second", 0, 100, 20),
    enemy("overlap", 10, 10, 60), enemy("east", 180, 0, 70),
    enemy("north", 0, 180, 80), enemy("outside", 80, 80, 90)
  ];
  const { weapon, game, hits, visuals } = fixture(1, 1, enemies);
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(hits.map(hit => [hit.enemy, hit.damage]), [
    ["first", 95], ["second", 95], ["overlap", 66.5], ["east", 66.5], ["north", 66.5]
  ]);
  assert.equal(visuals.length, 2);
  assert.deepEqual(visuals.map(visual => visual.direction), [{ x: 1, y: 0 }, { x: 0, y: 1 }]);
});

test("non-deity attacks retain normal multi-target behavior", () => {
  const { weapon, game, hits, visuals } = fixture(0, 1, [
    enemy("first", 100, 0, 10), enemy("second", 0, 100, 20), enemy("third", 20, 20, 30)
  ]);
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(hits.map(hit => [hit.enemy, hit.damage]), [["first", 95], ["second", 95]]);
  assert.equal(visuals.length, 0);
});

test("deity replaces the normal slash effect while non-deity attacks retain it", () => {
  const { weapon, game, engine, visuals } = fixture(0, 1, [
    enemy("first", 100, 0, 10), enemy("second", 0, 100, 20)
  ]);
  const effects = [];
  engine.sharedFxAvailable = () => true;
  engine.sharedFx = () => ({ frameSequence: effect => effects.push(effect) });
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(effects.map(effect => effect.manifestUrl), [
    "assets/str/str_shadow_slash/manifest.json", "assets/str/str_shadow_slash/manifest.json"
  ]);
  assert.equal(visuals.length, 0);

  game.runItems.deityLevel = () => 1;
  assert.equal(weapon.fire(game), true);
  assert.equal(effects.length, 2);
  assert.equal(visuals.length, 2);
});

test("deity retains its fallback effect when its renderer is unavailable", () => {
  const { weapon, game, engine } = fixture(1, 0, [enemy("first", 100, 0, 10)]);
  const effects = [];
  engine.sharedFxAvailable = () => true;
  engine.sharedFx = () => ({ frameSequence: effect => effects.push(effect) });
  setShadowExecutionVisual(null);
  assert.equal(weapon.fire(game), true);
  assert.equal(effects.length, 1);
  assert.ok(effects[0].manifestUrl.endsWith("/assets/shadow/manifest.json"));
  assert.equal(effects[0].playbackSpeed, 2 / 3);
});

test("deity visuals move and animate more slowly without delaying damage", () => {
  const { weapon, game, engine, hits } = fixture(1, 0, [
    enemy("first", 100, 0, 10), enemy("other", 150, 0, 80)
  ]);
  const effects = [];
  engine.sharedFxAvailable = () => true;
  engine.sharedFx = () => ({
    frameSequence(options) {
      const effect = { anchor: { ...options.anchor }, update: () => false };
      effects.push({ options, effect });
      return effect;
    }
  });
  installShadowSlashVisual(engine);
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(hits.map(hit => hit.enemy), ["first", "other"]);
  assert.equal(effects.length, 2);
  assert.ok(effects.every(({ options }) => options.playbackSpeed === 2 / 3));
  const moving = effects[1].effect;
  assert.equal(moving.update(225), false);
  assert.equal(moving.anchor.x, 255);
  assert.equal(moving.update(225), true);
  assert.equal(moving.anchor.x, 510);
});

test("primary targets in overlapping rectangles never take secondary damage", () => {
  const { weapon, game, hits, visuals } = fixture(1, 1, [
    enemy("first", 80, 0, 10), enemy("second", 100, 0, 20), enemy("other", 150, 0, 80)
  ]);
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(hits.map(hit => [hit.enemy, hit.damage]), [
    ["first", 95], ["second", 95], ["other", 66.5]
  ]);
  assert.equal(visuals.length, 2);
});

test("deity geometry includes its new boundaries while preserving rank damage and eligibility", () => {
  const dead = enemy("dead", 40, 0, 40);
  dead.dead = true;
  const hidden = enemy("hidden", 50, 0, 50);
  hidden.hiddenUntil = 1;
  const { weapon, game, hits, visuals } = fixture(5, 0, [
    enemy("first", 100, 0, 10), enemy("edge", 510, 45, 60),
    enemy("too-far", 510.01, 0, 70), enemy("too-wide", 100, 45.01, 80), dead, hidden
  ]);
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(hits.map(hit => [hit.enemy, hit.damage]), [["first", 95], ["edge", 85.5]]);
  assert.equal(visuals.length, 1);
  assert.equal(visuals[0].length, 510);
  assert.equal(visuals[0].width, 90);
});

test("no eligible target does not fire, and secondary targets are rechecked after primary damage", () => {
  const hidden = enemy("hidden", 10, 0, 10);
  hidden.hiddenUntil = 1;
  const empty = fixture(1, 1, [hidden]);
  assert.equal(empty.weapon.fire(empty.game), false);
  assert.deepEqual(empty.hits, []);
  assert.deepEqual(empty.visuals, []);

  const secondary = enemy("secondary", 120, 0, 80);
  const { weapon, game, hits } = fixture(1, 0, [enemy("first", 100, 0, 10), secondary]);
  const damageEnemy = game.damageEnemy;
  game.damageEnemy = (...args) => { damageEnemy(...args); secondary.hp = 0; };
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(hits.map(hit => hit.enemy), ["first"]);
});

test("Mikiri empowers all lines in one cast and is consumed only once", () => {
  const { weapon, game, engine, hits } = fixture(1, 1, [
    enemy("first", 100, 0, 10), enemy("second", 0, 100, 20), enemy("overlap", 10, 10, 80)
  ]);
  const hooks = { start: [], tick: [], hit: [], hurt: [], damageMult: [] };
  const basic = {
    id: "basic", cfg: { range: () => 1 }, shoots: () => false, mod: () => ({ cd: 0 }),
    fire: run => hooks.hit[0](run, null, 1, { src: "basic" })
  };
  Object.assign(game, {
    classDef: { id: "ninja" }, buffs: new Map([["strInt", { skill: "ninja_soul" }]]),
    buffValue: () => 1, basicAttack: "basic", weapons: [basic, weapon]
  });
  game.stats.ext = { ninja_blade_mikiri: 1 };
  installNinjaBladeRuntimeHooks(hooks, {}, engine, {});
  hooks.start[0](game);
  const random = Math.random;
  try {
    Math.random = () => 0;
    basic.fire(game);
  } finally {
    Math.random = random;
  }
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(hits.map(hit => hit.damage), [142.5, 142.5, 99.75]);
  hits.length = 0;
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(hits.map(hit => hit.damage), [95, 95, 66.5]);
});

test("native targeted strike honors all selected primaries in one cast", () => {
  const source = readFileSync(new URL("../ro-survivors-frontend-2026-12-02/build/soul_linker-JI7_ZzFw.js", import.meta.url), "utf8");
  function section(start, end) {
    const first = source.indexOf(start), last = source.indexOf(end, first + start.length);
    assert.ok(first >= 0 && last > first, `Missing native section: ${start}`);
    return source.slice(first, last);
  }
  const NativeStrike = new Function(`
    const _ = (object, key, value) => { object[key] = value };
    class Mn {
      constructor(id) { this.id = id; this.level = 1; }
      mod(game) {
        return { dmg: 0, reach: 0, hit: {}, count: game.extraTargets, targets: 0,
          cone: 0, splash: 0, splashR: 0, area: 0, speed: 0, bolts: 0 };
      }
    }
    const Zo = () => {}, cc = () => {}, ZP = () => {}, Iu = () => 0;
    const he = { play() {} }, zo = (base, extra) => ({...base, ...extra});
    function xn(targets) { return targets.length ? {kind:"enemy", e:targets[0], all:targets} : null; }
    ${section("function Pr(", "const BG=")}
    ${section("function Bf(", "function xn(")}
    ${section("class kt extends Mn{", "class Cn extends Mn{")}
    return kt;
  `)();
  const { weapon, game, engine, hits, visuals } = fixture(1, 1, [
    enemy("first", 100, 0, 10), enemy("second", 0, 100, 20), enemy("overlap", 10, 10, 80)
  ], NativeStrike);
  const effects = [];
  engine.sharedFxAvailable = () => true;
  engine.sharedFx = () => ({ frameSequence: effect => effects.push(effect) });
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(hits.map(hit => [hit.enemy, hit.damage]), [
    ["first", 95], ["second", 95], ["overlap", 66.5]
  ]);
  assert.equal(visuals.length, 2);
  assert.equal(effects.length, 0);
});
