// Generic Dev Mode combat test harness for any job.
// Appends a small test API to the validated main bundle of an isolated session,
// freezes the real-time loop, and advances the native game with a fixed step.
import { chromium } from "playwright";
import { validatedBundle } from "./bundle.mjs";
import { launchDevSession } from "./launcher.mjs";

const harness = `
globalThis.__devCombatTest = (() => {
  const api = {
    hits: [],
    jobIndex(id) {
      return [...Wt, ...za].findIndex(job => job.id === id);
    },
    async begin(stage = "prontera") {
      await Zi(st(Tn()[0].id), undefined, An, stage);
      await W.world3d.whenReady();
    },
    start() {
      const game = W;
      game.advance = () => {};
      game.god = true;
      api.home = { x: game.player.x, y: game.player.y };
      const damageEnemy = game.damageEnemy;
      game.damageEnemy = function (enemy, amount, hit) {
        const before = enemy.hp;
        const result = damageEnemy.call(this, enemy, amount, hit);
        api.hits.push({
          enemy: enemy.__tag, src: hit.src, part: hit.part ?? null, amount,
          dealt: before - enemy.hp, final: hit.final === true, time: this.time
        });
        return result;
      };
      api.clear();
    },
    game: () => W,
    hero: () => Ht,
    talents: () => It,
    skills: () => we,
    // Switch the game language; names and descriptions are resolved lazily.
    language(code) { const previous = Be.lang; Be.lang = code; return previous; },
    unitsPerMeter: () => Us,
    step(count = 1) { for (let i = 0; i < count; i++) W.tick(1 / 60); },
    seconds(value) { api.step(Math.round(value * 60)); },
    // Rebuild the loadout exactly as the Dev panel does, optionally with another weapon type.
    setup({ talents = {}, weapon } = {}) {
      const loadout = yg({ ...Ht, talents });
      if (weapon) Object.defineProperty(loadout, "weapon", {
        configurable: true, writable: true, value: { ...loadout.weapon, wtype: weapon }
      });
      W.loadout = loadout;
      W.recomputeStats();
    },
    deity(levels = {}) { W.runItems.deityLevel = id => levels[id] ?? 0; },
    // Equip exactly these skills (plus the basic attack), removing the others the way the Dev panel does.
    grant(ids) {
      for (const weapon of [...W.weapons]) {
        if (weapon.id === W.basicAttack || ids.includes(weapon.id)) continue;
        weapon.clearScene(W);
        weapon.destroy(W);
        W.weapons.splice(W.weapons.indexOf(weapon), 1);
        W.hitElem.delete(weapon.id);
        W.slots.splice(0, W.slots.length, ...W.slots.filter(slot => slot !== weapon.id));
      }
      W.grantSkills(ids.filter(id => !W.weapons.some(weapon => weapon.id === id)));
      for (const id of ids) if (!api.skill(id)) throw new Error("skill was not granted: " + id);
    },
    skill(id) { return W.weapons.find(weapon => weapon.id === id); },
    // Only the skills under test may act.
    hold(except = []) {
      for (const weapon of W.weapons) if (!except.includes(weapon.id)) weapon.timer = 1e9;
    },
    clear() {
      for (const enemy of [...W.enemies]) { enemy.__tag = null; W.vanishEnemy(enemy); }
      W.pulls = [];
      W.keys.clear();
      // Vanishing enemies still take part in native separation until they are removed.
      api.hold();
      for (let i = 0; i < 240 && W.enemies.length; i++) W.tick(1 / 60);
      if (W.enemies.length) throw new Error("enemies were not removed");
      // Every scenario starts from the same open ground.
      W.player.x = api.home.x; W.player.y = api.home.y;
      api.hits.length = 0;
    },
    async spawn(tag, id, dx, dy, { boss = false, hp = 1e9, moving = false } = {}) {
      const def = Xe[id];
      await re.loadSheets([def.sprite ?? id]);
      const x = W.player.x + dx, y = W.player.y + dy;
      const enemy = boss ? W.spawnBoss(id, x, y, false) : W.spawnEnemy(id, 1, false, { x, y });
      if (!enemy) throw new Error("spawn failed: " + id);
      enemy.x = x; enemy.y = y;
      enemy.__tag = tag;
      enemy.maxHp = enemy.hp = hp;
      if (!moving) enemy.speedMult = 0;
      // Same controls as the Dev panel's "stop attacks": no damage and no boss AI.
      enemy.def = { ...enemy.def, damage: 0, ranged: null, bossMelee: null };
      W.bossBrains.delete(enemy);
      enemy.attackCd = 0;
      // Area queries read the spatial grid, which the native loop rebuilds once per step.
      W.rebuildGrid();
      return enemy;
    },
    enemy(tag) { return W.enemies.find(enemy => enemy.__tag === tag); },
    // Put an enemy back where the scenario wants it, without any leftover knockback.
    pin(tag, dx, dy) {
      const enemy = api.enemy(tag);
      enemy.x = W.player.x + dx; enemy.y = W.player.y + dy;
      enemy.kx = enemy.ky = 0;
      W.rebuildGrid();
    },
    info(tag) {
      const enemy = api.enemy(tag), player = W.player;
      return enemy
        ? { x: enemy.x - player.x, y: enemy.y - player.y, hp: enemy.hp, dead: enemy.dead, stunned: enemy.stunUntil > W.time }
        : null;
    },
    hitsOf(filter = {}) {
      return api.hits.filter(hit => Object.entries(filter).every(([key, value]) => hit[key] === value));
    },
    face(x, y) { W.player.facingX = x; W.player.facingY = y; },
    describe() {
      return {
        job: Ht.job, weapon: W.loadout.weapon?.wtype, basic: W.basicAttack,
        weapons: W.weapons.map(weapon => weapon.id), maxSkills: W.maxSkills,
        pool: [...new Set((W.script.waves ?? []).flatMap(wave => wave.pool ?? []))],
        bosses: (W.script.bosses ?? []).map(boss => boss.id), speed: W.stats.speedMult, state: W.state
      };
    }
  };
  return api;
})();
globalThis.__knightTest = globalThis.__devCombatTest;`;

