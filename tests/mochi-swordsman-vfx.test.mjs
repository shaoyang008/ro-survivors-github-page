import { test } from "node:test";
import assert from "node:assert/strict";
import {
  preloadSwordMasteryFx, showSwordMasteryFinisher,
  preloadAutoBerserkFx, showAutoBerserkStatus, showBloodFissure,
  preloadFlamingWeaponFx, showFlamingWeaponEnchant, showFlamingWeaponHit, showFlamingWeaponSweep
} from "../ro-survivors-frontend-2026-12-02/mochi-skills/swordsman/vfx-hooks.js";

test("sword mastery finisher follows the projected facing direction", async () => {
  const documentBefore = globalThis.document, imageBefore = globalThis.Image;
  globalThis.document = { baseURI: "http://localhost/" };
  globalThis.Image = class {
    set src(value) {
      this.width = 1024;
      this.height = value.includes("finisher") ? 1024 : value.includes("wave") ? 1280 : 768;
      queueMicrotask(() => this.onload());
    }
  };
  class Point { set(x, y = x) { this.x = x; this.y = y; } }
  class Container {
    constructor() { this.children = []; this.position = new Point(); this.scale = new Point(); }
    addChild(child) { this.children.push(child); }
    destroy() {}
  }
  class Rectangle {}
  class Texture { constructor(options) { Object.assign(this, options); } }
  class Sprite {
    constructor() { this.position = new Point(); this.scale = new Point(); this.anchor = new Point(); }
    static from(source) { return { texture: { constructor: Texture, frame: new Rectangle(), source } }; }
  }
  const game = {
    state: "playing", fx: [], fxRoom: () => true,
    addFx(effect) { this.fx.push(effect); },
    screenPos: (x, y) => ({ x: x - y, y: (x + y) / 2 })
  };
  try {
    preloadSwordMasteryFx(game, { Container, Sprite });
    for (const [facingX, facingY] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      showSwordMasteryFinisher(game, { x: 10, y: 20, facingX, facingY });
      const effect = game.fx.at(-1);
      effect.update(1);
      const expected = Math.atan2((facingX + facingY) / 2, facingX - facingY);
      assert.ok(Math.abs(effect.view.children[0].rotation - expected) < 1e-10);
    }
    await new Promise(resolve => setImmediate(resolve));
  } finally {
    globalThis.document = documentBefore;
    globalThis.Image = imageBefore;
  }
});

test("berserk aura follows its buff and fissures stay at the trigger position", async () => {
  const documentBefore = globalThis.document, imageBefore = globalThis.Image, randomBefore = Math.random;
  globalThis.document = { baseURI: "http://localhost/" };
  globalThis.Image = class {
    set src(value) {
      this.url = value;
      this.width = 1024;
      this.height = value.includes("auto_berserk") ? 1536 : 768;
      queueMicrotask(() => this.onload());
    }
  };
  class Point { set(x, y = x) { this.x = x; this.y = y; } }
  class Container {
    constructor() { this.children = []; this.position = new Point(); this.scale = new Point(); }
    addChild(child) { this.children.push(child); }
    destroy() { this.destroyed = true; }
  }
  class Rectangle {}
  class Texture { constructor(options) { Object.assign(this, options); } }
  class Sprite {
    constructor() { this.position = new Point(); this.scale = new Point(); this.anchor = new Point(); }
    static from(source) { return { texture: { constructor: Texture, frame: new Rectangle(), source } }; }
  }
  const game = {
    state: "playing", time: 0, player: { x: 10, y: 20 }, buffs: new Map(),
    fx: [], fxRoom: () => true, addFx(effect) { this.fx.push(effect); }
  };
  try {
    preloadAutoBerserkFx(game, { Container, Sprite });
    await new Promise(resolve => setImmediate(resolve));
    game.buffs.set("autoBerserk", { until: 8 });
    const show = () => showAutoBerserkStatus(game, { x: game.player.x, y: game.player.y, duration: 8, hpRatio: 1 });
    show();
    show();
    assert.equal(game.fx.length, 1);
    const aura = game.fx[0];
    game.player.x = 40;
    game.player.y = 50;
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(aura.update(100), false);
    assert.deepEqual(aura.anchor, { x: 40, y: 50 });
    assert.ok(aura.view.children[0].children[0].texture);

    showBloodFissure(game, { x: 100, y: 200, radius: 180, rank: 1 });
    const fissure = game.fx[1];
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(fissure.update(50), false);
    assert.equal(fissure.upright, false);
    assert.deepEqual(fissure.anchor, { x: 100, y: 200 });
    assert.equal(fissure.view.children[0].children[0].scale.x, 1.5);
    Math.random = () => 0;
    showBloodFissure(game, { x: 120, y: 200, radius: 120, rank: 1 });
    const secondFissure = game.fx[2];
    await new Promise(resolve => setImmediate(resolve));
    secondFissure.update(50);
    assert.notEqual(fissure.view.children[0].children[0].texture.source.url,
      secondFissure.view.children[0].children[0].texture.source.url);
    game.player.x = 80;
    assert.deepEqual(fissure.anchor, { x: 100, y: 200 });
    assert.equal(fissure.update(200), true);

    game.buffs.delete("autoBerserk");
    assert.equal(aura.update(16), true);
    aura.destroy();
    game.buffs.set("autoBerserk", { until: 10 });
    show();
    assert.notEqual(game.fx[3], aura);
    game.player.dead = true;
    assert.equal(game.fx[3].update(16), true);
  } finally {
    globalThis.document = documentBefore;
    globalThis.Image = imageBefore;
    Math.random = randomBefore;
  }
});

