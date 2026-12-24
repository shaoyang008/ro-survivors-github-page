import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceLaunch, isFlying, launchEnemy, resolveLaunch } from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/launch.js";
import { playerMoved } from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/movement.js";
import { basicAttackSpeed } from "../ro-survivors-frontend-2026-12-02/mochi-skills/engine/basic-attack.js";
import { createTalentTree, registerKnight } from "../ro-survivors-frontend-2026-12-02/mochi-skills/knight/index.js";
import { knightMessage, knightText } from "../ro-survivors-frontend-2026-12-02/mochi-skills/knight/i18n.js";
import { KNIGHT_LANGUAGES, branches, messages, paths, skillNames, talentNames } from "../ro-survivors-frontend-2026-12-02/mochi-skills/knight/locales.js";
import { bowlingBashConfig, brandishSpearConfig, ridingConfig } from "../ro-survivors-frontend-2026-12-02/mochi-skills/knight/config.js";
import { createUltimateRules } from "../ro-survivors-frontend-2026-12-02/mochi-skills/rules/talents/ultimate.js";
import { createTalentProgression } from "../ro-survivors-frontend-2026-12-02/mochi-skills/rules/talents/progression.js";
import { createTalentMigration } from "../ro-survivors-frontend-2026-12-02/mochi-skills/rules/talents/migration.js";

// A minimal world with the native calls the Knight mechanics rely on.
function world() {
  const game = {
    time: 0, stageId: "test", state: "playing", basicAttack: "atk_sword",
    player: { x: 0, y: 0, facingX: 0, facingY: 1, dead: false, cast() {}, attack() {} },
    stats: { ext: {}, areaMult: 1, speedMult: 1, armor: 0 },
    loadout: { weapon: { wtype: "양손검" } },
    enemies: [], weapons: [], pulls: [], buffs: new Map(), hits: [], scheduled: [], deity: {},
    runItems: { deityLevel: id => game.deity[id] ?? 0 },
    spawn(tag, x, y, def = { radius: 10 }) {
      const enemy = { tag, x, y, kx: 0, ky: 0, hp: 1e9, def, dead: false, removed: false, stunUntil: 0 };
      this.enemies.push(enemy);
      return enemy;
    },
    enemiesInRadius(x, y, radius) {
      return this.enemies.filter(enemy => Math.hypot(enemy.x - x, enemy.y - y) <= radius);
    },
    enemiesOnSegment(x0, y0, x1, y1, radius) {
      const dx = x1 - x0, dy = y1 - y0, length = dx * dx + dy * dy;
      return this.enemies.filter(enemy => {
        const t = length ? Math.max(0, Math.min(1, ((enemy.x - x0) * dx + (enemy.y - y0) * dy) / length)) : 0;
        return Math.hypot(enemy.x - x0 - dx * t, enemy.y - y0 - dy * t) <= radius;
      });
    },
    damageEnemy(enemy, amount, hit) {
      if (enemy.dead) return;
      this.hits.push({ enemy: enemy.tag, amount, src: hit.src, part: hit.part ?? null });
      enemy.hp -= amount;
      hit.afterHit?.call(hit, this, enemy, amount, hit);
      if (enemy.hp <= 0) enemy.dead = true;
    },
    applyStatus(enemy, status) {
      if (status.stun && !enemy.def.boss) enemy.stunUntil = Math.max(enemy.stunUntil, this.time + status.stun);
    },
    addBuff(key, value, seconds, skill) { this.buffs.set(key, { value, until: this.time + seconds, skill }); },
    buffValue(key) { const buff = this.buffs.get(key); return buff && buff.until > this.time ? buff.value : 0; },
    schedule(delay, fn) { this.scheduled.push({ at: this.time + delay, fn }); },
    recomputeStats() {},
    // One native step: scheduled work, the enemy loop with launch flights, then tick hooks.
    step(native, delta = 1 / 60) {
      this.time += delta;
      const due = this.scheduled.filter(item => item.at <= this.time + 1e-9);
      this.scheduled = this.scheduled.filter(item => !due.includes(item));
      for (const item of due) item.fn();
      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const flight = advanceLaunch(this, enemy, delta), x = enemy.x, y = enemy.y;
        enemy.x += enemy.kx * delta;
        enemy.y += enemy.ky * delta;
        if (flight) resolveLaunch(this, enemy, flight, x, y);
      }
      for (const tick of native.hooks.tick) tick(this, delta);
    },
    hitsOf(filter) {
      return this.hits.filter(hit => Object.entries(filter).every(([key, value]) => hit[key] === value));
    }
  };
  return game;
}

