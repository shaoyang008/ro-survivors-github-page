// Renderer-independent visual history for the approved Phantom Kunai trail.
// No game imports, RNG, hit logic, timers, or global state.
export const TRAIL_DURATION = 0.17; // simulation seconds
export const TRAIL_CAPACITY = 12;
export const TRAIL_SAMPLE_INTERVAL = 1 / 60;
export const PROJECTED_STRIDE = 3; // screen x, screen y, remaining alpha
export const PROJECTED_BUFFER_LENGTH = (TRAIL_CAPACITY + 1) * PROJECTED_STRIDE;
export const TRAIL_COLORS = Object.freeze({
  outer: 0x3e4f59, core: 0xcbdee7,
  fire: 0xff9054, water: 0x88d7fa, wind: 0xb6f4d8, earth: 0xdeb87b
});

// Pool one history and one Float32Array(PROJECTED_BUFFER_LENGTH) per rendered
// Phantom Kunai. Record the true projectile visual anchor in world coordinates.
// Projection is supplied by the host renderer; writeProjected() allocates nothing.
export class PhantomKunaiTrail {
  constructor() {
    this.records = new Float64Array(TRAIL_CAPACITY * 4);
    this.latest = new Float64Array(4);
    this.projected = new Float64Array(2);
    this.reset();
  }

  reset() {
    this.start = 0;
    this.count = 0;
    this.hasLatest = false;
    this.lastStoredTime = -Infinity;
  }

  // time is monotonic simulation seconds. z may be 0 for a 2D projection.
  // Call reset() on any discontinuous relocation/reuse.
  record(time, x, y, z = 0) {
    if (!Number.isFinite(time) || !Number.isFinite(x) ||
        !Number.isFinite(y) || !Number.isFinite(z)) return false;
    if (this.hasLatest && time < this.latest[0]) this.reset();
    this.latest[0] = time;
    this.latest[1] = x;
    this.latest[2] = y;
    this.latest[3] = z;
    this.hasLatest = true;
    if (time === this.lastStoredTime) {
      const index = ((this.start + this.count - 1) % TRAIL_CAPACITY) * 4;
      this.records[index + 1] = x;
      this.records[index + 2] = y;
      this.records[index + 3] = z;
      return true;
    }
    if (time - this.lastStoredTime + 1e-8 < TRAIL_SAMPLE_INTERVAL) return true;
    let slot;
    if (this.count < TRAIL_CAPACITY) {
      slot = (this.start + this.count) % TRAIL_CAPACITY;
      this.count++;
    } else {
      slot = this.start;
      this.start = (this.start + 1) % TRAIL_CAPACITY;
    }
    const i = slot * 4;
    this.records[i] = time;
    this.records[i + 1] = x;
    this.records[i + 2] = y;
    this.records[i + 3] = z;
    this.lastStoredTime = time;
    return true;
  }

  // Project to current draw-layer coordinates. Host callback:
  //   project(x, y, z, outXY) { outXY[0] = ...; outXY[1] = ...; }
  // Output is oldest -> newest; caller owns/reuses buffer. This includes the
  // current head even when it falls between two fixed ring samples.
  // Return value is number of projected points, NOT float count.
  writeProjected(now, project, output) {
    if (!this.hasLatest || !Number.isFinite(now) ||
        typeof project !== "function" || !output ||
        output.length < PROJECTED_BUFFER_LENGTH) return 0;
    let n = 0;
    for (let k = 0; k < this.count; k++) {
      const i = ((this.start + k) % TRAIL_CAPACITY) * 4;
      n = this._writePoint(now, this.records, i, project, output, n);
    }
    if (this.latest[0] > this.lastStoredTime) {
      n = this._writePoint(now, this.latest, 0, project, output, n);
    }
    return n;
  }

  _writePoint(now, points, i, project, output, n) {
    const age = now - points[i];
    if (age < -1e-8 || age >= TRAIL_DURATION) return n;
    const tmp = this.projected;
    tmp[0] = NaN; tmp[1] = NaN;
    project(points[i + 1], points[i + 2], points[i + 3], tmp);
    if (!Number.isFinite(tmp[0]) || !Number.isFinite(tmp[1])) return n;
    const j = n * PROJECTED_STRIDE;
    output[j] = tmp[0];
    output[j + 1] = tmp[1];
    output[j + 2] = Math.min(1, 1 - age / TRAIL_DURATION);
    return n + 1;
  }

  // On impact simply stop calling record(). Continue drawing this history only
  // if the host safely owns a detached VISUAL (not a combat projectile).
  isExpired(now) {
    return !this.hasLatest || now - this.latest[0] >= TRAIL_DURATION;
  }
}

// Call once per drawn segment. Input alpha is mean of adjacent point alphas.
// Values match the approved Canvas preview at scale=1. Reuse the output object.
// The renderer can use these with a pooled mesh/Graphics or its native equivalent.
export function writeSegmentStyle(alpha, scale, output) {
  const u = Math.min(1, Math.max(0, alpha));
  output.outerWidth = (0.6 + 4 * u) * scale;
  output.outerAlpha = u * 0.55;
  output.coreWidth = (0.4 + 1.5 * u) * scale;
  output.coreAlpha = u * u * 0.71;
  output.accentOffset = (2.5 + 1.4 * (1 - u)) * scale;
  output.accentWidth = (0.55 + 0.7 * u) * scale;
  output.accentAlpha = u * u * 0.39;
  return output;
}
