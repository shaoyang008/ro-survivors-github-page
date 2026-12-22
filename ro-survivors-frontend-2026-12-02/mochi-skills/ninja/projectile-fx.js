import { PhantomKunaiTrail, PROJECTED_BUFFER_LENGTH, PROJECTED_STRIDE, TRAIL_COLORS, writeSegmentStyle } from "./phantom-kunai-trail.js";
import { CHUNIN_JOB, NINJA_JOB } from "./progression.js";

const flight = {
  texture: "assets/ninja-projectile-fx/preview-flight-atlas.png",
  frameWidth: 160, frameHeight: 80, columns: 12, rows: 5
};
const kunaiFlight = {
  texture: "assets/ninja-projectile-fx/ninja-projectile-trails-v4.png",
  frameWidth: 160, frameHeight: 80, columns: 12, rows: 5
};
const impact = {
  texture: "assets/ninja-projectile-fx/ninja-kunai-hit-atlas.png",
  frameWidth: 192, frameHeight: 192, columns: 6, rows: 8
};
const kunaiSprite = "assets/ninja-projectile-fx/kunai.png";
const elements = {
  fire: { row: 0, size: 224 },
  water: { row: 1, size: 144 },
  wind: { row: 2, size: 140 },
  earth: { row: 3, size: 160 }
};
const onError = error => console.warn("[ninja-projectile-fx]", error);

export function preloadNinjaProjectileFx(game, engine) {
  if ((game.classDef?.id !== NINJA_JOB && game.classDef?.id !== CHUNIN_JOB) || !engine.sharedFxAvailable()) return;
  const fx = engine.sharedFx(game);
  for (const atlas of [flight, kunaiFlight, impact]) void fx.preloadGridAtlas(atlas).catch(onError);
  void fx.preloadProjectile({ texture: kunaiSprite }).catch(onError);
}

export function showKunaiSprite(game, engine, projectile) {
  if (!engine.sharedFxAvailable?.()) return;
  void engine.sharedFx(game).setSpriteImage(projectile.view, kunaiSprite).catch(onError);
}

export function showKunaiProjectileFlight(game, engine, projectile, element, phantom) {
  if (game.mochiVisualOnly || !engine.sharedFxAvailable?.()) return;
  const fx = engine.sharedFx(game);
  if (phantom) {
    fx.kunaiTrail({ projectile, element, onError });
  } else if (elements[element]) {
    fx.gridAtlas({
      ...kunaiFlight, projectile, anchor: { x: projectile.x, y: projectile.y + 30 },
      frameCount: 12, fps: 24, loop: true, originX: 108, originY: 40,
      scale: 0.75 * projectile.baseScale, layers: [{ row: elements[element].row, alpha: 1 }],
      onError
    });
  }
}

function drawTrailSegment(line, x, y, dx, dy, length, rotation, offset, width, tint, alpha) {
  line.visible = true;
  line.position.set(x - dy / length * offset, y + dx / length * offset);
  line.rotation = rotation;
  line.scale.set(length, width);
  line.tint = tint;
  line.alpha = alpha;
}

const MAX_IDLE_PHANTOM_TRAILS = 16;

function phantomAccentColor(element) {
  return Object.hasOwn(TRAIL_COLORS, element) && elements[element] ? TRAIL_COLORS[element] : null;
}

function createTrailVisual(renderer, pixel, accented) {
  const view = renderer.createContainer();
  try {
    const segments = Array.from({ length: PROJECTED_BUFFER_LENGTH / PROJECTED_STRIDE - 1 }, () =>
      Array.from({ length: accented ? 3 : 2 }, () => {
        const sprite = renderer.createSprite();
        view.addChild(sprite);
        renderer.setSpriteTexture(sprite, pixel);
        return sprite;
      })
    );
    return {
      view, segments, accented, destroyed: false,
      trail: new PhantomKunaiTrail(), points: new Float32Array(PROJECTED_BUFFER_LENGTH), style: {}
    };
  } catch (error) {
    view.destroy({ children: true, texture: false, textureSource: false });
    throw error;
  }
}