function fakeNative() {
  class Skill {
    constructor(id) { this.id = id; this.level = 1; this.up = { count: 0 }; this.timer = 0; }
    mod() { return { dmg: 0, area: 0, count: this.up.count, duration: 0, cone: 0, hit: { src: this.id } }; }
    power() { return 1; }
    poisonX() { return 1; }
    update() {}
  }
  class MeleeSkill extends Skill {
    constructor(id, cfg) { super(id); this.cfg = cfg; }
    hitDamage(game) { return this.cfg.dmg(this.level) * (1 + this.mod(game).dmg); }
    hitOpts(game) { return { ...this.mod(game).hit }; }
    reach() { return this.cfg.range(this.level); }
    pick(game, count) {
      const distance = enemy => Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
      return game.enemies.filter(enemy => !enemy.dead && distance(enemy) <= this.reach(game))
        .sort((left, right) => distance(left) - distance(right)).slice(0, count);
    }
  }
  class BuffSkill extends Skill {
    constructor(id, cooldown, onFire, caps = ["cd", "duration"]) { super(id); this.onFire = onFire; this.caps = caps; }
    aspects() { return this.caps; }
    dur() { return 1; }
    fire(game) { return this.onFire(game, this.level, this); }
  }
  class ProjectileSkill extends Skill {
    constructor(id, cfg) { super(id); this.cfg = cfg; }
    fire() { return true; }
  }
  const skills = {
    brandish_spear: { create: () => ({ cfg: { cone: { fx() {} } } }) },
    spear_boomerang: { create: () => ({ cfg: { view() {}, hit() {}, sound: "spear" } }) }
  };
  const generic = () => ({ text: () => "", mod() {} });
  return {
    skills, MeleeSkill, BuffSkill, ProjectileSkill,
    hooks: { start: [], tick: [], hurt: [], hit: [], cast: [], damageMult: [] },
    referenceCooldowns: {}, targeting: {}, skillTags: {}, skillUpgrades: {}, castMetadata: {}, deityEffects: {},
    translations: { en: {}, "zh-TW": {}, "pt-BR": {}, ja: {}, es: null },
    settings: { lang: "en" },
    registerSkill(id, name, icon, describe, create) { skills[id] = { id, name, icon, desc: describe, create: () => create(id) }; },
    deityDamage: generic, deityArea: generic, deityHaste: generic, deityDuration: generic,
    constant: value => () => value,
    relativeScale: (base, perLevel) => level => base * (1 + perLevel * (level - 1)),
    faceTarget() {}, animateAttack() {}, sound: { play() {} },
    liftEffect: effect => effect, ringBurstEffect: () => null
  };
}

function knight() {
  const native = fakeNative();
  registerKnight(native);
  const game = world();
  const equip = id => {
    const skill = native.skills[id].create();
    game.weapons.push(skill);
    return skill;
  };
  return { native, game, equip };
}

