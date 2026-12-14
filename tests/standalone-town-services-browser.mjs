import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {townRealtimeFixture} from './fixtures/town-realtime.mjs';
import {TOWN_ARRIVAL,TOWN_GATE_DX} from '../ro-survivors-frontend-2026-12-02/standalone-town-services.js';

// Walk to each central-plaza service NPC repeated at the south gate, open its
// usual panel, close it, and come back to the same online south gate.
const root=new URL('../',import.meta.url),results=new URL('../test-results/town-services/',import.meta.url);await mkdir(results,{recursive:true});
const bus=await townRealtimeFixture();
const server=spawn('python3',['serve_local.py','--no-browser','--port','0'],{cwd:fileURLToPath(root)});
const url=await new Promise((resolve,reject)=>{let output='';const timer=setTimeout(()=>reject(Error('Server startup timeout')),10000);server.stdout.on('data',chunk=>{output+=chunk;const match=output.match(/http:\/\/127\.0\.0\.1:\d+\//);if(match){clearTimeout(timer);resolve(match[0]);}});server.once('error',reject);});
const main=await readFile(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
const town=JSON.parse(await readFile(new URL('../ro-survivors-frontend-2026-12-02/standalone-town-config.json',import.meta.url),'utf8'));town.room+='-services-'+crypto.randomUUID().slice(0,8);town.chatRelay.enabled=false;
const hook=`
window.__servicesTest={lobby:()=>ce,world:()=>W,
  freeze(){W.god=true;W.spawn=()=>{};for(const weapon of W.weapons)weapon.timer=99999;},
  end(win){if(W.story){W.story.destroy();W.story=null;}W.events.onGameOver(win);},
  make(name){const c={...OI('swordsman'),id:crypto.randomUUID(),name,slot:0,job:'swordsman',look:{gender:'m',hair:1,hairColor:0,cloth:0},record:II(),createdAt:Date.now(),level:1,jobLevel:1};
    const originalScore=hl;
    hl=character=>character.id===c.id&&this.gs!=null?this.gs:originalScore(character);
    io(c);window.dispatchEvent(new Event('ro-local-save-imported'));},
  // Stand at an arrival point: fx, fy from -0.5 to 0.5 across the arrival spread.
  arrive(fx,fy){
    const arrival=${JSON.stringify(TOWN_ARRIVAL)};
    ce.player.x=ce.center.x+(${TOWN_GATE_DX}+arrival.x+fx*arrival.spreadX)*ta;
    ce.player.y=ce.center.y+(arrival.y+fy*arrival.spreadY)*ta;
    ce.movePath=null;
  },
  middle(){const find=id=>ce.npcs.find(value=>value.id===id);return{x:(find('chronicle').x+find('captain').x)/2,y:find('stylist').y};},
  near(id){const npc=ce.npcs.find(value=>value.id===id),middle=this.middle().x;ce.player.x=npc.x+Math.sign(middle-npc.x)*96;ce.player.y=npc.y+64;ce.movePath=null;},
  npcs:()=>ce.npcs.map(npc=>({id:npc.id,x:npc.x,y:npc.y,label:npc.label.textContent}))
};`;
// The overlay each NPC opens and the control that closes it again.
const PANELS={
  vendor:['#shop','#shop-close'],armory:['#npc-dialog','#npc-options button:last-child'],smith:['#smith','#smith-close'],
  jeweler:['#jeweler','#jw-close'],chronicle:['#chronicle','#chr-close'],petkeeper:['#petkeeper','#pk-close'],
  presets:['#presets','#ps-close'],stylist:['#stylist','#st-close'],librarian:['#wiki','#wk-close'],
  festival:['#festival','#festival-close'],event:['#special-dungeons','#sd-close'],
};
// The battle NPCs start their stage from here and their settlement comes back here.
const BATTLES={festival:['#festival','#festival-play'],event:['#special-dungeons','#sd-go']};
const report={errors:[],opened:[]};let browser;
try{
  const chrome=process.env.CHROME_PATH??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  browser=await chromium.launch({...(existsSync(chrome)?{executablePath:chrome}:{}),headless:true,args:['--enable-unsafe-swiftshader','--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWebSockets','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  const context=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'});await context.grantPermissions(['local-network-access']);
  const page=await context.newPage();page.on('pageerror',error=>report.errors.push(error.message));
  page.on('console',message=>{if(message.type()==='warning'&&message.text().includes('Sprite no extraído'))report.errors.push(message.text());});
  await page.route('**/build/main-B5fPZH1M.js',route=>route.fulfill({contentType:'text/javascript',body:main+hook}));
  await page.route('**/vendor/supabase-client.js',route=>route.fulfill({contentType:'text/javascript',body:bus.vendorSource}));
  await page.route('**/standalone-town-config.json',route=>route.fulfill({json:town}));
  await page.route(url,async route=>{const response=await route.fetch(),headers={...response.headers()};headers['content-security-policy']=headers['content-security-policy'].replace("connect-src 'self'",`connect-src 'self' ${bus.address}`);await route.fulfill({response,headers});});
  await page.goto(url);await page.waitForFunction(()=>window.__servicesTest&&!document.querySelector('#sp-play').disabled,null,{timeout:120000});
  await page.locator('#sp-play').click();await page.locator('#charselect:not(.hidden)').waitFor();await page.evaluate(()=>window.__servicesTest.make('南門服務測試'));await page.locator('#btn-town').click();
  await page.locator('#south-gate-town[data-connection="online"]').waitFor({timeout:60000});await page.locator('#loading').waitFor({state:'hidden'});
  await page.locator('[data-town-service]').first().waitFor();
  const kafraAlert=page.locator('[data-town-service="presets"] .npc-alert');
  await kafraAlert.locator('.emote-loop > span').waitFor();
  // No talk prompt at either corner of the arrival spread.
  for(const [name,fx,fy]of [['north-west',-0.5,-0.5],['south-east',0.5,0.5]]){
    await page.evaluate(([fx,fy])=>window.__servicesTest.arrive(fx,fy),[fx,fy]);await page.waitForTimeout(400);
    report[`prompt-${name}`]=await page.evaluate(()=>!!window.__servicesTest.lobby().near);
    assert.equal(report[`prompt-${name}`],false,`no talk prompt at the ${name} arrival corner`);
    await page.screenshot({path:fileURLToPath(new URL(`arrival-${name}.png`,results)),animations:'disabled'});
  }
  await page.evaluate(()=>window.__servicesTest.arrive(0,0));await page.waitForTimeout(300);
  report.npcs=await page.evaluate(()=>window.__servicesTest.npcs());
  assert.deepEqual(report.npcs.map(npc=>npc.id).sort(),['armory','captain','chronicle','event','festival','jeweler','librarian','petkeeper','presets','smith','stylist','vendor']);
  // East and west arcs mirror each other across the gate path.
  const at=Object.fromEntries(report.npcs.map(npc=>[npc.id,npc])),axis=(at.chronicle.x+at.captain.x)/2;
  for(const [west,east]of [['chronicle','captain'],['petkeeper','smith'],['stylist','jeweler'],['presets','vendor'],['librarian','armory']]){
    assert.ok(Math.abs((axis-at[west].x)-(at[east].x-axis))<1&&Math.abs(at[west].y-at[east].y)<1,`${west} mirrors ${east}`);
  }
  assert.equal(await page.locator('#south-gate-town').getAttribute('data-players'),'1','NPCs are scenery, not players');
  await page.screenshot({path:fileURLToPath(new URL('south-gate-services.png',results)),animations:'disabled'});
  for(const [id,[panel,close]]of Object.entries(PANELS)){
    if(id==='event'){
      // Approach the dungeon from the gate path, past the festival host.
      await page.evaluate(([x,y])=>{
        const lobby=window.__servicesTest.lobby();
        lobby.player.x=x;lobby.player.y=y;lobby.movePath=null;
      },[axis,at.festival.y]);
      await page.waitForTimeout(300);
      await page.screenshot({path:fileURLToPath(new URL('south-gate-wall.png',results)),animations:'disabled'});
    }else{
      await page.evaluate(id=>window.__servicesTest.near(id),id);await page.waitForTimeout(150);
    }
    await page.locator(`[data-town-service="${id}"]`).click();
    await page.locator(`${panel}:not(.hidden)`).waitFor({timeout:20000});
    if(id==='presets'){
      assert.equal(await kafraAlert.count(),0,'talking clears the alert before saving or loading');
      await page.locator("#ps-list [data-save='4']:enabled").click();
      await page.locator("#ps-list [data-load='4']:enabled").waitFor();
      assert.equal(await page.locator('#ps-list [data-save]').count(),5);
    }
    if(id==='armory')assert.ok((await page.locator('#npc-dialog .ro-title').textContent()).length>0);
    await page.screenshot({path:fileURLToPath(new URL(`panel-${id}.png`,results)),animations:'disabled'});
    await page.locator(close).click();await page.locator(panel).waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>!!document.querySelector('#south-gate-town[data-connection="online"]')),true,`${id} keeps the south gate open`);
    report.opened.push(id);
  }
  for(const [id,[panel,go]]of Object.entries(BATTLES)){
    await page.evaluate(id=>window.__servicesTest.near(id),id);await page.waitForTimeout(150);
    if(id==='festival'){
      await page.evaluate(()=>window.__servicesTest.gs=299);
      await page.locator('[data-town-service="festival"]').click();
      await page.locator(go).click();
      assert.match(await page.locator('#npc-dialog:not(.hidden) #npc-text').textContent(),/300.*299/);
      assert.equal(await page.locator('#npc-dialog .diff').count(),0);
      await page.locator('#npc-options button.primary').click();
      await page.evaluate(()=>window.__servicesTest.gs=300);
    }
    await page.locator(`[data-town-service="${id}"]`).click();await page.locator(`${panel}:not(.hidden)`).waitFor({timeout:20000});
    await page.locator(go).click();
    // Louyang asks for a difficulty first; the arena starts straight away.
    const started=page.waitForFunction(()=>window.__servicesTest.world()?.southGateReturn,null,{timeout:60000});
    const dialog=page.locator('#npc-dialog:not(.hidden) #npc-options button.primary');
    await Promise.race([started,dialog.waitFor({timeout:60000}).then(()=>dialog.click())]);
    await started;report[`${id}Stage`]=await page.evaluate(()=>window.__servicesTest.world().stage?.id??window.__servicesTest.world().stageId??null);
    if(id==='festival')assert.equal(report.festivalStage,'louyang','GS 300 can enter at level 1');
    await page.evaluate(()=>window.__servicesTest.freeze());await page.evaluate(()=>window.__servicesTest.end(false));
    await page.locator('#gameover:not(.hidden)').waitFor();assert.equal(await page.locator('#btn-restart').textContent(),'返回南門');
    await page.locator('#btn-restart').click();
    await page.locator('#south-gate-town[data-connection="online"]').waitFor({timeout:60000});await page.locator('#loading').waitFor({state:'hidden'});
    await page.locator(`[data-town-service="${id}"]`).waitFor();report[`${id}Return`]=true;
    assert.equal(await kafraAlert.count(),0,'returning from battle keeps the notice dismissed');
  }
  // Keyboard: focus a name and press Enter to walk over and talk.
  await page.evaluate(()=>window.__servicesTest.near('librarian'));await page.waitForTimeout(150);
  await page.locator('[data-town-service="librarian"]').focus();await page.keyboard.press('Enter');await page.locator('#wiki:not(.hidden)').waitFor({timeout:20000});await page.locator('#wk-close').click();
  report.keyboard=true;
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);
  await page.screenshot({path:fileURLToPath(new URL('south-gate-services-mobile.png',results)),animations:'disabled'});
  await page.locator('#town-exit').click();await page.waitForFunction(()=>!document.querySelector('#south-gate-town'));
  await page.setViewportSize({width:1280,height:900});
  await page.locator('#btn-play').click();
  await page.waitForFunction(()=>window.__servicesTest.lobby()?.map.name==='prontera_plaza');
  const plazaAlert=()=>page.evaluate(()=>window.__servicesTest.lobby().npcs.find(npc=>npc.id==='presets').label.querySelectorAll('.npc-alert').length);
  assert.equal(await plazaAlert(),0,'the fountain plaza shares the south gate dismissal');

  // Simulate a first visit through the fountain plaza, keeping the saved slots.
  const seenKey='ro-survivors.preset-kafra-seen.v1';
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),seenKey),'1');
  await page.evaluate(key=>localStorage.removeItem(key),seenKey);
  await page.reload();
  await page.locator('#sp-play').click({timeout:120000});
  await page.locator('#btn-play').click();
  await page.waitForFunction(()=>window.__servicesTest.lobby()?.map.name==='prontera_plaza');
  await page.evaluate(()=>window.__servicesTest.near('presets'));
  await page.waitForFunction(()=>window.__servicesTest.lobby().npcs.find(npc=>npc.id==='presets').label.querySelector('.npc-alert .emote-loop > span:not([hidden])'));
  await page.screenshot({path:fileURLToPath(new URL('plaza-presets.png',results)),animations:'disabled'});
  await page.waitForFunction(()=>window.__servicesTest.lobby().near?.id==='presets');
  await page.locator('#lobby-prompt').click();
  await page.locator('#presets:not(.hidden)').waitFor();
  assert.equal(await plazaAlert(),0,'talking in the fountain plaza clears its alert');
  await page.locator('#ps-close').click();
  assert.equal(await plazaAlert(),0,'closing the panel keeps the notice dismissed');
  assert.deepEqual(report.errors,[]);report.ok=true;
}catch(error){report.ok=false;report.error=error.stack;console.error(error);for(const [index,context]of (browser?.contexts()??[]).entries())for(const page of context.pages())await page.screenshot({path:fileURLToPath(new URL(`failure-${index}.png`,results))}).catch(()=>{});process.exitCode=1;}
finally{
  let timer;const closed=await Promise.race([Promise.resolve(browser?.close()).then(()=>true,()=>false),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),10000);})]);clearTimeout(timer);
  if(!closed)report.cleanupWarning='Browser transport teardown timed out after completed assertions';
  server.kill('SIGKILL');await bus.close();await writeFile(new URL('report.json',results),JSON.stringify(report,null,2));
}
process.stdout.write(JSON.stringify(report,null,2)+'\n',()=>process.exit(process.exitCode??0));
