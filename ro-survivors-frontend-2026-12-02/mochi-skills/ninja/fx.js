import { createPhantomKunaiTrailPool } from "./projectile-fx.js";

// src/effects/asset-cache.js
var imageLoads = /* @__PURE__ */ new Map();
var manifestLoads = /* @__PURE__ */ new Map();
var frameManifestLoads = /* @__PURE__ */ new Map();
var gridAtlasLoads = /* @__PURE__ */ new Map();
var tintedImages = /* @__PURE__ */ new Map();
function normalizeTint(tint) {
  if (typeof tint === "number") return `#${(tint & 16777215).toString(16).padStart(6, "0")}`;
  return String(tint || "#ffffff").toLowerCase();
}
function resolveEffectAssetUrl(url, baseUrl = globalThis.document?.baseURI ?? globalThis.location?.href) {
  if (!baseUrl) return String(url);
  return new URL(url, baseUrl).href;
}
function loadImage(url) {
  const resolvedUrl = resolveEffectAssetUrl(url);
  if (imageLoads.has(resolvedUrl)) return imageLoads.get(resolvedUrl);
  const pending = new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Unable to load effect image: ${resolvedUrl}`));
    image.src = resolvedUrl;
  });
  imageLoads.set(resolvedUrl, pending);
  pending.catch(() => {
    if (imageLoads.get(resolvedUrl) === pending) imageLoads.delete(resolvedUrl);
  });
  return pending;
}
function loadGridAtlas(url, width, height, columns, rows) {
  const resolvedUrl = resolveEffectAssetUrl(url);
  const key = `${resolvedUrl}|${width}|${height}|${columns}|${rows}`;
  if (gridAtlasLoads.has(key)) return gridAtlasLoads.get(key);
  const pending = loadImage(resolvedUrl).then((image) => {
    if (image.width !== width * columns || image.height !== height * rows) {
      throw new Error(`Unexpected atlas dimensions: ${resolvedUrl}`);
    }
    return Array.from({ length: columns * rows }, (_, index) => Object.freeze({
      atlas: true, image, x: index % columns * width,
      y: Math.floor(index / columns) * height, width, height
    }));
  });
  gridAtlasLoads.set(key, pending);
  pending.catch(() => {
    if (gridAtlasLoads.get(key) === pending) gridAtlasLoads.delete(key);
  });
  return pending;
}
async function loadJson(url) {
  const resolvedUrl = resolveEffectAssetUrl(url);
  const cached = manifestLoads.get(resolvedUrl);
  if (cached) return cached;
  const pending = (async () => {
    const response = await fetch(resolvedUrl, { cache: "no-store" });
    if (!response.ok) throw new Error(`Effect manifest unavailable: ${resolvedUrl}`);
    return response.json();
  })();
  manifestLoads.set(resolvedUrl, pending);
  try {
    return await pending;
  } catch (error) {
    if (manifestLoads.get(resolvedUrl) === pending) manifestLoads.delete(resolvedUrl);
    throw error;
  }
}
async function loadFrameManifest(url) {
  const resolvedUrl = resolveEffectAssetUrl(url);
  if (frameManifestLoads.has(resolvedUrl)) return frameManifestLoads.get(resolvedUrl);
  const pending = (async () => {
    const manifest = await loadJson(resolvedUrl);
    const isLayerManifest = manifest.format === "str-layer-png-json";
    const isAtlasManifest = manifest.format === "str-layer-atlas-json";
    const isNativeManifest = manifest.format === "str-native-atlas-json";
    if (!isLayerManifest && !isAtlasManifest && !isNativeManifest || !Number.isFinite(manifest.fps) || manifest.fps <= 0 || !Number.isInteger(manifest.frameCount) || manifest.frameCount <= 0 || !manifest.canvas?.width || !manifest.canvas?.height || !manifest.anchor) {
      throw new Error("Invalid layered frame manifest.");
    }
    if (!isNativeManifest && (!Array.isArray(manifest.frames) || manifest.frames.length !== manifest.frameCount)) {
      throw new Error("Invalid layered frame manifest.");
    }
    if (isNativeManifest && (!Array.isArray(manifest.atlases) || !Array.isArray(manifest.textures) || !Array.isArray(manifest.layers))) {
      throw new Error("Invalid native STR manifest.");
    }
    const base = new URL(resolvedUrl);
    const layerUrls = isLayerManifest ? [...new Set(manifest.frames.flatMap((frame) => frame.layers.map((layer) => new URL(layer.image, base).href)))] : [...new Set((manifest.atlases ?? []).map((atlas) => new URL(atlas.image, base).href))];
    const images = new Map(await Promise.all(layerUrls.map(async (imageUrl) => [imageUrl, await loadImage(imageUrl)])));
    const atlasSources = isLayerManifest ? null : new Map(manifest.atlases.map((atlas) => [atlas.id, images.get(new URL(atlas.image, base).href)]));
    const regions = isLayerManifest ? null : /* @__PURE__ */ new Map();
    if (isAtlasManifest) {
      for (const frame of manifest.frames) {
        for (const layer of frame.layers) {
          const region = layer.atlasRegion;
          const identity = `${region.atlas}:${region.x}:${region.y}:${region.width}:${region.height}`;
          if (!regions.has(identity)) {
            regions.set(identity, Object.freeze({
              atlas: true,
              image: atlasSources.get(region.atlas),
              x: region.x,
              y: region.y,
              width: region.width,
              height: region.height
            }));
          }
        }
      }
    }
    if (isNativeManifest) {
      for (const [index, texture] of manifest.textures.entries()) {
        const region = texture.atlasRegion;
        if (!atlasSources.has(region.atlas) || !Number.isInteger(region.x) || !Number.isInteger(region.y) || region.width <= 0 || region.height <= 0) {
          throw new Error(`Invalid native STR texture: ${index}`);
        }
        regions.set(index, Object.freeze({
          atlas: true,
          image: atlasSources.get(region.atlas),
          x: region.x,
          y: region.y,
          width: region.width,
          height: region.height
        }));
      }
    }
    return {
      manifest,
      imageFor(layer) {
        if (isLayerManifest) return images.get(new URL(layer.image, base).href);
        if (isNativeManifest) return regions.get(layer);
        const region = layer.atlasRegion;
        return regions.get(
          `${region.atlas}:${region.x}:${region.y}:${region.width}:${region.height}`
        );
      }
    };
  })();
  frameManifestLoads.set(resolvedUrl, pending);
  pending.catch(() => {
    if (frameManifestLoads.get(resolvedUrl) === pending) frameManifestLoads.delete(resolvedUrl);
  });
  return pending;
}
async function loadTintedImage(identity, tint, opacity = 0.72) {
  const resolvedIdentity = resolveEffectAssetUrl(identity);
  const image = await loadImage(resolvedIdentity);
  const key = `${resolvedIdentity}|${normalizeTint(tint)}|${opacity}`;
  const cached = tintedImages.get(key);
  if (cached) return cached;
  const pending = Promise.resolve().then(() => {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0);
    context.globalCompositeOperation = "source-atop";
    context.globalAlpha = opacity;
    context.fillStyle = normalizeTint(tint);
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = 1;
    context.globalCompositeOperation = "source-over";
    return canvas;
  });
  tintedImages.set(key, pending);
  pending.catch(() => {
    if (tintedImages.get(key) === pending) tintedImages.delete(key);
  });
  return pending;
}
function clearEffectAssetCache() {
  imageLoads.clear();
  manifestLoads.clear();
  frameManifestLoads.clear();
  tintedImages.clear();
}
function getEffectAssetCacheStats() {
  return {
    images: imageLoads.size,
    manifests: manifestLoads.size,
    frameManifests: frameManifestLoads.size,
    tintedImages: tintedImages.size
  };
}

// src/effects/str-animation.js
var STR_FULL_UV = Object.freeze([0, 0, 1, 1, 0, 0, 1, 1]);
function near(left, right) {
  return Math.abs(left - right) < 1e-3;
}
function copyAnimation(source, state) {
  for (const key of ["pos", "uv", "xy", "color"]) {
    for (let index = 0; index < source[key].length; index++) {
      state[key][index] = source[key][index];
    }
  }
  for (const key of [
    "aniframe",
    "anitype",
    "delay",
    "angle",
    "srcalpha",
    "destalpha",
    "mtpreset"
  ]) state[key] = source[key];
}
function validateStrAnimation(layer) {
  if (!Array.isArray(layer?.textures) || !Array.isArray(layer?.animations)) {
    throw new Error("Invalid STR layer.");
  }
  for (const animation of layer.animations) {
    if (animation.mtpreset !== 0) {
      throw new Error(`Unsupported STR material preset: ${animation.mtpreset}`);
    }
    if (![0, 1, 2, 3, 4].includes(animation.anitype)) {
      throw new Error(`Unsupported STR texture animation type: ${animation.anitype}`);
    }
  }
}
function validateStrAnimationState(state) {
  if (!STR_FULL_UV.every((value, index) => near(state.uv[index], value))) {
    throw new Error("Unsupported STR UV transformation.");
  }
  if (!near(state.xy[0], state.xy[3]) || !near(state.xy[1], state.xy[2]) || !near(state.xy[4], state.xy[5]) || !near(state.xy[6], state.xy[7])) {
    throw new Error("Unsupported STR non-rectangular quad.");
  }
}
function createStrAnimationState() {
  return {
    pos: [0, 0],
    uv: [...STR_FULL_UV],
    xy: [0, 0, 0, 0, 0, 0, 0, 0],
    color: [1, 1, 1, 1],
    aniframe: 0,
    anitype: 0,
    delay: 0,
    angle: 0,
    srcalpha: 5,
    destalpha: 6,
    mtpreset: 0
  };
}
function evaluateStrAnimation(layer, keyIndex, state) {
  const animations = layer.animations;
  let lastFrame = 0;
  let lastSource = 0;
  let fromIndex = -1;
  let toIndex = -1;
  for (let index = 0; index < animations.length; index++) {
    const animation = animations[index];
    if (animation.frame <= keyIndex) {
      if (animation.type === 0) fromIndex = index;
      if (animation.type === 1) toIndex = index;
    }
    lastFrame = Math.max(lastFrame, animation.frame);
    if (animation.type === 0) lastSource = Math.max(lastSource, animation.frame);
  }
  if (fromIndex < 0 || toIndex < 0 && lastFrame < keyIndex) return false;
  const source = animations[fromIndex];
  const target = toIndex >= 0 ? animations[toIndex] : null;
  if (toIndex !== fromIndex + 1 || target?.frame !== source.frame) {
    if (target && lastSource <= source.frame) return false;
    copyAnimation(source, state);
    return true;
  }
  const delta = keyIndex - source.frame;
  for (const key of ["pos", "uv", "xy", "color"]) {
    for (let index = 0; index < source[key].length; index++) {
      state[key][index] = source[key][index] + target[key][index] * delta;
    }
  }
  state.angle = source.angle + target.angle * delta;
  state.srcalpha = source.srcalpha;
  state.destalpha = source.destalpha;
  state.mtpreset = source.mtpreset;
  state.delay = target.delay;
  const textureCount = layer.textures.length;
  switch (target.anitype) {
    case 1:
      state.aniframe = source.aniframe + target.aniframe * delta;
      break;
    case 2:
      state.aniframe = Math.min(
        source.aniframe + target.delay * delta,
        textureCount - 1
      );
      break;
    case 3:
      state.aniframe = textureCount ? ((source.aniframe + target.delay * delta) % textureCount + textureCount) % textureCount : 0;
      break;
    case 4:
      state.aniframe = textureCount ? ((source.aniframe - target.delay * delta) % textureCount + textureCount) % textureCount : 0;
      break;
    default:
      state.aniframe = 0;
  }
  state.anitype = target.anitype;
  return true;
}
function strTextureIndex(layer, state) {
  if (!layer.textures.length) return -1;
  return Math.max(0, Math.min(
    Math.trunc(state.aniframe),
    layer.textures.length - 1
  ));
}
function strBlendMode(source, destination) {
  if (source === 5 && destination === 6) return "source-over";
  if (source === 5 && destination === 7) return "lighter";
  throw new Error(`Unsupported STR blend pair: ${source}/${destination}`);
}

// src/effects/frame-sequence.js
function finitePositive(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}
function createFrameSequenceEffect(game, options, renderer) {
  const view = renderer.createContainer();
  const onError = typeof options.onError === "function" ? options.onError : (error) => console.error("Shared frame sequence failed.", error);
  const fail = (error) => {
    failed = true;
    try {
      onError(error);
    } catch (callbackError) {
      console.error("Shared frame-sequence error callback failed.", callbackError);
    }
  };
  const playbackSpeed = finitePositive(options.playbackSpeed, 1);
  const scale = finitePositive(options.scale, 1);
  const anchor = {
    x: Number.isFinite(options.anchor?.x) ? options.anchor.x : game.player.x,
    y: Number.isFinite(options.anchor?.y) ? options.anchor.y : game.player.y
  };
  let loaded = null;
  let elapsedSeconds = 0;
  let currentFrame = -1;
  let failed = false;
  let disposed = false;
  // Keep the native FX placement on the outer view.
  const plane = options.groundAngle == null && !options.segment && !options.offset
    ? view : renderer.createContainer();
  if (plane !== view) {
    if (options.groundAngle != null) {
      plane.rotation = options.groundAngle;
      plane.scale.set(options.lengthScale ?? 1, 1);
    }
    if (options.offset) plane.position.set(options.offset.x, options.offset.y);
    view.addChild(plane);
  }
  if (options.segment) {
    const { start, end, referenceLength } = options.segment;
    if (!(referenceLength > 0) || !Number.isFinite(referenceLength) ||
        ![start?.x, start?.y, start?.offsetX, start?.offsetY,
          end?.x, end?.y, end?.offsetX, end?.offsetY].every(Number.isFinite) ||
        typeof game.screenPos !== "function" || typeof game.pixelScale !== "function") {
      throw new TypeError("Invalid frame-sequence segment");
    }
    view.onRender = () => {
      const origin = game.screenPos(anchor.x, anchor.y);
      const originScale = game.pixelScale(anchor.x, anchor.y);
      const startScale = game.pixelScale(start.x, start.y);
      const endScale = game.pixelScale(end.x, end.y);
      const a = game.screenPos(start.x, start.y), b = game.screenPos(end.x, end.y);
      const ax = a.x + start.offsetX * startScale, ay = a.y + start.offsetY * startScale;
      const bx = b.x + end.offsetX * endScale, by = b.y + end.offsetY * endScale;
      const dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy);
      plane.visible = originScale > 0 && startScale > 0 && endScale > 0 && length >= 2;
      if (!plane.visible) return;
      plane.position.set((ax - origin.x) / originScale, (ay - origin.y) / originScale);
      plane.rotation = Math.atan2(dy, dx);
      plane.scale.set(length / (referenceLength * scale * originScale), startScale / originScale);
    };
  }
  const layers = [];
  const animationStates = [];
  void loadFrameManifest(options.manifestUrl).then((assets) => {
    if (disposed) return;
    loaded = assets;
    const native = assets.manifest.format === "str-native-atlas-json";
    const layerCount = native ? assets.manifest.layers.length : Math.max(...assets.manifest.frames.map((frame) => frame.layers.length));
    for (let index = 0; index < layerCount; index++) {
      const sprite = renderer.createSprite();
      if (native) {
        validateStrAnimation(assets.manifest.layers[index]);
        animationStates[index] = createStrAnimationState();
      } else {
        sprite.position.set(-assets.manifest.anchor.x * scale, -assets.manifest.anchor.y * scale);
        sprite.scale.set(scale);
      }
      plane.addChild(sprite);
      layers.push(sprite);
    }
  }).catch(fail);
  const showFrame = (frame) => {
    if (loaded.manifest.format === "str-native-atlas-json") {
      showNativeFrame(frame);
      return;
    }
    const data = loaded.manifest.frames[frame];
    for (let index = 0; index < layers.length; index++) {
      const layer = data.layers[index];
      const sprite = layers[index];
      sprite.visible = !!layer;
      if (!layer) continue;
      if (Number.isFinite(layer.x) && Number.isFinite(layer.y)) {
        sprite.position.set(
          (layer.x - loaded.manifest.anchor.x) * scale,
          (layer.y - loaded.manifest.anchor.y) * scale
        );
      }
      renderer.setSpriteTexture(sprite, loaded.imageFor(layer));
      renderer.setSpriteAlpha(sprite, layer.alpha ?? 1);
      renderer.setSpriteBlendMode(sprite, layer.blend);
    }
  };
  const showNativeFrame = (frame) => {
    for (let index = 0; index < layers.length; index++) {
      const layer = loaded.manifest.layers[index];
      const state = animationStates[index];
      const sprite = layers[index];
      if (!layer.textures.length || !evaluateStrAnimation(layer, frame, state)) {
        sprite.visible = false;
        continue;
      }
      validateStrAnimationState(state);
      const textureIndex = strTextureIndex(layer, state);
      const texture = loaded.manifest.textures[layer.textures[textureIndex]];
      const x = state.xy;
      const y = state.xy;
      const minimumX = Math.min(x[0], x[1], x[2], x[3]);
      const maximumX = Math.max(x[0], x[1], x[2], x[3]);
      const minimumY = Math.min(y[4], y[5], y[6], y[7]);
      const maximumY = Math.max(y[4], y[5], y[6], y[7]);
      const width = Math.max(1, Math.round(maximumX - minimumX));
      const height = Math.max(1, Math.round(maximumY - minimumY));
      const angle = state.angle * Math.PI / 180;
      const centerX = (minimumX + maximumX) * 0.5;
      const centerY = (minimumY + maximumY) * 0.5;
      const rotatedX = centerX * Math.cos(angle) - centerY * Math.sin(angle);
      const rotatedY = centerX * Math.sin(angle) + centerY * Math.cos(angle);
      const tint = Math.round(state.color[0] * 255) << 16 | Math.round(state.color[1] * 255) << 8 | Math.round(state.color[2] * 255);
      sprite.visible = true;
      renderer.setSpriteTexture(sprite, loaded.imageFor(layer.textures[textureIndex]));
      renderer.setSpriteTransform(sprite, {
        x: (state.pos[0] + rotatedX - loaded.manifest.anchor.x) * scale,
        y: (state.pos[1] + rotatedY - loaded.manifest.anchor.y) * scale,
        scaleX: width / texture.atlasRegion.width * scale,
        scaleY: height / texture.atlasRegion.height * scale,
        rotation: angle,
        tint,
        anchored: true
      });
      renderer.setSpriteAlpha(sprite, state.color[3]);
      renderer.setSpriteBlendMode(sprite, strBlendMode(state.srcalpha, state.destalpha));
    }
  };
  return {
    view,
    anchor,
    upright: !options.ground,
    get finished() {
      return disposed;
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      view.destroy({ children: true });
    },
    update(deltaMs) {
      if (disposed) return true;
      if (failed) return true;
      if (options.zone && (game.time >= options.zone.expiresAt || game.state === "over")) return true;
      if (!loaded) return false;
      elapsedSeconds += deltaMs / 1e3 * playbackSpeed;
      let frame = Math.floor(elapsedSeconds * loaded.manifest.fps);
      if (options.zone) {
        frame %= loaded.manifest.frameCount;
        view.alpha = Math.min(1, elapsedSeconds * 6, (options.zone.expiresAt - game.time) * 4);
      }
      if (frame >= loaded.manifest.frameCount || game.state === "over") return true;
      if (frame !== currentFrame) {
        try {
          showFrame(frame);
          currentFrame = frame;
        } catch (error) {
          fail(error);
          return true;
        }
      }
      return false;
    }
  };
}

// src/effects/procedural-projectile.js
function proceduralState(start, end, elapsedSeconds, speed, rotation, arrivalFade) {
  const dx2 = end.x - start.x;
  const dy2 = end.y - start.y;
  const duration = Math.hypot(dx2, dy2) / Math.max(1e-3, speed);
  const progress = duration <= 0 ? 1 : Math.max(0, Math.min(1, elapsedSeconds / duration));
  const arriving = elapsedSeconds >= duration;
  const fade = arriving ? Math.max(0, 1 - (elapsedSeconds - duration) / Math.max(1e-3, arrivalFade)) : 1;
  return {
    x: start.x + dx2 * progress,
    y: start.y + dy2 * progress,
    angle: elapsedSeconds * Math.PI * 2 * rotation,
    alpha: fade,
    duration,
    progress
  };
}
function createProceduralProjectileEffect(game, options, renderer) {
  const view = renderer.createContainer();
  const onError = typeof options.onError === "function" ? options.onError : (error) => console.error("Shared projectile failed.", error);
  const fail = (error) => {
    failed = true;
    try {
      onError(error);
    } catch (callbackError) {
      console.error("Shared projectile error callback failed.", callbackError);
    }
  };
  const start = { x: options.start.x, y: options.start.y };
  const end = { x: options.end.x, y: options.end.y };
  const anchor = { ...start };
  const speed = Number.isFinite(options.speed) && options.speed > 0 ? options.speed : 1200;
  const rotation = Number.isFinite(options.rotation) ? options.rotation : 5;
  const arrivalFade = Number.isFinite(options.arrivalFade) ? options.arrivalFade : 0.15;
  const afterimages = Math.max(0, Math.min(24, Math.floor(options.afterimages ?? 0)));
  const scale = Number.isFinite(options.scale) && options.scale > 0 ? options.scale : 1;
  const afterimageSpacing = Number.isFinite(options.afterimageSpacing) ? options.afterimageSpacing : 0.055;
  const history2 = [];
  let source = null;
  let elapsedSeconds = 0;
  let failed = false;
  let disposed = false;
  let primary = null;
  const ghosts = [];
  const load = options.tint === void 0 ? loadImage(options.texture) : loadTintedImage(options.texture, options.tint);
  void load.then((texture) => {
    if (disposed) return;
    source = texture;
    primary = renderer.createSprite(source);
    primary.anchor?.set?.(0.5);
    primary.scale.set(scale);
    view.addChild(primary);
    for (let index = 0; index < afterimages; index++) {
      const ghost = renderer.createSprite(source);
      ghost.anchor?.set?.(0.5);
      ghost.scale.set(scale);
      ghost.visible = false;
      view.addChildAt(ghost, 0);
      ghosts.push(ghost);
    }
  }).catch(fail);
  return {
    view,
    anchor,
    upright: true,
    get finished() {
      return disposed;
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      view.destroy({ children: true });
    },
    update(deltaMs) {
      if (disposed) return true;
      if (failed || game.state === "over") return true;
      if (!primary) return false;
      try {
        elapsedSeconds += deltaMs / 1e3;
        const state = proceduralState(start, end, elapsedSeconds, speed, rotation, arrivalFade);
        history2.push({ x: state.x, y: state.y, angle: state.angle, time: elapsedSeconds });
        while (history2.length && history2[0].time < elapsedSeconds - afterimageSpacing * (afterimages + 1)) history2.shift();
        anchor.x = state.x;
        anchor.y = state.y;
        const pixelScale = typeof game.pixelScale === "function" ? game.pixelScale(state.x, state.y) : 1;
        const origin = typeof game.screenPos === "function" ? game.screenPos(state.x, state.y) : state;
        primary.position.set(0, 0);
        primary.rotation = state.angle;
        primary.alpha = state.alpha;
        primary.scale.set(scale);
        for (let index = 0; index < ghosts.length; index++) {
          const prior = history2.findLast((item) => item.time <= elapsedSeconds - afterimageSpacing * (index + 1));
          ghosts[index].visible = !!prior;
          if (!prior) continue;
          const point = typeof game.screenPos === "function" ? game.screenPos(prior.x, prior.y) : prior;
          const divisor = pixelScale > 0 ? pixelScale : 1;
          ghosts[index].position.set((point.x - origin.x) / divisor, (point.y - origin.y) / divisor);
          ghosts[index].rotation = prior.angle;
          ghosts[index].alpha = state.alpha * (afterimages - index) / Math.max(1, afterimages) * 0.32;
          ghosts[index].scale.set(scale * (typeof game.pixelScale === "function" ? game.pixelScale(prior.x, prior.y) / divisor : 1));
        }
        return state.progress >= 1 && state.alpha <= 0;
      } catch (error) {
        fail(error);
        return true;
      }
    }
  };
}

// src/effects/runtime.js
function canUseSharedFxAssets() {
  return true;
}
function createFxRenderer({ Container, Sprite }) {
  if (typeof Container !== "function" || typeof Sprite !== "function") {
    throw new TypeError("Shared FX runtime needs Pixi Container and Sprite constructors.");
  }
  const textures = /* @__PURE__ */ new WeakMap();
  let textureCount = 0;
  const textureFor = (source) => {
    if (!source) return void 0;
    if ((typeof source === "object" || typeof source === "function") && textures.has(source)) return textures.get(source);
    if (source.atlas === true && source.image) {
      const atlasTexture = textureFor(source.image);
      if (!atlasTexture) return void 0;
      const Texture = atlasTexture.constructor;
      const Rectangle = atlasTexture.frame.constructor;
      const frame = new Rectangle(source.x, source.y, source.width, source.height);
      const texture2 = new Texture({
        source: atlasTexture.source,
        frame,
        orig: frame
      });
      textures.set(source, texture2);
      textureCount++;
      return texture2;
    }
    const sprite = typeof Sprite.from === "function" ? Sprite.from(source) : new Sprite(source);
    const texture = sprite.texture;
    if (typeof source === "object" || typeof source === "function") {
      textures.set(source, texture);
      textureCount++;
    }
    return texture;
  };
  return {
    createContainer: () => new Container(),
    createSprite: (source) => source === void 0 ? new Sprite() : typeof Sprite.from === "function" ? Sprite.from(source) : new Sprite(source),
    setSpriteTexture(sprite, source) {
      const texture = textureFor(source);
      if (texture) sprite.texture = texture;
    },
    setSpriteAlpha(sprite, alpha) {
      sprite.alpha = alpha;
    },
    setSpriteTransform(sprite, { x, y, scaleX, scaleY, rotation, tint, anchored }) {
      sprite.anchor.set(anchored ? 0.5 : 0);
      sprite.position.set(x, y);
      sprite.scale.set(scaleX, scaleY);
      sprite.rotation = rotation;
      if (tint !== void 0) sprite.tint = tint;
    },
    setSpriteBlendMode(sprite, blend) {
      sprite.blendMode = blend === "lighter" || blend === "add" || blend === "screen" ? "add" : "normal";
    },
    cacheStats() {
      return { textures: textureCount };
    }
  };
}
function createGridAtlasEffect(game, options, renderer) {
  const view = renderer.createContainer();
  const anchor = { ...options.anchor };
  const plane = renderer.createContainer();
  view.addChild(plane);
  const sprites = options.layers.map(() => {
    const sprite = renderer.createSprite();
    plane.addChild(sprite);
    return sprite;
  });
  const ghosts = [];
  if (options.projectile && options.afterimages) {
    for (let index = 0; index < options.afterimages; index++) {
      const sprite = renderer.createSprite();
      sprite.anchor.set(0.5);
      sprite.tint = 0x879aaf;
      plane.addChild(sprite);
      ghosts.push(sprite);
    }
  }
  let regions, disposed = false, failed = false, elapsed = 0, currentFrame = -1;
  void loadGridAtlas(options.texture, options.frameWidth, options.frameHeight, options.columns, options.rows)
    .then((loaded) => { if (!disposed) regions = loaded; })
    .catch((error) => { failed = true; options.onError(error); });
  const effect = {
    view, anchor, upright: true, lift: options.lift ?? 0,
    destroy() {
      if (disposed) return;
      disposed = true;
      view.destroy({ children: true });
    },
    update(deltaMs) {
      if (disposed || failed || game.state === "over") return true;
      try {
        const projectile = options.projectile;
        if (projectile) {
          if (projectile.dead || projectile.view.destroyed) return true;
          anchor.x = projectile.x;
          anchor.y = projectile.y + 30;
          const height = projectile.h0 + projectile.hSlope * projectile.travel - game.heightAt(anchor.x, anchor.y);
          effect.lift = 30 + (Number.isFinite(height) ? Math.max(0, height) / game.world3d.spriteLift(1) : 0);
        }
        elapsed += deltaMs / 1000;
        const frame = Math.floor(elapsed * options.fps);
        if (!options.loop && frame >= options.frameCount) return true;
        const direction = projectile ? { x: projectile.vx, y: projectile.vy } : options.direction;
        if (direction) {
          const start = game.screenPos(anchor.x, anchor.y, effect.lift);
          const end = game.screenPos(anchor.x + direction.x * 0.03, anchor.y + direction.y * 0.03, effect.lift);
          plane.rotation = Math.atan2(end.y - start.y, end.x - start.x);
        }
        if (!regions) return false;
        const displayFrame = frame % options.frameCount;
        if (displayFrame !== currentFrame) {
          for (let index = 0; index < sprites.length; index++) {
            const layer = options.layers[index];
            const atlasIndex = (layer.row + Math.floor(displayFrame / options.columns)) * options.columns + displayFrame % options.columns;
            renderer.setSpriteTexture(sprites[index], regions[atlasIndex]);
            sprites[index].position.set(-options.originX * options.scale, -options.originY * options.scale);
            sprites[index].scale.set(options.scale);
            sprites[index].alpha = layer.alpha;
          }
          currentFrame = displayFrame;
        }
        for (let index = 0; index < ghosts.length; index++) {
          const ghost = ghosts[index];
          ghost.texture = projectile.view.texture;
          ghost.position.set(-(index + 1) * 12 * projectile.baseScale, 0);
          ghost.rotation = projectile.view.rotation - plane.rotation;
          ghost.scale.set(projectile.baseScale);
          ghost.alpha = (ghosts.length - index) * 0.1;
        }
        return false;
      } catch (error) {
        failed = true;
        options.onError(error);
        return true;
      }
    }
  };
  return effect;
}
function createSharedFxRuntime(game, constructors) {
  const renderer = createFxRenderer(constructors);
  let trailPixel, trailPool, trailPoolLifecycleInstalled = false, trailRuntimeDisposed = false;
  const reportError = (error, options, fallback) => {
    const report = typeof options?.onError === "function" ? options.onError : (callbackError) => console.error(fallback, callbackError);
    try {
      report(error);
    } catch (callbackError) {
      console.error("Shared FX error callback failed.", callbackError);
    }
  };
  const attach = (effect, options) => {
    effect.__mochiNinjaFx = true;
    try {
      game.addFx(effect);
      return effect;
    } catch (error) {
      try {
        effect.destroy();
      } catch (cleanupError) {
        console.error("Shared FX cleanup failed.", cleanupError);
      }
      reportError(error, options, "Shared FX attachment failed.");
      return null;
    }
  };
  return {
    preloadGridAtlas(options) {
      return loadGridAtlas(options.texture, options.frameWidth, options.frameHeight, options.columns, options.rows);
    },
    gridAtlas(options) {
      if (!game.fxRoom()) return null;
      try {
        return attach(createGridAtlasEffect(game, options, renderer), options);
      } catch (error) {
        reportError(error, options, "Shared grid-atlas creation failed.");
        return null;
      }
    },
    kunaiTrail(options) {
      if (!game.fxRoom()) return null;
      try {
        if (!trailPixel) {
          trailPixel = document.createElement("canvas");
          trailPixel.width = trailPixel.height = 1;
          const context = trailPixel.getContext("2d");
          if (!context) throw new Error("Cannot create Kunai trail texture.");
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, 1, 1);
        }
        if (trailRuntimeDisposed) throw new Error("Cannot use Ninja trail effects after game cleanup");
        if (!trailPoolLifecycleInstalled) {
          if (!Array.isArray(game.cleanup)) throw new Error("Missing native game cleanup registry");
          const nativeClearFx = game.clearMochiNinjaFx;
          const ownClearFx = Object.getOwnPropertyDescriptor(game, "clearMochiNinjaFx");
          // Game-over can clear effects before the game instance is destroyed.
          const clearFx = typeof nativeClearFx === "function" ? function(...args) {
            try {
              return nativeClearFx.apply(this, args);
            } finally {
              if (this === game && game.state === "over" && trailPool) {
                trailPool.destroy();
                trailPool = null;
              }
            }
          } : null;
          if (clearFx) game.clearMochiNinjaFx = clearFx;
          game.cleanup.push(() => {
            trailRuntimeDisposed = true;
            if (trailPool) trailPool.destroy();
            trailPool = null;
            if (clearFx && game.clearMochiNinjaFx === clearFx) {
              if (ownClearFx) Object.defineProperty(game, "clearMochiNinjaFx", ownClearFx);
              else delete game.clearMochiNinjaFx;
            }
          });
          trailPoolLifecycleInstalled = true;
        }
        if (!trailPool) trailPool = createPhantomKunaiTrailPool(game, renderer, trailPixel);
        return attach(trailPool.create(options), options);
      } catch (error) {
        reportError(error, options, "Kunai trail creation failed.");
        return null;
      }
    },
    preloadFrameSequence(options) {
      return loadFrameManifest(options.manifestUrl);
    },
    preloadProjectile(options) {
      return options.tint === void 0 ? loadImage(options.texture) : loadTintedImage(options.texture, options.tint);
    },
    setSpriteImage(sprite, url) {
      return loadImage(url).then(image => {
        if (!sprite.destroyed) renderer.setSpriteTexture(sprite, image);
      });
    },
    cacheStats() {
      return { ...getEffectAssetCacheStats(), ...renderer.cacheStats() };
    },
    frameSequence(options) {
      try {
        return attach(createFrameSequenceEffect(game, options, renderer), options);
      } catch (error) {
        reportError(error, options, "Shared frame-sequence creation failed.");
        return null;
      }
    },
    projectile(options) {
      try {
        return attach(createProceduralProjectileEffect(game, options, renderer), options);
      } catch (error) {
        reportError(error, options, "Shared projectile creation failed.");
        return null;
      }
    }
  };
}


export { createSharedFxRuntime, canUseSharedFxAssets };
