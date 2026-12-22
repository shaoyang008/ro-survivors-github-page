import { test } from "node:test";
import assert from "node:assert/strict";
import { playGroundAtlas } from "../ro-survivors-frontend-2026-12-02/mochi-skills/effects/ground-atlas.js";

async function setup(heightOffset) {
  const surfaces = [], translations = [];
  const image = { width: 64, height: 64 };
  const layer = { x: 0, y: 0, atlasRegion: { atlas: 0, x: 0, y: 0, width: 32, height: 32 } };
  const assets = {
    manifest: { format: "str-layer-atlas-json", fps: 1, frameCount: 2, anchor: { x: 0, y: 0 },
      frames: [{ layers: [layer] }, { layers: [layer] }] },
    imageFor: () => ({ image })
  };
  const game = {
    time: 0,
    addFx() {},
    groundSprite() {
      const surface = {
        mesh: { geometry: { translate: (...args) => translations.push(args) } },
        setAtlasRegion() {},
        dispose() { this.disposed = true; }
      };
      surfaces.push(surface);
      return surface;
    }
  };
  const effect = playGroundAtlas(game, {
    manifestUrl: "test", anchor: { x: 0, y: 0 }, worldUnitsPerPixel: 1, heightOffset, loop: true,
    constructors: {
      Container: class { destroy() {} },
      Sprite: { from: () => ({ texture: {}, destroy() {} }) }
    },
    loadFrameSequence: async () => assets
  });
  await Promise.resolve();
  return { effect, surfaces, translations };
}

for (const heightOffset of [0, 3]) {
  test(`ground atlas applies height offset ${heightOffset} once per surface`, async () => {
    const { effect, surfaces, translations } = await setup(heightOffset);
    effect.update(0);
    effect.update(1000);
    assert.equal(surfaces.length, 1);
    assert.deepEqual(translations, heightOffset ? [[0, heightOffset, 0]] : []);
    effect.destroy();
    assert.equal(surfaces[0].disposed, true);
  });
}