test("launch flights move the enemy, report each collision once and stop when told to", () => {
  const game = world(), native = { hooks: { tick: [] } };
  const flyer = game.spawn("F", 0, 0), first = game.spawn("A", 60, 0), wall = game.spawn("B", 120, 0);
  const struck = [];
  launchEnemy(game, flyer, {
    dirX: 1, dirY: 0, distance: 200, duration: 0.4, radius: 20,
    onCollide: (_game, _enemy, other) => { struck.push(other.tag); return other === wall; }
  });
  assert.equal(launchEnemy(game, game.spawn("K", 0, 300, { boss: true }), {
    dirX: 1, dirY: 0, distance: 100, duration: 0.2, radius: 20, onCollide() {}
  }), null, "a boss is never launched");
  for (let i = 0; i < 40; i++) game.step(native);
  assert.deepEqual(struck, ["A", "B"]);
  assert.equal(isFlying(flyer), false);
  assert.ok(flyer.x > 95 && flyer.x < 125, `the flight ends at the collision (${flyer.x})`);
  assert.deepEqual([flyer.kx, flyer.ky, first.x], [0, 0, 60]);
});

test("movement and attack speed hooks only react to the Knight state they own", () => {
  const { native, game, equip } = knight();
  assert.equal(basicAttackSpeed(game), 1);
  const quicken = equip("two_hand_quicken");
  assert.equal(quicken.fire(game), true);
  assert.equal(basicAttackSpeed(game), 1.3);
  game.loadout.weapon.wtype = "양손창";
  assert.equal(basicAttackSpeed(game), 1, "spears never gain the bonus");
  assert.equal(quicken.fire(game), false);
  assert.deepEqual(native.skills.two_hand_quicken.weapons, ["양손검"]);
  // Without the Riding buff, moving through an enemy is not a collision.
  equip("riding");
  game.spawn("E", 10, 0);
  game.player.x = 20;
  playerMoved(game, 0, 0, 60);
  assert.equal(game.hits.length, 0);
});

test("bowling bash: clash with inertia deals one collision-class hit per enemy and always ends", () => {
  const { native, game, equip } = knight();
  const skill = equip("bowling_bash");
  game.stats.ext.knightInertia = 1;
  game.deity.bowling_bash = 1;
  for (let row = 0; row < 4; row++) for (let col = -2; col <= 2; col++) game.spawn(`E${row}${col + 2}`, col * 30, 50 + row * 30);
  const boss = game.spawn("K", 0, 200, { boss: true, radius: 20 });
  assert.equal(skill.fire(game), true);
  for (let i = 0; i < 240; i++) game.step(native);
  const classes = {};
  for (const hit of game.hits) if (hit.part === "Collision" || hit.part === "Clash") classes[hit.enemy] = (classes[hit.enemy] ?? 0) + 1;
  assert.ok(Object.keys(classes).length >= 4, "the crowd collides");
  for (const [tag, count] of Object.entries(classes)) assert.equal(count, 1, tag);
  assert.equal(game.enemies.some(isFlying), false, "no flight is left running");
  assert.deepEqual([boss.x, boss.y], [0, 200], "a boss is struck, never thrown");
  const direct = game.hitsOf({ src: "bowling_bash", part: null }).length;
  assert.ok(game.hits.length <= direct + game.enemies.length, "collision damage is linear in the number of enemies");
  assert.ok(bowlingBashConfig.maxTransfers > 0);
});

test("riding rams on a fresh contact, never on every overlapping step, and never without movement", () => {
  const { native, game, equip } = knight();
  const riding = equip("riding");
  assert.equal(riding.fire(game), true);
  const boss = game.spawn("K", 0, 60, { boss: true, radius: 20 });
  const rams = () => game.hitsOf({ src: "riding", part: null });
  // Standing inside the boss, then being teleported onto it.
  for (let i = 0; i < 60; i++) game.step(native);
  game.player.y = 60;
  for (let i = 0; i < 60; i++) game.step(native);
  assert.equal(rams().length, 0);
  // Riding back and forth across it for three seconds.
  let direction = 1;
  for (let i = 0; i < 180; i++) {
    const from = game.player.y;
    if (Math.abs(game.player.y - boss.y + direction * 3) > 30) direction = -direction;
    game.player.y += direction * 3;
    playerMoved(game, 0, from, 60);
    game.step(native);
  }
  const times = rams().map((_hit, index) => index);
  assert.ok(times.length >= 3 && times.length <= Math.ceil(3 / ridingConfig.stuckInterval) + 1,
    `one ram per minimum interval while in contact (${times.length})`);
  assert.deepEqual(riding.upgradeAspects(), ["dmg", "cd", "duration"]);
});

