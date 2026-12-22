import test from "node:test";
import assert from "node:assert/strict";
import { createPhantomKunaiTrailEffect, createPhantomKunaiTrailPool } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/projectile-fx.js";
import { createSharedFxRuntime } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/fx.js";

function fixture() {
  const counts = { created: 0, destroyed: 0 };
  class Point {
    set(x, y = x) { this.x = x; this.y = y; }
  }
  class Container {
    constructor() {
      this.children = [];
      this.position = new Point();
      this.scale = new Point();
      this.parent = null;
    }
    addChild(child) {
      if (child.parent) child.parent.removeChild(child);
      this.children.push(child);
      child.parent = this;
    }
    removeChild(child) {
      this.children.splice(this.children.indexOf(child), 1);
      child.parent = null;
    }
    destroy(options) {
      if (this.parent) this.parent.removeChild(this);
      for (const child of this.children) child.destroy(options);
      this.children.length = 0;
      this.destroyed = true;
    }
  }
  class Sprite {
    constructor() {
      counts.created++;
      this.anchor = new Point();
      this.position = new Point();
      this.scale = new Point();
    }
    static from(source) {
      return { texture: source.texture ?? source };
    }
    destroy(options) {
      assert.equal(options.texture, false);
      assert.equal(options.textureSource, false);
      counts.destroyed++;
      this.destroyed = true;
    }
  }
  const pixel = { texture: { shared: true } };
  const renderer = {
    createContainer: () => new Container(),
    createSprite: () => new Sprite(),
    setSpriteTexture(sprite, source) { sprite.texture = source.texture; }
  };
  const game = {
    time: 0, state: "playing", cleanup: [],
    screenPos: (x, y, z) => ({ x: x * 1.2 + z * 0.1, y: y * 0.8 - z }),
    pixelScale: () => 1.2, heightAt: () => 0, world3d: { spriteLift: () => 1 }
  };
  const projectile = () => ({
    x: 0, y: 0, vx: 90, vy: 30, radius: 10, h0: 0, hSlope: 0, travel: 0,
    baseScale: 1, view: {}
  });
  const parent = new Container();
  return { counts, Container, Sprite, pixel, renderer, game, projectile, parent };
}

function frames(game, effect, projectile) {
  const result = [];
  for (let i = 0; i < 15; i++) {
    game.time = i / 60;
    projectile.x = i * 1.5;
    projectile.y = i * 0.5;
    assert.equal(effect.update(), false);
    effect.view.onRender();
    result.push(effect.view.children.filter(child => child.visible).map(child => ({
      x: child.position.x, y: child.position.y, sx: child.scale.x, sy: child.scale.y,
      rotation: child.rotation, tint: child.tint, alpha: child.alpha
    })));
  }
  return result;
}

test("reused plain and elemental trails reset visual state and preserve rendered segments", () => {
  const { counts, renderer, pixel, game, projectile, parent } = fixture();
  const pool = createPhantomKunaiTrailPool(game, renderer, pixel);
  for (const element of [undefined, "fire", undefined, "water"]) {
    const first = projectile();
    const effect = pool.create({ projectile: first, element, onError: assert.fail });
    parent.addChild(effect.view);
    assert.equal(effect.view.children.length, element ? 36 : 24);
    const output = frames(game, effect, first);
    const other = fixture();
    const freshProjectile = other.projectile();
    const fresh = createPhantomKunaiTrailEffect(other.game, {
      projectile: freshProjectile, element, onError: assert.fail
    }, other.renderer, other.pixel);
    assert.deepEqual(output, frames(other.game, fresh, freshProjectile));
    fresh.destroy();
    const view = effect.view;
    effect.destroy();
    assert.equal(view.parent, null);
    assert.equal(view.visible, false);
    for (const child of view.children) {
      assert.deepEqual([child.visible, child.alpha, child.tint, child.rotation], [false, 1, 0xffffff, 0]);
      assert.deepEqual([child.position.x, child.position.y, child.scale.x, child.scale.y], [0, 0, 1, 1]);
    }
  }
  assert.equal(counts.created, 60);
  assert.equal(counts.destroyed, 0);
  pool.destroy();
  assert.equal(counts.destroyed, 60);
});

