import test from "node:test";
import assert from "node:assert/strict";
import { applyNinjaFrostMark, installNinjaMarkRuntimeHooks } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/mechanics/elemental-marks.js";
import { beginNinjaStatusBatch, forEachNinjaStatus, trackNinjaStatus } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/mechanics/active-status.js";
import { installKunaiRuntimeHooks } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/kunai.js";
import { installWateryEvasionHooks, preloadWateryEvasionVisuals, wateryEvasionSkill } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/second-job/watery_evasion.js";
import { enemyOutputDamage } from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/enemy-output.js";

const hooks = { tick: [], kill: [], hit: [], damageMult: [], enemyMovementModifiers: [] };
const engine = {
  constant: value => () => value, unitsPerMeter: 50, playSound() {},
  BuffSkill: class {
    constructor(_id, _cooldown, cast, aspects) { this.cast = cast; this.aspects = aspects; }
    mod(game) { return { area: game.areaBonus, dmg: game.damageBonus, cd: 0, duration: game.durationBonus, hit: {} }; }
    dur(game) { return 1 + this.mod(game).duration; }
    eff(key) { return key === "fieldDuration" ? this.legacyDuration ?? 0 : 0; }
    clearScene() {}
  }
};
installNinjaMarkRuntimeHooks(hooks, { skillTags: {}, talentValue: () => 0 });
installKunaiRuntimeHooks(hooks, engine);
installWateryEvasionHooks(hooks, engine);

function setup({ deity = 0, durationBonus = 0, legacyDuration = 0, fieldTalent = 0, waterTalent = 0,
  pressure = false, waterSlowBonus = 0, areaMult = 1, areaBonus = 0, damageBonus = 0 } = {}) {
  const enemy = { x: 0, y: 0, hp: 100, def: {}, slowUntil: 20 };
  const scheduled = [], hits = [];
  const game = {
    time: 1, enemies: [enemy], cleanup: [], player: { x: 0, y: 0, cast() {}, die() {} },
    durationBonus, areaBonus, damageBonus,
    stats: { ext: {
      ninja_chunin_field_duration: fieldTalent, ninja_chunin_water_duration: waterTalent,
      ninja_chunin_deepwater_pressure: Number(pressure), ninja_chunin_water_slow: waterSlowBonus
    }, areaMult },
    runItems: { deityLevel: () => deity },
    damageEnemy(target, damage, options) { hits.push({ target, damage, options, time: this.time }); },
    schedule(delay, callback) { scheduled.push({ delay, callback }); },
    enemiesInRadius(x, y, radius) {
      return this.enemies.filter(target => Math.hypot(target.x - x, target.y - y) <= radius);
    }
  };
  const skill = wateryEvasionSkill.behavior("water_escape", engine, wateryEvasionSkill);
  skill.legacyDuration = legacyDuration;
  skill.cast(game, 1, skill);
  hooks.hit[0](game, enemy, 10, { src: "kunai", ninjaFourSymbolsElement: "water" });
  return { enemy, game, hooks, skill, scheduled, hits, tick: () => hooks.tick.forEach(fn => fn(game, 0.1)) };
}

test("water visuals preload only when learned, and load pressure and deity assets as needed", () => {
  const loaded = [];
  let deity = 0;
  const game = { weapons: [], stats: { ext: {} }, runItems: { deityLevel: () => deity } };
  const fx = { preloadFrameSequence: ({ manifestUrl }) => { loaded.push(manifestUrl); return Promise.resolve(); } };
  const visualsEngine = { sharedFxAvailable: () => true, sharedFx: () => fx };
  preloadWateryEvasionVisuals(game, visualsEngine);
  assert.equal(loaded.length, 0);
  game.weapons.push({ id: "water_escape" });
  preloadWateryEvasionVisuals(game, visualsEngine);
  preloadWateryEvasionVisuals(game, visualsEngine);
  assert.equal(loaded.length, 3);
  game.stats.ext.ninja_chunin_deepwater_pressure = 1;
  preloadWateryEvasionVisuals(game, visualsEngine);
  assert.equal(loaded.length, 4);
  assert.match(loaded.at(-1), /pressure_overlay/);
  deity = 1;
  preloadWateryEvasionVisuals(game, visualsEngine);
  preloadWateryEvasionVisuals(game, visualsEngine);
  assert.equal(loaded.length, 8);
});

