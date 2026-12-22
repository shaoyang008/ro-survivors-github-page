import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { initializeMochiProjectile, mochiProjectileImpact, spawnMochiProjectile } from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/projectile.js";
import { burnDamageNumberColor, elementalDamageNumberStyle, infusedDamageNumberElement } from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/damage-numbers.js";
import { kunaiSkill } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/kunai.js";
import { flamingPetalsSkill } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/flaming_petals.js";
import { applyNinjaCrimsonPetalScatterBurn, installNinjaMarkRuntimeHooks } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/mechanics/elemental-marks.js";

const root = new URL("../ro-survivors-frontend-2026-12-02/", import.meta.url);
const engine = readFileSync(new URL("build/soul_linker-JI7_ZzFw.js", root), "utf8");
const main = readFileSync(new URL("build/main-B5fPZH1M.js", root), "utf8");
function section(source, start, end) {
  const first = source.indexOf(start), last = source.indexOf(end, first + start.length);
  assert.ok(first >= 0 && last > first, `Missing native section: ${start}`);
  return source.slice(first, last);
}
const projectileClass = section(engine, "class FP{", "class hJ{");
const projectileMethods = section(main, "addProjectile(e){", "dragCarried(e){");
const damageMethod = section(main, "damageEnemy(e,t,s){", "stealMorale(e,t){");
const elementMethods = section(main, "hitElementMult(e,t){", "coldClone(e){");
const comboEchoMethod = section(main, "comboEcho(e,t,s){", "schedule(e,t){");
const clearMethod = section(main, "clearCombatFx(){", "set outdoors(e){");
const elementFunctions = section(main, "function wS(a,e){", "function n8(a){");
const combatRandom = section(engine, "function mochiCombatRandom(game){", "function mochiProjectileV24(");
const projectileFactory = section(engine, "function mochiProjectileV24(", "/* MOCHI_GUNSLINGER_DUAL_V23 */");
const randomState = section(engine, "let kd=2654435769", "const gV=");
const randomContexts = section(engine, "function ZV(){", "const Ap=");

const native = new Function("mochiProjectileImpact", "elementalDamageNumberStyle", "infusedDamageNumberElement", "burnDamageNumberColor", `
  const _ = (object, key, value) => { object[key] = value };
  const ye = Math.hypot, Ne = Math.atan2, G8 = 1, mr = 30;
  const bA = { neutral: { water: 1 }, fire: { water: 2 }, water: { water: .5 }, wind: { water: 2 }, earth: { water: 1 } };
  const jr = { target: { element: "water" } };
  const ns = { damageMult: [(game, enemy, hit) => 1.5], hit: [] };
  const ge = () => .5, oa = () => .5, inFuryBurst = () => false, limitFuryDamage = (game, enemy, damage) => damage;
  const nc = source => source === "infused", Zh = ["fire", "water", "wind"], sy = () => "neutral";
  const Au = { armor: .25 };
  const subtractEnemyHp = (game, enemy, damage) => { enemy.hp -= damage };
  const xmasCardOnCrit = () => {}, xmasCardFx = {};
  const gM = 1, yM = 2, H = { play() {} }, Be = { fxQuality: "low" };
  ${elementFunctions}
  ${projectileClass}
  ${randomState}
  ${randomContexts}
  ${combatRandom}
  class Game {
    ${elementMethods}
    ${damageMethod}
    ${comboEchoMethod}
    ${projectileMethods}
    ${clearMethod}
  }
  return { FP, Game, lJ, RP, fV, ZV, fJ, mochiCombatRandom };
`)(mochiProjectileImpact, elementalDamageNumberStyle, infusedDamageNumberElement, burnDamageNumberColor);
const nativeFactory = new Function("FP", "initializeMochiProjectile", `
  ${projectileFactory}
  return (game, skill, ...args) => mochiProjectileV24(game, skill, null, ...args);
`)(native.FP, initializeMochiProjectile);

