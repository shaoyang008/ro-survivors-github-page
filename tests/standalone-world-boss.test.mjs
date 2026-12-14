import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createWorldBoss } from "../server/world-boss.mjs";
import { createPartyServer } from "../server/party-server.mjs";
import {
  WORLD_BOSS_MAX_POINTS_PER_SEC, WORLD_BOSS_MIN_POOL, WORLD_BOSS_POOL_SCALE, WORLD_BOSS_RESERVE, WORLD_BOSS_RUN_SECS, WORLD_BOSS_PACE, WORLD_BOSS_FEED_KEEP, WORLD_BOSS_FEED_SHOWN, WORLD_BOSS_PLAYER_SHARE, WORLD_BOSS_OVERFLOW_RATE, worldBossWindow, worldBossLastHitItem,
  worldBossPhase, worldBossPoints, worldBossPoolTake, nextWorldBossPool, validWorldBossRequest,
} from "../ro-survivors-frontend-2026-12-02/standalone-world-boss-protocol.js";
import {
  createWorldBossRun, worldBossPlayerId, worldBossPanelHtml, armWorldBossRun, disarmWorldBossRun, claimWorldBossRun,
  worldBossFeedReader, worldBossFeedText, worldBossResultHtml,
} from "../ro-survivors-frontend-2026-12-02/standalone-world-boss.js";

// 2026-12-11 12:00 Taiwan time is 04:00 UTC.
const NOON = Date.UTC(2026, 11, 11, 4);
const PID = "player-aaaaaaaaaaaa", OTHER = "player-bbbbbbbbbbbb", KEY = `anon:${PID}`;
// A report as the service sees it, after the HTTP layer resolved the player key.
const report = (id, run, seq, points, name = "測試") => ({ key: `anon:${id}`, name, job: "knight", run, seq, points });
const ask = (id, run, seq, points, name = "測試") => ({ kind: "anon", id, name, job: "knight", run, seq, points });

test("one hunt starts on each hour, including midnight, and no new hunt starts at half past", () => {
  const boss = createWorldBoss();
  const opened = [];
  boss.subscribe((type, data) => { if (type === "open") opened.push(data.startsAt); });
  for (let hour = 0; hour < 24; hour++) {
    const start = NOON + hour * 36e5;
    const next = start + 36e5;
    const window = worldBossWindow(start);
    assert.equal(window.current.startsAt, start);
    assert.equal(window.current.endsAt, start + 18e5);
    assert.equal(window.next.startsAt, next);
    assert.equal(boss.view(null, start).active, true);
    assert.equal(boss.view(null, start + 18e5 - 1).active, true);
    const closed = boss.view(null, start + 18e5);
    assert.equal(closed.active, false);
    assert.equal(closed.event.result, "escaped");
    assert.equal(closed.next, next);
    assert.equal(boss.view(null, next - 1).event.id, window.current.id);
  }
  assert.deepEqual(opened, Array.from({length:24}, (_, i) => NOON + i * 36e5));
});

test("defeating the queen early does not restart her before the next hour", () => {
  let at = NOON;
  const boss = createWorldBoss({ now: () => at, times: "always", minutes: 30, firstPool: 100 });
  const notices = [];
  boss.subscribe(type => notices.push(type));
  boss.report(report(PID, "run-hourly", 1, 500));
  assert.equal(boss.view().event.result, "defeated");
  at += 30 * 6e4;
  assert.equal(boss.view().active, false);
  assert.equal(boss.view().next, NOON + 36e5);
  at += 15 * 6e4;
  boss.tick(); boss.tick();
  at += 15 * 6e4;
  assert.equal(boss.view().active, true);
  assert.deepEqual(notices.filter(type => type !== "feed"), ["open", "soon", "open"]);
});

test("custom Taiwan times can still select two daily starts", () => {
  const windowAt = at => worldBossWindow(at, { times: ["12:30","21:00"], minutes: 30 });
  const first = NOON + 18e5;
  assert.equal(windowAt(first - 1).current, null);
  assert.equal(windowAt(first - 1).next.startsAt, first);
  assert.deepEqual(windowAt(first).current, { id: "202612111230", startsAt: first, endsAt: first + 18e5 });
  assert.equal(windowAt(first + 18e5).current, null);
  assert.equal(windowAt(first + 18e5).next.startsAt, NOON + 9 * 36e5);
  assert.equal(windowAt(first + 10 * 36e5).next.startsAt, first + 24 * 36e5);
});

