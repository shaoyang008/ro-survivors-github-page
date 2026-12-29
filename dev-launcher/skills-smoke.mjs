import assert from "node:assert/strict";
import { chromium } from "playwright";
import { validatedBundle } from "./bundle.mjs";
import { launchDevSession } from "./launcher.mjs";

const bundle = await validatedBundle("ro-survivors-frontend-2026-12-02");
const launch = chromium.launch.bind(chromium);
chromium.launch = async (...args) => {
  const browser = await launch(...args);
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...contextArgs) => {
    const context = await newContext(...contextArgs);
    const newPage = context.newPage.bind(context);
    context.newPage = async (...pageArgs) => {
      const page = await newPage(...pageArgs);
      await page.route(`**${bundle.path}`, route => route.fulfill({
        contentType: "text/javascript",
        body: `${bundle.body}
globalThis.__devSkillTest = {
  async start() {
    await Zi(st(Tn()[0].id), undefined, An, "prontera");
    await W.world3d.whenReady();
  },
  grant(ids) { W.grantSkills(ids); },
  game() { return W; },
  skill(id) { return W.weapons.find(weapon => weapon.id === id); },
  hero() { return Ht; },
  jobIndex(id) { return [...Wt, ...za].findIndex(job => job.id === id); },
  starterGear() {
    const character = st(Tn()[0].id);
    return {
      expected: zu[character.job] ?? zu[_e(character.job).base ?? ""] ?? [],
      actual: character.inventory.filter(item => item.owner === character.id).map(item => item.itemId),
      equipped: Object.values(character.equipped).map(uid => character.inventory.find(item => item.uid === uid)?.itemId),
      starterGiven: character.starterGiven
    };
  },
  knightCapstones() {
    return Object.values(It).filter(node => node.job === "knight" && !node.advanced &&
      node.row === 9 && node.maxRank === 1 && node.path && we[node.path.split(".")[0]])
      .map(node => ({ id: node.id, skill: node.path.split(".")[0] }));
  },
  async firstJobPoints() {
    const engine = await import(".${bundle.engine.path.replace(/^\/build/, "")}");
    return engine.gS(Ht.job, Ht.jobLevel, Ht.talents, "ninja");
  }
};`
      }));
      return page;
    };
    return context;
  };
  return browser;
};

async function createCharacter(page, jobName) {
  await page.locator("#btn-create").click();
  await page.locator("#cc-jobs .job-btn").filter({ hasText: jobName }).click();
  assert.equal(await page.locator("#mochi-dev-job-level-create").inputValue(), "50");
  assert.doesNotMatch(await page.locator("#cc-jobinfo").innerText(), /legendario|legendary|傳說/i);
  await page.locator("#cc-name").fill("DevSkillTest");
  await page.locator("#cc-ok").click();
  await page.locator("#charselect:not(.hidden)").waitFor();
}

async function openSkill(page, index, id) {
  await page.locator(".mochi-dev-slot").nth(index).click();
  await page.locator(`#mochi-dev-capstone-${id}`).waitFor();
}

async function applyCapstone(page, id, talent) {
  await page.locator(`#mochi-dev-capstone-${id}`).selectOption(talent);
  await page.locator(`.mochi-dev-card:has(#mochi-dev-capstone-${id}) > button:last-child`).click();
}