function sprite() {
  return {
    scale: { x: 1 }, position: { set() {} },
    destroy() { this.destroyed = true; }
  };
}
function fixture() {
  const game = new native.Game();
  Object.assign(game, {
    time: 1, projectiles: [], fxLayer: { addChild() {} },
    stats: { ext: {}, critChance: 0, lifesteal: 0, dotDmg: 0, stunChance: 0, petrifyChance: 0 },
    difficulty: { easy: 1 }, basicAttack: "basic", stillTime: 0, hitElem: new Map(),
    heightAt: () => 0, damageMultiplier: () => 2, petrifiedMult: () => 1,
    hitElementMult: () => 1, buffValue: () => 0, logDamage() {}, addNumber() {},
    applyStatus() {}, mageDeityHit() {}, fxRoom: () => false,
    mochiMageWindSource: () => false, mochiMageWindBonuses: () => ({ chance: 0, damage: 0 })
  });
  return game;
}
function enemy() {
  return { def: { id: "target", radius: 1 }, hp: 10000, x: 10, y: 30, state: "idle" };
}

test("unconfigured native projectiles retain shared hit options without consuming RNG", () => {
  const game = fixture(), sharedHit = { src: "example" };
  native.lJ(7);
  const before = native.RP();
  const projectile = nativeFactory(game, { cfg: {} }, sprite(), 0, 0, 1, 0, 10, { hitOpts: sharedHit });
  assert.equal(projectile.hitOpts, sharedHit);
  assert.equal(projectile.mochiMetadata, undefined);
  assert.deepEqual(native.RP(), before);
});

test("native projectile creation isolates metadata and direct-hit context resolves damage once", () => {
  const game = fixture(), target = enemy(), seen = [], oldHits = [];
  game.enemiesOnSegment = () => [target];
  const sharedHit = { src: "example", bleed: .3, afterHit: (run, enemy, damage) => oldHits.push(damage) };
  const skill = { cfg: {
    mochiProjectileCreate(run, context) {
      context.metadata.element = "fire";
      context.hit.elementOverride = context.metadata.element;
      context.projectile.view.tint = 0x778899;
    },
    mochiProjectileHit(run, context) { seen.push(context); }
  } };
  const first = nativeFactory(game, skill, sprite(), 0, 0, 100, 0, 100, { radius: 1, hitOpts: sharedHit });
  const second = nativeFactory(game, skill, sprite(), 0, 0, 100, 0, 100, { radius: 1, hitOpts: sharedHit });
  assert.notEqual(first.mochiMetadata, second.mochiMetadata);
  assert.notEqual(first.hitOpts, second.hitOpts);
  assert.equal(sharedHit.elementOverride, undefined);
  assert.equal(first.view.tint, 0x778899);
  game.addProjectile(first);
  game.updateProjectiles(.1, 100);
  assert.equal(target.hp, 9400); // 100 coefficient × 2 base × 2 fire × 1.5 modifier
  assert.deepEqual(oldHits, [600]);
  assert.equal(target.bleedDps, 60);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].projectile, first);
  assert.equal(seen[0].enemy, target);
  assert.equal(seen[0].source, "example");
  assert.ok(Math.abs(seen[0].impact.x - 8.4) < 1e-10);
  assert.equal(seen[0].impact.y, 30);
  assert.deepEqual(seen[0].direction, { x: 1, y: 0 });
  assert.equal(seen[0].damageCoefficient, 100);
  assert.equal(seen[0].resolvedDamage, 600);
  first.hitOpts.afterHit(game, target, 40, { src: "example" });
  assert.equal(seen.length, 1); // Secondary damage must not inherit the direct-hit callback.
});

