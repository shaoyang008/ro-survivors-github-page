const textures = new WeakMap();

function textureFor(image, Sprite) {
  let texture = textures.get(image);
  if (!texture) {
    const sprite = Sprite.from(image);
    texture = sprite.texture;
    sprite.destroy();
    textures.set(image, texture);
  }
  return texture;
}

export function playGroundAtlas(game, {
  manifestUrl, anchor, worldUnitsPerPixel, loadFrameSequence, constructors,
  loop = false, expiresAt = Infinity, alpha = 1, rotation = 0, heightOffset = 0, isValid = () => true,
  onError = error => console.error("[ground-atlas]", error)
}) {
  if (!manifestUrl || !Number.isFinite(anchor?.x) || !Number.isFinite(anchor?.y) ||
      !(worldUnitsPerPixel > 0) || !Number.isFinite(worldUnitsPerPixel) ||
      !Number.isFinite(alpha) || alpha < 0 || alpha > 1 || !Number.isFinite(rotation) ||
      !Number.isFinite(heightOffset) || heightOffset < 0 ||
      !(Number.isFinite(expiresAt) || expiresAt === Infinity) ||
      typeof loadFrameSequence !== "function" || typeof isValid !== "function" ||
      typeof onError !== "function" || !constructors?.Container || !constructors?.Sprite) {
    throw new TypeError("Invalid ground atlas options");
  }
  const view = new constructors.Container();
  const surfaces = new Map();
  const cos = Math.cos(rotation), sin = Math.sin(rotation);
  let assets, disposed = false, failed = false, elapsed = 0, currentFrame = -1;
  const effect = {
    // The native effect lifecycle uses this legacy marker for disposal.
    view, anchor: { ...anchor }, upright: true, __mochiNinjaFx: true,
    destroy() {
      if (disposed) return;
      disposed = true;
      for (const surface of surfaces.values()) surface.dispose();
      surfaces.clear();
      view.destroy({ children: true });
    },
    update(deltaMs) {
      if (disposed || failed || game.state === "over" || game.time >= expiresAt || !isValid()) return true;
      if (!assets) return false;
      elapsed += deltaMs / 1000;
      let frame = Math.floor(elapsed * assets.manifest.fps);
      if (loop) frame %= assets.manifest.frameCount;
      else if (frame >= assets.manifest.frameCount) return true;
      if (frame === currentFrame) return false;
      try {
        for (const surface of surfaces.values()) surface.visible = false;
        for (const [index, layer] of assets.manifest.frames[frame].layers.entries()) {
          const region = layer.atlasRegion;
          const source = assets.imageFor(layer);
          if (!region || !source?.image || !Number.isFinite(layer.x) || !Number.isFinite(layer.y)) {
            throw new Error("Invalid ground atlas frame");
          }
          const blend = layer.blend ?? "normal";
          if (!["normal", "add", "lighter"].includes(blend)) throw new Error(`Unsupported ground atlas blend: ${blend}`);
          const key = `${index}:${region.atlas}:${blend}`;
          let surface = surfaces.get(key);
          if (!surface) {
            surface = game.groundSprite(textureFor(source.image, constructors.Sprite), blend !== "normal");
            if (typeof surface.setAtlasRegion !== "function" ||
                heightOffset > 0 && typeof surface.mesh?.geometry?.translate !== "function") {
              surface.dispose();
              throw new Error("Native ground atlas interface unavailable");
            }
            surfaces.set(key, surface);
            if (heightOffset > 0) surface.mesh.geometry.translate(0, heightOffset, 0);
          }
          const width = source.image.naturalWidth || source.image.width;
          const height = source.image.naturalHeight || source.image.height;
          surface.setAtlasRegion(region.x, region.y, region.width, region.height, width, height);
          const x = (layer.x - assets.manifest.anchor.x + region.width / 2) * worldUnitsPerPixel;
          const y = (layer.y - assets.manifest.anchor.y + region.height / 2) * worldUnitsPerPixel;
          surface.x = effect.anchor.x + x * cos - y * sin;
          surface.y = effect.anchor.y + x * sin + y * cos;
          surface.size = region.width * worldUnitsPerPixel;
          surface.sizeY = region.height * worldUnitsPerPixel;
          surface.rotation = rotation;
          surface.alpha = alpha * (layer.alpha ?? 1);
          surface.visible = true;
        }
        currentFrame = frame;
      } catch (error) {
        failed = true;
        onError(error);
        return true;
      }
      return false;
    }
  };
  void loadFrameSequence({ manifestUrl }).then(loaded => {
    if (loaded.manifest.format !== "str-layer-atlas-json") throw new Error("Ground animation requires a layered atlas manifest");
    if (!disposed) assets = loaded;
  }).catch(error => {
    if (!disposed) {
      failed = true;
      onError(error);
    }
  });
  game.addFx(effect);
  return effect;
}