let session;
try {
  session = await launchDevSession({ headless: true });
  const page = session.page;
  await page.locator("#btn-create").click();
  await page.locator("#cc-jobs .job-btn").filter({ hasText: "忍者" }).click();
  assert.equal(await page.locator("#mochi-dev-job-level-create").inputValue(), "50");
  assert.ok(await page.locator("#cc-jobs .job-btn").filter({ hasText: "中忍" }).isVisible());
  await page.locator("#cc-cancel").click();
  await page.locator("#charselect:not(.hidden)").waitFor();
  await createCharacter(page, "中忍");
  const chuninGear = await page.evaluate(() => globalThis.__devSkillTest.starterGear());
  assert.deepEqual(chuninGear.expected, [1201, 2301]);
  assert.deepEqual(chuninGear.actual, chuninGear.expected);
  assert.deepEqual(chuninGear.equipped.sort(), [...chuninGear.expected].sort());
  assert.equal(chuninGear.starterGiven, true);
  await page.evaluate(() => globalThis.__devSkillTest.start());
  await page.locator("#mochi-dev-toggle").waitFor({ state: "visible", timeout: 30000 });
  await page.locator("#mochi-dev-toggle").click();
  assert.equal(await page.evaluate(() => globalThis.__devSkillTest.firstJobPoints()), 50);
  assert.equal(await page.evaluate(() => globalThis.__devSkillTest.game().classDef.id), "chunin");
  await page.evaluate(() => {
    globalThis.__devSkillTest.grant(["final_strike", "huuma", "blaze_field", "water_escape", "lightning_strike"]);
    const weapon = globalThis.__devSkillTest.game().weapons.find(item => item.id === "final_strike");
    const state = weapon.saveState();
    state.effUp.devDamage = 2;
    weapon.loadState(state);
  });
  await page.waitForFunction(() => document.querySelectorAll(".mochi-dev-slot.filled").length >= 6);
  const choices = [
    [1, "final_strike", "chunin.0.sacrificial_strike", "ninja_chunin_sacrificial_strike_final"],
    [2, "huuma", "chunin.2.cross_return", "ninja_chunin_cross_return_final"],
    [3, "blaze_field", "chunin.1.blazing_burn", "ninja_chunin_blazing_burn"],
    [4, "water_escape", "chunin.1.deepwater_pressure", "ninja_chunin_deepwater_pressure"],
    [5, "lightning_strike", "chunin.1.fourfold_thunder", "ninja_chunin_fourfold_thunder"]
  ];
  for (const [index, id, talent, stat] of choices) {
    await openSkill(page, index, id);
    const controls = await page.locator('[id^="mochi-dev-up-"]').evaluateAll(nodes => nodes.map(node => node.id));
    assert.ok(!controls.some(key => /-(devDamage|devHaste|devArea|projectileCount)$/.test(key)));
    assert.ok(controls.some(key => key.endsWith("-cd")));
    await applyCapstone(page, id, talent);
    await page.waitForFunction(key => globalThis.__devSkillTest.game().stats.ext[key] === 1, stat);
  }
  await openSkill(page, 1, "final_strike");
  await applyCapstone(page, "final_strike", "chunin.0.flash_strike");
  await page.waitForFunction(() => globalThis.__devSkillTest.game().stats.ext.ninja_chunin_flash_strike_final === 1);
  const result = await page.evaluate(() => {
    const game = globalThis.__devSkillTest.game();
    const weapon = game.weapons.find(item => item.id === "final_strike");
    return {
      oldStrike: game.stats.ext.ninja_chunin_sacrificial_strike_final ?? 0,
      huuma: game.stats.ext.ninja_chunin_cross_return_final,
      blaze: game.stats.ext.ninja_chunin_blazing_burn,
      water: game.stats.ext.ninja_chunin_deepwater_pressure,
      lightning: game.stats.ext.ninja_chunin_fourfold_thunder,
      legacy: weapon.effUp.devDamage,
      legacyEffect: weapon.eff("devDamage"),
      savedTalents: globalThis.__devSkillTest.hero().talents
    };
  });
  assert.deepEqual(result, {
    oldStrike: 0, huuma: 1, blaze: 1, water: 1, lightning: 1, legacy: 2,
    legacyEffect: 0.2, savedTalents: {}
  });
  await page.locator("#mochi-dev-tabs button").first().click();
  await page.getByRole("button", { name: "還原原有天賦" }).click();
  await page.waitForFunction(() => !globalThis.__devSkillTest.game().stats.ext.ninja_chunin_flash_strike_final);
  assert.equal(await page.evaluate(() => globalThis.__devSkillTest.game().stats.ext.ninja_chunin_cross_return_final ?? 0), 0);
  await page.locator("#mochi-dev-tabs button").nth(1).click();
  await openSkill(page, 1, "final_strike");
  for (const [id, talent, stat] of [
    ["illusionary_clone", "chunin.0.phantom_resonance", "ninja_chunin_phantom_resonance_final"],
    ["throw_zeny", "chunin.2.bounty_hunter", "ninja_chunin_bounty_hunter_final"]
  ]) {
    await page.getByRole("button", { name: "移除技能" }).click();
    await page.evaluate(skill => globalThis.__devSkillTest.grant([skill]), id);
    const index = await page.evaluate(skill => globalThis.__devSkillTest.game().slots.indexOf(skill), id);
    assert.ok(index >= 0);
    await page.locator(".mochi-dev-slot").nth(index + 1).locator("img").waitFor();
    await openSkill(page, index + 1, id);
    const controls = await page.locator('[id^="mochi-dev-up-"]').evaluateAll(nodes => nodes.map(node => node.id));
    assert.ok(!controls.some(key => /-(devDamage|devHaste|devArea|projectileCount)$/.test(key)));
    assert.ok(controls.some(key => key.endsWith("-cd")));
    const options = await page.locator(`#mochi-dev-capstone-${id} option`).evaluateAll(nodes =>
      nodes.map(node => node.value).filter(Boolean));
    assert.ok(options.includes(talent));
    await applyCapstone(page, id, talent);
    await page.waitForFunction(key => globalThis.__devSkillTest.game().stats.ext[key] === 1, stat);
    assert.equal(await page.evaluate(key => globalThis.__devSkillTest.hero().talents[key] ?? 0, talent), 0);
  }
  const castChecks = await page.evaluate(() => {
    const api = globalThis.__devSkillTest;
    const game = api.game();
    const original = {
      enemiesInRadius: game.enemiesInRadius, schedule: game.schedule, damageEnemy: game.damageEnemy,
      deityLevel: game.runItems.deityLevel, addBuff: game.addBuff,
      recomputeStats: game.recomputeStats, buffValue: game.buffValue,
      dex: game.stats.dex, castHaste: game.stats.castHaste
    };
    let queries = 0;
    let target = null;
    let hits = 0;
    const buffs = [];
    const scheduled = [];
    const skills = [];
    try {
      game.enemiesInRadius = () => { queries++; return target ? [target] : []; };
      game.schedule = (_delay, callback) => { scheduled.push(callback); };
      game.damageEnemy = () => { hits++; };
      game.runItems.deityLevel = id => id === "lightning_strike" ? 1 : 0;
      game.addBuff = id => { buffs.push(id); };
      game.recomputeStats = () => {};
      game.buffValue = () => 0;
      game.stats.dex = 0;
      game.stats.castHaste = 0;
      const lightning = api.skill("lightning_strike");
      skills.push(lightning);
      lightning.clearScene(game);
      const aim = lightning.aim(game);
      const lightningCast = lightning.release(game, aim);
      const lightningArmor = buffs.includes("mochiLightningArmor");
      scheduled.length = 0;
      target = { x: game.player.x, y: game.player.y };
      const lightningWithTarget = lightning.fire(game);
      for (const callback of scheduled.splice(0)) callback();
      const lightningHits = hits;
      target = null;
      const fields = [];
      for (const id of ["blaze_field", "water_escape"]) {
        const skill = api.skill(id);
        skills.push(skill);
        skill.clearScene(game);
        const duration = skill.finalCastTime(game);
        game.stats.dex = 75;
        const dexDuration = skill.finalCastTime(game);
        game.stats.dex = 0;
        game.stats.castHaste = 0.5;
        const hastedDuration = skill.finalCastTime(game);
        game.stats.castHaste = 0;
        queries = 0;
        skill.beginCast(game);
        skill.tickCast(2.99, game);
        const beforeRelease = queries;
        skill.clearScene(game);
        const interrupted = queries;
        skill.beginCast(game);
        skill.tickCast(2.99, game);
        const beforeFinish = queries;
        skill.tickCast(0.02, game);
        fields.push({ duration, dexDuration, hastedDuration, beforeRelease, interrupted, beforeFinish, afterFinish: queries, tags: skill.tags });
      }
      return { aim: aim?.kind, lightningCast, lightningArmor, lightningWithTarget, lightningHits, fields };
    } finally {
      for (const skill of skills) skill.clearScene(game);
      game.enemiesInRadius = original.enemiesInRadius;
      game.schedule = original.schedule;
      game.damageEnemy = original.damageEnemy;
      game.runItems.deityLevel = original.deityLevel;
      game.addBuff = original.addBuff;
      game.recomputeStats = original.recomputeStats;
      game.buffValue = original.buffValue;
      game.stats.dex = original.dex;
      game.stats.castHaste = original.castHaste;
    }
  });
  assert.equal(castChecks.aim, "self");
  assert.equal(castChecks.lightningCast, true);
  assert.equal(castChecks.lightningArmor, true);
  assert.equal(castChecks.lightningWithTarget, true);
  assert.equal(castChecks.lightningHits, 1);
  for (const field of castChecks.fields) {
    assert.equal(field.duration, 3);
    assert.equal(field.dexDuration, 1.5);
    assert.ok(field.hastedDuration < 3);
    assert.equal(field.beforeRelease, 0);
    assert.equal(field.interrupted, 0);
    assert.equal(field.beforeFinish, 0);
    assert.ok(field.afterFinish > 0);
    assert.ok(field.tags.includes("cast"));
  }
  await page.evaluate(() => {
    const game = globalThis.__devSkillTest.game();
    game.cleanup.find(cleanup => cleanup.name === "releaseCombat")();
    globalThis.__devSkillTest.releasedClass = game.classDef.id;
  });
  assert.equal(await page.evaluate(() => globalThis.__devSkillTest.releasedClass), "ninja");
  await session.close("Chunin skill smoke complete");
  session = await launchDevSession({ headless: true });
  const knight = session.page;
  await knight.locator("#btn-create").click();
  const jobIndex = await knight.evaluate(() => globalThis.__devSkillTest.jobIndex("knight"));
  assert.ok(jobIndex >= 0);
  await knight.locator("#cc-jobs .job-btn").nth(jobIndex).click();
  assert.equal(await knight.locator("#mochi-dev-job-level-create").inputValue(), "50");
  assert.doesNotMatch(await knight.locator("#cc-jobinfo").innerText(), /legendario|legendary|傳說/i);
  await knight.locator("#cc-name").fill("DevKnightTest");
  await knight.locator("#cc-ok").click();
  await knight.locator("#charselect:not(.hidden)").waitFor();
  const knightGear = await knight.evaluate(() => globalThis.__devSkillTest.starterGear());
  assert.deepEqual(knightGear.expected, [1101, 2101, 2301]);
  for (const itemId of knightGear.expected) {
    assert.ok(knightGear.actual.includes(itemId), `expected starter item ${itemId} in knight inventory`);
  }
  assert.ok(knightGear.actual.length > knightGear.expected.length, "expected extra dev starter weapons for knight");
  assert.deepEqual(knightGear.equipped.sort(), [...knightGear.expected].sort());
  assert.equal(knightGear.starterGiven, true);
  await knight.evaluate(() => globalThis.__devSkillTest.start());
  await knight.locator("#mochi-dev-toggle").waitFor({ state: "visible", timeout: 30000 });
  await knight.locator("#mochi-dev-toggle").click();
  const [capstone] = await knight.evaluate(() => globalThis.__devSkillTest.knightCapstones());
  assert.ok(capstone);
  await knight.evaluate(skill => globalThis.__devSkillTest.grant([skill]), capstone.skill);
  const skillIndex = await knight.evaluate(skill => globalThis.__devSkillTest.game().slots.indexOf(skill), capstone.skill);
  assert.ok(skillIndex >= 0);
  await knight.locator("#mochi-dev-tabs button").nth(1).click();
  await openSkill(knight, skillIndex + 1, capstone.skill);
  await knight.evaluate(() => { globalThis.__devSkillTest.previousLoadout = globalThis.__devSkillTest.game().loadout; });
  await applyCapstone(knight, capstone.skill, capstone.id);
  await knight.waitForFunction(() => globalThis.__devSkillTest.game().loadout !== globalThis.__devSkillTest.previousLoadout);
  assert.equal(await knight.evaluate(talent => globalThis.__devSkillTest.hero().talents[talent] ?? 0, capstone.id), 0);
  console.log("Skill smoke passed: character creation, capstones, legacy upgrades and restoration.");
} finally {
  if (session) await session.close("skill smoke cleanup");
}
