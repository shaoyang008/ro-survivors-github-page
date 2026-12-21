# Ground atlas animations

`playGroundAtlas(game, options)` plays a layered atlas on the native 3D ground
plane. It is independent of job and skill logic; the caller supplies the game,
rendering constructors and atlas loader.

```js
import { playGroundAtlas } from "./ground-atlas.js";

const effect = playGroundAtlas(game, {
  manifestUrl,
  anchor: { x, y },                  // world coordinates
  worldUnitsPerPixel: radius / 150,  // actual world radius / asset reference radius
  constructors,                     // native Container and Sprite
  loadFrameSequence: options => fx.preloadFrameSequence(options),
  loop: true,
  expiresAt: game.time + duration,  // game time in seconds
  alpha: 0.8,
  isValid: () => sceneIsCurrent(),
  onError: error => console.error(error)
});

// For early removal, such as a skill being removed:
effect.destroy();
```

`loop`, `expiresAt`, `alpha`, `isValid` and `onError` are optional; defaults are
`false`, `Infinity`, `1`, always valid and console error logging. Non-looping
animations end after their last frame; looping animations should have an
expiry or be explicitly destroyed. Game over, expiry and `isValid()` returning
false also end the effect. Destroying it releases its ground sprites, including
when loading is still pending.

The loader must return a promise for `{ manifest, imageFor(layer) }`.
`manifest` uses the `str-layer-atlas-json` format, including `fps`, `frameCount`,
`anchor` and per-frame `layers`; `imageFor` returns the loaded atlas `image` for
the layer. The existing shared FX runtime's `preloadFrameSequence` satisfies
this contract and shares its asset cache with upright effects. Other callers
can provide an equivalent loader without depending on Ninja skill logic.
Loading is asynchronous; animation time starts when assets are ready.

Layer coordinates and cropped atlas regions are placed relative to the
manifest anchor using `worldUnitsPerPixel`. Supply top-down ground artwork; the
native renderer handles projection. Normal and additive layers are supported.
The effect uses the engine's legacy `__mochiNinjaFx` lifecycle marker solely
for automatic disposal; it does not restrict the effect to Ninja.