function resetTrailVisual(visual) {
  const { view, segments, trail, points } = visual;
  view.onRender = null;
  if (view.parent) view.parent.removeChild(view);
  view.position.set(0, 0);
  view.scale.set(1, 1);
  view.rotation = 0;
  view.alpha = 1;
  view.visible = false;
  if ("tint" in view) view.tint = 0xffffff;
  for (const lines of segments) {
    for (const line of lines) {
      line.anchor.set(0, 0.5);
      line.position.set(0, 0);
      line.scale.set(1, 1);
      line.rotation = 0;
      line.alpha = 1;
      line.tint = 0xffffff;
      line.visible = false;
    }
  }
  trail.reset();
  trail.records.fill(0);
  trail.latest.fill(0);
  trail.projected.fill(0);
  points.fill(0);
}

function destroyTrailVisual(visual) {
  if (visual.destroyed) return;
  visual.destroyed = true;
  visual.view.onRender = null;
  visual.view.destroy({ children: true, texture: false, textureSource: false });
}

function createTrailEffect(game, options, visual, release) {
  const { projectile, element } = options;
  const { view, segments, trail, points, style } = visual;
  const anchor = { x: projectile.x, y: projectile.y + 30 };
  const accentColor = phantomAccentColor(element);
  resetTrailVisual(visual);
  view.visible = true;
  const project = (x, y, lift, output) => {
    const point = game.screenPos(x, y, lift);
    output[0] = point.x;
    output[1] = point.y;
  };
  let disposed = false, failed = false, previousTime, previousX, previousY;
  const effect = {
    view, anchor, upright: true, lift: 0,
    destroy() {
      if (disposed) return;
      disposed = true;
      release(visual);
    },
    update() {
      if (disposed || visual.destroyed || failed || game.state === "over" || projectile.dead || projectile.view.destroyed) return true;
      try {
        const now = game.time;
        const x = projectile.x, y = projectile.y + 30;
        const height = projectile.h0 + projectile.hSlope * projectile.travel - game.heightAt(x, y);
        effect.lift = 30 + (Number.isFinite(height) ? Math.max(0, height) / game.world3d.spriteLift(1) : 0);
        if (previousTime !== undefined) {
          const elapsed = Math.max(0, now - previousTime);
          const maxStep = Math.hypot(projectile.vx, projectile.vy) * elapsed + Math.max(4, projectile.radius * 2);
          if (now < previousTime || Math.hypot(x - previousX, y - previousY) > maxStep) trail.reset();
        }
        anchor.x = x;
        anchor.y = y;
        previousTime = now;
        previousX = x;
        previousY = y;
        trail.record(now, x, y, effect.lift);
        return false;
      } catch (error) {
        options.onError(error);
        return true;
      }
    }
  };
  view.onRender = () => {
    if (disposed || visual.destroyed || failed || previousTime === undefined) return;
    try {
      const count = trail.writeProjected(game.time, project, points);
      const origin = game.screenPos(anchor.x, anchor.y, effect.lift);
      const pixelScale = game.pixelScale(anchor.x, anchor.y);
      for (let i = 0; i < segments.length; i++) {
        const lines = segments[i];
        for (const line of lines) line.visible = false;
        if (i + 1 >= count || !(pixelScale > 0)) continue;
        const a = i * PROJECTED_STRIDE, b = a + PROJECTED_STRIDE;
        const x1 = (points[a] - origin.x) / pixelScale, y1 = (points[a + 1] - origin.y) / pixelScale;
        const x2 = (points[b] - origin.x) / pixelScale, y2 = (points[b + 1] - origin.y) / pixelScale;
        const dx = x2 - x1, dy = y2 - y1, length = Math.hypot(dx, dy);
        if (!(length > 0)) continue;
        writeSegmentStyle((points[a + 2] + points[b + 2]) / 2, projectile.baseScale, style);
        const rotation = Math.atan2(dy, dx);
        drawTrailSegment(lines[0], x1, y1, dx, dy, length, rotation, 0, style.outerWidth, TRAIL_COLORS.outer, style.outerAlpha);
        drawTrailSegment(lines[1], x1, y1, dx, dy, length, rotation, 0, style.coreWidth, TRAIL_COLORS.core, style.coreAlpha);
        if (accentColor !== null) drawTrailSegment(lines[2], x1, y1, dx, dy, length, rotation, style.accentOffset, style.accentWidth, accentColor, style.accentAlpha);
      }
    } catch (error) {
      failed = true;
      options.onError(error);
    }
  };
  return effect;
}