test("child projectiles are deferred, isolated, non-recursive and respect the native element fallback", () => {
  const game = fixture(), target = enemy(), created = [];
  game.enemiesOnSegment = () => [target];
  const makeSprite = (...args) => { created.push(args); return sprite(); };
  const skill = { cfg: {
    mochiProjectileHit(run, context) {
      spawnMochiProjectile(run, {
        position: context.impact, direction: { x: 1, y: 1 }, speed: 10,
        damageCoefficient: context.damageCoefficient * .25, sprite: "example",
        source: context.source, pierce: 0, lifetime: 1, radius: 5,
        tint: 0x344455, alpha: .5, hit: { bleed: .3 }, excludeEnemy: target
      }, native.FP, makeSprite);
      assert.equal(created.length, 0);
    }
  } };
  const original = new native.FP(sprite(), 0, 0, 10, 0, 100, { hitOpts: { src: "example" } });
  initializeMochiProjectile(game, skill, original);
  game.addProjectile(original);
  game.updateProjectiles(.1, 100);
  assert.equal(target.hp, 9700); // No element override: native skill-ID lookup.
  assert.equal(game.projectiles.length, 1);
  const child = game.projectiles[0];
  assert.equal(child.damage, 25);
  assert.equal(child.pierce, 0);
  assert.equal(child.view.alpha, .5);
  assert.equal(child.mochiExcludeEnemy, target);
  assert.equal(child.hitOpts.afterHit, undefined);
  assert.deepEqual(created, [["example", 1, false, 0x344455]]);
  const secondTarget = enemy();
  game.enemiesOnSegment = () => [secondTarget];
  game.updateProjectiles(.1, 100);
  assert.equal(secondTarget.hp, 9925); // 25 coefficient × 2 base × 1.5 modifier
  assert.equal(secondTarget.bleedDps, 7.5);
  assert.equal(created.length, 1);
  assert.throws(() => spawnMochiProjectile(game, {
    position: { x: 0, y: 0 }, direction: { x: 1, y: 0 }, speed: 1,
    damageCoefficient: 1, sprite: "x", source: "x", pierce: 0,
    lifetime: 1, radius: 1, hit: { afterHit() {} }
  }, native.FP, makeSprite), /cannot contain callbacks/);
});

test("collision profiles coexist with repeat-hit projectile cooldowns", () => {
  const game = fixture(), target = enemy(), radii = [];
  game.enemiesOnSegment = (_x, _y, _endX, _endY, radius) => {
    radii.push(radius);
    return [target];
  };
  let collides = false;
  const projectile = new native.FP(sprite(), 0, 0, 10, 0, 100, {
    radius: 10, pierce: 5, hitOpts: { src: "example" }
  });
  projectile.mochiBallHit = new Map();
  projectile.mochiCollisionProfile = {
    radiusMultiplier: 1.5,
    resolve: () => collides ? { damageMultiplier: .5 } : null
  };
  game.addProjectile(projectile);
  game.updateProjectiles(.1, 100);
  assert.equal(target.hp, 10000);
  assert.equal(projectile.mochiBallHit.has(target), false);
  collides = true;
  game.time = 1.1;
  game.updateProjectiles(.1, 100);
  assert.equal(target.hp, 9850);
  game.time = 1.2;
  game.updateProjectiles(.1, 100);
  assert.equal(target.hp, 9850);
  game.time = 1.56;
  game.updateProjectiles(.1, 100);
  assert.equal(target.hp, 9700);
  assert.deepEqual(radii, [15, 15, 15, 15]);
});

test("element validation, ghost authority and native deterministic RNG", () => {
  const game = fixture(), target = enemy();
  assert.throws(() => game.damageEnemy(target, 1, { src: "example", elementOverride: "invalid" }), /Invalid projectile element/);
  let called = false;
  const ghost = { mochiVisualOnly: true };
  initializeMochiProjectile(ghost, { cfg: { mochiProjectileCreate() { called = true; } } }, { hitOpts: {} });
  assert.equal(called, false);
  assert.throws(() => spawnMochiProjectile(ghost, {}, native.FP, sprite), /ghost playback/);
  native.lJ(42);
  const state = native.RP();
  game.runCtx = native.ZV();
  const previous = native.fJ(), first = native.mochiCombatRandom(game);
  assert.equal(native.fJ(), previous);
  assert.deepEqual(native.RP(), state);
  game.runCtx.rng = state.slice();
  assert.throws(() => native.mochiCombatRandom(ghost), /authoritative/);
  assert.deepEqual(native.RP(), state);
  assert.equal(native.mochiCombatRandom(game), first);
});