test("upgrading during a legacy half-hour hunt preserves its progress until the next hour", () => {
  const folder = mkdtempSync(join(tmpdir(), "world-boss-hourly-")), file = join(folder, "state.json");
  try {
    let at = NOON + 35 * 6e4;
    const old = createWorldBoss({now: () => at, file, times:["12:30"], minutes:30});
    old.report(report(PID, "run-legacy", 1, 500));
    old.save();
    const boss = createWorldBoss({now: () => at, file});
    assert.equal(boss.view(KEY).me.points, 500);
    assert.equal(boss.view().event.startsAt, NOON + 18e5);
    assert.equal(boss.view().next, NOON + 36e5);
    at = NOON + 36e5;
    assert.equal(boss.view().event.startsAt, at);
    assert.equal(boss.view(KEY).me.points, 0);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test("a fresh world boss starts at 90,000 points unless explicitly configured", () => {
  const now = () => NOON;
  const { max, left } = createWorldBoss({ now }).view().event;
  assert.deepEqual([max, left], [90000, 90000]);
  assert.equal(createWorldBoss({ now, firstPool: 75000 }).view().event.max, 75000);
});

test("phases, points and the next pool follow the design", () => {
  assert.deepEqual([1, .67, .66, .34, .33, 0].map(worldBossPhase), [1, 1, 2, 2, 3, 3]);
  assert.equal(worldBossPoints(500, 1000), 500);
  assert.equal(worldBossPoints(-5, 1000), 0);
  // Half-hour events: beaten within 15 minutes grows the next pool.
  assert.equal(nextWorldBossPool(100000, { result: "defeated", minutes: 10, share: 0 }), 125000);
  assert.equal(nextWorldBossPool(100000, { result: "defeated", minutes: 20, share: 0 }), 100000);
  assert.equal(nextWorldBossPool(100000, { result: "escaped", minutes: 30, share: .1 }), 90000);
  assert.equal(nextWorldBossPool(100000, { result: "escaped", minutes: 30, share: .6 }), 80000);
  // Nobody came: the pool stays. It never drops below the floor (50 times the old 1000).
  assert.equal(nextWorldBossPool(100000, { result: "escaped", minutes: 30, share: 1, players: 0 }), 100000);
  assert.equal(nextWorldBossPool(55000, { result: "escaped", minutes: 30, share: .9 }), WORLD_BOSS_MIN_POOL);
  assert.equal(WORLD_BOSS_MIN_POOL, 1000 * WORLD_BOSS_POOL_SCALE);
  assert.equal(validWorldBossRequest({ kind: "anon", id: "short" }), null);
  assert.equal(validWorldBossRequest({ kind: "guest", id: PID }), null);
  assert.equal(validWorldBossRequest(ask(PID, "run-0001", 0, 5)), null);
  assert.equal(validWorldBossRequest(ask(PID, "run-0001", 1, -1)), null);
  assert.equal(validWorldBossRequest({ ...ask(PID, "run-0001", 1, 5), name: "<>" }), null);
  assert.deepEqual(validWorldBossRequest({ kind: "anon", id: PID, name: "A<b>c", job: "knight" }), { kind: "anon", id: PID, name: "Abc", job: "knight" });
});

test("reports take points off one shared pool, once per sequence number, within one bucket per player", () => {
  let at = NOON + 6e4;
  const boss = createWorldBoss({ now: () => at, firstPool: 50000 });
  assert.equal(boss.view().active, true);
  assert.equal(boss.view().event.left, 50000);
  assert.deepEqual(boss.report(report(PID, "run-0001", 1, 300)), { accepted: 300, pooled: 300, reason: "ok" });
  // A resent report is acknowledged but not counted again.
  assert.equal(boss.report(report(PID, "run-0001", 1, 300)).reason, "duplicate");
  // The reserve is used up, then refills at the per-second rate.
  assert.deepEqual(boss.report(report(PID, "run-0001", 2, 1e6)), { accepted: WORLD_BOSS_RESERVE - 300, pooled: WORLD_BOSS_RESERVE - 300, reason: "capped" });
  at += 5000;
  assert.equal(boss.report(report(PID, "run-0001", 3, 1e6)).accepted, 5 * WORLD_BOSS_MAX_POINTS_PER_SEC);
  boss.report(report(OTHER, "run-0002", 1, 200, "第二"));
  const view = boss.view(KEY);
  const mine = WORLD_BOSS_RESERVE + 5 * WORLD_BOSS_MAX_POINTS_PER_SEC;
  assert.equal(view.event.left, 50000 - mine - 200);
  assert.deepEqual(view.me, { points: mine, pooled: mine, rank: 1 });
  assert.deepEqual(view.event.top.map(row => row.name), ["測試", "第二"]);
  assert.equal(view.event.players, 2);
  assert.equal(view.event.phase, worldBossPhase(view.event.share));
});

test("extra tabs add no speed: a newer run takes over and the older one stops counting", () => {
  let at = NOON + 6e4;
  const boss = createWorldBoss({ now: () => at, firstPool: 50000 });
  assert.equal(boss.report(report(PID, "tab-one-01", 1, 400)).accepted, 400);
  // The second tab shares the same bucket and becomes the counting run.
  assert.deepEqual(boss.report(report(PID, "tab-two-02", 1, 1e6)), { accepted: WORLD_BOSS_RESERVE - 400, pooled: WORLD_BOSS_RESERVE - 400, reason: "capped" });
  at += 2000;
  assert.deepEqual(boss.report(report(PID, "tab-one-01", 2, 100)), { accepted: 0, pooled: 0, reason: "replaced" });
  assert.equal(boss.report(report(PID, "tab-two-02", 2, 100)).accepted, 100);
  assert.equal(boss.view(KEY).me.points, WORLD_BOSS_RESERVE + 100);
});

test("beyond a tenth of the pool a player's points rank in full but take a quarter off the pool", () => {
  assert.equal(worldBossPoolTake(100, 0, 1000, 1000), 100);
  assert.equal(worldBossPoolTake(100, 50, 1000, 1000), 50 + 50 * WORLD_BOSS_OVERFLOW_RATE);
  assert.equal(worldBossPoolTake(100, 200, 1000, 1000), 100 * WORLD_BOSS_OVERFLOW_RATE);
  assert.equal(worldBossPoolTake(100, 0, 1000, 30), 30);
  let at = NOON + 6e4;
  const boss = createWorldBoss({ now: () => at, firstPool: 5000 });
  const result = boss.report(report(PID, "run-0001", 1, 800));
  const ceiling = 5000 * WORLD_BOSS_PLAYER_SHARE;
  assert.deepEqual(result, { accepted: 800, pooled: ceiling + (800 - ceiling) * WORLD_BOSS_OVERFLOW_RATE, reason: "ceiling" });
  assert.deepEqual(boss.view(KEY).me, { points: 800, pooled: 575, rank: 1 });
  assert.equal(boss.view().event.left, 5000 - 575);
});

test("emptying the pool defeats the queen for everyone and records the last hit", () => {
  let at = NOON + 6e4;
  const logs = [];
  const boss = createWorldBoss({ now: () => at, firstPool: 1000, random: () => .09, log: line => logs.push(line) });
  boss.report(report(PID, "run-0001", 1, 100));
  for (let i = 0; i < 20 && !boss.view().event.result; i++) {
    at += 10000;
    boss.report(report(`player-${String(i).padStart(14, "0")}`, `run-last-${i}`, 1, 100, "最後"));
  }
  const view = boss.view();
  assert.equal(view.active, false);
  assert.equal(view.event.result, "defeated");
  assert.deepEqual(view.event.lastHit, { name: "最後", job: "knight", reward: 4146 });
  assert.equal(boss.report(report(PID, "run-0001", 2, 10)).reason, "closed");
  // Beaten quickly: the next queen is tougher, and never below the floor.
  assert.equal(boss.pool, WORLD_BOSS_MIN_POOL);
  assert.ok(logs.some(line => line.includes("defeated")));
});

test("an event that runs out of time ends with the queen escaping, and the next one opens fresh", () => {
  let at = NOON + 6e4;
  const boss = createWorldBoss({ now: () => at, firstPool: 100000 });
  boss.report(report(PID, "run-0001", 1, 500));
  at = NOON + 18e5 + 1000;
  const view = boss.view(KEY);
  assert.equal(view.active, false);
  assert.equal(view.event.result, "escaped");
  assert.deepEqual(view.me, { points: 500, pooled: 500, rank: 1 });
  assert.equal(boss.pool, 80000);
  at = NOON + 36e5 + 1000;
  const next = boss.view(KEY);
  assert.equal(next.active, true);
  assert.equal(next.event.max, 80000);
  assert.deepEqual(next.me, { points: 0, pooled: 0, rank: null });
});

test("an anonymous player linked to an account keeps their points, and the old id counts for the account", () => {
  let at = NOON + 6e4;
  const boss = createWorldBoss({ now: () => at, firstPool: 50000 });
  boss.report(report(PID, "run-0001", 1, 300));
  boss.report({ ...report(PID, "run-0009", 1, 200), key: "account:42" });
  assert.equal(boss.link(KEY, "account:42"), true);
  assert.deepEqual(boss.view("account:42").me, { points: 500, pooled: 500, rank: 1 });
  assert.equal(boss.view().event.players, 1);
  at += 5000;
  assert.equal(boss.report(report(PID, "run-0010", 1, 100)).accepted, 100);
  assert.equal(boss.view(KEY).me.points, 600);
  assert.equal(boss.link("account:42", "account:42"), false);
});

test("the snapshot restores the event, pool, players and links after a restart", () => {
  const folder = mkdtempSync(join(tmpdir(), "world-boss-")), file = join(folder, "state.json");
  try {
    let at = NOON + 6e4;
    const first = createWorldBoss({ now: () => at, firstPool: 50000, file });
    first.report(report(PID, "run-0001", 1, 400));
    first.link("anon:someone-else-00000", "account:7");
    first.save();
    const saved = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(saved.v, 3);
    assert.equal(saved.event.left, 49600);
    at += 5000;
    const second = createWorldBoss({ now: () => at, firstPool: 50000, file });
    assert.equal(second.view(KEY).event.left, 49600);
    assert.deepEqual(second.view(KEY).me, { points: 400, pooled: 400, rank: 1 });
    // The same report number from before the restart still counts once.
    assert.equal(second.report(report(PID, "run-0001", 1, 400)).accepted, 0);
    second.report({ ...report("someone-else-00000", "run-0002", 1, 50) });
    assert.equal(second.view("account:7").me.points, 50);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test("a pool saved on the old scale is multiplied once when the service loads it", () => {
  const folder = mkdtempSync(join(tmpdir(), "world-boss-scale-")), file = join(folder, "state.json");
  try {
    writeFileSync(file, JSON.stringify({ v: 2, pool: 1250, aliases: [], event: null }));
    const at = NOON + 6e4, first = createWorldBoss({ now: () => at, file });
    assert.equal(first.pool, 1250 * WORLD_BOSS_POOL_SCALE);
    assert.equal(first.view().event.max, 62500);
    first.save();
    assert.equal(JSON.parse(readFileSync(file, "utf8")).v, 3);
    // Loaded again: no second multiplication.
    assert.equal(createWorldBoss({ now: () => at, file }).view().event.max, 62500);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test("shutdown drains an in-flight world boss report before saving its final snapshot", async () => {
  const folder=mkdtempSync(join(tmpdir(),"world-boss-drain-")),file=join(folder,"world-boss.json");
  const options={now:()=>NOON+60000,firstPool:3000,file};
  let entered,release,closing;
  const pending=new Promise(r=>entered=r),gate=new Promise(r=>release=r);
  const app=createPartyServer({worldBoss:createWorldBoss(options),worldBossIdentity:async()=>{entered();await gate;return KEY;}}),base=await app.listen();
  try {
    const response=fetch(`${base}/world-boss`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(ask(PID,"shutdown-run-0001",1,123)),signal:AbortSignal.timeout(5000)}).then(r=>r.json());
    await pending;closing=app.close();release();await response;await closing;
    assert.equal(createWorldBoss(options).view(KEY).me.points,123);
  } finally {release();await (closing??app.close());rmSync(folder,{recursive:true,force:true});}
});

test("the battle service answers world boss status and reports over HTTP", async () => {
  let at = NOON + 6e4;
  const app = createPartyServer({ worldBoss: createWorldBoss({ now: () => at, firstPool: 3000 }), now: () => at });
  const base = await app.listen();
  try {
    const health = await (await fetch(`${base}/health`)).json();
    assert.equal(health.worldBoss, true);
    const publicView = await (await fetch(`${base}/world-boss`)).json();
    assert.equal(publicView.event.left, 3000);
    assert.equal(publicView.me, null);
    const post = body => fetch(`${base}/world-boss`, { method: "POST", headers: { "content-type": "application/json", origin: "http://127.0.0.1:8765" }, body: JSON.stringify(body) });
    const answer = await post(ask(PID, "run-0001", 1, 250));
    assert.equal(answer.status, 200);
    assert.equal(answer.headers.get("access-control-allow-origin"), "http://127.0.0.1:8765");
    const view = await answer.json();
    assert.deepEqual(view.report, { accepted: 250, pooled: 250, reason: "ok" });
    assert.deepEqual(view.me, { points: 250, pooled: 250, rank: 1 });
    assert.equal((await post({ kind: "anon", id: "bad" })).status, 400);
    // Account ids are a valid format but need a login this service does not have yet.
    assert.equal((await post({ kind: "account", id: PID, name: "測試" })).status, 401);
    const blocked = await fetch(`${base}/world-boss`, { method: "POST", headers: { origin: "https://evil.example" }, body: "{}" });
    assert.equal(blocked.status, 403);
  } finally { await app.close(); }
  // Without a world boss the route is missing, and health says so.
  const plain = createPartyServer();
  const plainBase = await plain.listen();
  try {
    assert.equal((await fetch(`${plainBase}/world-boss`)).status, 404);
    assert.equal((await (await fetch(`${plainBase}/health`)).json()).worldBoss, false);
  } finally { await plain.close(); }
});

test("a browser run batches points and resends an unanswered report with the same number", async () => {
  let at = NOON + 6e4, fail = true;
  const boss = createWorldBoss({ now: () => at, firstPool: 5000 });
  const sent = [];
  const fetchImpl = async (url, { body }) => {
    const value = JSON.parse(body);
    sent.push(value);
    if (fail) throw new Error("offline");
    const asked = validWorldBossRequest(value), key = `${asked.kind}:${asked.id}`;
    const run = asked.run ? boss.report({ ...asked, key }) : null;
    return { ok: true, status: 200, json: async () => ({ ...boss.view(key), ...run ? { report: run } : {} }) };
  };
  const random = { getRandomValues: array => array.fill(7) };
  const run = createWorldBossRun({ endpoint: "http://127.0.0.1/world-boss", pid: PID, name: "測試", job: "knight", view: boss.view(KEY), fetchImpl, random });
  assert.equal(run.open(), true);
  run.add(100); run.add(50);
  await run.flush();
  assert.equal(run.failures, 1);
  fail = false;
  run.add(25);
  await run.flush();
  // The failed batch went again as report 1; the later points wait for report 2.
  assert.deepEqual(sent.map(body => [body.seq, body.points]), [[1, 150], [1, 150]]);
  await run.flush();
  assert.deepEqual(sent.at(-1).seq, 2);
  assert.equal(run.state.me.points, 175);
  assert.equal(run.earned, 175);
  assert.equal(run.share(), (5000 - 175) / 5000);
  // Another tab of the same player takes over; this run learns it no longer counts.
  boss.report(report(PID, "other-tab-01", 1, 10));
  run.add(5); await run.flush();
  assert.equal(run.replaced, true);
  // A practice entry disarms; a world entry is claimed by the next battle only once.
  armWorldBossRun(run); disarmWorldBossRun();
  assert.equal(claimWorldBossRun({}), null);
  armWorldBossRun(run);
  const game = {};
  assert.equal(claimWorldBossRun(game), run);
  assert.equal(run.game, game);
  assert.equal(claimWorldBossRun({}), null);
});

test("the player id is kept per browser profile and the panel escapes names", () => {
  const store = new Map(), storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  const random = { getRandomValues: array => array.fill(9) };
  const pid = worldBossPlayerId(storage, random);
  assert.match(pid, /^[A-Za-z0-9_-]{16,40}$/);
  assert.equal(worldBossPlayerId(storage, { getRandomValues: () => { throw Error("not again"); } }), pid);
  const text = (es, en, zh) => zh, escape = value => value.replace(/</g, "&lt;");
  const boss = createWorldBoss({ now: () => NOON + 6e4, firstPool: 5000 });
  boss.report(report(PID, "run-0001", 1, 100, "<b>"));
  const html = worldBossPanelHtml(boss.view(KEY), { text, escape, now: NOON + 6e4 });
  assert.match(html, /蟻后出現中/);
  assert.match(html, /&lt;b>/);
  assert.doesNotMatch(html, /<b><b>/);
  assert.match(worldBossPanelHtml(null, { text, escape }), /無法連線/);
});

test("a world run lasts ten minutes from the queen's arrival, and reports may say how often she burrowed", () => {
  assert.equal(WORLD_BOSS_RUN_SECS, 600);
  assert.equal(WORLD_BOSS_PACE, 2);
  assert.equal(validWorldBossRequest(ask(PID, "run-0001", 1, 5)).burrows, 0);
  assert.equal(validWorldBossRequest({ ...ask(PID, "run-0001", 1, 1400), burrows: 1 }).burrows, 1);
  assert.equal(validWorldBossRequest({ ...ask(PID, "run-0001", 1, 1400), burrows: 4 }), null);
  assert.equal(validWorldBossRequest({ ...ask(PID, "run-0001", 1, 1400), burrows: 1.5 }), null);
});

test("the event feed tells everyone who joined, who made her burrow, the phases, the last stretch and the last hit", () => {
  let at = NOON + 6e4;
  const boss = createWorldBoss({ now: () => at, firstPool: 3000 });
  boss.report(report(PID, "run-0001", 1, 100, "甲"));
  // A burrow needs at least the burrow bonus in accepted points.
  boss.report({ ...report(OTHER, "run-0002", 1, 50, "乙"), burrows: 2 });
  at += 10000;
  boss.report({ ...report(OTHER, "run-0002", 2, 1200, "乙"), burrows: 1 });
  const types = view => view.event.feed.map(entry => entry.type);
  // 3000 → 2700 (乙's own 300 counts in full, the rest at a quarter): still phase one.
  assert.deepEqual(types(boss.view()), ["join", "join", "burrow"]);
  const burrow = boss.view(KEY).event.feed.at(-1);
  assert.deepEqual({ name: burrow.name, count: burrow.count, mine: burrow.mine }, { name: "乙", count: 1, mine: false });
  assert.equal(boss.view(`anon:${OTHER}`).event.feed.at(-1).mine, true);
  // Keys never leave the service; the public view has no "mine" at all.
  assert.ok(boss.view().event.feed.every(entry => !("key" in entry) && !("mine" in entry)));
  for (let i = 0; !boss.view().event.result && i < 40; i++) {
    at += 10000;
    boss.report(report(`player-${String(i).padStart(14, "0")}`, `run-many-${i}`, 1, 300, `玩家${i}`));
  }
  const feed = boss.view().event.feed;
  assert.equal(feed.filter(entry => entry.type === "phase").map(entry => entry.phase).join(), "2,3");
  assert.equal(feed.filter(entry => entry.type === "low").length, 1);
  assert.equal(feed.at(-1).type, "defeated");
  assert.equal(feed.at(-1).name, boss.view().event.lastHit.name);
  assert.ok(feed.length <= WORLD_BOSS_FEED_SHOWN);
  assert.ok(feed.every((entry, index) => index === 0 || entry.id > feed[index - 1].id));
});

test("an event that runs out says so in the feed, the feed stays short and survives a restart", () => {
  const folder = mkdtempSync(join(tmpdir(), "world-boss-feed-")), file = join(folder, "state.json");
  try {
    let at = NOON + 6e4;
    const boss = createWorldBoss({ now: () => at, firstPool: 1e6, file });
    for (let i = 0; i < WORLD_BOSS_FEED_KEEP + 10; i++) boss.report(report(`player-${String(i).padStart(14, "0")}`, `run-feed-${i}`, 1, 1, `玩家${i}`));
    boss.save();
    assert.equal(JSON.parse(readFileSync(file, "utf8")).event.feed.length, WORLD_BOSS_FEED_KEEP);
    at += 1000;
    const again = createWorldBoss({ now: () => at, firstPool: 1e6, file });
    assert.equal(again.view().event.feed.at(-1).name, `玩家${WORLD_BOSS_FEED_KEEP + 9}`);
    at = NOON + 18e5 + 1000;
    assert.equal(again.view().event.feed.at(-1).type, "escaped");
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test("the battle shows only feed entries that are new and not the player's own", () => {
  const text = (es, en, zh) => zh, read = worldBossFeedReader();
  const state = feed => ({ event: { feed } });
  assert.deepEqual(read(state([{ id: 1, type: "join", name: "舊" }])), []);
  const fresh = read(state([{ id: 1, type: "join", name: "舊" }, { id: 2, type: "burrow", name: "乙", count: 1 },
    { id: 3, type: "burrow", name: "我", mine: true }, { id: 4, type: "phase", phase: 3 }]));
  assert.deepEqual(fresh.map(entry => entry.id), [2, 4]);
  assert.deepEqual(read(state([{ id: 4, type: "phase", phase: 3 }])), []);
  assert.equal(worldBossFeedText(fresh[0], text), "乙 讓蟻后鑽回地底");
  assert.equal(worldBossFeedText({ type: "burrow", name: "乙", count: 2 }, text), "乙 讓蟻后鑽回地底 ×2");
  assert.equal(worldBossFeedText(fresh[1], text), "全服蟻后進入狂怒！");
  assert.equal(worldBossFeedText({ type: "phase", phase: 2 }, text), "全服蟻后進入產卵期！");
  assert.equal(worldBossFeedText({ type: "low" }, text), "全服蟻后只剩 10%！");
  const own = { id: 5, type: "defeated", mine: true, name: "丙", reward: 4146 };
  assert.deepEqual(read(state([own])), [own]);
  assert.equal(worldBossFeedText(own, text), "全服已擊敗蟻后！ 最後一擊: 丙，獲得[蟻后卡片]");
  assert.equal(worldBossFeedText({ type: "someday" }, text), null);
});

test("a run sends its burrows with its points, settles its last report and shows its result", async () => {
  let at = NOON + 6e4;
  const boss = createWorldBoss({ now: () => at, firstPool: 50000 });
  boss.report(report(OTHER, "run-0002", 1, 900, "乙"));
  const sent = [];
  let release;
  const fetchImpl = async (url, { body }) => {
    const value = JSON.parse(body);
    sent.push(value);
    if (value.seq === 1) await new Promise(resolve => { release = resolve; });
    const asked = validWorldBossRequest(value), key = `${asked.kind}:${asked.id}`;
    const result = asked.run ? boss.report({ ...asked, key }) : null;
    return { ok: true, status: 200, json: async () => ({ ...boss.view(key), ...result ? { report: result } : {} }) };
  };
  const random = { getRandomValues: array => array.fill(3) };
  const run = createWorldBossRun({ endpoint: "http://127.0.0.1/world-boss", pid: PID, name: "測試", job: "knight", view: boss.view(KEY), fetchImpl, random });
  run.add(600); run.add(200); run.burrow();
  const first = run.flush();
  // A report is in flight: flushing again waits for it instead of sending another.
  assert.equal(run.flush(), first);
  run.add(150);
  const settled = run.settle();
  await new Promise(resolve => setImmediate(resolve));
  release();
  await settled;
  assert.deepEqual(sent.map(body => [body.seq, body.points, body.burrows]), [[1, 800, 1], [2, 150, undefined]]);
  assert.equal(run.state.me.points, 950);
  assert.equal(boss.view().event.feed.filter(entry => entry.type === "burrow").length, 1);
  run.ended = "time";
  const text = (es, en, zh) => zh;
  const html = worldBossResultHtml(run, text);
  assert.match(html, /本場時間到/);
  assert.match(html, /本場討伐點<\/span><b>950/);
  assert.match(html, /累積討伐點<\/span><b>950/);
  assert.match(html, /目前名次<\/span><b>#1 \/ 2/);
  run.ended = "escaped";
  assert.match(worldBossResultHtml(run, text), /討伐時間結束/);
});

test("a run belongs to its event: once a newer one opens, it counts as escaped and sends nothing more", async () => {
  let at = NOON + 6e4;
  const boss = createWorldBoss({ now: () => at, times: "always", minutes: 60, firstPool: 50000 });
  const sent = [];
  const fetchImpl = async (url, { body }) => {
    const value = JSON.parse(body);
    sent.push(value);
    const asked = validWorldBossRequest(value), key = `${asked.kind}:${asked.id}`;
    const result = asked.run ? boss.report({ ...asked, key }) : null;
    return { ok: true, status: 200, json: async () => ({ ...boss.view(key), ...result ? { report: result } : {} }) };
  };
  const run = createWorldBossRun({ endpoint: "http://127.0.0.1/world-boss", pid: PID, name: "測試", job: "knight", view: boss.view(KEY), fetchImpl,
    random: { getRandomValues: array => array.fill(5) } });
  assert.equal(run.over(), null);
  at += 36e5;
  await run.flush();
  assert.notEqual(run.state.event.id, run.eventId);
  assert.equal(run.over(), "escaped");
  assert.equal(run.open(), false);
  run.add(300);
  await run.flush();
  assert.ok(sent.every(body => body.run === undefined));
  assert.equal(boss.view(KEY).me.points, 0);
});

test("a party may hunt the world boss: its trip is always world: 1 at the standard difficulty, and practice stays solo", async () => {
  const { validatePartyTrip, PARTY_WORLD_BOSS_STAGE, PARTY_STAGES } = await import("../ro-survivors-frontend-2026-12-02/standalone-party-protocol.js");
  assert.equal(PARTY_WORLD_BOSS_STAGE, "ant_nest");
  // Not an expedition stage: the map picker and quick party never offer it.
  assert.equal(PARTY_STAGES.includes("ant_nest"), false);
  assert.deepEqual(validatePartyTrip({ stage: "ant_nest", diff: { world: 1, bank: 1 } }),
    { stage: "ant_nest", diff: { count: 1, damage: 1, hp: 1, speed: 1, events: 1, pace: 2, world: 1, bank: 1 } });
  // Requests for normal or faster play cannot change the shared hunt speed.
  for (const pace of [1, 2, 3])
    assert.equal(validatePartyTrip({stage:"ant_nest", diff:{world:1, pace}}).diff.pace, 2);
  assert.deepEqual(validatePartyTrip({ stage: "ant_nest", diff: { world: 1, count: 3, hp: 2, pace: 3, easy: 1, bossUp: 1 } }).diff,
    { count: 1, damage: 1, hp: 1, speed: 1, events: 1, pace: 2, world: 1 });
  assert.equal(validatePartyTrip({ stage: "ant_nest", diff: { count: 1, damage: 1, hp: 1, speed: 1, events: 1 } }), null);
  assert.equal(validatePartyTrip({ stage: "ant_nest", diff: { world: 1, bank: 2 } }), null);
  assert.equal(validatePartyTrip({ stage: "ant_nest" }), null);
  // Other stages ignore the flag.
  assert.equal(validatePartyTrip({ stage: "labyrinth", diff: { count: 1, damage: 1, hp: 1, speed: 1, events: 1, world: 1 } }).diff.world, undefined);
});

test("the service announces the coming event fifteen minutes ahead, its opening, and the feed entries the south gate shows", () => {
  let at = NOON - 20 * 6e4;
  const boss = createWorldBoss({ now: () => at, firstPool: 3000 });
  const heard = [];
  const stop = boss.subscribe((type, data) => heard.push(type === "feed" ? data.type : type));
  boss.tick();
  assert.deepEqual(heard, []);
  at = NOON - 15 * 6e4; boss.tick(); boss.tick();
  assert.deepEqual(heard, ["soon"]);
  at = NOON + 1000; boss.tick();
  assert.deepEqual(heard, ["soon", "open"]);
  // Joins and burrows stay in the feed; phases, the last tenth and the end are announced.
  for (let i = 0; i < 12 && !boss.view().event.result; i++)
    boss.report({ key: `anon:player-${String(i).padStart(14, "0")}`, name: `P${i}`, job: "knight", run: `run-ann-${i}`, seq: 1, points: 1000, burrows: 1 });
  assert.deepEqual(heard.slice(2), ["phase", "phase", "low", "defeated"]);
  stop();
  boss.tick(NOON + 2 * 36e5);
  assert.equal(heard.length, 6);
});

test("back-to-back events announce the next one only once the current one is over", () => {
  let at = NOON + 46 * 6e4;
  const boss = createWorldBoss({ times: "always", minutes: 60, now: () => at, firstPool: 3000 });
  const heard = [];
  boss.subscribe((type, data) => heard.push(type === "feed" ? data.type : type));
  boss.tick();
  // Still being fought 14 minutes before the next one: no "soon" yet.
  assert.deepEqual(heard, ["open"]);
  for (let i = 0; i < 12 && !boss.view().event.result; i++)
    boss.report({ key: `anon:player-${String(i).padStart(14, "0")}`, name: `P${i}`, job: "knight", run: `run-b2b-${i}`, seq: 1, points: 1000 });
  at += 6e4; boss.tick();
  assert.equal(heard.at(-1), "soon");
});

test("the battle service streams the world boss state and its notices to the south gate", async () => {
  const boss = createWorldBoss({ times: "always", minutes: 60, firstPool: 3000 });
  const app = createPartyServer({ worldBoss: boss });
  const base = await app.listen();
  try {
    const response = await fetch(`${base}/world-boss/stream`, { headers: { origin: "http://127.0.0.1:8765" } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "text/event-stream");
    assert.equal(response.headers.get("access-control-allow-origin"), "http://127.0.0.1:8765");
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let text = "", pending = null;
    const until = async (pattern, ms = 3000) => {
      const end = Date.now() + ms;
      while (!pattern.test(text) && Date.now() < end) {
        pending ??= reader.read();
        const result = await Promise.race([pending, new Promise(resolve => setTimeout(() => resolve(null), end - Date.now()))]);
        if (!result) break;
        pending = null;
        if (result.done) break;
        text += decoder.decode(result.value);
      }
      return pattern.test(text);
    };
    assert.ok(await until(/event: state\ndata: \{[^\n]*"active":true/), text);
    // The stream's state is small: no ranking and no feed.
    assert.doesNotMatch(text, /"top"|"feed"/);
    for (let i = 0; i < 6; i++) boss.report({ key: `anon:stream-${String(i).padStart(14, "0")}`, name: `S${i}`, job: "knight", run: `run-str-${i}`, seq: 1, points: 1000 });
    assert.ok(await until(/"type":"low"/), text);
    assert.match(text, /event: notice\ndata: \{"type":"phase"[^\n]*"phase":2/);
    assert.doesNotMatch(text, /"type":"join"/);
    boss.report(report(PID, "stream-final", 1, 1000));
    assert.ok(await until(/"type":"defeated"[^\n]*"reward":/), text);
    assert.ok(text.includes('"reward":' + boss.view().event.lastHit.reward));
    assert.doesNotMatch(text, /winningReport|stream-final|anon:/);
    await reader.cancel();
    assert.equal((await fetch(`${base}/world-boss/stream`, { method: "POST" })).status, 404);
    assert.equal((await fetch(`${base}/world-boss/stream`, { headers: { origin: "https://evil.example" } })).status, 403);
  } finally { await app.close(); }
  const plain = createPartyServer(), plainBase = await plain.listen();
  try { assert.equal((await fetch(`${plainBase}/world-boss/stream`)).status, 404); } finally { await plain.close(); }
});

test("the south gate ticker and chat lines read the stream", async () => {
  const { worldBossTickerText, worldBossNoticeText } = await import("../ro-survivors-frontend-2026-12-02/standalone-world-boss.js");
  const zh = (es, en, text) => text, at = NOON + 18 * 6e4;
  const open = { now: at, active: true, next: NOON + 36e5, event: { id: "e", endsAt: NOON + 36e5, max: 1000, left: 650, result: null } };
  assert.equal(worldBossTickerText(open, at, zh), "世界王蟻后出現中！ 65% · 42:00 · 到特殊副本參加");
  assert.match(worldBossTickerText({ ...open, active: false, event: { ...open.event, result: "defeated", left: 0, endedAt: at, lastHit: { name: "甲" } } }, at + 6e4, zh), /全服已擊敗蟻后！ 最後一擊: 甲/);
  // Fifteen minutes after it ended, and outside the last fifteen minutes before the next one, it is quiet.
  assert.equal(worldBossTickerText({ ...open, active: false, event: { ...open.event, result: "escaped", endedAt: at } }, at + 16 * 6e4, zh), null);
  assert.equal(worldBossTickerText({ now: at, active: false, next: at + 16 * 6e4, event: null }, at, zh), null);
  // Both at once: how it ended, then the coming one.
  assert.match(worldBossTickerText({ now: at, active: false, next: at + 20 * 6e4, event: { ...open.event, result: "defeated", left: 0, endedAt: at, lastHit: { name: "甲" } } }, at + 6 * 6e4, zh),
    /^全服已擊敗蟻后！ 最後一擊: 甲 · 世界王蟻后將於 .+ 出現 · 剩 14:00$/);
  assert.match(worldBossTickerText({ now: at, active: false, next: at + 9 * 6e4, event: null }, at, zh), /^世界王蟻后將於 .+ 出現 · 剩 9:00$/);
  assert.match(worldBossNoticeText({ type: "soon", startsAt: NOON }, zh), /^世界王蟻后將於 .+ 出現，到特殊副本參加討伐！$/);
  assert.equal(worldBossNoticeText({ type: "open" }, zh), "世界王蟻后出現了！到特殊副本參加討伐！");
  assert.equal(worldBossNoticeText({ type: "phase", phase: 3 }, zh), "全服蟻后進入狂怒！");
  for (const [reward, item] of [[4146,"蟻后卡片"], [2234,"后冠"], [2235,"王冠"], [2615,"防禦戒指"]]) {
    const lastHit = { name: "小明", reward }, expected = `全服已擊敗蟻后！ 最後一擊: 小明，獲得[${item}]`;
    assert.equal(worldBossNoticeText({ type: "defeated", ...lastHit }, zh), expected);
    assert.equal(worldBossTickerText({ event: { result: "defeated", endedAt: at, lastHit } }, at, zh), expected);
  }
  assert.equal(worldBossNoticeText({ type: "defeated", name: "甲" }, zh), "全服已擊敗蟻后！ 最後一擊: 甲");
});

test("the last hit has one card slot and three equal gear slots in ten", () => {
  const samples = Array.from({ length: 100 }, (_, i) => worldBossLastHitItem(() => i / 100));
  assert.deepEqual([4146,2234,2235,2615].map(id => samples.filter(v => v === id).length), [10,30,30,30]);
});

test("only the winning batch can recover the same reward after a lost response and restart", async () => {
  const folder = mkdtempSync(join(tmpdir(), "world-boss-last-")), file = join(folder, "state.json");
  try {
    let draws = 0, lost = true;
    const opts = { now: () => NOON + 60000, firstPool: 100, file, random: () => { draws++; return .6; } };
    let boss = createWorldBoss(opts);
    const view = boss.view(KEY), eventId = view.event.id;
    const notices = [];
    boss.subscribe((type, data) => { if (data.type === "defeated") notices.push(data); });
    const fetchImpl = async (_, {body}) => {
      const request = validWorldBossRequest(JSON.parse(body));
      const result = request.run ? boss.report({ ...request, key: KEY }) : null;
      if (lost) {
        lost = false;
        boss = createWorldBoss(opts);
        throw Error("lost the winning reply");
      }
      return { ok:true, json:async () => ({...boss.view(KEY),report:result}) };
    };
    const run = createWorldBossRun({endpoint:"local",pid:PID,name:"小明",job:"knight",view,fetchImpl});
    run.add(500);
    await run.flush();
    assert.equal(run.failures, 1);
    assert.equal(boss.view().event.lastHit.reward, 2235);
    assert.equal(notices.length, 1);
    assert.equal(notices[0].reward, 2235);
    assert.doesNotMatch(JSON.stringify([notices,boss.view()]), /winningReport|player-aaaaaaaaaaaa|anon:|lastHitReward/);
    for (const [pid, runId, seq] of [[OTHER,run.id,1],[PID,"other-run",1],[PID,run.id,2]]) {
      const other = boss.report(report(pid,runId,seq,500,"小明"));
      assert.equal(other.lastHitReward, undefined);
    }
    const settled = run.settle();
    assert.equal(run.settle(), settled);
    await settled;
    await run.flush();
    assert.equal(draws, 1);
    assert.equal(run.eventId,eventId);
    assert.equal(run.lastHitReward,2235);
    assert.match(worldBossResultHtml(run, (es,en,zh)=>zh), /最後一擊獎勵.*王冠/);
  } finally { rmSync(folder, { recursive:true, force:true }); }
});

test("stale hunt points cannot win a later event", () => {
  const boss = createWorldBoss({times:"always",firstPool:100,random:()=>assert.fail("unexpected draw")});
  const eventId = boss.view(null,NOON).event.id;
  assert.equal(boss.report({...report(PID,"run-stale",1,500),eventId},NOON+36e5).reason,"closed");
  assert.equal(boss.view(null,NOON+36e5).event.players,0);
});

test("settlement drains a failed in-flight batch before sending any remaining damage", async () => {
  const boss = createWorldBoss({now:()=>NOON+60000,firstPool:100,random:()=>0});
  const sent = [];
  const run = createWorldBossRun({ endpoint:"local",pid:PID,name:"甲",job:"knight",view:boss.view(KEY),
    fetchImpl:async (_, {body})=>{
      const request=validWorldBossRequest(JSON.parse(body));
      sent.push(request.seq);
      if(sent.length===1)throw Error("offline");
      const result=boss.report({...request,key:KEY});
      return {ok:true,json:async()=>({...boss.view(KEY),report:result})};
    }});
  run.add(10);
  run.flush();
  run.add(500);
  await run.settle();
  assert.deepEqual(sent,[1,1,2]);
  assert.equal(run.lastHitReward,4146);
  assert.equal(run.over(),"defeated");
  assert.equal(run.finished,true);
  await run.settle();
  assert.deepEqual(sent,[1,1,2]);
});
