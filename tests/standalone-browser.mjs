import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { STANDALONE_GEAR_IDS } from "../ro-survivors-frontend-2026-12-02/standalone-content.js";
import { verifyTalentGates } from "./talent-gates-browser.mjs";
import { verifyFalcon } from "./falcon-browser.mjs";
import { verifyMount } from "./mount-browser.mjs";
import { verifyPyramid } from "./pyramid-browser.mjs";
import { verifyPyramidGameplay } from "./pyramid-gameplay-browser.mjs";
import { verifyPyramidEdges } from "./pyramid-edge-browser.mjs";
import { verifyPyramidModifiers } from "./pyramid-modifier-browser.mjs";
import { verifyPyramidAssets } from "./pyramid-assets-browser.mjs";
import { verifyPyramidNativeCombat } from "./pyramid-native-combat-browser.mjs";
import { verifyPyramidSkillSafety } from "./pyramid-skill-safety-browser.mjs";
import { verifyPyramidBoundaryResources } from "./pyramid-boundary-resources-browser.mjs";
import { verifyPyramidStatusPull } from "./pyramid-status-pull-browser.mjs";
import { verifyPyramidPlayerContinuity } from "./pyramid-player-continuity-browser.mjs";
import { verifyPyramidPacking } from "./pyramid-packing-browser.mjs";
import { verifyPyramidPartyFlow } from "./pyramid-party-flow-browser.mjs";

const repo = fileURLToPath(new URL("../", import.meta.url));
const results = new URL("../test-results/", import.meta.url);
await mkdir(results, { recursive: true });
const server = spawn("python3", ["serve_local.py", "--no-browser", "--port", "0"], { cwd: repo });
const url = await new Promise((resolve, reject) => {
  let output = "";
  const timeout = setTimeout(() => reject(new Error("Local test server did not start")), 10000);
  server.stdout.on("data", data => {
    output += data;
    const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//);
    if (match) { clearTimeout(timeout); resolve(match[0]); }
  });
  server.once("error", reject);
  server.once("exit", code => { if (code) reject(new Error(`Server exited: ${code}`)); });
});

// Instrument only the response in an isolated browser context. These helpers
// are never written into the shipped game or the user's browser profile.
const hook = `
window.__roTest={camera:ut,movementScale:pm,skillDeityMinimum:Hu.level,
 OI,II,BI,Aw,vg,yg,st,io,Yo,Pt,js,za,Wt,Ae,Zt,It,we,Gr,na,f_,PB,qB,QU,A3,
 Rw,ao,ob,Rk,ub,Lh,ig,kn,X5,Ta,Cn,Qs,ox,I1,e3,sC,MI,Bc,ww,D5,b9,g9,$h,ug,Rc,Lv,
 achievements:aC,saveAchievements:ad,closeStylist:t3,
 talentTreeHtml:FA,talentTooltip:zf,
 showArmorer:VU,openCollection,collectionAdapters,createStandaloneCollectionStore,
 saveLocalJewelSocket,app:Es,scene:()=>re,getWorld:()=>W,close:cl,start:Zi,An,normalizeDifficulty:Sn,
 settle:Pc,hideGameover:()=>ve('gameover'),
 hideSplash:()=>Gt.hide(),showOptions:Df,
 make(job,id='browser-test',gender='m'){
  const c={...OI(job),id,name:'測試角色',slot:0,job,look:{gender,hair:1,hairColor:0,cloth:0},
   record:II(),createdAt:Date.now(),level:60,jobLevel:50};
  if((_e(job).rank??1)===2)c.promotion=job;
  io(c);return st(id);
 },
 classes:()=>za.map(j=>({id:j.id,base:j.base,skills:[...new Set(Object.values(It).filter(t=>t.job===j.id&&t.learn).map(t=>t.learn))]})),
 extended:()=>Wt.filter(j=>j.tier==='extended').map(j=>({id:j.id,skills:Object.values(we).filter(s=>s.job===j.id&&s.create).map(s=>s.id)})),
 stage:id=>pt[id],classDef:_e,We,Ym,Xe,eb,gearDrops:qi,translate:d,getSpecialHitUntil:enemy=>B2.get(enemy)??0,
 setMode(fn){const previous=isStandaloneGame;isStandaloneGame=fn;return previous;}
};`;