test("batched status tracking reconciles same-length enemy replacements", () => {
  const first = { ninjaWaterSlowUntil: 5 }, second = {}, replacement = {};
  const game = { enemies: [first, second], cleanup: [] };
  const end = beginNinjaStatusBatch(game);
  trackNinjaStatus(game, "marks", first);
  game.enemies[0] = replacement;
  trackNinjaStatus(game, "marks", second);
  end();
  const tracked = [];
  forEachNinjaStatus(game, "marks", enemy => tracked.push(enemy));
  assert.deepEqual(tracked, [second]);
  assert.equal(first.ninjaWaterSlowUntil, undefined);
  game.cleanup.forEach(fn => fn());
});

for (const options of [
  { durationBonus: 0, legacyDuration: 0, fieldTalent: 0, waterTalent: 0, duration: 6 },
  { durationBonus: 0.5, legacyDuration: 2, fieldTalent: 1, waterTalent: 2, duration: 14 },
  { durationBonus: 0, legacyDuration: 10, fieldTalent: 0, waterTalent: 0, duration: 9 }
]) {
  test(`water field uses percentage duration and legacy bonuses: ${JSON.stringify(options)}`, () => {
    const { enemy, game, skill, scheduled, tick } = setup({ ...options, deity: 1 });
    assert.equal(wateryEvasionSkill.classification.registryType, "zone");
    assert.ok(skill.aspects.includes("duration"));
    assert.equal(wateryEvasionSkill.upgrades.find(card => card.key === "fieldDuration").when(game), false);
    game.time = 1 + options.duration - 0.01;
    tick();
    const slowUntil = enemy.ninjaWaterSlowUntil;
    assert.equal(scheduled.length, 0);
    game.time = 1 + options.duration;
    tick();
    assert.equal(enemy.ninjaWaterSlowUntil, slowUntil);
    assert.equal(scheduled.length, wateryEvasionSkill.stats.surgeSteps);
    game.cleanup.forEach(fn => fn());
  });
}

test("overlapping normal water fields deal independent water damage on their own timers", () => {
  const { enemy, game, skill, hits, tick } = setup();
  assert.deepEqual(hits.map(hit => [hit.time, hit.damage, hit.options.elementOverride]), [[1, 15, "water"]]);
  game.time = 1.25;
  skill.cast(game, 1, skill);
  game.time = 1.5;
  tick();
  game.time = 1.75;
  tick();
  game.time = 2;
  tick();
  assert.deepEqual(hits.map(hit => [hit.time, hit.damage]), [
    [1, 15], [1.25, 15], [1.5, 15], [1.75, 15], [2, 15]
  ]);
  assert.ok(hits.every(hit => hit.target === enemy && hit.options.part === "Watery Evasion"));
  game.cleanup.forEach(fn => fn());
});

test("deepwater pressure adds two coefficients per active Frost Mark to water damage", () => {
  const { enemy, game, hits, tick } = setup({ pressure: true, damageBonus: 0.5 });
  assert.equal(hits[0].damage, 17 * 1.5);
  enemy.ninjaFrostMark = { stacks: 5, until: 10 };
  game.time = 1.5;
  tick();
  assert.equal(hits.at(-1).damage, 25 * 1.5);
  enemy.ninjaFrostMark = { stacks: 10, until: 10 };
  game.time = 2;
  tick();
  assert.equal(hits.at(-1).damage, 35 * 1.5);
  enemy.ninjaFrostMark = { stacks: 10, until: 2.5 };
  game.time = 2.5;
  tick();
  assert.equal(hits.at(-1).damage, 15 * 1.5);
  game.stats.ext.ninja_chunin_deepwater_pressure = 0;
  enemy.ninjaFrostMark = { stacks: 10, until: 10 };
  game.time = 3;
  tick();
  assert.equal(hits.at(-1).damage, 15 * 1.5);
  game.cleanup.forEach(fn => fn());
});