test("brandish finals share one sustained state and one hit per enemy per cycle", () => {
  const { native, game, equip } = knight();
  const skill = equip("brandish_spear");
  const front = game.spawn("F", 0, 100, { boss: true });
  game.spawn("B", 0, -100, { boss: true });
  const run = ext => {
    Object.assign(game.stats.ext, { knightLanceDance: 0, knightSkirmish: 0 }, ext);
    game.hits.length = 0;
    skill.update(0, game);
    assert.equal(skill.fire(game), true);
    // A second cast while active must not create a second instance.
    skill.fire(game);
    for (let i = 0; i < 400; i++) game.step(native);
    return game.hitsOf({ enemy: "F", part: null }).length;
  };
  assert.deepEqual(skill.upgradeAspects(), ["dmg", "cd", "area"]);
  game.hits.length = 0;
  skill.fire(game);
  assert.equal(game.hits.length, 1, "an instant sweep hits what is in front once");
  const cycles = Math.floor(brandishSpearConfig.danceDuration / brandishSpearConfig.danceInterval);
  const dance = run({ knightLanceDance: 1 });
  assert.ok(dance >= cycles && dance <= cycles + 1, `dance: ${dance}`);
  assert.deepEqual(skill.upgradeAspects(), ["dmg", "cd", "area", "duration"]);
  assert.equal(run({ knightSkirmish: 1 }), 1, "skirmish hits each enemy once");
  const both = run({ knightLanceDance: 1, knightSkirmish: 1 });
  assert.ok(both >= cycles && both <= cycles + 1, `both finals: one hit per cycle (${both})`);
  assert.equal(game.hitsOf({ enemy: "B" }).length, 0, "never turns toward an enemy behind");
  assert.equal(front.dead, false);
  assert.equal(typeof native.skills.brandish_spear.create().cfg.cone.fx, "function", "Ninja borrows this cone visual");
});

function talentNative() {
  const helper = (name, maxRank) => ({ name, maxRank, desc: () => "" });
  const native = {
    settings: { lang: "en" },
    skills: new Proxy({}, { get: (_target, id) => ({ icon: `icon_${String(id)}`, name: String(id), desc: () => "skill" }) }),
    translate: text => text,
    talentPosition: (row, col, key, spec, req) => ({ ...spec, row, col, key, req }),
    withIcon: (spec, icon) => ({ ...spec, icon }),
    withWeaponRestriction: (spec, weapons) => ({ ...spec, weapons }),
    standardTalent: (name, _icon, _stat, maxRank = 5) => helper(name, maxRank),
    skillDamageTalent: (name, _skill, _per, maxRank = 3) => helper(name, maxRank),
    cooldownTalent: (name, _skill, _per, maxRank = 3) => helper(name, maxRank),
    rangeTalent: (name, _skill, _per, maxRank = 3) => helper(name, maxRank),
    countTalent: (name, _skill, _per, maxRank = 3) => helper(name, maxRank),
    hitModifierTalent: (name, _skill, _hit, desc, maxRank = 3) => ({ name, maxRank, desc }),
    skillModifierTalent: (name, icon, _skill, _per, desc, maxRank = 3) => ({ name, icon, maxRank, desc }),
    stunHitModifier: chance => rank => ({ stun: 1, stunChance: chance * rank }),
    basicAttackKey: "basic", learnableSkills: {}
  };
  return new Proxy(native, { get: (target, key) => key in target ? target[key] : () => ({}) });
}