export async function launchJobSession({ job = "knight", name = `Dev_${job}`, stage = "prontera", headless = true } = {}) {
  const bundle = await validatedBundle("ro-survivors-frontend-2026-12-02");
  const launch = chromium.launch;
  const errors = [];
  chromium.launch = async function (...args) {
    const browser = await launch.apply(chromium, args);
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (...contextArgs) => {
      const context = await newContext(...contextArgs);
      const newPage = context.newPage.bind(context);
      context.newPage = async (...pageArgs) => {
        const page = await newPage(...pageArgs);
        page.on("pageerror", error => errors.push(String(error.stack ?? error)));
        await page.route(`**${bundle.path}`, route => route.fulfill({
          contentType: "text/javascript", body: `${bundle.body}
${harness}`
        }));
        return page;
      };
      return context;
    };
    return browser;
  };
  let session;
  try {
    session = await launchDevSession({ headless });
  } finally {
    chromium.launch = launch;
  }
  const page = session.page;
  await page.locator("#btn-create").click();
  const index = await page.evaluate(id => globalThis.__devCombatTest.jobIndex(id), job);
  if (index < 0) throw new Error(`Job "${job}" not found in character creation list`);
  await page.locator("#cc-jobs .job-btn").nth(index).click();
  await page.locator("#cc-name").fill(name);
  await page.locator("#cc-ok").click();
  await page.locator("#charselect:not(.hidden)").waitFor();
  await page.evaluate(targetStage => globalThis.__devCombatTest.begin(targetStage), stage);
  // The Dev panel binds the world and turns off natural spawning and leveling.
  await page.locator("#mochi-dev-toggle").waitFor({ state: "visible", timeout: 30000 });
  await page.evaluate(() => globalThis.__devCombatTest.start());
  return { session, page, errors };
}