test("scene cleanup cancels queued children before their sprites are created", () => {
  const game = fixture();
  let created = 0;
  const metadata = { nested: { value: 1 } };
  const options = {
    position: { x: 0, y: 0 }, direction: { x: 1, y: 0 }, speed: 1,
    damageCoefficient: 1, sprite: "x", source: "x", pierce: 0,
    lifetime: 1, radius: 1, metadata
  };
  spawnMochiProjectile(game, options, native.FP, () => { created++; return sprite(); });
  metadata.nested.value = 2;
  const queued = game.mochiPendingProjectiles[0]();
  assert.equal(queued.mochiMetadata.nested.value, 1);
  assert.equal(created, 1);
  Object.assign(game, {
    holyTrails: [], weapons: [], buffAuras: new Map(), pickups: [],
    sweepPickups() {}
  });
  game.clearCombatFx();
  game.enemiesOnSegment = () => [];
  game.updateProjectiles(.1, 100);
  assert.equal(created, 1);
  assert.equal(game.projectiles.length, 0);
});

test("explicit damage number color preserves guard and critical priority without changing damage", () => {
  for (const { guard, critical, element, nativeColor } of [
    { guard: true, critical: false, element: 1, nativeColor: 13215050 },
    { guard: false, critical: true, element: 1, nativeColor: 16769126 },
    { guard: false, critical: false, element: 2, nativeColor: 1 },
    { guard: false, critical: false, element: 0.5, nativeColor: 2 },
    { guard: false, critical: false, element: 1, nativeColor: 0x123456 }
  ]) {
    const hit = override => {
      const game = fixture(), target = enemy(), numbers = [];
      game.stats.critChance = critical ? 1 : 0;
      game.stats.critMult = 2;
      game.hitElementMult = () => element;
      game.critFx = () => {};
      game.addNumber = (damage, _x, _y, _height, color, _scale, crit) => {
        numbers.push({ damage, color, crit });
      };
      if (guard) Object.assign(target, { guardUntil: 2, guard: 0.25 });
      game.damageEnemy(target, 100, { src: "example", numColor: 0x123456, ...override });
      assert.equal(numbers.length, 1);
      return { ...numbers[0], hp: target.hp };
    };
    const original = hit({});
    const cyan = hit({ mochiNumColorOverride: 0x00ffff });
    assert.equal(original.color, nativeColor);
    assert.equal(cyan.color, guard || critical ? nativeColor : 0x00ffff);
    assert.equal(cyan.damage, original.damage);
    assert.equal(cyan.hp, original.hp);
    assert.equal(cyan.crit, original.crit);
  }
});

test("critical combo numbers retain their native color despite an explicit override", () => {
  const game = fixture(), target = enemy(), combo = {}, colors = [];
  game.stats.critChance = 1;
  game.stats.critMult = 2;
  game.critFx = () => {};
  game.addNumber = (_damage, _x, _y, _height, color) => {
    colors.push(color);
    return { setValue(_total, nextColor) { colors.push(nextColor); } };
  };
  const options = { src: "example", combo, mochiNumColorOverride: 0x00ffff };
  game.damageEnemy(target, 100, options);
  game.damageEnemy(target, 100, options);
  assert.deepEqual(colors, [16769126, 16769126]);
});

test("element number styles use cached base, lightened and desaturated colors", () => {
  const colors = {
    neutral: 0xffffff, fire: 0xff8957, water: 0x78d8ff, wind: 0x8fe88b,
    earth: 0xeac472, poison: 0xb65aeb, holy: 0xfff2b0, shadow: 0x3500ae,
    ghost: 0xffc0e9, undead: 0xb7bfa3
  };
  for (const [element, color] of Object.entries(colors)) {
    assert.deepEqual(elementalDamageNumberStyle(element, 1), { color, scale: 1 });
    assert.equal(elementalDamageNumberStyle(element, 1), elementalDamageNumberStyle(element, 1));
  }
  assert.deepEqual(elementalDamageNumberStyle("fire", 2), { color: 0xffac89, scale: 1.25 });
  for (const [element, color] of Object.entries({
    fire: 0x7a4c38, water: 0x476d7c, wind: 0x50734e, earth: 0x726343
  })) {
    assert.deepEqual(elementalDamageNumberStyle(element, .5), { color, scale: .65 });
  }
  assert.deepEqual(elementalDamageNumberStyle("poison", .5), { color: 0x73468d, scale: .75 });
  assert.equal(elementalDamageNumberStyle("unknown", 1), null);
});