test("deepwater Frost Mark damage applies to whirlpool ticks and surge without extra hits", () => {
  const { enemy, game, hits, scheduled, tick } = setup({ deity: 1, pressure: true });
  assert.equal(hits[0].damage, 47);
  enemy.ninjaFrostMark = { stacks: 10, until: 20 };
  enemy.x = 150;
  game.time = 1.5;
  tick();
  assert.equal(hits.at(-1).damage, 50);
  enemy.x = 0;
  game.time = 2;
  tick();
  assert.equal(hits.at(-1).damage, 65);
  const before = hits.length;
  game.time = 7;
  tick();
  for (const action of scheduled) action.callback();
  assert.equal(hits.length, before + 1);
  assert.equal(hits.at(-1).damage, 80);
  assert.equal(hits.at(-1).options.part, "Whirlpool Surge");
  game.cleanup.forEach(fn => fn());
});

test("whirlpool replaces water damage with exclusive area-scaled inner and outer damage", () => {
  const { enemy, game, hooks, hits, tick } = setup({ deity: 1, areaMult: 2 });
  assert.equal(hits[0].damage, 45);
  enemy.x = 200;
  game.time = 1.5;
  tick();
  assert.equal(hooks.enemyMovementModifiers[2](game, enemy), 0);
  enemy.x = 201;
  game.time = 2;
  tick();
  assert.equal(hooks.enemyMovementModifiers[2](game, enemy), 1);
  enemy.x = 400;
  game.time = 2.5;
  tick();
  enemy.x = 401;
  game.time = 3;
  tick();
  assert.deepEqual(hits.map(hit => hit.damage), [45, 45, 30, 30]);
  assert.ok(hits.every(hit => hit.options.elementOverride === "water"));
  game.cleanup.forEach(fn => fn());
});

test("area upgrades scale both whirlpool zones and preserve central restraint", () => {
  const { enemy, game, hooks, hits, tick } = setup({ deity: 1, areaBonus: 2 });
  enemy.x = 300;
  game.time = 1.5;
  tick();
  assert.equal(hits.at(-1).damage, 45);
  assert.equal(hooks.enemyMovementModifiers[2](game, enemy), 0);
  enemy.x = 301;
  game.time = 2;
  tick();
  assert.equal(hits.at(-1).damage, 30);
  assert.equal(hooks.enemyMovementModifiers[2](game, enemy), 1);
  game.cleanup.forEach(fn => fn());
});

test("overlapping whirlpools each use their own damage zone and timer", () => {
  const { game, skill, hits, tick } = setup({ deity: 1 });
  game.player.x = 150;
  game.time = 1.25;
  skill.cast(game, 1, skill);
  game.time = 1.5;
  tick();
  game.time = 1.75;
  tick();
  assert.deepEqual(hits.map(hit => [hit.time, hit.damage]), [
    [1, 45], [1.25, 30], [1.5, 45], [1.75, 30]
  ]);
  game.cleanup.forEach(fn => fn());
});