const chrome = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
let browser;
const report = {};
try {
  browser = await chromium.launch({
    ...(existsSync(chrome) ? { executablePath: chrome } : {}),
    headless: true, args: ["--enable-unsafe-swiftshader"],
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => { errors.push(error.message); console.error("Page error:",error.message); });
  const main = await readFile(new URL("../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js", import.meta.url), "utf8");
  const petRoll="ge()<un(!!e.def.boss)*c";
  assert.equal(main.split(petRoll).length-1,1);
  // Deterministically exercise both RNG outcomes without changing production
  // randomness or writing any test controls into the shipped bundle.
  const gearRoll="ge()<ry(gear.id,gear.rate,f)*i";
  assert.equal(main.split(gearRoll).length-1,1);
  const pullRoll="const i=ge()*Math.PI*2,r=ge()*s*.18;";
  assert.equal(main.split(pullRoll).length-1,1);
  const instrumented=main.replace(petRoll,"(window.__roPetDropRoll??ge())<un(!!e.def.boss)*c")
    .replace(gearRoll,"(window.__roGearDropRoll??ge())<ry(gear.id,gear.rate,f)*i")
    .replace(pullRoll,"const i=(window.__roPullRoll??ge())*Math.PI*2,r=(window.__roPullRoll??ge())*s*.18;");
  await page.route("**/build/main-B5fPZH1M.js", route => route.fulfill({ contentType: "text/javascript", body: instrumented + hook }));
  const ready = async () => {
    await page.waitForFunction(() => window.__roTest && !document.querySelector("#sp-play").disabled, undefined, { timeout: 120000 });
    await page.evaluate(() => { window.__roTest.app.ticker.stop(); window.__roTest.hideSplash(); });
  };
  await page.goto(url, { waitUntil: "domcontentloaded" });
  try { await ready(); } catch(error) {
    console.error('Boot errors',errors);
    console.error(await page.locator('body').innerText());
    await page.screenshot({path:fileURLToPath(new URL('boot-failure.png',results))});
    throw error;
  }

  if (process.env.RO_PACKING_BASELINE) {
    report.pyramidPacking = await verifyPyramidPacking(page, url, process.env.RO_PACKING_BASELINE);
    console.log("Pyramid packing:", JSON.stringify(report.pyramidPacking));
  }
  report.migration = await page.evaluate(() => {
    const t = window.__roTest, outcomes = [];
    for (const job of t.classes()) {
      const c = t.make(job.base);
      const talent = Object.values(t.It).find(n => n.job === job.base && n.row === 0 && !n.req);
      c.talents[talent.id] = 1; c.jobExp = 17; t.io(c);
      const before = JSON.stringify(t.st(c.id));
      if (!t.Aw(c, job.id)) throw Error(`Promotion failed: ${job.id}`);
      let current = t.st(c.id);
      if (current.job !== job.id || current.promotion !== job.id || current.jobLevel !== 1
          || current.talents[talent.id] !== 1 || t.Rk(job.id, 1, job.base) !== 50) throw Error(`Migration lost state: ${job.id}`);
      current.jobLevel = 2; current.jobExp = 9; t.io(current); current = t.st(c.id);
      if (current.jobLevel !== 2 || current.jobExp !== 9 || t.vg(current) !== 2) throw Error(`Migration repeated: ${job.id}`);
      const summary = {time:1,level:1,kills:0,win:false,stage:'prontera',mvps:[],loot:[],cards:[],eggs:[],baseExp:0,jobExp:100,killsBy:{}};
      const earned = t.Rw(current,summary);
      if (earned.jobExp !== 100) throw Error(`Second-job EXP suppressed: ${job.id}`);
      outcomes.push({job:job.id,preservedFirstTalent:talent.id,baseBackup:current.standalonePromotion,originalBytes:before.length});
    }
    const extended = t.Wt.filter(j => j.tier === 'extended');
    if (extended.length !== 3 || extended.some(j => t.ox(j.id) !== undefined || !t.I1(j))) throw Error('Extended jobs still locked');
    return outcomes;
  });
  assert.equal(report.migration.length, 14);
  report.talentGates = await verifyTalentGates(page, context, url);
  report.falcon = await verifyFalcon(page);
  report.mount = await verifyMount(page);

  report.combatRules = await page.evaluate(async () => {
    const t = window.__roTest, c = t.make('swordsman');
    const difficulty = {...t.An, bank:1, pace:3};
    if (t.normalizeDifficulty(difficulty,true).pace !== 3
        || t.normalizeDifficulty({...difficulty,pace:4},true).pace !== 1
        || t.normalizeDifficulty({...difficulty,pace:5},true).pace !== 1) {
      throw Error('Normal stage speed must support 1–3x and reject the test-only 4/5x settings');
    }
    try {
      t.close();await t.start(c,undefined,difficulty,'prontera');
      let w=t.getWorld();await w.world3d.whenReady();
      if (w.god || w.player.dead || w.difficulty.pace !== 3) throw Error('Fresh combat fixture is invalid');
      const before=w.hp;
      w.hurtPlayer(10,undefined,true);
      if (w.hp !== before-10) throw Error('A normal standalone run must lose HP when hit');
      const hp=w.hp, saved=w.snapshot();
      const boss=w.spawnBoss('dark_snake_lord',w.player.x+80,w.player.y+80);
      if (!boss) throw Error('Combat target did not spawn');
      const targetHp=boss.hp;let baseHit;
      w.damageEnemy(boss,10,{final:true,part:'combat regression',bossTaken:true,
        afterHit(_world,_enemy,damage){baseHit=damage;}});
      if (!(baseHit>0) || targetHp-boss.hp !== baseHit) throw Error('Direct damage has an extra test multiplier');
      const afterHit=boss.hp;
      w.procDamage(boss,10,'combat regression','proc',0xffffff);
      if (afterHit-boss.hp !== 10) throw Error('Proc damage has an extra test multiplier');
      t.close();await t.start(c,saved,difficulty,'prontera');
      w=t.getWorld();await w.world3d.whenReady();
      if (w.hp !== hp) throw Error('Resuming a normal run must preserve its saved HP');
      return {hpLost:before-hp,directDamage:baseHit,procDamage:10,resumedHp:w.hp,maxSpeed:3};
    } finally {t.close();}
  });

  console.log('Combat rules:',JSON.stringify(report.combatRules));

  report.jeweler = await page.evaluate(async () => {
    const t = window.__roTest, c = t.make('swordsman');
    t.Yo({...t.Pt(),kafra:10000,dust:500});
    const key = await t.PB('g.str');
    if (t.Pt().kafra !== 9000 || t.Pt().dust !== 400 || t.Pt().jewels[key] !== 1) throw Error('Incorrect craft transaction');
    const gear = {...t.Lh(2311,t.ig(2311,4)),tier:3,quality:4,affixes:[]};
    t.Yo({...t.Pt(),inventory:[...t.Pt().inventory,gear]});
    t.saveLocalJewelSocket(c.id,gear.uid,0,key);
    const before = JSON.stringify(t.Pt());
    let rejected = false;try {await t.qB([[key,1]]);} catch {rejected=true;}
    if (!rejected || JSON.stringify(t.Pt()) !== before) throw Error('Fitted jewel was broken');
    t.saveLocalJewelSocket(c.id,gear.uid,0,null);
    if(t.Pt().jewels[key] || t.Pt().inventory.find(i=>i.uid===gear.uid).jewels[0])throw Error('Removing a fitted gem should destroy it, following the existing rule');
    const looseKey=await t.PB('g.str'),dustBefore=t.Pt().dust;
    const gained = await t.qB([[looseKey,1]]);
    if (t.Pt().dust !== dustBefore+gained) throw Error('Incorrect break transaction');
    let legacyRejected=false;try {await t.PB('y.shield_bash.pierce');}catch {legacyRejected=true;}
    if(!legacyRejected)throw Error('Retired recipe reopened');
    t.QU(c.id,()=>{});
    return {key,gained,tabs:[...document.querySelectorAll('#jw-tabs .tab-btn')].map(e=>({tab:e.dataset.tab,hidden:e.classList.contains('hidden')}))};
  });
  assert.ok(report.jeweler.tabs.every(t => !t.hidden));
  await page.locator("#jw-close").click();

  report.collection = await page.evaluate(async () => {
    const t=window.__roTest, store=t.createStandaloneCollectionStore(t.collectionAdapters);
    const seen=new Set(), bought=[];
    // Seed an already-owned pet in this isolated test profile. The collection
    // must neither offer a new pet nor alter an existing pet's saved state.
    const existingPet={intimacy:910,at:1,name:'Existing snake pet'};
    t.ww({pets:{...t.Bc().pets,dark_snake_lord:existingPet}});
    t.Yo({...t.Pt(),kafra:100000000});
    for(const job of [...t.Wt,...t.za]) for(const sex of ['m','f']) {
      const c=t.make(job.id,'browser-test',sex);
      for(const offer of store.catalog(c.id).gear) {
        if(seen.has(offer.id))continue;
        const purchased=store.buyGear(c.id,offer.id);seen.add(offer.id);
        const current=t.st(c.id);t.X5(current,purchased.item.uid);t.io(current);
        const actual=t.st(c.id), base=t.kn(purchased.item), loadout=t.yg(actual);
        if(!Object.values(actual.equipped).includes(purchased.item.uid)||Object.values(base).some(n=>!Number.isFinite(n)))throw Error('Unusable purchased equipment '+offer.id);
        await t.Ta(t.Cn(actual),actual.look,t.Qs(actual));
        if(!loadout)throw Error('Missing loadout');
        bought.push({id:offer.id,job:job.id,sex,price:purchased.price});
      }
    }
    const c=t.make('swordsman');
    for(const offer of store.catalog(c.id).cards)store.buyCard(c.id,offer.id);
    if(typeof store.claimPet!=='undefined'||'pet' in store.catalog(c.id))throw Error('Pet reward still exposed');
    if(typeof store.claimDye!=='undefined'||'dyes' in store.catalog(c.id))throw Error('Free dye rewards are still exposed');
    // Preserve previously-owned dyes as a legacy-save fixture. New milestone
    // eligibility is tested separately against a fresh tower save.
    for(const name of ['Bronze Sentry','Black Guard','Shadow'])t.MI(name);
    if(JSON.stringify(t.Bc().pets.dark_snake_lord)!==JSON.stringify(existingPet))throw Error('Existing snake pet was modified');
    if(!['Bronze Sentry','Black Guard','Shadow'].every(t.e3))throw Error('Previously owned dyes remain locked');
    const before=JSON.stringify(t.Pt());let excluded=false;
    try{store.buyGear(c.id,1801);}catch{excluded=true;}
    if(!excluded||JSON.stringify(t.Pt())!==before)throw Error('Incomplete item became available');
    const old=t.setMode(()=>false);let onlineRejected=false;
    try{
      const onlineStore=t.createStandaloneCollectionStore({...t.collectionAdapters,isStandalone:()=>false});
      try{onlineStore.catalog(c.id);}catch{onlineRejected=true;}
      if(t.ox('ninja')!==null||t.I1(t.Wt.find(j=>j.id==='ninja'))||t.e3('Shadow'))throw Error('Standalone class/dye guard leaked');
    }finally{t.setMode(old);}
    if(!onlineRejected)throw Error('Collection leaked outside standalone');
    return {bought,cards:store.catalog(c.id).cards.map(o=>o.id),pets:t.Bc(),dyes:t.sC()};
  });
  assert.deepEqual(report.collection.bought.map(e=>e.id).sort((a,b)=>a-b), [...STANDALONE_GEAR_IDS].sort((a,b)=>a-b));

  report.petDrop=await page.evaluate(async()=>{
    const t=window.__roTest,originalPets=structuredClone(t.Bc());
    const withoutSnake={pets:{...originalPets.pets}};delete withoutSnake.pets.dark_snake_lord;
    const clearShadow=()=>t.saveAchievements({...t.achievements(),dyes:t.sC().filter(name=>name!=='Shadow')});
    const eggs=w=>w.pickups.filter(p=>!p.dead&&p.kind==='egg'&&p.ref===9148);
    const start=async(stage='louyang',saved)=>{
      t.close();const c=t.make('knight');
      await t.start(c,saved,{...t.An,bank:1},stage);
      const w=t.getWorld();await w.world3d.whenReady();w.god=true;w.nextBoss=w.script.bosses.length;
      return {c,w};
    };
    const defeat=w=>{
      const boss=w.spawnBoss('dark_snake_lord',w.player.x+80,w.player.y+80);
      if(!boss)throw Error('Snake Lord did not spawn');
      boss.hp=0;w.killEnemy(boss);return boss;
    };
    try{
      clearShadow();
      let current=await start('mvp_arena');
      let w=current.w;
      const hint=t.Lv(t.Cn(current.c),current.c.look,22,current.c.look.cloth);
      if(typeof hint!=='string'||!/Evil Snake Lord|蛇王/.test(hint)||hint.includes('Shadow Niff'))throw Error('Shadow requirement hint is outdated');
      window.__roPetDropRoll=0;
      defeat(w);
      if(t.sC().includes('Shadow'))throw Error('Challenge awarded Shadow');
      ({w}=await start());defeat(w);
      if(eggs(w).length)throw Error('Already-owned snake pet dropped again');
      if(!t.sC().includes('Shadow'))throw Error('Owning the pet blocked the Shadow unlock');
      t.close();t.ww(structuredClone(withoutSnake));
      clearShadow();
      window.__roPetDropRoll=.5;
      ({w}=await start());defeat(w);
      if(eggs(w).length||t.Bc().pets.dark_snake_lord)throw Error('Failed roll granted a pet');
      if(!t.sC().includes('Shadow'))throw Error('Shadow unlock incorrectly depends on the pet egg roll');
      if(t.st('browser-test').look.cloth!==0)throw Error('Unlocking Shadow changed the current appearance');
      clearShadow();
      window.__roPetDropRoll=0;
      ({w}=await start('mvp_arena'));defeat(w);
      if(eggs(w).length)throw Error('Challenge awarded pet loot');
      if(t.sC().includes('Shadow'))throw Error('Challenge awarded Shadow');
      current=await start();w=current.w;defeat(w);
      if(eggs(w).length!==1||t.Bc().pets.dark_snake_lord)throw Error('Wrong pet drop before collection');
      const dropped=w.snapshot();
      if(!dropped.pickups.some(p=>p.kind==='egg'&&p.ref===9148))throw Error('Dropped egg was not saved');
      current=await start('louyang',dropped);w=current.w;
      const egg=eggs(w)[0];if(!egg||!w.noEgg.has('dark_snake_lord'))throw Error('Dropped egg or its drop lock did not survive resume');
      w.collect(egg,undefined,true);egg.dead=true;
      if(w.runEggs.filter(id=>id===9148).length!==1||t.Bc().pets.dark_snake_lord)throw Error('Egg hatched before settlement');
      const collected=w.snapshot();
      current=await start('louyang',collected);w=current.w;
      if(!w.noEgg.has('dark_snake_lord')||w.runEggs.filter(id=>id===9148).length!==1)throw Error('Collected egg lock did not survive resume');
      defeat(w);if(eggs(w).length)throw Error('Resumed run dropped a duplicate pet egg');
      t.settle(true);
      const pet=structuredClone(t.Bc().pets.dark_snake_lord);
      if(!pet||pet.intimacy!==250)throw Error('Run settlement did not hatch the snake pet');
      t.close();t.hideGameover();
      clearShadow();t.b9('browser-test',()=>{});
      if(!t.sC().includes('Shadow'))throw Error('An existing snake kill record did not unlock Shadow at the Stylist');
      t.closeStylist();
      return {failedRollRejected:true,ownedPetSuppressed:true,challengeExcluded:true,uncollectedEggResumed:true,collectedEggResumed:true,noDuplicateOnResume:true,settledPet:pet,shadowGuaranteedWithoutEgg:true,shadowRetroactive:true};
    }finally{
      window.__roPetDropRoll=undefined;t.close();t.hideGameover();t.ww(originalPets);
    }
  });

  await page.evaluate(() => {const t=window.__roTest;t.showArmorer('browser-test');});
  await page.locator("[data-standalone-collection]").click();
  assert.equal(await page.locator('[data-sc-category="pet"]').count(),0);
  assert.equal(await page.locator('[data-sc-category="dye"]').count(),0);
  assert.equal(await page.locator('[data-sc-buy="dark_snake_lord"]').count(),0);
  const searchableId=await page.locator("[data-sc-buy]").first().getAttribute("data-sc-buy");
  assert.ok(searchableId);
  await page.locator("[data-sc-search]").fill(searchableId);
  assert.equal(await page.locator("[data-sc-buy]").count(),1);
  await page.locator("[data-sc-search]").fill("");
  await page.screenshot({path:fileURLToPath(new URL('collection-desktop.png',results))});
  await page.setViewportSize({width:390,height:844});
  await page.locator("[data-sc-search]").fill("");
  await page.screenshot({path:fileURLToPath(new URL('collection-mobile.png',results))});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  await page.setViewportSize({width:1280,height:900});
  await page.locator('#npc-options button').last().click();
  await page.locator('#npc-options button').last().click();

  report.dyes = [];
  for(const [name,row] of [['Bronze Sentry',24],['Black Guard',21],['Shadow',22]]) {
    await page.evaluate(()=>window.__roTest.b9('browser-test',()=>{}));
    const index=await page.evaluate(row=>{const t=window.__roTest,c=t.st('browser-test');return t.g9(t.Cn(c),c.look).indexOf(row)},row);
    await page.locator('#st-clothcolors button').nth(index).click();
    assert.equal(await page.locator('#st-ok').isEnabled(),true);
    await page.locator('#st-ok').click();
    report.dyes.push({name,row,stored:await page.evaluate(()=>window.__roTest.st('browser-test').look.cloth)});
    await page.locator('#st-close').click();
  }

  await page.reload({waitUntil:'domcontentloaded'});await ready();
  assert.equal(await page.evaluate(()=>window.__roTest.st('browser-test').look.cloth),22);
  report.dyesPersistAcrossReload=true;
  await page.evaluate(()=>window.__roTest.showOptions());
  await page.locator('[data-opt-tab="graphics"]').click();
  await page.locator('label:has([data-local-perf])').click();
  assert.equal(await page.locator('[data-local-perf]').isChecked(),true);
  await page.locator('#perf').waitFor({state:'visible'});
  await page.locator('label:has([data-local-perf])').click();
  assert.equal(await page.locator('[data-local-perf]').isChecked(),false);
  await page.locator('#perf').waitFor({state:'hidden'});
  await page.locator('[data-local-diag]').click();
  await page.locator('#npc-options button').last().click();
  await page.locator('#opt-close').click();
  report.diagnostics=true;
  report.combat=[];
  const classes=await page.evaluate(()=>{const t=window.__roTest;return [...t.classes(),...t.Wt.filter(j=>j.tier==='extended').map(j=>({id:j.id,skills:(t.Rc[j.id]??t.ug[j.id]??[]).filter(id=>t.we[id]?.create)}))]});
  assert.equal(classes.slice(14).reduce((n,j)=>n+j.skills.length,0),16);
  for(const job of classes) {
    const outcome=await page.evaluate(async job=>{
      const t=window.__roTest;t.close();const c=t.make(job.id);
      c.pet='dark_snake_lord';t.io(c);await t.start(c,undefined,{...t.An,bank:1},'prontera');
      const w=t.getWorld();if(!w)throw Error('World did not initialize');await w.world3d.whenReady();w.god=true;
      for(const skill of job.skills)if(!w.weapons.some(s=>s.id===skill))w.addWeapon(skill);
      for(let i=0;i<6;i++){const e=w.spawnEnemy('poring',1,false,{x:w.player.x+40+i*8,y:w.player.y+20});if(e)e.hp=e.maxHp=1e9;}
      for(const skill of job.skills)w.freeCast(skill);
      for(let tick=0;tick<400;tick++){w.state='playing';w.tick(.05);}
      w.renderWorld();const outcome={job:job.id,skills:job.skills.length,ticks:w.ticks,pet:!!w.pet};t.close();return outcome;
    },job);
    report.combat.push(outcome);console.log('Combat:',JSON.stringify(outcome));
  }
  assert.equal(report.combat.slice(0,14).reduce((n,j)=>n+j.skills,0),84);

  report.bosses=await page.evaluate(async()=>{
    const t=window.__roTest;
    const outcomes=[];
    for(const id of ['gef_dragon_fly','goblin_steamrider','osiris','orc_hero','baphomet']){
      for(const position of ['center','edge']){
        const c=t.make('knight');await t.start(c,undefined,{...t.An,bank:1},'mvp_arena');
        const w=t.getWorld();await w.world3d.whenReady();w.god=true;w.nextBoss=w.script.bosses.length;
        if(!w.script.bosses.some(b=>b.id===id))throw Error('Boss missing from challenge '+id);
        const target=position==='edge'?[w.bounds.x0+35,w.bounds.y0+35]:[w.player.x,w.player.y];
        const [x,y]=w.walk?w.walk.nearestWalkable(...target):target;
        w.player.x=x;w.player.y=y;
        const boss=w.spawnBoss(id,x+80,y+80);if(!boss)throw Error('Boss failed to spawn');boss.hp=boss.maxHp=1e9;
        const brain=w.bossBrain(boss);w.bossBrains.delete(boss);
        for(let i=0;i<brain.skills.length;i++){
          boss.x=x+80;boss.y=y+80;
          boss.busyUntil=w.time+brain.skills[i].run(w,boss,{aim:()=>({x,y}),rnd:()=>.25});
          for(let tick=0;tick<200;tick++){w.state='playing';w.tick(.05);}
          if(!Number.isFinite(boss.x)||!Number.isFinite(boss.y))throw Error('Non-finite boss coordinates');
          const nearest=w.walk?w.walk.nearestWalkable(boss.x,boss.y):[boss.x,boss.y];
          if(Math.hypot(nearest[0]-boss.x,nearest[1]-boss.y)>90)throw Error('Boss stuck outside walkable arena '+id);
        }
        w.bossBrains.set(boss,brain);
        for(let tick=0;tick<400;tick++){w.state='playing';w.tick(.05);}
        w.renderWorld();outcomes.push({id,position,skills:brain.skills.length});t.close();
      }
    }
    for(const id of ['osiris','orc_hero','baphomet'])if(!t.stage('mvp_arena').bosses.some(b=>b.id===id))throw Error(id+' missing from the MVP challenge');
    return outcomes;
  });

  report.pyramidPartyFlow=await verifyPyramidPartyFlow(page);
  report.orcVillagePartyFlow=await verifyPyramidPartyFlow(page,"orc_village");
  report.pyramidPlayerContinuity=await verifyPyramidPlayerContinuity(page);
  report.pyramidStatusPull=await verifyPyramidStatusPull(page);
  report.pyramidBoundaryResources=await verifyPyramidBoundaryResources(page);
  report.pyramidSkillSafety=await verifyPyramidSkillSafety(page);
  report.pyramidNativeCombat=await verifyPyramidNativeCombat(page);
  report.pyramidAssets=await verifyPyramidAssets(page);
  report.pyramidModifiers=await verifyPyramidModifiers(page);
  report.pyramidEdges=await verifyPyramidEdges(page);
  await page.screenshot({path:fileURLToPath(new URL('pyramid-hard-mode.png',results))});
  report.pyramidGameplay=await verifyPyramidGameplay(page);
  report.pyramid=await verifyPyramid(page);
  await page.waitForTimeout(1500);
  await page.screenshot({path:fileURLToPath(new URL('pyramid.png',results))});
  await page.evaluate(()=>{window.__roTest.close();window.__roTest.hideGameover();});
  console.log('Pyramid:',JSON.stringify(report.pyramid.ending));

  report.orcVillage=await page.evaluate(async()=>{
    const t=window.__roTest;t.close();
    const stage=t.stage('orc_village');
    if(stage?.map!=='gef_fild10'||stage.bosses.map(b=>b.id).join()!=='high_orc,goblin_leader,orc_hero')throw Error('Orc Village stage definition is incomplete');
    // Orc Village is open in the stage picker (a card without a map shows as coming soon); Labyrinth Forest is not yet.
    const index=t.We.findIndex(s=>s.id==='orc_village');
    if(!t.We[index].map||t.We.find(s=>s.id==='labyrinth').map)throw Error('Only Orc Village should leave the coming-soon state');
    const gated=t.make('knight','orc-village-gate'),gate=gs=>t.Ym(gated,index,gs);
    if(gate(400).unlocked)throw Error('Orc Village opened before Osiris was beaten');
    gated.mvpsDefeated=['osiris'];
    if(gate(399).unlocked||!gate(400).unlocked)throw Error('Orc Village does not unlock at GS 400 after Osiris');
    const c=t.make('knight');await t.start(c,undefined,{...t.An,bank:1},'orc_village');
    const w=t.getWorld();await w.world3d.whenReady();w.god=true;
    if(w.map.name!=='gef_fild10'||!w.walk)throw Error('Orc Village map did not load');
    w.waveTime=400;
    for(let tick=0;tick<600;tick++){w.state='playing';w.tick(.05);}
    const mobs=w.enemies.filter(e=>!e.dead&&!e.def.boss);
    if(!mobs.some(e=>e.def.id.startsWith('orc_')))throw Error('Orc Village waves did not spawn orcs');
    if(mobs.some(e=>!e.def.id.startsWith('orc_')))throw Error('Orc Village spawned non-orc regulars: '+[...new Set(mobs.map(e=>e.def.id))]);
    if(w.script.bgm!=='orc_village')throw Error('Orc Village is not using its native BGM');
    for(const id of ['orc_baby','orc_archer']){const e=w.spawnEnemy(id,1,false,{x:w.player.x+60,y:w.player.y});if(!e)throw Error('Native '+id+' failed to spawn');}
    const [x,y]=w.walk.nearestWalkable(w.player.x,w.player.y);
    const damage={};
    for(const id of ['high_orc','goblin_leader','orc_hero']){
      const boss=w.spawnBoss(id,x+80,y+80);if(!boss)throw Error('Orc Village boss failed to spawn '+id);
      damage[id]=boss.damage;boss.hp=boss.maxHp=1e9;
    }
    if(damage.high_orc<damage.orc_hero*.5||damage.goblin_leader<damage.orc_hero*.5)throw Error('Orc Village mini-bosses were not scaled: '+JSON.stringify(damage));
    for(let tick=0;tick<1200;tick++){w.state='playing';w.tick(.05);}
    const hero=w.bosses.find(b=>b.def.id==='orc_hero');
    const nearest=w.walk.nearestWalkable(hero.x,hero.y);
    if(!Number.isFinite(hero.x)||Math.hypot(nearest[0]-hero.x,nearest[1]-hero.y)>90)throw Error('Orc Hero left the village');
    const summoned=w.enemies.filter(e=>!e.dead&&e.def.id==='orc_warrior').length;
    // Orc Village counts its residents as Lv 44–48, so a Lv 45 character earns full base EXP from an Orc Warrior.
    const warrior=w.spawnEnemy('orc_warrior',1,false,{x:x+40,y});
    w.charExp.level=45;const expBefore=w.charExp.base;w.killEnemy(warrior);
    const expGained=w.charExp.base-expBefore,fullExp=warrior.def.exp*w.charExp.baseMult;
    if(Math.abs(expGained-fullExp)>1e-6)throw Error('Orc Warrior EXP was not at full rate: '+expGained+' of '+fullExp);
    w.renderWorld();
    return {map:w.map.name,mobs:mobs.length,mobKinds:[...new Set(mobs.map(e=>e.def.id))],damage,orcWarriors:summoned,warriorExp:expGained};
  });
  await page.waitForTimeout(1500);
  await page.screenshot({path:fileURLToPath(new URL('orc-village.png',results))});
  await page.evaluate(()=>window.__roTest.close());
  console.log('Orc Village:',JSON.stringify(report.orcVillage));

  report.orcHeroSkills=await page.evaluate(async()=>{
    const t=window.__roTest;t.close();
    const c=t.make('knight');await t.start(c,undefined,{...t.An,bank:1},'orc_village');
    const w=t.getWorld();await w.world3d.whenReady();
    // Standalone runs make the player invulnerable; switch that off so each hit can be measured.
    w.localCombatBoost=false;w.noSummons=true;
    const [x,y]=w.walk.nearestWalkable(w.player.x,w.player.y);w.player.x=x;w.player.y=y;
    const boss=w.spawnBoss('orc_hero',x+120,y);boss.hp=boss.maxHp=1e9;
    const brain=w.bossBrain(boss);w.bossBrains.delete(boss);
    const full=w.hp,hits={};
    for(const name of ['Grieta del héroe','Pisotón de guerra','Piel de hierro','Estocada espiral']){
      const skill=brain.skills.find(k=>k.name===name);
      if(!skill)throw Error('Orc Hero is missing '+name);
      boss.x=x+120;boss.y=y;boss.hp=boss.maxHp;
      boss.busyUntil=w.time+skill.run(w,boss,{aim:()=>({x,y}),rnd:()=>.25});
      let lost=0,blocked=true,struck=0,held=false;
      for(let tick=0;tick<80;tick++){
        w.state='playing';w.player.x=x;w.player.y=y;w.hp=full;
        // Iron Skin only counters when struck: keep hitting the boss while the stance lasts.
        if(name==='Piel de hierro'&&tick<50){boss.hp-=1000;w.tick(.05);blocked&&=boss.hp===boss.maxHp;}
        else w.tick(.05);
        if(w.hp<full)struck++;
        held||=w.buffValue('slow')>=.85;
        lost+=full-w.hp;
      }
      const nearest=w.walk.nearestWalkable(boss.x,boss.y);
      if(!Number.isFinite(boss.x)||Math.hypot(nearest[0]-boss.x,nearest[1]-boss.y)>90)throw Error('Orc Hero left the village during '+name);
      if(!(lost>0))throw Error(name+' never hit the player');
      if(name==='Piel de hierro'&&!blocked)throw Error('Iron Skin did not block damage');
      // Spiral Pierce drills one straight thrust several times and holds the target in place.
      if(name==='Estocada espiral'&&(struck<5||!held))throw Error('Spiral Pierce did not drill and hold: '+struck+' hits, held '+held);
      hits[name]=Math.round(lost);
    }
    // The two HP-threshold skills fire once each, and the second one speeds up his casting.
    w.bossBrains.set(boss,brain);
    const phases=[];
    for(const at of [.55,.25]){
      boss.hp=boss.maxHp*at;boss.busyUntil=0;
      for(let tick=0;tick<120;tick++){w.state='playing';w.player.x=x;w.player.y=y;w.hp=full;w.tick(.05);}
      phases.push(brain.phase);
    }
    if(phases.join()!=='1,2')throw Error('Orc Hero HP phases did not fire: '+phases);
    if(brain.haste!==.6)throw Error('Warlord\'s Roar did not haste Orc Hero');
    const nearest=w.walk.nearestWalkable(boss.x,boss.y);
    if(!Number.isFinite(boss.x)||Math.hypot(nearest[0]-boss.x,nearest[1]-boss.y)>90)throw Error('Orc Hero left the village during his HP phases');
    t.close();
    return {skills:brain.skills.length,hits,phases};
  });
  console.log('Orc Hero skills:',JSON.stringify(report.orcHeroSkills));

  report.labyrinth=await page.evaluate(async()=>{
    const t=window.__roTest;t.close();
    const stage=t.stage('labyrinth');
    if(stage?.map!=='prt_maze02'||stage.bosses.map(b=>b.id).join()!=='vagabond_wolf,ghostring,baphomet')throw Error('Labyrinth stage definition is incomplete');
    const c=t.make('knight');await t.start(c,undefined,{...t.An,bank:1},'labyrinth');
    const w=t.getWorld();await w.world3d.whenReady();w.god=true;
    if(w.map.name!=='prt_maze02'||!w.walk)throw Error('Labyrinth map did not load');
    if(w.script.bgm!=='labyrinth')throw Error('Labyrinth is not using its native BGM');
    const natives=['stem_worm','side_winder','hunter_fly','mantis','killer_mantis','baphomet_jr'];
    w.waveTime=400;
    for(let tick=0;tick<600;tick++){w.state='playing';w.tick(.05);}
    const mobs=w.enemies.filter(e=>!e.dead&&!e.def.boss);
    if(!mobs.length)throw Error('Labyrinth waves did not spawn');
    if(mobs.some(e=>!natives.includes(e.def.id)))throw Error('Labyrinth spawned non-native regulars: '+[...new Set(mobs.map(e=>e.def.id))]);
    for(const id of natives.filter(id=>id!=='baphomet_jr')){const e=w.spawnEnemy(id,1,false,{x:w.player.x+60,y:w.player.y});if(!e)throw Error('Native '+id+' failed to spawn');}
    const [x,y]=w.walk.nearestWalkable(w.player.x,w.player.y);
    const damage={};
    for(const id of ['vagabond_wolf','ghostring','baphomet']){
      const boss=w.spawnBoss(id,x+80,y+80);if(!boss)throw Error('Labyrinth boss failed to spawn '+id);
      damage[id]=boss.damage;boss.hp=boss.maxHp=1e9;
    }
    if(damage.vagabond_wolf<damage.baphomet*.5||damage.ghostring<damage.baphomet*.5)throw Error('Labyrinth mini-bosses were not scaled: '+JSON.stringify(damage));
    for(let tick=0;tick<1200;tick++){w.state='playing';w.tick(.05);}
    const bapho=w.bosses.find(b=>b.def.id==='baphomet');
    const nearest=w.walk.nearestWalkable(bapho.x,bapho.y);
    if(!Number.isFinite(bapho.x)||Math.hypot(nearest[0]-bapho.x,nearest[1]-bapho.y)>90)throw Error('Baphomet left the labyrinth');
    const juniors=w.enemies.filter(e=>!e.dead&&e.def.id==='baphomet_jr').length;
    if(!juniors)throw Error('Baphomet Jr. never appeared');
    w.renderWorld();
    return {map:w.map.name,mobs:mobs.length,mobKinds:[...new Set(mobs.map(e=>e.def.id))],damage,baphometJr:juniors};
  });
  await page.waitForTimeout(1500);
  await page.screenshot({path:fileURLToPath(new URL('labyrinth.png',results))});
  await page.evaluate(()=>window.__roTest.close());
  console.log('Labyrinth:',JSON.stringify(report.labyrinth));


  report.hardBosses=await page.evaluate(async()=>{
    const t=window.__roTest,outcomes=[];
    for(const [stage,id,skill] of [['pyramid','osiris','Anillos de la tumba'],['orc_village','orc_hero','Furia orca'],['labyrinth','baphomet','Rayos del abismo']]){
      t.close();
      const c=t.make('knight');await t.start(c,undefined,{...t.An,bank:1,bossUp:1},stage);
      const w=t.getWorld();await w.world3d.whenReady();
      if(!w.t3Boss)throw Error('Stronger bosses were not enabled on '+stage);
      // Standalone runs make the player invulnerable; switch that off so the hit can be measured.
      w.localCombatBoost=false;w.noSummons=true;
      const [x,y]=w.walk.nearestWalkable(w.player.x,w.player.y);w.player.x=x;w.player.y=y;
      const boss=w.spawnBoss(id,x+120,y);boss.hp=boss.maxHp=1e9;
      const brain=w.bossBrain(boss);w.bossBrains.delete(boss);
      const extra=brain.skills.find(k=>k.name===skill);
      if(!extra)throw Error('Missing stronger-boss skill '+skill);
      const before=w.hp;
      boss.busyUntil=w.time+extra.run(w,boss,{aim:()=>({x,y}),rnd:()=>.25});
      for(let tick=0;tick<120;tick++){w.state='playing';w.player.x=x;w.player.y=y;w.tick(.05);}
      const nearest=w.walk.nearestWalkable(boss.x,boss.y);
      if(!Number.isFinite(boss.x)||Math.hypot(nearest[0]-boss.x,nearest[1]-boss.y)>90)throw Error(id+' left the map');
      if(!(w.hp<before))throw Error(skill+' never hit the player');
      outcomes.push({stage,id,skill,skills:brain.skills.length,hpLost:+(1-w.hp/before).toFixed(2)});
      t.close();
    }
    return outcomes;
  });
  console.log('Stronger bosses:',JSON.stringify(report.hardBosses));

  await page.reload({waitUntil:'domcontentloaded'});await ready();
  report.persisted=await page.evaluate(()=>{const t=window.__roTest,c=t.st('browser-test');return {job:c.job,cloth:c.look.cloth,pet:t.Bc().pets.dark_snake_lord,dyes:t.sC(),cards:Object.keys(t.Pt().cards)}});
  assert.equal(report.persisted.cloth,0); // Combat fixtures never auto-apply a claimed dye.
  assert.deepEqual(report.persisted.pet,{intimacy:910,at:1,name:'Existing snake pet'});
  assert.ok(report.persisted.dyes.includes('Shadow'));
  assert.deepEqual(errors,[]);
  report.pageErrors=errors;
  await context.close();

  const cached=await browser.newContext({viewport:{width:1280,height:900}});
  const offline=await cached.newPage();await offline.goto(url,{waitUntil:'domcontentloaded'});
  await offline.waitForFunction(()=>!document.querySelector('#sp-play').disabled,undefined,{timeout:120000});
  report.cache=await offline.evaluate(async()=>{
    await navigator.serviceWorker.ready;
    const names=(await caches.keys()).filter(n=>n.startsWith('ro-shell-'));
    const cache=await caches.open(names[0]);
    return {names,content:!!await cache.match(new URL('standalone-content.js',location.href)),jeweler:!!await cache.match(new URL('standalone-jeweler.js',location.href))};
  });
  assert.ok(report.cache.content&&report.cache.jeweler);
  await cached.setOffline(true);await offline.reload({waitUntil:'domcontentloaded'});
  await offline.waitForFunction(()=>!document.querySelector('#sp-play').disabled,undefined,{timeout:120000});
  report.cache.offlineReload=true;await cached.close();
  await writeFile(new URL('standalone-browser.json',results),JSON.stringify(report,null,2));
  console.log(`Passed: 14 second jobs, ${report.combat.reduce((n,j)=>n+j.skills,0)} skill casts, 63 gear purchases/equips, jewels, dyes, pet, challenge, responsive UI and offline cache.`);
} finally {
  await browser?.close();server.kill('SIGTERM');
}
