// Scripted Dev Mode combat checks for the Knight rework and the Swordsman changes it
// depends on. Runs the real native game in an isolated session with a fixed step.
//   node dev-launcher/knight-smoke.mjs [filter]
import assert from "node:assert/strict";
import { launchKnightSession } from "./knight-harness.mjs";

const filter = process.argv[2];
const results = [];
const { session, page, errors } = await launchKnightSession();

async function check(name, scenario, verify) {
  if (filter && !name.includes(filter)) return;
  let data;
  try {
    data = await page.evaluate(scenario);
    verify(data);
    results.push([name, "ok"]);
  } catch (error) {
    const detail = process.env.KNIGHT_SMOKE_DEBUG && data ? `\n      ${JSON.stringify(data).slice(0, 1800)}` : "";
    results.push([name, `FAILED: ${error.message.split("\n").slice(0, 6).join(" | ")}${detail}`]);
  }
}
const near = (actual, expected, tolerance, label) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} not within ${tolerance} of ${expected}`);

try {
  // ---------------------------------------------------------------- Swordsman
  await check("berserk: no attack speed, physical damage only", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity(); t.grant(["auto_berserk"]); t.hold();
    const basic = t.skill("atk_sword"), berserk = t.skill("auto_berserk");
    const before = basic.finalCooldown(g);
    berserk.timer = 0; t.step(2);
    const active = g.buffValue("autoBerserk") > 0;
    const after = basic.finalCooldown(g);
    g.clearBuff("autoBerserk");
    return { before, after, active };
  }, data => {
    assert.equal(data.active, true);
    assert.equal(data.after, data.before);
  });

  await check("bash: single target, momentum, no self-feeding", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup({ talents: { "swordsman.1.bash_mastery": 1 } }); t.deity(); t.grant(["bash"]); t.hold();
    g.stats.critChance = 0;
    await t.spawn("A", "poring", 0, 50);
    await t.spawn("B", "poring", 0, 80);
    const bash = t.skill("bash"), basic = t.skill("atk_sword");
    const place = () => { t.pin("A", 0, 50); t.pin("B", 0, 80); };
    const cast = () => { place(); t.hits.length = 0; bash.fire(g); return t.hitsOf({ src: "bash" }); };
    const swing = count => { for (let i = 0; i < count; i++) { place(); basic.fire(g); t.step(1); } };
    const baseline = cast();
    // Eight separate basic attacks: one stack each, however many enemies each one hits.
    swing(8);
    const stacked = cast();
    const repeat = cast();
    swing(20);
    const extra = cast();
    return {
      ext: g.stats.ext.bashMomentum, baseline, stacked, repeat, extra
    };
  }, data => {
    assert.equal(data.ext, 1);
    assert.equal(data.baseline.length, 1, "Bash hits one target");
    assert.equal(data.baseline[0].part, null);
    const base = data.baseline[0].dealt, ratio = data.stacked[0].dealt / base;
    assert.ok(ratio > 1.8 && ratio < 2.7, `8 stacks should be about 2.2x, got ${ratio}`);
    assert.ok(data.repeat[0].dealt / base < 1.3, "Momentum is consumed and Bash does not charge itself");
    assert.ok(data.extra[0].dealt / base < 2.7, "Momentum is capped");
  });

  await check("bash deity: vertical launch, landing, splash, boss and lethal hit", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity({ bash: 1 }); t.grant(["bash"]); t.hold();
    const bash = t.skill("bash");
    await t.spawn("A", "poring", 0, 50);
    await t.spawn("B", "poring", 40, 50);
    bash.fire(g, { kind: "enemy", e: t.enemy("A"), all: [t.enemy("A")], only: true });
    const launched = t.info("A");
    t.step(12);
    const midair = { a: t.info("A"), landed: t.hitsOf({ part: "Crashing Blow" }).length };
    t.step(30);
    const normal = {
      a: t.info("A"), main: t.hitsOf({ part: "Crashing Blow" }),
      splash: t.hitsOf({ part: "Crashing Blow Splash" }), direct: t.hitsOf({ src: "bash", part: null })
    };

    t.clear();
    await t.spawn("K", "eclipse", 0, 60, { boss: true });
    await t.spawn("N", "poring", 40, 60);
    bash.fire(g, { kind: "enemy", e: t.enemy("K"), all: [t.enemy("K")], only: true });
    const bossStunned = t.info("K").stunned;
    t.step(40);
    const boss = {
      stunned: bossStunned, isBoss: !!t.enemy("K").def.boss,
      main: t.hitsOf({ part: "Crashing Blow", enemy: "K" }).length,
      splash: t.hitsOf({ part: "Crashing Blow Splash", enemy: "N" }).length
    };

    t.clear();
    const doomed = await t.spawn("D", "poring", 0, 50, { hp: 1 });
    await t.spawn("S", "poring", 40, 50);
    bash.fire(g, { kind: "enemy", e: doomed, all: [doomed], only: true });
    t.step(40);
    const lethal = {
      dead: doomed.dead || doomed.removed, hp: doomed.hp,
      onCorpse: t.hits.filter(hit => hit.enemy === "D").length,
      splash: t.hitsOf({ part: "Crashing Blow Splash", enemy: "S" }).length
    };
    return { launched, midair, normal, boss, lethal };
  }, data => {
    assert.equal(data.launched.stunned, true, "launched target is controlled");
    assert.equal(data.midair.landed, 0, "no landing damage while airborne");
    near(data.midair.a.x, data.launched.x, 0.01, "no horizontal displacement x");
    near(data.midair.a.y, data.launched.y, 0.01, "no horizontal displacement y");
    assert.equal(data.normal.direct.length, 1);
    assert.equal(data.normal.main.length, 1, "one landing hit");
    assert.equal(data.normal.main[0].enemy, "A");
    assert.equal(data.normal.splash.length, 1, "one splash hit");
    assert.equal(data.normal.splash[0].enemy, "B");
    near(data.normal.main[0].dealt, data.normal.direct[0].dealt, 2, "landing equals 100% of the Bash hit");
    near(data.normal.splash[0].dealt, data.normal.direct[0].dealt * 0.5, 2, "splash is 50% of the Bash hit");
    assert.equal(data.boss.isBoss, true);
    assert.equal(data.boss.stunned, false, "boss is never controlled");
    assert.equal(data.boss.main, 1, "boss still takes the landing hit");
    assert.equal(data.boss.splash, 1);
    assert.equal(data.lethal.dead, true, "killed target stays dead");
    assert.equal(data.lethal.onCorpse, 1, "no second damage on the corpse");
    assert.equal(data.lethal.splash, 1, "the splash still lands");
  });

  // ---------------------------------------------------------------- Two-Hand Quicken
  await check("quicken: two-handed sword basic attack speed only", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup({ weapon: "양손검" }); t.deity(); t.grant(["two_hand_quicken"]); t.hold();
    const basic = t.skill("atk_sword"), quicken = t.skill("two_hand_quicken");
    const before = basic.finalCooldown(g);
    quicken.timer = 0; t.step(1);
    const buffed = basic.finalCooldown(g), value = g.buffValue("twoHandQuicken");
    t.setup({ weapon: "양손창" });
    const spear = basic.finalCooldown(g);
    g.clearBuff("twoHandQuicken");
    quicken.timer = 0; t.step(1);
    return { before, buffed, value, spear, castWithSpear: g.buffValue("twoHandQuicken"), aspects: quicken.upgradeAspects() };
  }, data => {
    near(data.value, 0.3, 1e-9, "attack speed bonus");
    near(data.before / data.buffed, 1.3, 1e-6, "two-handed sword attacks 30% faster");
    assert.equal(data.spear, data.before, "a spear gets no attack speed");
    assert.equal(data.castWithSpear, 0, "cannot be cast without a two-handed sword");
    assert.deepEqual(data.aspects, ["cd", "duration"]);
  });

  await check("quicken final A: riposte", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup({ weapon: "양손검", talents: { "knight.2.riposte": 1 } }); t.deity();
    t.grant(["two_hand_quicken"]); t.hold();
    t.skill("two_hand_quicken").timer = 0; t.step(1);
    g.god = false; g.stats.flee = 0;
    const count = tag => t.hitsOf({ enemy: tag, src: "atk_sword" }).length;
    try {
      const near = await t.spawn("A", "poring", 0, 40), far = await t.spawn("F", "poring", 0, 400);
      const hp = g.hp;
      g.hurtPlayer(5, near); t.step(2);
      const first = count("A"), hurt = hp - g.hp;
      t.pin("A", 0, 40); g.hurtPlayer(5, near); t.step(2);
      const second = count("A");
      t.step(40); t.pin("A", 0, 40); g.hurtPlayer(5, near); t.step(2);
      const third = count("A");
      t.step(40); g.hurtPlayer(5, far); t.step(2);
      const distant = count("F");
      g.clearBuff("twoHandQuicken");
      t.step(40); t.pin("A", 0, 40); g.hurtPlayer(5, near); t.step(2);
      return { first, second, third, distant, unbuffed: count("A"), hurt, timer: t.skill("atk_sword").timer > 1e8 };
    } finally { g.god = true; g.healPlayer(g.stats.maxHp); }
  }, data => {
    assert.ok(data.hurt > 0, "the player was actually hit");
    assert.equal(data.first, 1, "one extra basic attack on the attacker");
    assert.equal(data.second, 1, "independent trigger interval");
    assert.equal(data.third, 2, "triggers again after the interval");
    assert.equal(data.distant, 0, "attacker out of reach is not countered");
    assert.equal(data.unbuffed, 2, "no counter without the buff");
    assert.equal(data.timer, true, "the basic attack cooldown is untouched");
  });

  await check("quicken final B: blade focus", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear();
    t.setup({ weapon: "양손검", talents: { "knight.2.blade_focus": 1, "knight.2.quicken_targets": 1 } });
    t.deity(); t.grant(["two_hand_quicken"]); t.hold();
    const basic = t.skill("atk_sword");
    t.skill("two_hand_quicken").timer = 0; t.step(1);
    const swing = () => { t.hits.length = 0; basic.timer = 0; t.step(1); t.step(20); basic.timer = 1e9; };
    const focus = () => t.hitsOf({ part: "Blade Focus" });
    await t.spawn("A", "poring", 0, 40);
    swing();
    const single = { capacity: basic.targets(g), direct: t.hitsOf({ enemy: "A", part: null }), focus: focus() };
    await t.spawn("B", "poring", 30, 40); t.pin("A", 0, 40);
    swing();
    const pair = { direct: t.hitsOf({ src: "atk_sword", part: null }).length, focus: focus().length };
    g.clearBuff("twoHandQuicken");
    t.clear(); await t.spawn("A", "poring", 0, 40);
    swing();
    return { single, pair, unbuffed: focus().length };
  }, data => {
    assert.equal(data.single.capacity, 2);
    assert.equal(data.single.direct.length, 1);
    assert.equal(data.single.focus.length, 1, "one unused target becomes one extra slash");
    assert.equal(data.single.focus[0].enemy, "A");
    near(data.single.focus[0].amount / data.single.direct[0].amount, 0.6, 1e-6, "extra slash coefficient");
    assert.equal(data.pair.direct, 2, "both targets are used");
    assert.equal(data.pair.focus, 0, "no unused target, no extra slash");
    assert.equal(data.unbuffed, 0);
  });

  await check("quicken deity: rift slash marks stay where they were swung", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup({ weapon: "양손검" }); t.deity({ two_hand_quicken: 1 });
    t.grant(["two_hand_quicken"]); t.hold();
    const basic = t.skill("atk_sword");
    t.skill("two_hand_quicken").timer = 0; t.step(1);
    const swing = () => { basic.timer = 0; t.step(1); basic.timer = 1e9; };
    const rift = () => t.hitsOf({ part: "Rift Slash" });
    await t.spawn("A", "poring", 0, 50);
    for (let i = 0; i < 3; i++) { t.pin("A", 0, 50); swing(); }
    const early = rift().length;
    // The enemy moves behind the rider: the three old marks must not follow it.
    t.pin("A", 0, -50); swing();
    const moved = rift();
    t.hits.length = 0;
    for (let i = 0; i < 4; i++) { t.pin("A", 0, -50); swing(); }
    return { early, moved, still: rift().length, swings: t.hitsOf({ src: "atk_sword", part: null }).length };
  }, data => {
    assert.equal(data.early, 0, "nothing erupts before the fourth swing");
    assert.equal(data.moved.length, 1, "only the mark that covers the enemy hits it");
    assert.equal(data.moved[0].src, "two_hand_quicken");
    assert.equal(data.still, 4, "four marks in place erupt together");
    assert.equal(data.swings, 4, "eruptions do not swing or leave marks");
  });

  // ---------------------------------------------------------------- Bowling Bash
  await check("bowling bash: cone, launch, real collisions, boss", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity(); t.grant(["bowling_bash"]); t.hold();
    const skill = t.skill("bowling_bash"), reach = skill.reach(g);
    const target = await t.spawn("T", "poring", 0, 70);
    await t.spawn("S", "poring", 0, reach + 25);
    await t.spawn("X", "poring", 0, -80);
    await t.spawn("K", "eclipse", 60, 60, { boss: true });
    skill.fire(g, { kind: "enemy", e: target, all: [target] });
    t.step(40);
    const base = {
      reach, T: t.info("T"), S: t.info("S"), X: t.info("X"), K: t.info("K"),
      direct: t.hitsOf({ src: "bowling_bash", part: null }).map(hit => hit.enemy).sort(),
      collisions: t.hitsOf({ part: "Collision" }), aspects: skill.upgradeAspects(), type: skill.type
    };
    t.clear();
    const flyer = await t.spawn("T", "poring", 0, 70);
    await t.spawn("K", "eclipse", 0, reach + 40, { boss: true });
    skill.fire(g, { kind: "enemy", e: flyer, all: [flyer] });
    t.step(40);
    return { base, wall: { reach, T: t.info("T"), K: t.info("K"), collisions: t.hitsOf({ part: "Collision" }).map(hit => hit.enemy) } };
  }, data => {
    const { base, wall } = data;
    assert.deepEqual(base.direct, ["K", "T"], "the cone hits the target and the boss, not enemies outside it");
    assert.ok(base.T.y > 70 + 140, `launched enemy flies outward (${base.T.y})`);
    near(base.K.x, 60, 0.5, "boss is not launched"); near(base.K.y, 60, 0.5, "boss is not launched");
    near(base.X.y, -80, 0.5, "enemy behind is untouched");
    assert.equal(base.collisions.length, 1, "one real collision");
    assert.equal(base.collisions[0].enemy, "S");
    assert.equal(base.collisions[0].final, true);
    assert.ok(Math.abs(base.S.y - (base.reach + 25)) < 60, "a struck enemy does not become a projectile");
    assert.deepEqual(base.aspects, ["dmg", "cd", "area"]);
    assert.deepEqual(wall.collisions, ["K"], "a boss can be struck");
    near(wall.K.y, wall.reach + 40, 0.5, "the boss does not move");
    assert.ok(wall.T.y < wall.reach + 40, "the flyer stops at the boss");
  });

  await check("bowling final A: battle rhythm", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup({ talents: { "knight.2.battle_rhythm": 1 } }); t.deity(); t.grant(["bowling_bash"]); t.hold();
    const skill = t.skill("bowling_bash"), basic = t.skill("atk_sword");
    await t.spawn("A", "eclipse", 0, 40, { boss: true });
    await t.spawn("B", "eclipse", 30, 40, { boss: true });
    skill.timer = 0; t.step(1);
    const start = skill.timer;
    basic.timer = 0; t.step(1); basic.timer = 1e9;
    const one = skill.timer;
    basic.timer = 0; t.step(1); basic.timer = 1e9;
    return { start, one, two: skill.timer, hits: t.hitsOf({ src: "atk_sword" }).length };
  }, data => {
    assert.ok(data.start > 5, "Bowling Bash is cooling down");
    near(data.start - data.one, 0.5 + 1 / 60, 1e-6, "one swing shortens the cooldown once");
    near(data.one - data.two, 0.5 + 1 / 60, 1e-6, "the next swing shortens it again");
  });

  await check("bowling final B: inertia transfer", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup({ talents: { "knight.2.inertia_transfer": 1 } }); t.deity(); t.grant(["bowling_bash"]); t.hold();
    const skill = t.skill("bowling_bash"), reach = skill.reach(g);
    const target = await t.spawn("T", "poring", 0, 60);
    await t.spawn("S", "poring", 0, reach + 15);
    skill.fire(g, { kind: "enemy", e: target, all: [target] });
    let flying = 0;
    for (let i = 0; i < 50; i++) {
      t.step(1);
      const moving = ["T", "S"].filter(tag => { const e = t.enemy(tag); return Math.hypot(e.kx, e.ky) > 200; }).length;
      flying = Math.max(flying, moving);
    }
    return { reach, T: t.info("T"), S: t.info("S"), collisions: t.hitsOf({ part: "Collision" }).map(hit => hit.enemy) };
  }, data => {
    assert.deepEqual(data.collisions, ["S"]);
    assert.ok(data.T.y < data.reach + 15, `the original flyer stops at the collision (${data.T.y})`);
    assert.ok(data.S.y > data.reach + 15 + 30, `the struck enemy carries the remaining distance (${data.S.y})`);
    assert.ok(data.S.y < data.reach + 15 + 180 * 0.7, "the transfer loses momentum");
  });

  await check("bowling deity: clash", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity({ bowling_bash: 1 }); t.grant(["bowling_bash"]); t.hold();
    const skill = t.skill("bowling_bash");
    const target = await t.spawn("A", "poring", 0, 100);
    await t.spawn("L", "poring", -70, 90);
    await t.spawn("R", "poring", 70, 90);
    skill.fire(g, { kind: "enemy", e: target, all: [target] });
    t.step(50);
    const classes = {};
    for (const hit of t.hits) if (hit.part === "Collision" || hit.part === "Clash") classes[hit.enemy] = (classes[hit.enemy] ?? 0) + 1;
    return { L: t.info("L"), R: t.info("R"), classes, clash: t.hitsOf({ part: "Clash" }).length };
  }, data => {
    assert.ok(data.L.x > -45 && data.R.x < 45, `both sides fly toward each other (${data.L.x}, ${data.R.x})`);
    assert.ok(data.clash >= 1, "a real collision releases a shockwave");
    for (const [tag, count] of Object.entries(data.classes)) {
      assert.equal(count, 1, `${tag} takes collision-class damage at most once per cast`);
    }
  });

  // ---------------------------------------------------------------- Spear Stab
  await check("spear stab: line, pierce, sweep and dynamic cards", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity(); t.grant(["pierce"]); t.hold();
    const skill = t.skill("pierce");
    const field = async () => {
      t.clear();
      const first = await t.spawn("N1", "poring", 0, 60);
      await t.spawn("N2", "poring", 0, 150);
      await t.spawn("SIDE", "poring", 100, 20);
      await t.spawn("FAR", "poring", 0, skill.reach(g) + 80);
      return { kind: "enemy", e: first, all: [first] };
    };
    const direct = () => t.hitsOf({ src: "pierce", part: null });
    skill.fire(g, await field()); t.step(5);
    const base = { hits: direct(), aspects: skill.upgradeAspects(), name: t.skills().pierce.name };

    t.setup({ talents: { "knight.1.multi_pierce": 1 } }); t.step(1);
    skill.fire(g, await field()); t.step(2);
    const afterFirst = t.info("N1").y;
    t.step(40);
    const multi = { hits: direct(), afterFirst, afterLast: t.info("N1").y, aspects: skill.upgradeAspects(), cap: skill.countCardCap() };

    t.setup({ talents: { "knight.1.spear_sweep": 1 } }); t.step(1);
    skill.fire(g, await field()); t.step(30);
    const sweep = { direct: direct().map(hit => hit.enemy), swept: t.hitsOf({ part: "Spear Sweep" }), aspects: skill.upgradeAspects() };
    return { base, multi, sweep };
  }, data => {
    assert.deepEqual(data.base.hits.map(hit => hit.enemy).sort(), ["N1", "N2"], "only enemies in the narrow line");
    assert.deepEqual(data.base.aspects, ["dmg", "cd", "area"]);
    const amount = data.base.hits[0].amount;
    for (const tag of ["N1", "N2"]) {
      const hits = data.multi.hits.filter(hit => hit.enemy === tag);
      assert.equal(hits.length, 3, `${tag} takes three thrusts`);
      for (const hit of hits) near(hit.amount / amount, 0.5, 1e-6, "thrust coefficient");
    }
    near(data.multi.afterFirst, 60, 0.01, "early thrusts do not push enemies out of the line");
    assert.ok(data.multi.afterLast > 61, "the last thrust knocks back");
    assert.deepEqual(data.multi.aspects, ["dmg", "cd", "area", "count"], "thrust cards appear with Pierce");
    assert.equal(data.multi.cap, 2);
    assert.deepEqual(data.sweep.direct.sort(), ["N1", "N2"]);
    assert.deepEqual(data.sweep.swept.map(hit => hit.enemy).sort(), ["N1", "N2", "SIDE"], "half-circle sweep after the thrust");
    near(data.sweep.swept[0].amount / amount, 0.8, 1e-6, "sweep coefficient");
    assert.deepEqual(data.sweep.aspects, ["dmg", "cd", "area"]);
  });

  await check("spear stab deity: piercing blast", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity({ pierce: 1 }); t.grant(["pierce"]); t.hold();
    const skill = t.skill("pierce"), reach = skill.reach(g);
    const field = async () => {
      t.clear();
      const first = await t.spawn("N1", "poring", 0, 60);
      await t.spawn("N2", "poring", 0, reach - 30);
      await t.spawn("BACK", "poring", 0, reach + 60);
      return { kind: "enemy", e: first, all: [first] };
    };
    const blast = () => t.hitsOf({ part: "Piercing Blast" });
    skill.fire(g, await field()); t.step(5);
    const base = { blast: blast(), direct: t.hitsOf({ src: "pierce", part: null }) };
    t.setup({ talents: { "knight.1.multi_pierce": 1 } });
    skill.fire(g, await field()); t.step(40);
    const multi = blast().filter(hit => hit.enemy === "N2").length;
    t.setup({ talents: { "knight.1.spear_sweep": 1 } });
    skill.fire(g, await field()); t.step(40);
    return { base, multi, sweep: blast().filter(hit => hit.enemy === "N1").length };
  }, data => {
    assert.deepEqual(data.base.direct.map(hit => hit.enemy).sort(), ["N1", "N2"]);
    assert.deepEqual(data.base.blast.map(hit => hit.enemy).sort(), ["BACK", "N2"],
      "one blast at the farthest enemy with a shockwave behind it");
    near(data.base.blast[0].amount / data.base.direct[0].amount, 0.5, 1e-6, "blast coefficient");
    assert.equal(data.multi, 3, "each thrust erupts once");
    assert.equal(data.sweep, 1, "the sweep adds one half-circle blast");
  });

  // ---------------------------------------------------------------- Spear Boomerang
  await check("spear boomerang: one way, recall, cloud piercer", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity(); t.grant(["spear_boomerang"]); t.hold();
    const skill = t.skill("spear_boomerang");
    const throwAt = async distances => {
      t.clear();
      const enemies = [];
      for (const [index, distance] of distances.entries()) enemies.push(await t.spawn(`E${index}`, "poring", 0, distance));
      skill.fire(g, { kind: "enemy", e: enemies[0], all: [enemies[0]] });
      t.step(240);
      return { hits: t.hitsOf({ src: "spear_boomerang" }), flying: g.projectiles.length };
    };
    const base = await throwAt([100, 250]);
    const aspects = skill.upgradeAspects();
    t.setup({ talents: { "knight.1.spear_recall": 1 } });
    const recall = await throwAt([100, 250]);
    t.setup({ talents: { "knight.1.cloud_piercer": 1 } });
    const cloud = await throwAt([80, 160, 240]);
    return { base, recall, cloud, aspects };
  }, data => {
    const per = (result, tag) => result.hits.filter(hit => hit.enemy === tag).length;
    assert.equal(per(data.base, "E0"), 1); assert.equal(per(data.base, "E1"), 1);
    assert.equal(data.base.flying, 0, "the spear is gone after its flight");
    assert.equal(per(data.recall, "E0"), 2, "once out, once back"); assert.equal(per(data.recall, "E1"), 2);
    const amounts = data.cloud.hits.map(hit => hit.amount);
    assert.equal(amounts.length, 3);
    near(amounts[1] / amounts[0], 1.08, 1e-6, "second enemy takes the grown spear");
    near(amounts[2] / amounts[0], 1.16, 1e-6, "third enemy takes more");
    assert.ok(!data.aspects.includes("pierce") && !data.aspects.includes("duration"), "no card for a stat the spear cannot use");
  });

  await check("spear boomerang deity: battlefield spear", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity({ spear_boomerang: 1 }); t.grant(["spear_boomerang"]); t.hold();
    const skill = t.skill("spear_boomerang");
    const line = () => t.hitsOf({ part: "Battlefield Spear" });
    const first = await t.spawn("E", "poring", 0, 100);
    skill.fire(g, { kind: "enemy", e: first, all: [first] });
    t.step(120);
    const afterFirst = line().length;
    t.clear();
    const second = await t.spawn("T", "poring", 100, 0);
    await t.spawn("M", "poring", 200, 200);
    // Three spears in one cast still leave a single landing point.
    skill.up.count = 2;
    skill.fire(g, { kind: "enemy", e: second, all: [second] });
    t.step(120);
    skill.up.count = 0;
    const lines = line();
    t.setup({ talents: { "knight.1.spear_recall": 1 } });
    t.hits.length = 0;
    skill.fire(g, { kind: "enemy", e: t.enemy("T"), all: [t.enemy("T")] });
    t.step(200);
    return { afterFirst, lines, recalled: line().length, direct: t.hitsOf({ src: "spear_boomerang", part: null, enemy: "M" }).length };
  }, data => {
    assert.equal(data.afterFirst, 0, "the first mark has nothing to connect to");
    assert.deepEqual(data.lines.map(hit => hit.enemy), ["M"], "one line between the old and the new landing point");
    assert.equal(data.recalled, 0, "a recalled spear still lands, but old and new points now coincide away from M");
    assert.equal(data.direct, 0);
  });

  // ---------------------------------------------------------------- Riding
  await check("riding: collisions need real movement", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity(); t.grant(["riding"]); t.hold();
    const skill = t.skill("riding");
    skill.timer = 0; t.step(1);
    const active = g.buffValue("mochiRiding") > 0;
    const rams = tag => t.hitsOf({ src: "riding", part: null, enemy: tag });
    const from = { x: g.player.x, y: g.player.y };
    g.keys.add("s"); t.step(10); g.keys.clear();
    const moved = { x: g.player.x - from.x, y: g.player.y - from.y }, step = Math.hypot(moved.x, moved.y) / 10;
    const h = { x: moved.x / (step * 10), y: moved.y / (step * 10) };
    t.step(30);
    // Standing on an enemy, and teleporting onto one, are not collisions.
    await t.spawn("O", "poring", 10, 0);
    t.step(60);
    const standing = rams("O").length;
    await t.spawn("W", "poring", h.x * 300, h.y * 300);
    g.player.x += h.x * 290; g.player.y += h.y * 290;
    t.step(30);
    const warped = rams("W").length;
    t.clear();
    const rammed = await t.spawn("E", "poring", h.x * 120, h.y * 120);
    const origin = { x: rammed.x, y: rammed.y };
    g.keys.add("s"); t.step(90); g.keys.clear();
    const ram = { hits: rams("E"), along: (rammed.x - origin.x) * h.x + (rammed.y - origin.y) * h.y };
    t.clear();
    await t.spawn("K", "eclipse", h.x * 90, h.y * 90, { boss: true });
    for (let i = 0; i < 6; i++) { g.keys.clear(); g.keys.add(i % 2 ? "w" : "s"); t.step(45); }
    g.keys.clear();
    const boss = rams("K").map(hit => hit.time);
    return { active, step, standing, warped, ram, boss, aspects: skill.upgradeAspects() };
  }, data => {
    assert.equal(data.active, true);
    assert.ok(data.step > 1, "the rider moves");
    assert.equal(data.standing, 0, "overlap without movement deals nothing");
    assert.equal(data.warped, 0, "a teleport is not a collision");
    assert.ok(data.ram.hits.length >= 1 && data.ram.hits.length <= 5, `rams are discrete (${data.ram.hits.length})`);
    assert.ok(data.ram.along > 0, "the rammed enemy is knocked ahead");
    assert.ok(data.boss.length >= 2, `a boss keeps taking collisions (${data.boss.length})`);
    for (let i = 1; i < data.boss.length; i++) {
      assert.ok(data.boss[i] - data.boss[i - 1] >= 0.3 - 1e-6, "minimum interval against an immovable boss");
    }
    assert.deepEqual(data.aspects, ["dmg", "cd", "duration"]);
  });

  await check("riding: damage reduction only while moving", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity(); t.grant(["riding"]); t.hold();
    t.skill("riding").timer = 0; t.step(40);
    const enemy = await t.spawn("A", "poring", 0, 300);
    g.god = false; g.stats.flee = 0;
    const loss = () => { g.healPlayer(g.stats.maxHp); t.step(1); const hp = g.hp; g.hurtPlayer(200, enemy); return hp - g.hp; };
    try {
      const still = loss();
      t.step(60);
      g.keys.add("w"); t.step(3);
      const moving = loss();
      g.keys.clear(); t.step(60);
      g.clearBuff("mochiRiding");
      g.keys.add("w"); t.step(3);
      const unmounted = loss();
      return { still, moving, unmounted };
    } finally { g.keys.clear(); g.god = true; g.healPlayer(g.stats.maxHp); }
  }, data => {
    assert.ok(data.still > 20, "the test hit is big enough");
    near(data.moving, data.still * 0.9, 1.01, "10% less damage while moving");
    assert.equal(data.unmounted, data.still, "no reduction without Riding");
  });

  await check("riding paths: light cavalry and lance charge", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear();
    t.setup({ talents: { "knight.0.light_pursuit": 3, "knight.0.lance_charge": 1 } });
    t.deity(); t.grant(["riding"]); t.hold();
    t.skill("riding").timer = 0; t.step(1);
    const speed = g.stats.speedMult;
    const from = { x: g.player.x, y: g.player.y };
    g.keys.add("s"); t.step(6); g.keys.clear();
    const d = Math.hypot(g.player.x - from.x, g.player.y - from.y);
    const h = { x: (g.player.x - from.x) / d, y: (g.player.y - from.y) / d };
    t.step(30);
    const charge = () => t.hitsOf({ part: "Lance Charge" });
    await t.spawn("NEAR", "poring", h.x * 100, h.y * 100);
    g.keys.add("s"); t.step(40); g.keys.clear();
    const early = { charge: charge().length, rams: t.hitsOf({ src: "riding", part: null }).length, speed: g.stats.speedMult };
    t.step(300);
    const expired = g.stats.speedMult;
    t.clear();
    await t.spawn("E", "poring", h.x * 520, h.y * 520);
    await t.spawn("E2", "poring", h.x * 640, h.y * 640);
    const start = { x: g.player.x, y: g.player.y };
    g.keys.add("s");
    for (let i = 0; i < 400 && !charge().length; i++) t.step(1);
    g.keys.clear();
    return {
      speed, early, expired, charge: charge(),
      travelled: Math.hypot(g.player.x - start.x, g.player.y - start.y),
      dx: g.player.x - start.x, dy: g.player.y - start.y, h
    };
  }, data => {
    assert.ok(data.early.rams >= 1);
    assert.equal(data.early.charge, 0, "no shockwave before the distance is covered");
    // Native stat post-processing applies diminishing returns to movement speed.
    assert.ok(data.early.speed > data.speed + 0.05, `collisions grant movement speed (${data.early.speed})`);
    assert.ok(data.early.speed <= data.speed + 0.06 * 5 + 1e-9, "stacks are capped");
    near(data.expired, data.speed, 1e-9, "the speed stacks expire");
    assert.ok(data.charge.length >= 1, "the charged collision releases a shockwave");
    assert.ok(data.travelled >= 360, "only after six meters of riding");
    near(data.charge[0].amount / 22, 2.5, 0.8, "shockwave scales from collision damage");
    const cross = data.dx * data.h.y - data.dy * data.h.x;
    near(cross, 0, 2, "the rider's path is never redirected");
  });

  await check("riding paths: heavy cavalry and iron cavalry", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear();
    t.setup({ talents: { "knight.0.heavy_barding": 3, "knight.0.heavy_trample": 3, "knight.0.iron_cavalry": 1 } });
    t.deity(); t.grant(["riding"]); t.hold();
    t.skill("riding").timer = 0; t.step(1);
    const armor = g.buffValue("armor");
    const from = { x: g.player.x, y: g.player.y };
    g.keys.add("s"); t.step(6); g.keys.clear();
    const d = Math.hypot(g.player.x - from.x, g.player.y - from.y);
    const h = { x: (g.player.x - from.x) / d, y: (g.player.y - from.y) / d };
    t.step(30);
    await t.spawn("E", "poring", h.x * 100, h.y * 100);
    await t.spawn("N", "poring", h.x * 100 - h.y * 75, h.y * 100 + h.x * 75);
    await t.spawn("K", "eclipse", h.x * 100 + h.y * 75, h.y * 100 - h.x * 75, { boss: true });
    g.keys.add("s");
    for (let i = 0; i < 120 && !t.hitsOf({ part: "Iron Cavalry" }).length; i++) t.step(1);
    g.keys.clear();
    const quake = t.hitsOf({ part: "Iron Cavalry" });
    return {
      armor, quake: quake.map(hit => hit.enemy).sort(),
      rams: t.hitsOf({ src: "riding", part: null }).map(hit => hit.enemy),
      stunned: { E: t.info("E").stunned, N: t.info("N").stunned, K: t.info("K").stunned }
    };
  }, data => {
    near(data.armor, 1.8, 1e-9, "armor while riding");
    assert.deepEqual(data.rams, ["E"], "the base collision is settled once");
    assert.deepEqual(data.quake, ["K", "N"], "the quake hits the other enemies around the impact");
    assert.equal(data.stunned.N, true);
    assert.equal(data.stunned.E, true);
    assert.equal(data.stunned.K, false, "control-immune targets still take the damage");
  });

  await check("riding deity: wing current", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity({ riding: 1 }); t.grant(["riding"]); t.hold();
    t.skill("riding").timer = 0; t.step(1);
    const from = { x: g.player.x, y: g.player.y };
    g.keys.add("s"); t.step(6); g.keys.clear();
    const d = Math.hypot(g.player.x - from.x, g.player.y - from.y), step = d / 6;
    const h = { x: (g.player.x - from.x) / d, y: (g.player.y - from.y) / d };
    t.step(30);
    const origin = { x: g.player.x, y: g.player.y };
    const ahead = step * 150 + 130;
    const at = (along, lateral) => [h.x * along - h.y * lateral, h.y * along + h.x * lateral];
    await t.spawn("L", "poring", ...at(ahead, 120));
    await t.spawn("R", "poring", ...at(ahead, -120));
    await t.spawn("K", "eclipse", ...at(ahead + 60, 150), { boss: true });
    const lateral = tag => { const e = t.enemy(tag); return (e.x - origin.x) * -h.y + (e.y - origin.y) * h.x; };
    const along = tag => { const e = t.enemy(tag); return (e.x - origin.x) * h.x + (e.y - origin.y) * h.y; };
    g.keys.add("s");
    let waited = 0;
    while (waited < 200 && !g.pulls.length) { t.step(1); waited++; }
    g.keys.clear();
    const pulls = g.pulls.length;
    t.step(60);
    return {
      waited, pulls, L: lateral("L"), R: lateral("R"), K: lateral("K"),
      alongL: along("L"), ahead, hits: t.hits.length
    };
  }, data => {
    // Six steps of movement were already spent measuring the heading.
    near(data.waited + 6, 150, 1, "wings beat after 2.5 s of actual movement");
    assert.equal(data.pulls, 2, "both flanks are drawn in, the boss is not");
    near(data.L, 36, 6, "left flank pulled toward the path, not onto the rider");
    near(data.R, -36, 6, "right flank pulled toward the path");
    near(data.K, 150, 0.5, "bosses are not moved");
    near(data.alongL, data.ahead, 12, "distance ahead of the rider is kept");
    assert.equal(data.hits, 0, "the current deals no damage");
  });

  // ---------------------------------------------------------------- Brandish Spear
  await check("brandish spear: facing only, dual sweep, dynamic cards", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity(); t.grant(["brandish_spear"]); t.hold();
    const skill = t.skill("brandish_spear");
    const direct = tag => t.hitsOf({ src: "brandish_spear", part: null, enemy: tag });
    t.face(0, 1);
    await t.spawn("B", "poring", 0, -80);
    const blocked = skill.fire(g);
    await t.spawn("F", "poring", 0, 100);
    await t.spawn("SIDE", "poring", 100, -18);
    const fired = skill.fire(g); t.step(5);
    const base = {
      blocked, fired, F: direct("F"), B: direct("B").length, SIDE: direct("SIDE").length,
      facing: [g.player.facingX, g.player.facingY], aspects: skill.upgradeAspects()
    };
    t.setup({ talents: { "knight.0.dual_sweep": 1 } });
    t.hits.length = 0; t.pin("F", 0, 100); t.pin("SIDE", 100, -18); t.face(0, 1);
    skill.fire(g); t.step(20);
    return { base, dual: { F: direct("F"), SIDE: direct("SIDE").length, B: direct("B").length } };
  }, data => {
    assert.equal(data.base.blocked, false, "does not turn toward an enemy behind");
    assert.equal(data.base.fired, true);
    assert.equal(data.base.F.length, 1); assert.equal(data.base.B, 0); assert.equal(data.base.SIDE, 0);
    assert.deepEqual(data.base.facing, [0, 1], "facing is unchanged");
    assert.deepEqual(data.base.aspects, ["dmg", "cd", "area"], "an instant sweep has no duration card");
    assert.equal(data.dual.F.length, 2, "a left and a right sweep");
    near(data.dual.F[0].amount / data.base.F[0].amount, 0.7, 1e-6, "dual sweep coefficient");
    assert.equal(data.dual.SIDE, 1, "the side sweeps reach wider");
    assert.equal(data.dual.B, 0);
  });

  await check("brandish finals: lance dance, skirmish, shared state", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity(); t.grant(["brandish_spear"]); t.hold();
    const skill = t.skill("brandish_spear");
    const direct = tag => t.hitsOf({ src: "brandish_spear", part: null, enemy: tag });
    const run = async talents => {
      t.clear(); t.setup({ talents }); t.step(1); t.face(0, 1);
      await t.spawn("F", "eclipse", 0, 100, { boss: true });
      await t.spawn("L", "eclipse", -120, 0, { boss: true });
      await t.spawn("R", "eclipse", 120, 0, { boss: true });
      skill.fire(g); t.step(1);
      const firstPass = { L: direct("L").length, R: direct("R").length };
      t.step(59);
      await t.spawn("G", "eclipse", 0, 145, { boss: true });
      t.step(140);
      const during = { F: direct("F"), G: direct("G"), L: direct("L"), R: direct("R"), firstPass };
      t.hits.length = 0; t.step(60);
      return { ...during, after: t.hits.length, aspects: skill.upgradeAspects() };
    };
    const base = (await (async () => {
      t.clear(); t.face(0, 1); await t.spawn("F", "eclipse", 0, 100, { boss: true });
      skill.fire(g); t.step(5); return direct("F")[0].amount;
    })());
    const dance = await run({ "knight.0.lance_dance": 1 });
    const skirmish = await run({ "knight.0.skirmish": 1, "knight.0.dual_sweep": 1 });
    const both = await run({ "knight.0.lance_dance": 1, "knight.0.skirmish": 1 });
    return { base, dance, skirmish, both };
  }, data => {
    const { base, dance, skirmish, both } = data;
    assert.ok(dance.F.length >= 6 && dance.F.length <= 7, `repeated sweeps for three seconds (${dance.F.length})`);
    near(dance.F[0].amount / base, 0.45, 1e-6, "dance coefficient");
    assert.ok(dance.G.length >= 2, "the dance hits enemies entering later again and again");
    assert.equal(dance.firstPass.L + dance.firstPass.R, 1, "the first pass attacks only one flank");
    assert.ok(dance.L.length > 0 && dance.R.length > 0, "the dance alternates the two flanks");
    assert.equal(dance.after, 0, "the state ends");
    assert.deepEqual(dance.aspects, ["dmg", "cd", "area", "duration"], "duration cards appear once sustained");
    assert.equal(skirmish.F.length, 1, "each enemy once per skirmish");
    assert.equal(skirmish.G.length, 1, "an enemy entering later is hit once");
    assert.equal(skirmish.L.length + skirmish.R.length, 0, "skirmish never sweeps sideways");
    near(skirmish.F[0].amount / base, 1, 1e-6, "skirmish coefficient");
    assert.equal(skirmish.after, 0);
    assert.deepEqual(skirmish.aspects, ["dmg", "cd", "area", "duration"]);
    // Illegal old saves with both finals use the same single dance state.
    assert.ok(both.F.length >= 6 && both.F.length <= 7, `one shared state: one hit per cycle (${both.F.length})`);
    assert.ok(both.G.length >= 2, "one dance state continues hitting newly arrived targets");
    assert.equal(both.firstPass.L + both.firstPass.R, 1, "no second simultaneous attack mode");
  });

  await check("brandish deity: wing riders", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity({ brandish_spear: 1 }); t.grant(["brandish_spear"]); t.hold();
    const skill = t.skill("brandish_spear"), reach = skill.reach(g);
    t.face(0, 1);
    await t.spawn("F", "eclipse", 0, 100, { boss: true });
    await t.spawn("W", "eclipse", -150, reach - 40, { boss: true });
    skill.fire(g); t.step(5);
    const instant = {
      wingW: t.hitsOf({ part: "Wing Rider", enemy: "W" }), directW: t.hitsOf({ part: null, enemy: "W" }).length,
      wingF: t.hitsOf({ part: "Wing Rider", enemy: "F" }).length, directF: t.hitsOf({ part: null, enemy: "F" })
    };
    t.setup({ talents: { "knight.0.skirmish": 1 } }); t.step(1); t.hits.length = 0; t.face(0, 1);
    skill.fire(g); t.step(200);
    return { instant, skirmish: { wingW: t.hitsOf({ part: "Wing Rider", enemy: "W" }).length, wingF: t.hitsOf({ part: "Wing Rider", enemy: "F" }).length } };
  }, data => {
    assert.equal(data.instant.directW, 0, "out of the rider's own reach");
    assert.equal(data.instant.wingW.length, 1, "a flank rider reaches it");
    near(data.instant.wingW[0].amount / data.instant.directF[0].amount, 0.4, 1e-6, "phantom coefficient");
    assert.equal(data.instant.wingF, 2, "both riders repeat the attack");
    assert.equal(data.skirmish.wingW, 1, "phantoms inherit the skirmish mode: once per enemy");
    assert.equal(data.skirmish.wingF, 2);
  });

  // ---------------------------------------------------------------- Cross-cutting
  await check("bash: every target shares momentum but only the primary gets a launch", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup({ talents: { "swordsman.1.bash_mastery": 1 } }); t.deity({ bash: 1 }); t.grant(["bash"]); t.hold();
    g.stats.critChance = 0;
    const bash = t.skill("bash"), basic = t.skill("atk_sword");
    await t.spawn("A", "eclipse", 0, 50, { boss: true });
    await t.spawn("B", "eclipse", 30, 50, { boss: true });
    bash.up.count = 1;
    try {
      bash.fire(g); t.step(40);
      const plain = t.hitsOf({ src: "bash", part: null });
      for (let i = 0; i < 8; i++) { basic.fire(g); t.step(1); }
      t.hits.length = 0;
      bash.fire(g); t.step(40);
      return {
        plain, charged: t.hitsOf({ src: "bash", part: null }),
        landings: t.hitsOf({ part: "Crashing Blow" }).map(hit => hit.enemy).sort()
      };
    } finally { bash.up.count = 0; }
  }, data => {
    assert.equal(data.plain.length, 2, "two targets");
    assert.equal(data.charged.length, 2);
    for (const hit of data.charged) {
      const base = data.plain.find(other => other.enemy === hit.enemy).dealt;
      assert.ok(hit.dealt / base > 1.8 && hit.dealt / base < 2.7, `both targets take the charged Bash (${hit.dealt / base})`);
    }
    assert.equal(data.landings.length, 1, "only the primary gets a landing hit");
    assert.equal(data.landings[0], data.charged[0].enemy, "the first direct target is the primary");
  });

  await check("bowling crowd: clash with inertia terminates and stays linear", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup({ talents: { "knight.2.inertia_transfer": 1 } }); t.deity({ bowling_bash: 1 });
    t.grant(["bowling_bash"]); t.hold();
    const skill = t.skill("bowling_bash"), tags = [];
    for (let row = 0; row < 4; row++) for (let col = -2; col <= 2; col++) {
      const tag = `E${row}_${col + 2}`;
      tags.push(tag);
      await t.spawn(tag, "poring", col * 34, 60 + row * 34);
    }
    await t.spawn("K", "eclipse", 0, 215, { boss: true });
    skill.fire(g, { kind: "enemy", e: t.enemy("E0_2"), all: [t.enemy("E0_2")] });
    t.step(180);
    const classes = {};
    for (const hit of t.hits) if (hit.part === "Collision" || hit.part === "Clash") classes[hit.enemy] = (classes[hit.enemy] ?? 0) + 1;
    const moving = g.enemies.filter(enemy => !enemy.dead && Math.hypot(enemy.kx, enemy.ky) > 1).length;
    return { classes, moving, direct: t.hitsOf({ src: "bowling_bash", part: null }).length, enemies: tags.length + 1 };
  }, data => {
    assert.ok(data.direct >= 10, `the cone hits the crowd (${data.direct})`);
    assert.ok(Object.keys(data.classes).length >= 4, "the crowd collides");
    for (const [tag, count] of Object.entries(data.classes)) assert.equal(count, 1, `${tag}: one collision-class hit per cast`);
    assert.equal(data.moving, 0, "every flight has ended");
  });

  await check("riding deity: refreshing the buff keeps a single wing clock", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup(); t.deity({ riding: 1 }); t.grant(["riding"]); t.hold();
    const skill = t.skill("riding");
    skill.timer = 0; t.step(60);
    const query = g.enemiesInRadius;
    let beats = 0;
    g.enemiesInRadius = function (x, y, radius) {
      if (Math.abs(radius - Math.hypot(260, 200)) < 1e-6) beats++;
      return query.call(this, x, y, radius);
    };
    try {
      g.keys.add("s");
      for (let i = 0; i < 303; i++) {
        if (i === 60 || i === 120) skill.timer = 0;
        t.step(1);
      }
      return { beats, active: g.buffValue("mochiRiding") > 0 };
    } finally { g.keys.clear(); g.enemiesInRadius = query; }
  }, data => {
    assert.equal(data.active, true);
    assert.equal(data.beats, 2, "two beats in five seconds, however often the buff is refreshed");
  });

  await check("respec: removing a final talent ends its state and its cards", async () => {
    const t = globalThis.__knightTest, g = t.game();
    t.clear(); t.setup({ talents: { "knight.0.lance_dance": 1 } }); t.deity(); t.grant(["brandish_spear"]); t.hold();
    const skill = t.skill("brandish_spear");
    t.step(1); t.face(0, 1);
    await t.spawn("F", "eclipse", 0, 100, { boss: true });
    skill.fire(g); t.step(40);
    const during = t.hits.length, sustained = skill.upgradeAspects();
    t.setup(); t.step(1);
    t.hits.length = 0; t.step(120);
    return { during, sustained, after: t.hits.length, instant: skill.upgradeAspects() };
  }, data => {
    assert.ok(data.during >= 1);
    assert.deepEqual(data.sustained, ["dmg", "cd", "area", "duration"]);
    assert.equal(data.after, 0, "the flurry stops with the talent");
    assert.deepEqual(data.instant, ["dmg", "cd", "area"], "the duration card is gone again");
  });

  await check("text: knight skills and talents in five languages", async () => {
    const t = globalThis.__knightTest, skills = t.skills();
    const nodes = Object.values(t.talents()).filter(node => node.job === "knight" && !node.advanced);
    const ids = ["riding", "brandish_spear", "pierce", "spear_boomerang", "two_hand_quicken", "bowling_bash"];
    const report = {};
    const original = t.language("en");
    try {
      for (const code of ["en", "zh-TW", "es", "pt-BR", "ja"]) {
        t.language(code);
        const texts = [
          ...ids.flatMap(id => [skills[id].name, skills[id].desc(1), skills[id].desc(2)]),
          ...nodes.flatMap(node => [node.name, node.desc(1)])
        ];
        report[code] = {
          count: texts.length,
          bad: texts.filter(text => typeof text !== "string" || !text.trim() || /mochi\.knight\.|\{\w+\}|undefined|NaN/.test(text)),
          sample: [skills.pierce.name, nodes.find(node => node.id === "knight.2.riposte").name]
        };
      }
    } finally { t.language(original); }
    return { report, nodes: nodes.length };
  }, data => {
    assert.equal(data.nodes, 75);
    for (const [code, entry] of Object.entries(data.report)) {
      assert.deepEqual(entry.bad, [], `${code}: unresolved text`);
      assert.equal(entry.count, 6 * 3 + 75 * 2);
    }
    assert.deepEqual(data.report["zh-TW"].sample, ["長矛刺擊", "反擊"]);
    assert.deepEqual(data.report.en.sample, ["Spear Stab", "Riposte"]);
    assert.deepEqual(data.report.ja.sample, ["スピアスタブ", "反撃"]);
    assert.notDeepEqual(data.report.es.sample, data.report["pt-BR"].sample);
  });
} finally {
  await session.close("knight smoke complete");
}

for (const [name, result] of results) console.log(`${result === "ok" ? "PASS" : "FAIL"}  ${name}${result === "ok" ? "" : `\n      ${result}`}`);
if (errors.length) console.log("Page errors:\n" + errors.join("\n"));
const failed = results.filter(([, result]) => result !== "ok").length;
console.log(`${results.length - failed}/${results.length} scenarios passed.`);
if (failed || errors.length) process.exitCode = 1;