test("pressure is shared across overlapping fields and clears outside all fields", () => {
  const { enemy, game, hooks, skill, hits, tick } = setup({ pressure: true, waterSlowBonus: 0.1 });
  assert.equal(enemy.ninjaWaterPressure.stacks, 0);
  game.player.x = 150;
  game.time = 1.25;
  skill.cast(game, 1, skill);
  assert.equal(enemy.ninjaWaterPressure.stacks, 0);
  game.time = 1.5;
  tick();
  assert.equal(enemy.ninjaWaterPressure.stacks, 1);
  assert.ok(Math.abs(hooks.enemyMovementModifiers[0](game, enemy) - 0.55) < 1e-9);
  assert.equal(enemyOutputDamage(game, enemy, {}, 100), 96);
  assert.equal(enemyOutputDamage(game, enemy, {}, 100, true), 96);
  delete enemy.ninjaFrostMark;
  enemy.x = 220;
  game.time = 3.5;
  tick();
  assert.equal(enemy.ninjaWaterPressure.stacks, 5);
  assert.equal(hooks.enemyMovementModifiers[0](game, enemy), 0.5);
  assert.equal(enemyOutputDamage(game, enemy, {}, 100), 80);
  assert.ok(hits.every(hit => hit.options.part !== "Deepwater Pressure"));
  enemy.x = 500;
  game.time = 3.6;
  tick();
  assert.equal(enemy.ninjaWaterPressure, undefined);
  assert.equal(enemyOutputDamage(game, enemy, {}, 100), 100);
  assert.equal(enemy.slowUntil, 20);
  assert.ok(Math.abs(hooks.enemyMovementModifiers[0](game, enemy) - 0.6) < 1e-9);
  enemy.x = 0;
  game.time = 3.7;
  tick();
  assert.equal(enemy.ninjaWaterPressure.stacks, 0);
  game.time = 4.2;
  tick();
  assert.equal(enemy.ninjaWaterPressure.stacks, 1);
  game.cleanup.forEach(fn => fn());
  assert.equal(enemy.ninjaWaterPressure, undefined);
});

test("pressure halves only boss bonus and never reduces a base slow above the cap", () => {
  const boss = setup({ pressure: true });
  boss.enemy.def.boss = true;
  boss.game.time = 3.5;
  boss.tick();
  assert.equal(boss.enemy.ninjaWaterPressure.stacks, 5);
  assert.ok(Math.abs(hooks.enemyMovementModifiers[0](boss.game, boss.enemy) - 0.575) < 1e-9);
  assert.equal(enemyOutputDamage(boss.game, boss.enemy, {}, 100), 80);
  boss.game.cleanup.forEach(fn => fn());

  const boosted = setup({ pressure: true, waterSlowBonus: 0.3 });
  boosted.game.time = 3.5;
  boosted.tick();
  assert.ok(Math.abs(hooks.enemyMovementModifiers[0](boosted.game, boosted.enemy) - 0.4) < 1e-9);
  boosted.game.cleanup.forEach(fn => fn());
});

for (const removal of ["removed", "dead", "unlisted", "talent disabled"]) {
  test(`pressure clears after ${removal}`, () => {
    const { enemy, game, tick } = setup({ pressure: true });
    game.time = 1.5;
    tick();
    assert.equal(enemy.ninjaWaterPressure.stacks, 1);
    if (removal === "unlisted") game.enemies = [];
    else if (removal === "talent disabled") game.stats.ext.ninja_chunin_deepwater_pressure = 0;
    else enemy[removal] = true;
    game.time = 1.6;
    tick();
    assert.equal(enemy.ninjaWaterPressure, undefined);
    assert.equal(enemy.slowUntil, 20);
    game.cleanup.forEach(fn => fn());
  });
}

for (const removal of ["replace", "splice", "same-length replacement"]) {
  test(`water slow is cleared after direct enemy removal: ${removal}`, () => {
    const { enemy, game, hooks, tick } = setup();
    assert.ok(enemy.ninjaWaterSlowUntil > game.time);
    assert.equal(hooks.enemyMovementModifiers[1](game, enemy), 0.8);
    if (removal === "replace") game.enemies = [];
    else if (removal === "splice") game.enemies.splice(0, 1);
    else game.enemies[0] = { x: 1000, y: 0, hp: 100, def: {} };
    tick();
    assert.equal("ninjaWaterSlowUntil" in enemy, false);
    assert.equal(enemy.slowUntil, 20);
    assert.equal(hooks.enemyMovementModifiers[1](game, enemy), 0.8);
    game.cleanup.forEach(fn => fn());
  });
}