test("knight tree: layout, final talents and readable arrows", () => {
  const native = talentNative(), tree = createTalentTree(native);
  assert.equal(tree.length, 3);
  assert.deepEqual(native.learnableSkills.knight.slice().sort(),
    ["bowling_bash", "brandish_spear", "pierce", "riding", "spear_boomerang", "two_hand_quicken"]);
  const retired = /^(s[12]([ab]([123f]))?|p[1-6])$/;
  for (const [index, branch] of tree.entries()) {
    const nodes = branch.talents, byKey = Object.fromEntries(nodes.map(node => [node.key, node]));
    assert.equal(nodes.length, 25);
    assert.equal(new Set(nodes.map(node => `${node.row}:${node.col}`)).size, 25, "one talent per cell");
    assert.equal(Object.keys(byKey).length, 25);
    assert.ok(nodes.every(node => node.row >= 0 && node.row <= 9 && node.col >= 0 && node.col <= 4));
    assert.ok(nodes.every(node => !retired.test(node.key)), "retired native keys are not reused");
    // The native riding talent ID keeps the mounted sprite and old saves working.
    assert.equal(nodes.some(node => node.key === "p0"), index === 0);
    const learns = nodes.filter(node => node.learn);
    assert.equal(learns.length, 2);
    const finals = nodes.filter(node => node.row === 9);
    assert.equal(finals.length, 4);
    for (const skill of learns.map(node => node.learn)) {
      const pair = finals.filter(node => node.path.startsWith(`${skill}.`));
      assert.equal(pair.length, 2, `${skill} has two final talents`);
      assert.notEqual(pair[0].path, pair[1].path);
      for (const node of pair) {
        assert.deepEqual([node.maxRank, node.isUltimate, node.exclusiveGroup, node.ultimatePointRequirement],
          [1, true, `knight-${skill}`, 45]);
        assert.ok(branch.paths[node.path], "the path is named");
        // Every final leads back to the node that teaches its skill.
        let step = node;
        while (step.req) { assert.ok(!step.path || step.path === node.path); step = byKey[step.req]; }
        assert.equal(step.learn, skill);
      }
    }
    for (const node of nodes.filter(item => item.req)) {
      const from = byKey[node.req];
      assert.ok(from.row < node.row && Math.abs(from.col - node.col) <= 1, `${node.key}: arrow goes down`);
      const crossed = nodes.filter(other => from.col === node.col && other.col === node.col &&
        other.row > from.row && other.row < node.row);
      assert.deepEqual(crossed.map(other => other.key), [], `${node.key}: arrow passes through no talent`);
    }
    for (const language of KNIGHT_LANGUAGES) {
      native.settings.lang = language;
      for (const node of nodes) {
        assert.ok(knightText(language, node.name), `${language}: ${node.key} name`);
        const description = node.desc(node.maxRank);
        assert.doesNotMatch(description, /\{\w+\}|undefined|NaN/, `${language}: ${node.key}`);
      }
      assert.ok(knightText(language, branch.name) && knightText(language, branch.desc));
      for (const path of Object.values(branch.paths)) assert.ok(knightText(language, path.name) && knightText(language, path.desc));
    }
    native.settings.lang = "en";
  }
});

