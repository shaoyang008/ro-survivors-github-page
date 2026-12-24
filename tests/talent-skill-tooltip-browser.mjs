import assert from "node:assert/strict";
import { launchDevSession } from "../dev-launcher/launcher.mjs";

const session = await launchDevSession({ headless: true });
try {
  const page = await session.context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" && message.text().includes("Unable to render skill details")) errors.push(message.text());
  });
  await page.goto(new URL("/talents.html", session.origin).href);
  await page.locator('.lang button[data-l="zh-TW"]').click();

  await page.locator('.job[data-job="merchant"]').first().click();
  await page.locator('.skill[data-s="mammonite"]').hover();
  let text = await page.locator("#tip").innerText();
  assert.match(text, /傷害類型：物理/);
  assert.match(text, /技能基礎 142\.5 × 1\.85/);
  assert.match(text, /冷卻：4\.5 s/);
  assert.match(text, /距離：2\.5 m/);
  assert.match(text, /神祇\n\+20% 傷害/);
  assert.equal(await page.locator("#tip .skill-deity > b").evaluate(element => getComputedStyle(element).color), "rgb(195, 54, 54)");

  await page.locator('.job[data-job="swordsman"]').first().click();
  await page.locator('.skill[data-s="sword_mastery"]').hover();
  text = await page.locator("#tip").innerText();
  assert.match(text, /100% 普攻傷害／每下 × 2/);
  assert.match(text, /冷卻：4 s/);
  assert.match(text, /依武器攻擊距離/);
  assert.match(text, /神祇\n連擊完成時發動終結斬擊/);

  await page.locator('.skill[data-s="magnum"]').hover();
  text = await page.locator("#tip").innerText();
  assert.match(text, /物理 · 火屬性/);
  assert.match(text, /冷卻：10 s/);
  assert.match(text, /距離：2\.4 m \(半徑\)/);
  assert.match(text, /5 秒內造成額外瞬間火屬性傷害/);

  await page.locator('.skill[data-s="auto_berserk"]').hover();
  text = await page.locator("#tip").innerText();
  assert.match(text, /物理傷害提高 25%、攻擊速度提高 20%/);
  assert.match(text, /血色裂地：狂暴期間自主移動/);

  await page.locator('.job[data-job="chunin"]').first().click();
  for (const [id, deity] of [
    ["huuma", "裂空風魔"], ["throw_zeny", "孤注一擲"], ["lightning_strike", "雷遁鎧甲"],
    ["blaze_field", "炎柱地獄"], ["water_escape", "渦潮"], ["illusionary_clone", "自律分身"],
    ["final_strike", "血之護身"],
  ]) {
    await page.locator(`.skill[data-s="${id}"]`).hover();
    const tip = await page.locator("#tip").innerText();
    assert.ok(tip.includes(deity), `${id}: ${tip}`);
    assert.doesNotMatch(tip, /Rending Huuma|All or Nothing|Autonomous Clone|Blood Aegis/);
  }
  const nativeText = await page.evaluate(async () => {
    const engine = await import("./build/soul_linker-JI7_ZzFw.js");
    const ids = ["huuma", "throw_zeny", "illusionary_clone", "final_strike", "auto_berserk"];
    return Object.fromEntries(ids.map(id => [id, {
      description: engine.g[id].desc(1),
      deity: engine.dk.deityTexts(engine.g[id].create(), 1),
    }]));
  });
  assert.match(nativeText.auto_berserk.description, /物理傷害提高 25%/);
  assert.match(nativeText.auto_berserk.deity[0], /血色裂地/);
  assert.match(nativeText.huuma.deity.at(-1), /150%.*50%/);
  assert.match(nativeText.throw_zeny.deity[0], /20%.*3倍/);
  assert.match(nativeText.illusionary_clone.deity[0], /自律分身/);
  assert.match(nativeText.final_strike.deity[0], /50%.*4秒/);

  await page.locator('.lang button[data-l="en"]').click();
  await page.locator('.skill[data-s="final_strike"]').hover();
  assert.match(await page.locator("#tip").innerText(), /Blood Aegis/);
  await page.locator('.job[data-job="swordsman"]').first().click();
  await page.locator('.skill[data-s="auto_berserk"]').hover();
  text = await page.locator("#tip").innerText();
  assert.match(text, /Cooldown：20 s/);
  assert.match(text, /Deity\nBlood Fissure: moving during Auto Berserk/);

  const coverage = await page.evaluate(async () => {
    const engine = await import("./build/soul_linker-JI7_ZzFw.js");
    const { renderTalentSkillTooltip } = await import("./mochi-skills/talent-skill-tooltip.js");
    const ids = [...new Set([
      ...engine.J.flatMap(job => [job.start, ...(engine.f[job.id] ?? [])]),
      ...Object.values(engine.L).flat(),
    ])].filter(id => engine.g[id]?.kind === "weapon");
    return { count: ids.length, missing: ids.filter(id => !renderTalentSkillTooltip(id).includes('class="skill-deity"')) };
  });
  assert.ok(coverage.count > 100);
  assert.deepEqual(coverage.missing, []);

  await page.mouse.move(0, 0);
  await page.setViewportSize({ width: 375, height: 240 });
  const endure = page.locator('.skill[data-s="endure"]');
  await endure.scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await endure.hover();
  const tip = page.locator("#tip");
  assert.ok(await tip.isVisible());
  const bounds = await tip.evaluate(element => ({
    height: element.getBoundingClientRect().height,
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
  }));
  assert.ok(bounds.height <= 224);
  assert.ok(bounds.scrollHeight > bounds.clientHeight);
  await tip.hover({ position: { x: 8, y: 8 } });
  assert.ok(await tip.isVisible());
  await tip.evaluate(element => { element.scrollTop = element.scrollHeight; });
  assert.ok(await tip.evaluate(element => element.scrollTop > 0));
  assert.deepEqual(errors, []);
  console.log(`Talent skill tooltips: ${coverage.count} skills, translations and compact viewport passed.`);
} finally {
  await session.close();
}
