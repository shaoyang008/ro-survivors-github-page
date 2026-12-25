// Unified Dev Mode combat smoke runner for all jobs.
// Usage:
//   node dev-launcher/jobs-smoke.mjs                 (run all registered job suites)
//   node dev-launcher/jobs-smoke.mjs knight          (run only the knight suite)
//   node dev-launcher/jobs-smoke.mjs knight riding   (filter scenarios within knight)
//
// To add a new job later, simply register a new entry inside JOB_SUITES below —
// no new harness or smoke files are needed.
import assert from "node:assert/strict";
import { launchJobSession } from "./combat-harness.mjs";

const near = (actual, expected, tolerance, label) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} not within ${tolerance} of ${expected}`);

const JOB_SUITES = {
  knight: async (check) => {
    // ---------------------------------------------------------------- Swordsman
    await check("berserk: no attack speed, physical damage only", async () => {
      const t = globalThis.__devCombatTest, g = t.game();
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
      const t = globalThis.__devCombatTest, g = t.game();
      t.clear(); t.setup({ talents: { "swordsman.1.bash_mastery": 1 } }); t.deity(); t.grant(["bash"]); t.hold();
      g.stats.critChance = 0;
      await t.spawn("A", "poring", 0, 50);
      await t.spawn("B", "poring", 0, 80);
      const bash = t.skill("bash"), basic = t.skill("atk_sword");
      const place = () => { t.pin("A", 0, 50); t.pin("B", 0, 80); };
      const cast = () => { place(); t.hits.length = 0; bash.fire(g); return t.hitsOf({ src: "bash" }); };
      const swing = count => { for (let i = 0; i < count; i++) { place(); basic.fire(g); t.step(1); } };
      const baseline = cast();
      swing(8);
      const stacked = cast();
      const repeat = cast();
      swing(20);
      const extra = cast();
      return { ext: g.stats.ext.bashMomentum, baseline, stacked, repeat, extra };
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
      const t = globalThis.__devCombatTest, g = t.game();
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
      const t = globalThis.__devCombatTest, g = t.game();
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
      const t = globalThis.__devCombatTest, g = t.game();
      t.clear(); t.setup({ weapon: "양손검", talents: { "knight.2.riposte": 1 } }); t.deity();
      t.grant(["two_hand_quicken"]); t.hold();
      t.skill("two_hand_quicken").timer = 0; t.step(1);
      g.god = false; g.stats.flee = 0;
      const count = tag => t.hitsOf({ enemy: tag, src: "atk_sword" }).length;
      try {
        const nearEnemy = await t.spawn("A", "poring", 0, 40), far = await t.spawn("F", "poring", 0, 400);
        const hp = g.hp;
        g.hurtPlayer(5, nearEnemy); t.step(2);
        const first = count("A"), hurt = hp - g.hp;
        t.pin("A", 0, 40); g.hurtPlayer(5, nearEnemy); t.step(2);
        const second = count("A");
        t.step(40); t.pin("A", 0, 40); g.hurtPlayer(5, nearEnemy); t.step(2);
        const third = count("A");
        t.step(40); g.hurtPlayer(5, far); t.step(2);
        const distant = count("F");
        g.clearBuff("twoHandQuicken");
        t.step(40); t.pin("A", 0, 40); g.hurtPlayer(5, nearEnemy); t.step(2);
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
      const t = globalThis.__devCombatTest, g = t.game();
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
      const t = globalThis.__devCombatTest, g = t.game();
      t.clear(); t.setup({ weapon: "양손검" }); t.deity({ two_hand_quicken: 1 });
      t.grant(["two_hand_quicken"]); t.hold();
      const basic = t.skill("atk_sword");
      t.skill("two_hand_quicken").timer = 0; t.step(1);
      const swing = () => { basic.timer = 0; t.step(1); basic.timer = 1e9; };
      const rift = () => t.hitsOf({ part: "Rift Slash" });
      await t.spawn("A", "poring", 0, 50);
      for (let i = 0; i < 3; i++) { t.pin("A", 0, 50); swing(); }
      const early = rift().length;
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
      const t = globalThis.__devCombatTest, g = t.game();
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
      const t = globalThis.__devCombatTest, g = t.game();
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
      const t = globalThis.__devCombatTest, g = t.game();
      t.clear(); t.setup({ talents: { "knight.2.inertia_transfer": 1 } }); t.deity(); t.grant(["bowling_bash"]); t.hold();
      const skill = t.skill("bowling_bash"), reach = skill.reach(g);
      const target = await t.spawn("T", "poring", 0, 60);
      await t.spawn("S", "poring", 0, reach + 15);
      skill.fire(g, { kind: "enemy", e: target, all: [target] });
      for (let i = 0; i < 50; i++) t.step(1);
      return { reach, T: t.info("T"), S: t.info("S"), collisions: t.hitsOf({ part: "Collision" }).map(hit => hit.enemy) };
    }, data => {
      assert.deepEqual(data.collisions, ["S"]);
      assert.ok(data.T.y < data.reach + 15, `the original flyer stops at the collision (${data.T.y})`);
      assert.ok(data.S.y > data.reach + 15 + 30, `the struck enemy carries the remaining distance (${data.S.y})`);
      assert.ok(data.S.y < data.reach + 15 + 180 * 0.7, "the transfer loses momentum");
    });

    await check("bowling deity: clash", async () => {
      const t = globalThis.__devCombatTest, g = t.game();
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
      const t = globalThis.__devCombatTest, g = t.game();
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

    // ---------------------------------------------------------------- Riding
    await check("riding: collisions need real movement", async () => {
      const t = globalThis.__devCombatTest, g = t.game();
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

    // ---------------------------------------------------------------- Text
    await check("text: knight skills and talents in five languages", async () => {
      const t = globalThis.__devCombatTest, skills = t.skills();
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
  }
};

const targetJob = process.argv[2];
const filter = process.argv[3];
const selectedJobs = targetJob ? [targetJob] : Object.keys(JOB_SUITES);

for (const job of selectedJobs) {
  if (!JOB_SUITES[job]) {
    console.error(`Unknown job suite "${job}". Available: ${Object.keys(JOB_SUITES).join(", ")}`);
    process.exit(1);
  }
}

const results = [];
const allErrors = [];

for (const job of selectedJobs) {
  const { session, page, errors } = await launchJobSession({ job });
  async function check(name, scenario, verify) {
    const fullName = `[${job}] ${name}`;
    if (filter && !name.includes(filter)) return;
    let data;
    try {
      data = await page.evaluate(scenario);
      verify(data);
      results.push([fullName, "ok"]);
    } catch (error) {
      const detail = process.env.DEV_SMOKE_DEBUG && data ? `\n      ${JSON.stringify(data).slice(0, 1800)}` : "";
      results.push([fullName, `FAILED: ${error.message.split("\n").slice(0, 6).join(" | ")}${detail}`]);
    }
  }
  try {
    await JOB_SUITES[job](check);
  } finally {
    await session.close(`${job} smoke complete`);
    allErrors.push(...errors.map(e => `[${job}] ${e}`));
  }
}

for (const [name, result] of results) {
  console.log(`${result === "ok" ? "PASS" : "FAIL"}  ${name}${result === "ok" ? "" : `\n      ${result}`}`);
}
if (allErrors.length) console.log("Page errors:\n" + allErrors.join("\n"));
const failed = results.filter(([, result]) => result !== "ok").length;
console.log(`${results.length - failed}/${results.length} scenarios passed.`);
if (failed || allErrors.length) process.exitCode = 1;
