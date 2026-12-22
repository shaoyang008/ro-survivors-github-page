import test from "node:test";
import assert from "node:assert/strict";
import { applyNinjaFrostMark, installNinjaMarkRuntimeHooks } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/mechanics/elemental-marks.js";
import { installKunaiRuntimeHooks } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/kunai.js";
import { installWateryEvasionHooks, wateryEvasionSkill } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/second-job/watery_evasion.js";

function setup({ deity = 0, durationBonus = 0, legacyDuration = 0, fieldTalent = 0, waterTalent = 0 } = {}) {
  const enemy = { x: 0, y: 0, hp: 100, def: {}, slowUntil: 20 };
  const scheduled = [];
  const game = {
    time: 1, enemies: [enemy], cleanup: [], player: { x: 0, y: 0, cast() {}, die() {} },
    durationBonus,
    stats: { ext: { ninja_chunin_field_duration: fieldTalent, ninja_chunin_water_duration: waterTalent }, areaMult: 1 },
    runItems: { deityLevel: () => deity }, damageEnemy() {},
    schedule(delay, callback) { scheduled.push({ delay, callback }); },
    enemiesInRadius(x, y, radius) {
      return this.enemies.filter(target => Math.hypot(target.x - x, target.y - y) <= radius);
    }
  };
  const hooks = { tick: [], kill: [], hit: [], damageMult: [], enemyMovementModifiers: [] };
  const engine = {
    constant: value => () => value, unitsPerMeter: 50, playSound() {},
    BuffSkill: class {
      constructor(_id, _cooldown, cast, aspects) { this.cast = cast; this.aspects = aspects; }
      mod(game) { return { area: 0, dmg: 0, cd: 0, duration: game.durationBonus, hit: {} }; }
      dur(game) { return 1 + this.mod(game).duration; }
      eff(key) { return key === "fieldDuration" ? this.legacyDuration ?? 0 : 0; }
      clearScene() {}
    }
  };
  installNinjaMarkRuntimeHooks(hooks, { skillTags: {}, talentValue: () => 0 });
  installKunaiRuntimeHooks(hooks, engine);
  installWateryEvasionHooks(hooks, engine);
  const skill = wateryEvasionSkill.behavior("water_escape", engine, wateryEvasionSkill);
  skill.legacyDuration = legacyDuration;
  skill.cast(game, 1, skill);
  hooks.hit[0](game, enemy, 10, { src: "kunai", ninjaFourSymbolsElement: "water" });
  return { enemy, game, hooks, skill, scheduled, tick: () => hooks.tick.forEach(fn => fn(game, 0.1)) };
}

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
  const { enemy, game, skill, tick } = setup({ deity: 1 });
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
  assert.equal(hits, 1);
  assert.ok(enemy.kx < 0);
  game.time += 0.5;
  tick();
  assert.equal(hits, 2);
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