test("flaming weapon visuals follow the buff, actual hit and native sweep", async () => {
  const documentBefore = globalThis.document, imageBefore = globalThis.Image;
  globalThis.document = { baseURI: "http://localhost/" };
  globalThis.Image = class {
    set src(value) {
      this.url = value;
      this.width = 1024;
      this.height = value.includes("enchant") ? 1536 : value.includes("sweep") ? 1024 : 768;
      queueMicrotask(() => this.onload());
    }
  };
  class Point { set(x, y = x) { this.x = x; this.y = y; } }
  class Container {
    constructor() { this.children = []; this.position = new Point(); this.scale = new Point(); }
    addChild(child) {
      if (child.parent) child.parent.children.splice(child.parent.children.indexOf(child), 1);
      this.children.push(child); child.parent = this;
    }
    destroy() {
      if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1);
      this.destroyed = true;
    }
  }
  class Rectangle {}
  class Texture { constructor(options) { Object.assign(this, options); } }
  class Sprite {
    constructor() { this.position = new Point(); this.scale = new Point(); this.anchor = new Point(); }
    static from(source) { return { texture: { constructor: Texture, frame: new Rectangle(), source } }; }
  }
  const texture = {}, character = new Container();
  const weapon = { visible: true, x: 0, y: 0, texture };
  character.sprites = new Map([["weapon", weapon]]);
  character.sheets = { weapon: {
    textures: [texture], frames: [{ x: 0, y: 0, w: 4, h: 2, ox: 0, oy: 35 }],
    canvas: { getContext: () => ({ getImageData: () => ({ data: new Uint8Array([
      0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    ]) }) }) }
  } };
  const game = {
    state: "playing", time: 0, player: { x: 10, y: 20, sprite: character }, buffs: new Map(), fx: [],
    fxRoom: () => true, addFx(effect) { this.fx.push(effect); },
    buffValue(name) { const buff = this.buffs.get(name); return buff?.until > this.time ? 1 : 0; },
    screenPos: (x, y) => ({ x, y }), pixelScale: () => 1
  };
  try {
    preloadFlamingWeaponFx(game, { Container, Sprite });
    await new Promise(resolve => setImmediate(resolve));
    const show = () => showFlamingWeaponEnchant(game, { x: game.player.x, y: game.player.y });
    show();
    assert.equal(game.fx.length, 0);
    game.buffs.set("flamingWeapon", { until: 5 });
    show(); show();
    assert.equal(game.fx.length, 1);
    const enchant = game.fx[0], plane = enchant.view.children[0];
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(enchant.update(50), false);
    assert.equal(plane.visible, true);
    assert.deepEqual([plane.position.x, plane.position.y], [0, -35]);
    weapon.x = 5;
    game.player.x = 30;
    enchant.update(50);
    assert.equal(plane.position.x, 5);
    assert.equal(enchant.anchor.x, 30);
    game.buffs.set("flamingWeapon", { until: 7 });
    show();
    assert.equal(game.fx.length, 1);
    weapon.visible = false;
    enchant.update(50);
    assert.equal(plane.visible, false);

    showFlamingWeaponHit(game, { x: 70, y: 80 });
    const hit = game.fx[1];
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(hit.update(40), false);
    assert.deepEqual(hit.anchor, { x: 70, y: 80 });
    assert.equal(hit.update(200), true);

    let angle = 0, direction = 1;
    const cast = new Set();
    const sweepOptions = { x: 10, y: 20, lift: 16, durationMs: 400, cast,
      sweep: () => ({ angle, radius: 104, alpha: 0.6, direction }) };
    showFlamingWeaponSweep(game, sweepOptions);
    showFlamingWeaponSweep(game, sweepOptions);
    assert.equal(game.fx.length, 3);
    showFlamingWeaponSweep(game, { ...sweepOptions, cast: new Set() });
    assert.equal(game.fx.length, 4);
    const sweep = game.fx[2], sweepPlane = sweep.view.children[0];
    await new Promise(resolve => setImmediate(resolve));
    sweep.update(50);
    assert.equal(sweepPlane.rotation, 0);
    assert.equal(sweepPlane.scale.x, 1);
    assert.equal(sweep.view.alpha, 0.6);
    angle = Math.PI / 2; direction = -1;
    sweep.update(50);
    assert.ok(Math.abs(sweepPlane.rotation - angle) < 1e-10);
    assert.ok(sweepPlane.scale.y < 0);
    assert.equal(sweep.update(300), true);
    game.time = 7;
    assert.equal(enchant.update(1), true);
    enchant.destroy();
    assert.equal(enchant.view.destroyed, true);
  } finally {
    globalThis.document = documentBefore;
    globalThis.Image = imageBefore;
  }
});