test("water slow lingers normally and cleanup leaves other slows intact", () => {
  const { enemy, game, hooks, skill, tick } = setup();
  enemy.x = 1000;
  game.time += 0.5;
  tick();
  assert.ok(enemy.ninjaWaterSlowUntil > game.time);
  game.time += 0.6;
  tick();
  assert.equal("ninjaWaterSlowUntil" in enemy, false);
  assert.equal(enemy.slowUntil, 20);
  assert.equal(hooks.enemyMovementModifiers[1](game, enemy), 0.8);
  skill.clearScene(game);
  game.cleanup.forEach(fn => fn());
});

test("water slow remains tracked after its Frost Mark is consumed", () => {
  const { enemy, game, hooks, tick } = setup();
  delete enemy.ninjaFrostMark;
  enemy.x = 1000;
  game.time += 0.1;
  tick();
  game.enemies.splice(0, 1);
  tick();
  assert.equal("ninjaWaterSlowUntil" in enemy, false);
  assert.equal(hooks.enemyMovementModifiers[1](game, enemy), 0.8);
  game.cleanup.forEach(fn => fn());
});

test("flagged removal clears water slow while the enemy remains in the list", () => {
  const { enemy, game, hooks, tick } = setup();
  enemy.removed = true;
  tick();
  assert.equal("ninjaWaterSlowUntil" in enemy, false);
  assert.equal(hooks.enemyMovementModifiers[1](game, enemy), 0.8);
  game.cleanup.forEach(fn => fn());
});

test("re-entering the field refreshes water slow", () => {
  const { enemy, game, tick } = setup();
  enemy.x = 1000;
  game.time += 0.5;
  tick();
  enemy.x = 0;
  tick();
  assert.equal(enemy.ninjaWaterSlowUntil, game.time + wateryEvasionSkill.stats.slowLinger);
  game.cleanup.forEach(fn => fn());
});

test("scene cleanup removes only the water field slow", () => {
  const { enemy, game, hooks, skill } = setup();
  applyNinjaFrostMark(game, enemy, null, true);
  skill.clearScene(game);
  assert.equal("ninjaWaterSlowUntil" in enemy, false);
  assert.equal(enemy.slowUntil, 20);
  assert.equal(enemy.ninjaFrostMark.stacks, 2);
  assert.equal(hooks.enemyMovementModifiers[0](game, enemy), 0.94);
  assert.equal(hooks.enemyMovementModifiers[1](game, enemy), 0.8);
  game.cleanup.forEach(fn => fn());
});

test("nested water casts do not share temporary whirlpool state", () => {
  const { enemy, game, skill, tick } = setup({ deity: 1, pressure: true });
  let hits = 0, nested = false;
  game.damageEnemy = () => {
    hits++;
    if (!nested) {
      nested = true;
      skill.cast(game, 1, skill);
    }
  };
  enemy.x = 50;
  game.time += 0.5;
  tick();
  assert.equal(hits, 2);
  assert.equal(enemy.ninjaWaterPressure.stacks, 1);
  assert.ok(enemy.kx < 0);
  game.time += 0.5;
  tick();
  assert.equal(hits, 4);
  assert.equal(enemy.ninjaWaterPressure.stacks, 2);
  assert.equal(enemy.ninjaFrostMark.stacks, 2);
  game.cleanup.forEach(fn => fn());
});

test("water scratch state is released when damage clears the scene", () => {
  const { enemy, game, hooks, skill, tick } = setup({ deity: 1 });
  game.damageEnemy = () => skill.clearScene(game);
  game.time += 0.5;
  tick();
  assert.equal("ninjaWaterSlowUntil" in enemy, false);
  assert.equal(hooks.enemyMovementModifiers[1](game, enemy), 0.8);
  game.cleanup.forEach(fn => fn());
});
