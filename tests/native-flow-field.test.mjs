import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../ro-survivors-frontend-2026-12-02/", import.meta.url);
const source = readFileSync(new URL("build/main-B5fPZH1M.js", root), "utf8");
const start = source.indexOf("class IT{");
const end = source.indexOf("const Br=", start);
assert.ok(start >= 0 && end > start, "native navigation class not found");
const Walk = new Function(`
  const ta=32,ci=65535,Lr=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  const bN=Lr.map(a=>a[0]),vN=Lr.map(a=>a[1]);
  const w=(object,key,value)=>{object[key]=value},ye=Math.hypot;
  ${source.slice(start, end)}
  return IT;
`)();

function originalUpdateFlow(x, y) {
  const start = this.cellOf(x, y);
  if (start < 0 || start === this.flowCell) return;
  this.flowCell = start;
  const { w, h, mask, dist, queue } = this;
  const directions = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  dist.fill(65535);
  let head = 0, tail = 0;
  dist[start] = 0;
  queue[tail++] = start;
  while (head < tail) {
    const cell = queue[head++], cx = cell % w, cy = (cell - cx) / w, next = dist[cell] + 1;
    for (const [dx, dy] of directions) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const target = ny * w + nx;
      if (!mask[target] || dist[target] <= next ||
          dx && dy && (!mask[cy * w + nx] || !mask[ny * w + cx])) continue;
      dist[target] = next;
      queue[tail++] = target;
    }
    const links = this.links.get(cell);
    if (links) for (const target of links) {
      if (dist[target] <= next) continue;
      dist[target] = next;
      queue[tail++] = target;
    }
  }
}

function pair(w, h, mask) {
  const original = new Walk(w, h, mask);
  const optimized = new Walk(w, h, mask);
  original.updateFlow = originalUpdateFlow;
  return { original, optimized };
}

function compare(pair, x, y) {
  pair.original.updateFlow(x, y);
  pair.optimized.updateFlow(x, y);
  assert.equal(pair.optimized.flowCell, pair.original.flowCell);
  assert.deepEqual(pair.optimized.dist, pair.original.dist);
  assert.deepEqual(pair.optimized.queue, pair.original.queue);
}

test("flow matches original traversal on boundaries, blocked sources and corners", () => {
  let random = 0x12345678;
  for (const [w, h] of [[1, 1], [1, 5], [5, 1], [4, 4], [7, 5]]) {
    for (let sample = 0; sample < 12; sample++) {
      const mask = Uint8Array.from({ length: w * h }, () => {
        random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
        return (random >>> 30) !== 0 ? 1 : 0;
      });
      const walks = pair(w, h, mask);
      for (let cell = 0; cell < mask.length; cell++) {
        const x = (cell % w + .5) * 32, y = (Math.floor(cell / w) + .5) * 32;
        compare(walks, x, y);
        compare(walks, x, y);
      }
      compare(walks, -1, 0);
    }
  }
});

test("portal opening and closing invalidates flow without changing traversal", () => {
  const w = 10, h = 5, mask = new Uint8Array(w * h).fill(1);
  for (let y = 0; y < h; y++) mask[y * w + 5] = 0;
  const walks = pair(w, h, mask);
  for (const walk of Object.values(walks)) walk.setWarps([{ from:[2, 2], to:[8, 2] }]);
  const x = 8.5 * 32, y = 2.5 * 32, left = 2 * w + 2;
  compare(walks, x, y);
  assert.notEqual(walks.optimized.dist[left], 65535);
  for (const walk of Object.values(walks)) walk.setWarpOpen(0, false);
  compare(walks, x, y);
  assert.equal(walks.optimized.dist[left], 65535);
  for (const walk of Object.values(walks)) walk.setWarpOpen(0, true);
  compare(walks, x, y);
  assert.notEqual(walks.optimized.dist[left], 65535);
});

test("original and optimized flow match on the two benchmark maps", () => {
  for (const name of ["prt_fild08", "prt_sewer"]) {
    const metadata = JSON.parse(readFileSync(new URL(`assets/maps/${name}/map.json`, root), "utf8"));
    const mask = new Uint8Array(readFileSync(new URL(`assets/maps/${name}/walk.bin`, root)));
    const { w, h } = metadata.collision, walks = pair(w, h, mask);
    for (let i = 0; i < 12; i++) {
      const cell = Math.floor((i + .5) * mask.length / 12);
      compare(walks, (cell % w + .5) * 32, (Math.floor(cell / w) + .5) * 32);
    }
  }
});