function numberFixture() {
  const game = fixture(), target = enemy(), numbers = [];
  delete game.hitElementMult;
  game.stats.infuse = 0;
  game.stats.critMult = 2;
  game.critFx = () => {};
  game.addNumber = (damage, _x, _y, _height, color, scale, crit) => {
    const number = {
      scale, dead: false, updates: [],
      setValue(total, nextColor, nextCrit) { this.updates.push({ total, color: nextColor, crit: nextCrit }); }
    };
    numbers.push({ damage, color, scale, crit, number });
    return number;
  };
  return { game, target, numbers };
}

test("native burn ticks use the same orange for ordinary and critical damage", () => {
  const source = section(main, "if(p.burnUntil>this.time){if(p.burnTick+=e", "// Existing damage-over-time ticks");
  const tick = new Function("burnDamageNumberColor", `
    const ge = () => .5, limitFuryDamage = (_game, _enemy, damage) => damage;
    const subtractEnemyHp = (_game, enemy, damage) => { enemy.hp -= damage };
    return function(p, e) { const t = 0; for (const unused of [p]) { ${source} } };
  `)(burnDamageNumberColor);
  for (const critical of [false, true]) {
    const numbers = [];
    const game = {
      time: 1, stats: { burnCrit: 1, critChance: critical ? 1 : 0, critMult: 2 },
      buffValue: () => 0, petrifiedMult: () => 1, logDamage() {},
      addNumber: (...args) => numbers.push(args)
    };
    const target = { hp: 100, x: 0, y: 0, def: {}, burnUntil: 2, burnTick: 0, burnDps: 20, burnAcc: 0 };
    tick.call(game, target, .5);
    assert.deepEqual([numbers[0][0], numbers[0][4], numbers[0][5]], [
      critical ? 20 : 10, burnDamageNumberColor, critical ? 1.5 : 1.2
    ]);
  }
});

test("ninja burn ticks and burn burst stay orange across element matchups", () => {
  for (const multiplier of [.5, 1, 2]) {
    const { game, target, numbers } = numberFixture();
    game.hitElementMult = () => multiplier;
    game.cleanup = [];
    game.enemies = [target];
    game.runItems = { deityLevel: () => 0 };
    game.stats.ext.ninja_learn_flaming_petals = true;
    const hooks = { tick: [], kill: [] };
    installNinjaMarkRuntimeHooks(hooks, {});
    applyNinjaCrimsonPetalScatterBurn(game, target, 100, 0);
    game.time += .5;
    hooks.tick[0](game, .5);
    assert.deepEqual([numbers[0].damage, numbers[0].color, numbers[0].scale],
      [Math.round(6.25 * multiplier * 1.5), burnDamageNumberColor, 1.6]);

    const scheduled = [];
    game.schedule = (_delay, callback) => scheduled.push(callback);
    const engine = {
      constant: value => () => value,
      TargetedStrikeSkill: class { constructor(_id, cfg) { this.cfg = cfg; } }
    };
    const skill = flamingPetalsSkill.behavior("flaming_petals", engine, flamingPetalsSkill);
    skill.cfg.hit().afterHit(game, target, 100);
    assert.equal(scheduled.length, 1);
    scheduled[0]();
    assert.deepEqual([numbers[1].damage, numbers[1].color, numbers[1].scale],
      [22, burnDamageNumberColor, 1.6]);
  }
});

test("damage numbers use the actual element and matchup from native settlement", () => {
  const { game, target, numbers } = numberFixture();
  game.hitElem.set("converted", "fire");
  game.damageEnemy(target, 100, { src: "example" });
  game.damageEnemy(target, 100, { src: "converted" });
  game.damageEnemy(target, 100, { src: "converted", elementOverride: "water" });
  assert.deepEqual(numbers.map(({ damage, color, scale, crit }) => ({ damage, color, scale, crit })), [
    { damage: 300, color: 0xffffff, scale: 1.6, crit: false },
    { damage: 600, color: 0xffac89, scale: 2, crit: false },
    { damage: 150, color: 0x476d7c, scale: 1.6 * .65, crit: false }
  ]);
});