test("knight tree: both final talents of a branch fit in fifty points and retired talents are refunded", () => {
  const stage = createTalentTree(talentNative());
  for (const [branch, tree] of stage.entries()) {
    const nodes = tree.talents.map(node => ({ ...node, id: `knight.${branch}.${node.key}`, job: "knight", branch,
      req: node.req && `knight.${branch}.${node.req}` }));
    const byId = Object.fromEntries(nodes.map(node => [node.id, node]));
    const spent = points => Object.values(points).reduce((sum, rank) => sum + rank, 0);
    const native = {
      talentNodes: byId,
      getJobLineage: job => [job],
      getClassDefinition: () => ({ rank: 2 }),
      isTalentRouteAllowed: () => true,
      // Native path rule: one path per skill inside a branch.
      meetsTalentPath: (node, points) => !node.path || !nodes.some(other => other.path && other.path !== node.path &&
        other.path.split(".")[0] === node.path.split(".")[0] && (points[other.id] ?? 0) > 0),
      talentRowRequirement: (_job, index, row) => index === 0 && row === 1 ? 2 : index === 0 && row === 4 ? 19 : row * 5,
      availableTalentPoints: (_job, _level, points) => 50 - spent(points),
      branchSpentPoints: (_job, _branch, points) => spent(points),
      pointsAtOrAboveTalentRow: (node, points) =>
        nodes.filter(other => other.row >= node.row).reduce((sum, other) => sum + (points[other.id] ?? 0), 0),
      meetsTalentPrerequisites: (node, points) => !node.req || (points[node.req] ?? 0) >= byId[node.req].maxRank
    };
    const rules = createUltimateRules(native), progression = createTalentProgression(native, rules);
    const finals = nodes.filter(node => node.row === 9), skills = [...new Set(finals.map(node => node.path.split(".")[0]))];
    for (const first of finals.filter(node => node.path.startsWith(skills[0]))) {
      for (const second of finals.filter(node => node.path.startsWith(skills[1]))) {
        const wanted = nodes.filter(node => node.learn || node.path === first.path || node.path === second.path)
          .sort((left, right) => left.row - right.row);
        const filler = nodes.filter(node => !node.path && !node.learn).sort((left, right) => left.row - right.row);
        const points = {};
        const add = node => progression.canAllocateTalent(node, "knight", 50, points) && (points[node.id] = (points[node.id] ?? 0) + 1);
        while (!(points[first.id] && points[second.id])) {
          assert.ok(wanted.some(add) || filler.some(add), `${first.id} + ${second.id}: stuck at ${spent(points)} points`);
        }
        assert.ok(spent(points) <= 50);
        assert.equal(progression.validateTalentPoints(points), true);
        // The other final talent of each skill is locked out.
        const rival = finals.find(node => node !== first && node.path.startsWith(skills[0]));
        assert.equal(rules.ultimateLockReason(rival, points, "knight").id, first.id);
        assert.equal(progression.canAllocateTalent(rival, "knight", 50, points), false);
      }
    }
    if (branch === 0) {
      const migration = createTalentMigration(native, progression, rules);
      const restored = migration.restoreTalentPoints(Object.entries({
        "knight.0.p0": 1, "knight.0.s1": 1, "knight.0.s1a1": 3, "knight.0.s1af": 1, "knight.0.p1": 4, "knight.2.s2bf": 1
      }), "knight", 50);
      assert.deepEqual(restored, { "knight.0.p0": 1 }, "only the riding talent maps onto the new tree");
    }
  }
});

test("knight text has every row in five languages with matching placeholders", () => {
  assert.deepEqual(KNIGHT_LANGUAGES, ["en", "zh-TW", "es", "pt-BR", "ja"]);
  const placeholders = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join(",");
  const rows = [
    ...Object.entries(skillNames), ...Object.entries(talentNames), ...Object.entries(messages),
    ...branches.flatMap((branch, index) => [[`branch.${index}`, branch.name], [`branchDesc.${index}`, branch.desc]]),
    ...Object.entries(paths).flatMap(([id, path]) => [[`path.${id}`, path.name], [`pathDesc.${id}`, path.desc]])
  ];
  for (const [key, row] of rows) {
    assert.equal(row.length, 5, key);
    assert.ok(row.every(text => typeof text === "string" && text.trim()), key);
    assert.equal(new Set(row.map(placeholders)).size, 1, `${key}: placeholders differ between languages`);
  }
  assert.equal(Object.keys(talentNames).length, 69, "75 talents minus the six learn nodes that use skill names");
  assert.equal(knightText("zh-TW", "mochi.knight.skill.pierce"), "長矛刺擊");
  assert.equal(knightText("ja", "mochi.knight.path.riding.light"), "軽騎兵");
  assert.equal(knightText("en", "mochi.swordsman.skill.bash"), undefined);
  assert.equal(knightText("en", "Defense"), undefined);
  assert.equal(knightMessage("fr", "level.damage", { n: 20 }), "+20% damage.", "unknown languages fall back to English");
  assert.throws(() => knightMessage("en", "missing"), /Unknown knight message/);
});