export function createPhantomKunaiTrailEffect(game, options, renderer, pixel) {
  const visual = createTrailVisual(renderer, pixel, phantomAccentColor(options.element) !== null);
  return createTrailEffect(game, options, visual, destroyTrailVisual);
}

export function createPhantomKunaiTrailPool(game, renderer, pixel) {
  const idle = [[], []];
  const active = new Set();
  let closed = false, idleCount = 0;
  function release(visual) {
    if (!active.delete(visual) || visual.destroyed) return;
    resetTrailVisual(visual);
    if (closed || idleCount >= MAX_IDLE_PHANTOM_TRAILS) {
      destroyTrailVisual(visual);
      return;
    }
    idle[Number(visual.accented)].push(visual);
    idleCount++;
  }
  return {
    create(options) {
      if (closed) throw new Error("Cannot use a disposed Phantom Kunai trail pool");
      const accented = phantomAccentColor(options.element) !== null;
      let visual = idle[Number(accented)].pop();
      if (visual) idleCount--;
      else visual = createTrailVisual(renderer, pixel, accented);
      if (active.has(visual)) throw new Error("Phantom Kunai trail is already active");
      active.add(visual);
      try {
        return createTrailEffect(game, options, visual, release);
      } catch (error) {
        release(visual);
        throw error;
      }
    },
    destroy() {
      if (closed) return;
      closed = true;
      for (const visual of active) destroyTrailVisual(visual);
      active.clear();
      for (const group of idle) {
        for (const visual of group) destroyTrailVisual(visual);
        group.length = 0;
      }
      idleCount = 0;
    }
  };
}

export function showNinjaProjectileFlight(game, engine, projectile, element, phantom) {
  if (game.mochiVisualOnly || !engine.sharedFxAvailable?.()) return;
  const layers = [];
  if (phantom) layers.push({ row: 4, alpha: 0.95 });
  if (elements[element]) layers.push({ row: elements[element].row, alpha: phantom ? 0.6 : 1 });
  if (!layers.length) return;
  engine.sharedFx(game).gridAtlas({
    ...flight, projectile, anchor: { x: projectile.x, y: projectile.y + 30 },
    frameCount: 12, fps: 24, loop: true, originX: 108, originY: 40,
    scale: 0.75 * projectile.baseScale, layers, afterimages: phantom ? 3 : 0, onError
  });
}

export function showKunaiImpact(game, engine, enemy, hit) {
  const element = elements[hit.ninjaFourSymbolsElement];
  if (!element || game.mochiVisualOnly || !engine.sharedFxAvailable?.()) return;
  const projectile = hit.ninjaKunaiVisualProjectile;
  const direction = hit.ninjaFourSymbolsElement === "wind" && projectile
    ? { x: projectile.vx, y: projectile.vy } : null;
  engine.sharedFx(game).gridAtlas({
    ...impact, anchor: { x: enemy.x, y: enemy.y },
    lift: hit.ninjaFourSymbolsElement === "fire" ? 0 : 30, direction,
    frameCount: 12, fps: 30, loop: false, originX: 96, originY: 96,
    scale: element.size / 192,
    layers: [{ row: element.row * 2, alpha: hit.ninjaKunaiVisualPhantom ? 0.7 : 1 }],
    onError
  });
}
