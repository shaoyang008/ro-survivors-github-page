import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createPartyServer} from '../server/party-server.mjs';
import {townRealtimeFixture} from './fixtures/town-realtime.mjs';
const duel=process.argv.includes('--duel'),size=duel?1:2,root=new URL('../',import.meta.url),results=new URL('../test-results/pvp-challenges/',import.meta.url);await mkdir(results,{recursive:true});
let time=Date.now();const app=createPartyServer({now:()=>time,rateNow:Date.now}),base=await app.listen(),bus=await townRealtimeFixture();
const server=spawn('python3',['serve_local.py','--no-browser','--port','0','--party-server',base],{cwd:fileURLToPath(root)});
const url=await new Promise((resolve,reject)=>{let text='';server.stdout.on('data',data=>{text+=data;const match=text.match(/http:\/\/127\.0\.0\.1:\d+\//);if(match)resolve(match[0]);});server.once('error',reject);});
const main=await readFile(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
const town=JSON.parse(await readFile(new URL('../ro-survivors-frontend-2026-12-02/standalone-town-config.json',import.meta.url),'utf8'));town.room+='-pvp-challenge-'+crypto.randomUUID();town.chatRelay={enabled:false};
const hook=`Be.fpsCap=true;Be.fpsLimit=15;window.__challengeTest={world:()=>W,lobby:()=>ce,pauseRender:()=>Es.ticker.stop(),resumeRender:()=>Es.ticker.start(),orcScript:()=>pt.orc_village,snapshot:()=>JSON.stringify({characters:Tn(),pets:Ln(),perks:wa()}),make(index){const c={...OI('swordsman'),id:crypto.randomUUID(),name:'邀戰玩家'+index,slot:0,job:'swordsman',look:{gender:'m',hair:1,hairColor:0,cloth:0},record:II(),createdAt:Date.now(),level:60,jobLevel:50};io(c);rC(st(c.id));window.dispatchEvent(new Event('ro-local-save-imported'));}};`;
const people=[],assets=new Map(),report={size,errors:[],checks:[]};let browser;
function contrast(style){
 const rgb=text=>(text.match(/[\d.]+/g)??[]).slice(0,3).map(Number),bright=Number(style.filter.match(/brightness\(([\d.]+)\)/)?.[1]??1);
 const light=values=>values.map(v=>Math.min(255,v*bright)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 const foreground=light(rgb(style.color)),backgrounds=[...style.image.matchAll(/rgba?\(([^)]+)\)/g)].map(m=>light(rgb(m[1])));
 assert.ok(backgrounds.length);return Math.min(...backgrounds.map(v=>(Math.max(foreground,v)+.05)/(Math.min(foreground,v)+.05)));
}
const until=async fn=>{const end=Date.now()+15000;while(!fn()){if(Date.now()>end)throw Error('server state did not converge');await new Promise(r=>setTimeout(r,20));}};
async function menu(person,peer){await person.page.evaluate(id=>window.__challengeTest.lobby().openMenu({id}),peer.id);await person.page.locator('#player-menu').waitFor();}
async function picture(page,name,viewport){if(viewport)await page.setViewportSize(viewport);await page.waitForTimeout(200);await page.screenshot({path:fileURLToPath(new URL(name+'.png',results)),animations:'disabled'});}
try{
 const chrome=process.env.CHROME_PATH??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';browser=await chromium.launch({...(existsSync(chrome)?{executablePath:chrome}:{}),headless:true,args:['--enable-unsafe-swiftshader','--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWebSockets','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 for(let index=0;index<size*2;index++){
  const context=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'});await context.grantPermissions(['local-network-access']);const page=await context.newPage();
  const pending=new Set();page.on('request',request=>pending.add(request));page.on('requestfinished',request=>pending.delete(request));page.on('requestfailed',request=>pending.delete(request));
  page.on('pageerror',e=>{report.errors.push(e.stack);console.error(e.stack);});
  await page.addInitScript(()=>{const real=Date.now;window.__challengeTime=0;Date.now=()=>real()+window.__challengeTime;});
  await page.route('**/build/main-B5fPZH1M.js',r=>r.fulfill({contentType:'text/javascript',body:main+hook}));
  await page.route('**/standalone-town-config.json',r=>r.fulfill({json:town}));
  await page.route('**/vendor/supabase-client.js',r=>r.fulfill({contentType:'text/javascript',body:bus.vendorSource}));
  await page.route(url,async route=>{const response=await route.fetch(),headers={...response.headers()};headers['content-security-policy']=headers['content-security-policy'].replace("connect-src 'self'",`connect-src 'self' ${bus.address}`);await route.fulfill({response,headers});});
  await page.route('**/assets/**',async route=>{const path=decodeURIComponent(new URL(route.request().url()).pathname.split('/assets/')[1]??'');if(!path||path.split('/').includes('..'))return route.abort();try{if(!assets.has(path))assets.set(path,await readFile(new URL('../ro-survivors-frontend-2026-12-02/assets/'+path,import.meta.url)));await route.fulfill({body:assets.get(path),contentType:({png:'image/png',json:'application/json',mp3:'audio/mpeg',woff2:'font/woff2'})[path.split('.').at(-1)]??'application/octet-stream'});}catch{await route.continue();}});
  await page.goto(url,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__challengeTest&&!document.querySelector('#sp-play').disabled,null,{timeout:120000});await page.locator('#sp-play').click();await page.locator('#charselect:not(.hidden)').waitFor();await page.evaluate(index=>window.__challengeTest.make(index),index);await page.locator('#btn-town').click();await page.locator('#south-gate-town[data-connection="online"]').waitFor({timeout:30000});await page.locator('#loading').waitFor({state:'hidden',timeout:120000});people.push({page,context,pending,id:await page.evaluate(()=>window.__challengeTest.lobby().myId)});console.log('Challenge player',index+1,'in town');
 }
 for(const p of people)await p.page.locator('.town-player-name').filter({hasText:'邀戰玩家'}).first().waitFor();
 if(!duel){
  for(const [captain,ally]of [[people[0],people[1]],[people[2],people[3]]]){
   await menu(captain,ally);assert.equal(await captain.page.locator('[data-town-party="pvp-2v2"]').isDisabled(),true);await captain.page.locator('[data-town-party="invite"]').click();await ally.page.locator('[data-town-party="accept"]').click();
   for(const p of [captain,ally])await p.page.locator('#town-party-window .pw-heading').filter({hasText:'組隊 2/3'}).waitFor();
  }
  report.checks.push('2v2 requires existing two-person parties; native direct invitations create both original pairs');
 }
 const a=people[0],b=people[size],target=people.at(-1);
 // Presence propagates capability and party membership independently of motion.
 for(let i=0;i<100;i++){
  await menu(a,target);if(await a.page.locator(`[data-town-party="pvp-${duel?'1v1':'2v2'}"]`).isEnabled())break;await a.page.evaluate(()=>window.__challengeTest.lobby().closeMenu());await a.page.waitForTimeout(100);
 }
 for(const [label,viewport]of [['desktop',{width:1280,height:900}],['mobile',{width:390,height:844}],['landscape',{width:844,height:390}]]){
  await a.page.setViewportSize(viewport);await menu(a,target);await picture(a.page,`menu-${size}v${size}-${label}`);const box=await a.page.locator('#player-menu').boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width&&box.y+box.height<=viewport.height,JSON.stringify({label,box}));assert.equal(await a.page.locator(`[data-town-party="pvp-${duel?'1v1':'2v2'}"]`).isEnabled(),true);
 }
 await a.page.setViewportSize({width:1280,height:900});await menu(a,target);await a.page.locator(`[data-town-party="pvp-${duel?'1v1':'2v2'}"]`).click();await b.page.locator('[data-pvp-challenge="accept"]').waitFor();
 report.acceptContrast=[];
 for(const [label,viewport]of [['desktop',{width:1280,height:900}],['mobile',{width:390,height:844}],['landscape',{width:844,height:390}]]){
  await b.page.mouse.move(0,0);await picture(b.page,`invite-${size}v${size}-${label}`,viewport);
  const accept=b.page.locator('[data-pvp-challenge="accept"]'),styles=()=>accept.evaluate(el=>{const s=getComputedStyle(el);return {color:s.color,image:s.backgroundImage,filter:s.filter};});
  const normal=contrast(await styles());await accept.hover();await b.page.waitForTimeout(200);const hover=contrast(await styles());assert.ok(normal>=4.5&&hover>=4.5,JSON.stringify({label,normal,hover}));report.acceptContrast.push({label,normal,hover});await b.page.mouse.move(0,0);
 }
 await b.page.locator('[data-pvp-challenge="decline"]').click();for(const p of people)await p.page.locator('#town-pvp-challenge').waitFor({state:'hidden'});
 assert.equal(app.rooms.size,duel?0:2);report.checks.push('clicking an opposing member routes to the captain; refusal preserves both original parties');
 for(const p of people)await p.page.evaluate(()=>window.__challengeTime+=11000);
 const sessions=()=>Promise.all(people.map(p=>p.page.evaluate(()=>{const s=JSON.parse(sessionStorage.getItem('ro-party-session')??'null');return s?{server:s.server,code:s.code,mid:s.mid,token:s.token}:null;})));
 const saved=await sessions();
 let failedSeat=false;
 await people.at(-1).page.route(base+'/rooms/*/join',async route=>{failedSeat=true;await route.fulfill({status:503,json:{error:'capacity'}});},{times:1});
 await menu(a,target);await a.page.locator(`[data-town-party="pvp-${duel?'1v1':'2v2'}"]`).click();await b.page.locator('[data-pvp-challenge="accept"]').click();await until(()=>failedSeat);
 for(const p of people)await p.page.locator('#town-pvp-challenge').waitFor({state:'hidden'});await until(()=>app.rooms.size===(duel?0:2));
 assert.deepEqual(await sessions(),saved);
 assert.ok((await Promise.all(people.map(p=>p.page.evaluate(()=>sessionStorage.getItem('ro-party.pvp-challenge-pending.v1'))))).every(v=>v===null));
 report.checks.push('a rejected final room admission clears all preparation and preserves native original party sessions');
 for(const p of people)await p.page.evaluate(()=>window.__challengeTime+=11000);
 if(!duel){
  let releaseReload,seenReload;const reached=new Promise(r=>seenReload=r),reloadGate=new Promise(r=>releaseReload=r);
  await people.at(-1).page.route(base+'/rooms/*/join',async route=>{seenReload();await reloadGate;await route.continue().catch(()=>{});},{times:1});
  await menu(a,target);await a.page.locator('[data-town-party="pvp-2v2"]').click();await b.page.locator('[data-pvp-challenge="accept"]').click();await reached;
  // These contexts model separate players. Keep their sockets/timers alive,
  // but do not make three idle town renderers compete with the reloading GPU.
  for(const p of people.slice(1))await p.page.evaluate(()=>window.__challengeTest.pauseRender());
  await a.page.bringToFront();
  await a.page.reload({waitUntil:'domcontentloaded'});releaseReload();
  await a.page.waitForFunction(()=>window.__challengeTest&&!document.querySelector('#sp-play').disabled,null,{timeout:120000});await a.page.locator('#sp-play').click();await a.page.locator('#charselect:not(.hidden)').waitFor();await a.page.evaluate(()=>window.__challengeTime=22000);await a.page.locator('#btn-town:not(:disabled)').click();await a.page.locator('#south-gate-town[data-connection="online"]').waitFor({timeout:30000});await a.page.locator('#loading').waitFor({state:'hidden',timeout:120000});a.id=await a.page.evaluate(()=>window.__challengeTest.lobby().myId);
  for(const p of people.slice(1))await p.page.evaluate(()=>window.__challengeTest.resumeRender());
  for(const p of people){await p.page.locator('#town-pvp-challenge').waitFor({state:'hidden'});await p.page.locator('#town-party-window .pw-heading').filter({hasText:'組隊 2/3'}).waitFor();}
  await until(()=>app.rooms.size===2);assert.deepEqual(await sessions(),saved);report.checks.push('a refresh during room preparation recovers the original party instead of adopting an unfinished match');
  for(const p of people)await p.page.evaluate(()=>window.__challengeTime+=11000);
  for(let i=0;i<100;i++){await menu(a,target);if(await a.page.locator('[data-town-party="pvp-2v2"]').isEnabled())break;await a.page.waitForTimeout(100);}
 }
 let release,held;const waiting=new Promise(r=>held=r),gate=new Promise(r=>release=r);
 await people.at(-1).page.route(base+'/rooms/*/join',async route=>{held();await gate;await route.continue();});
 await menu(a,target);await a.page.locator(`[data-town-party="pvp-${duel?'1v1':'2v2'}"]`).click();await b.page.locator('[data-pvp-challenge="accept"]').click();await waiting;
 assert.deepEqual(await sessions(),saved,'preparing never overwrites the original party session');
 assert.equal(app.rooms.size,duel?1:3);if(!duel)assert.equal([...app.rooms.values()].filter(r=>r.mode==='coop'&&r.members.size===2).length,2);
 await picture(a.page,`preparing-${size}v${size}-desktop`);release();
 for(const p of people)await p.page.waitForFunction(()=>window.__challengeTest.world()?.pvp,null,{timeout:120000});
 const room=[...app.rooms.values()].find(r=>r.mode==='pvp');assert.equal(room.trip.stage,'orc_village');await until(()=>room.pvp.view().startAt!==null);time=room.pvp.view().startAt;for(const member of room.members.values())member.lastSeenAt=time;room.pvp.publish();
 for(const [index,p]of people.entries()){
  await p.page.waitForFunction(()=>window.__challengeTest.world()?.coop?.started,null,{timeout:30000});const local=await p.page.evaluate(()=>({saved:JSON.parse(sessionStorage.getItem('ro-party-session')),pending:sessionStorage.getItem('ro-party.pvp-challenge-pending.v1'),stage:window.__challengeTest.world().stageId,map:window.__challengeTest.world().script.map,team:window.__challengeTest.world().pvp.team,mates:window.__challengeTest.world().coop.mates.size}));
  assert.equal(local.stage,'orc_village');assert.equal(local.map,'gef_fild10');assert.equal(local.saved.code,room.code);assert.equal(local.pending,null);assert.equal(local.team,Math.floor(index/size));assert.equal(local.mates,size-1);
 }
 await until(()=>app.rooms.size===1);report.checks.push('all original teammates retain their side; old parties close only when all seats are prepared and the existing server starts; native sessions become recoverable PvP seats');
 const saves=await Promise.all(people.map(p=>p.page.evaluate(()=>window.__challengeTest.snapshot())));
 for(const p of people)await p.page.evaluate(()=>{const g=window.__challengeTest.world();g.god=true;g.autoPick=true;});
 await a.page.evaluate(()=>{const g=window.__challengeTest.world();g.autoPick=false;g.gainExp(g.expNext);});
 await a.page.locator('#picker:not(.hidden) #pk-cards .pk-card').first().waitFor();
 // Native cards ignore input until their 380 + 120/card entrance lock ends.
 const choiceCount=await a.page.evaluate(()=>window.__challengeTest.world().hand.level.length);
 await a.page.waitForTimeout(380+choiceCount*120+80);
 const chosen=await a.page.evaluate(()=>{const g=window.__challengeTest.world(),pick=g.hand.level[0];return {id:pick.id,rank:g.skillLevel(pick.id)};});
 await a.page.keyboard.press('1');await a.page.waitForFunction(p=>window.__challengeTest.world().skillLevel(p.id)>p.rank,chosen);
 // Orc EXP can queue another level while this one is chosen. The following
 // assertions concern chests, so let native auto-selection drain later levels.
 await a.page.evaluate(()=>{const g=window.__challengeTest.world();g.autoPick=true;if(g.state==='levelup'&&g.hand?.level?.length)g.choose(g.hand.level[0]);});
 await a.page.waitForFunction(()=>window.__challengeTest.world().state==='playing');
 report.checks.push('run-level EXP still opens ordinary skill choices');
 const before=await a.page.evaluate(()=>{
  const g=window.__challengeTest.world();g.autoPick=true;g.autoChest=false;g.zeny=9999;const before=g.chestsOpened,slots=g.runItems.slots.size;
  const elite=g.spawnEnemy('orc_warrior',1,false,undefined,true);if(!elite?.elite)throw Error('fixture elite was not created');g.killEnemy(elite);
  const chest=g.pickups.find(p=>p.kind==='chest'&&!p.dead);if(!chest)throw Error('PvP elite did not drop its native skill chest');
  const count=g.pickups.length;for(const kind of ['loot','card','egg','drop','mystery'])g.dropPickup(kind,g.player.x,g.player.y,0);if(g.pickups.length!==count)throw Error('PvP allowed persistent loot');
  g.tryOpenChest(chest);return {before,slots};
 });
 await a.page.locator('#picker:not(.hidden) #pk-cards .pk-card').first().waitFor();
 for(const [label,viewport]of [['desktop',{width:1280,height:900}],['mobile',{width:390,height:844}]]){
  await picture(a.page,`chest-${size}v${size}-${label}`,viewport);
  if(label==='mobile'){const cards=await a.page.locator('#pk-cards').boundingBox(),score=await a.page.locator('#pvp-scoreboard').boundingBox();assert.ok(cards.y+cards.height<=score.y||score.y+score.height<=cards.y,'match summary clears the card row');}
 }
 for(const p of people.slice(0,size)){await p.page.waitForFunction(()=>window.__challengeTest.world().hand?.chest?.length>0);await p.page.keyboard.press('1');await p.page.waitForFunction(()=>window.__challengeTest.world().state==='playing');}
 const chestResult=await a.page.evaluate(()=>{const g=window.__challengeTest.world();return {opened:g.chestsOpened,slots:g.runItems.slots.size};});assert.equal(chestResult.opened,before.before+1);assert.ok(chestResult.slots>before.slots);
 for(const p of people.slice(size))assert.equal(await p.page.evaluate(()=>window.__challengeTest.world().chestsOpened),0,'opponents never receive the other team chest');
 assert.deepEqual(await Promise.all(people.map(p=>p.page.evaluate(()=>window.__challengeTest.snapshot()))),saves);
 report.checks.push('native elite chest opens real build cards for the owning team only; selecting a card changes this run and leaves permanent characters, pets and account perks intact; persistent loot remains blocked');
 for(const [label,viewport]of [['desktop',{width:1280,height:900}],['mobile',{width:390,height:844}]])await picture(a.page,`orc-battle-${size}v${size}-${label}`,viewport);
 const opening=await a.page.evaluate(()=>{
  const g=window.__challengeTest.world(),current=g.script,now=g.time,hostLag=g.hostLag,start=g.waveStart;
  g.waveStart=now-hostLag;g.script=window.__challengeTest.orcScript();const original=g.spawnEnemy('orc_warrior',g.mobHp,false);const before={hp:original.maxHp,damage:original.damage};g.vanishEnemy(original);
  g.script=current;const pvp=g.spawnEnemy('orc_warrior',g.mobHp,false);const after={hp:pvp.maxHp,damage:pvp.damage};g.vanishEnemy(pvp);g.waveStart=start;return {before,after};
 });
 assert.ok(Math.abs(opening.before.hp-opening.after.hp)<=2&&Math.abs(opening.before.damage-opening.after.damage)<=2,JSON.stringify(opening));
 const growth=[];
 for(const seconds of [0,300,599]){
  time=room.pvp.view().startAt+seconds*1000;for(const member of room.members.values())member.lastSeenAt=time;room.pvp.publish();
  await a.page.waitForFunction(left=>Math.abs(window.__challengeTest.world().pvp.remaining()-left)<1,600-seconds);
  growth.push(await a.page.evaluate(()=>{const g=window.__challengeTest.world(),e=g.spawnEnemy('orc_warrior',g.mobHp,false);if(!e)throw Error('Orc Village spawn failed');const stats={hp:e.maxHp,damage:e.damage,speed:e.def.speed,def:e.def.def??0,mdef:e.def.mdef??0};g.vanishEnemy(e);return stats;}));
 }
 for(const [i,seconds]of [0,300,599].entries()){
  assert.ok(Math.abs(growth[i].hp/growth[0].hp-(1+seconds/600))<.02,JSON.stringify(growth));assert.ok(Math.abs(growth[i].damage/growth[0].damage-(1+seconds/1200))<.02,JSON.stringify(growth));
  for(const key of ['speed','def','mdef'])assert.equal(growth[i][key],growth[0][key]);
 }
 report.naturalGrowth=growth;report.checks.push('all clients really load Orc Village; natural orc HP/attack follow the ten-minute cap and speed/defenses remain unchanged');

 assert.deepEqual(report.errors,[]);report.ok=true;
}catch(e){report.failure=e.stack;report.pending=people.map(p=>[...p.pending].slice(0,20).map(request=>new URL(request.url()).pathname));report.rooms=[...app.rooms.values()].map(r=>({mode:r.mode,phase:r.phase,members:[...r.members.values()].map(m=>({mid:m.mid,running:m.running,everConnected:m.everConnected,live:m.ws?.readyState===1}))}));console.error(e.stack);for(const [i,p]of people.entries())await p.page.screenshot({path:fileURLToPath(new URL(`failure-${size}v${size}-${i}.png`,results))}).catch(()=>{});process.exitCode=1;}
finally{await writeFile(new URL(`report-${size}v${size}.json`,results),JSON.stringify(report,null,2));await browser?.close();server.kill('SIGTERM');await app.close();await bus.close();}
console.log(JSON.stringify(report,null,2));