test("idle cap does not limit concurrent effects and active visuals are disposed", () => {
  const { counts, renderer, pixel, game, projectile } = fixture();
  const pool = createPhantomKunaiTrailPool(game, renderer, pixel);
  const create = () => pool.create({ projectile: projectile(), element: "fire", onError: assert.fail });
  const first = Array.from({ length: 20 }, create);
  assert.equal(counts.created, 720);
  first.forEach(effect => effect.destroy());
  assert.equal(counts.destroyed, 144);
  const second = Array.from({ length: 20 }, create);
  assert.equal(counts.created, 864);
  second.slice(0, 19).forEach(effect => effect.destroy());
  assert.equal(counts.destroyed, 252);
  pool.destroy();
  assert.equal(counts.destroyed, 864);
  second[19].destroy();
  assert.equal(counts.destroyed, 864);
  assert.throws(create, /disposed/);
});

test("shared FX runtime owns an isolated pool and clears idle and active trails on cleanup", () => {
  const a = fixture(), b = fixture();
  const originalDocument = globalThis.document;
  globalThis.document = {
    createElement() {
      return { getContext: () => ({ fillRect() {} }) };
    }
  };
  try {
    for (const f of [a, b]) {
      f.game.fxRoom = () => true;
      f.game.addFx = effect => f.parent.addChild(effect.view);
    }
    const first = createSharedFxRuntime(a.game, a);
    const second = createSharedFxRuntime(b.game, b);
    const make = (runtime, f) => runtime.kunaiTrail({ projectile: f.projectile(), onError: assert.fail });
    const idle = make(first, a);
    idle.destroy();
    const reused = make(first, a);
    assert.equal(reused.view, idle.view);
    const other = make(second, b);
    assert.notEqual(other.view, reused.view);
    a.game.cleanup.forEach(fn => fn());
    assert.equal(a.counts.destroyed, 24);
    assert.equal(b.counts.destroyed, 0);
    reused.destroy();
    b.game.cleanup.forEach(fn => fn());
    other.destroy();
    assert.equal(b.counts.destroyed, 24);
  } finally {
    globalThis.document = originalDocument;
  }
});

test("a failed attachment returns the visual to the pool and reports the error", () => {
  const f = fixture();
  const originalDocument = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
  try {
    f.game.fxRoom = () => true;
    f.game.addFx = effect => {
      f.parent.addChild(effect.view);
      throw new Error("attachment failed");
    };
    const runtime = createSharedFxRuntime(f.game, f);
    const errors = [];
    assert.equal(runtime.kunaiTrail({ projectile: f.projectile(), onError: error => errors.push(error.message) }), null);
    assert.deepEqual(errors, ["attachment failed"]);
    assert.equal(f.parent.children.length, 0);
    f.game.addFx = effect => f.parent.addChild(effect.view);
    const effect = runtime.kunaiTrail({ projectile: f.projectile(), onError: assert.fail });
    assert.equal(f.counts.created, 24);
    effect.destroy();
    f.game.cleanup.forEach(fn => fn());
  } finally {
    globalThis.document = originalDocument;
  }
});

test("game over releases idle trails even before the game instance is destroyed", () => {
  const f = fixture();
  const originalDocument = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
  try {
    let clears = 0;
    const nativeClear = () => { clears++; };
    f.game.clearMochiNinjaFx = nativeClear;
    f.game.fxRoom = () => true;
    f.game.addFx = effect => f.parent.addChild(effect.view);
    const runtime = createSharedFxRuntime(f.game, f);
    const effect = runtime.kunaiTrail({ projectile: f.projectile(), onError: assert.fail });
    effect.destroy();
    assert.equal(f.counts.destroyed, 0);
    f.game.state = "over";
    f.game.clearMochiNinjaFx();
    assert.equal(clears, 1);
    assert.equal(f.counts.destroyed, 24);
    f.game.state = "playing";
    const resumed = runtime.kunaiTrail({ projectile: f.projectile(), onError: assert.fail });
    assert.equal(f.counts.created, 48);
    resumed.destroy();
    f.game.cleanup.forEach(fn => fn());
    assert.equal(f.counts.destroyed, 48);
    assert.equal(f.game.clearMochiNinjaFx, nativeClear);
  } finally {
    globalThis.document = originalDocument;
  }
});