test("infused damage numbers use the first native highest-matchup element", () => {
  const { game, target, numbers } = numberFixture();
  game.stats.infuse = 0b111;
  game.damageEnemy(target, 100, { src: "infused" });
  game.stats.infuse = 0b110;
  game.damageEnemy(target, 100, { src: "infused" });
  game.stats.infuse = 0;
  game.damageEnemy(target, 100, { src: "infused" });
  assert.deepEqual(numbers.map(number => [number.damage, number.color, number.scale]), [
    [600, elementalDamageNumberStyle("fire", 2).color, 2],
    [600, elementalDamageNumberStyle("wind", 2).color, 2],
    [300, 0xffffff, 1.6]
  ]);
});

test("four symbols kunai use each actual projectile element for damage numbers", () => {
  const { game, target, numbers } = numberFixture();
  let random = 0;
  const engine = {
    constant: value => () => value, combatRandom: () => random,
    sharedFxAvailable: () => false,
    ProjectileSkill: class {
      constructor(_id, cfg) { this.cfg = cfg; this.count = () => 3; this.countLeft = () => 0; this.rollPart = () => {}; this.mod = () => ({}); }
    }
  };
  game.runItems = { deityLevel: () => 1 };
  game.buffs = new Map();
  const skill = kunaiSkill.behavior("kunai", engine, kunaiSkill);
  for (const [index, element] of ["fire", "water", "wind", "earth"].entries()) {
    random = (index + .5) / 4;
    const hit = { src: "kunai" }, metadata = {}, projectile = { damage: 100, view: {} };
    skill.cfg.mochiProjectileCreate(game, { projectile, metadata, hit });
    assert.equal(hit.elementOverride, element);
    game.damageEnemy(target, projectile.damage, hit);
  }
  assert.deepEqual(numbers.map(number => [number.color, number.scale]), [
    [elementalDamageNumberStyle("fire", 2).color, 2],
    [elementalDamageNumberStyle("water", .5).color, 1.6 * .65],
    [elementalDamageNumberStyle("wind", 2).color, 2],
    [elementalDamageNumberStyle("earth", 1).color, 1.6]
  ]);
});

test("combo numbers preserve their element until mixed, then retain native display", () => {
  const { game, target, numbers } = numberFixture(), combo = {};
  game.damageEnemy(target, 100, { src: "example", elementOverride: "fire", combo });
  game.damageEnemy(target, 100, { src: "example", elementOverride: "fire", combo });
  const number = numbers[0].number;
  assert.equal(numbers.length, 1);
  assert.equal(number.scale, 2);
  assert.deepEqual(number.updates.at(-1), { total: 1200, color: 0xffac89, crit: false });
  game.comboEcho(target, combo, {});
  assert.equal(number.updates.at(-1).color, 0xffac89);
  game.damageEnemy(target, 100, { src: "example", elementOverride: "water", combo });
  assert.equal(number.scale, 1.6);
  assert.equal(number.updates.at(-1).color, 2);
  game.damageEnemy(target, 100, { src: "example", elementOverride: "fire", combo });
  assert.equal(number.scale, 1.6);
  assert.equal(number.updates.at(-1).color, 1);
});

test("critical and special damage preserve native numbers and combo scale", () => {
  const { game, target, numbers } = numberFixture(), combo = {};
  game.damageEnemy(target, 100, { src: "example", elementOverride: "fire", combo });
  game.stats.critChance = 1;
  game.damageEnemy(target, 100, { src: "example", elementOverride: "fire", combo });
  assert.equal(numbers[0].number.scale, 1.6);
  assert.equal(numbers[0].number.updates.at(-1).color, 16769126);
  assert.equal(numbers[0].number.updates.at(-1).crit, true);
  game.damageEnemy(target, 100, { src: "example", elementOverride: "water", mochiNumColorOverride: 0x00ffff });
  assert.deepEqual([numbers[1].color, numbers[1].scale, numbers[1].crit], [16769126, 1.8, true]);
  game.stats.critChance = 0;
  game.damageEnemy(target, 100, { src: "example", elementOverride: "water", final: true, numColor: 0x123456 });
  assert.deepEqual([numbers[2].color, numbers[2].scale, numbers[2].crit], [2, 1.6, false]);
  target.totUntil = 2;
  game.damageEnemy(target, 100, { src: "example", elementOverride: "fire" });
  assert.deepEqual([numbers[3].color, numbers[3].scale, numbers[3].crit], [1, 1.6, false]);
});
