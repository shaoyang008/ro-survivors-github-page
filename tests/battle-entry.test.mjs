import {test} from "node:test";
import assert from "node:assert/strict";
import {EventEmitter,once} from "node:events";
import {randomUUID} from "node:crypto";
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {WebSocket} from "ws";
import {BOSS_MODES} from "../ro-survivors-frontend-2026-12-02/standalone-world-boss-protocol.js";
import {battleEntryFromEnv,createBattleEntry} from "../server/battle-entry.mjs";
import {createPartyServer} from "../server/party-server.mjs";
import {createWorldBoss} from "../server/world-boss.mjs";
import {createWorldBossArena} from "../server/world-boss-arena.mjs";
import {createPkArena} from "../server/pk-arena.mjs";
import {createGuildWar} from "../server/guild-war.mjs";
import {ARENA_PROTOCOL} from "../ro-survivors-frontend-2026-12-02/standalone-world-boss-arena-protocol.js";
import {PK_PROTOCOL} from "../ro-survivors-frontend-2026-12-02/extensions/pk-arena/protocol.js";
import {WAR_PROTOCOL,freshBuild} from "../ro-survivors-frontend-2026-12-02/standalone-guild-war-rules.js";
import {createWorldBossRun,saveWorldBossRewards} from "../ro-survivors-frontend-2026-12-02/standalone-world-boss.js";

const host="http://localhost:8214", ip="192.0.2.1";
const profile={name:"測試玩家",look:{job:"knight",gender:"m",hair:1,hairColor:0,cloth:0,equip:{}}};
const candidate=(device,mode="pk",letter="a")=>({action:"enter",device,mode,fingerprint:letter.repeat(64)});

test("device and verified account are independent of network, even on simultaneous admission",async()=>{
  let time=0;
  const account=randomUUID(), guard=createBattleEntry({now:()=>time,redeem:async()=>account});
  const device=guard.device(), pass=randomUUID();
  const enter=(key,ip,pass)=>guard.enter({...candidate(key),pass},ip,host);
  assert.equal((await enter(device.slice(1),ip)).error,"battle_invalid_device");
  const [first,second]=await Promise.all([enter(device,ip,pass),enter(guard.device(),"192.0.2.2",pass)]);
  assert.ok(first.entry);
  assert.equal(second.error,"battle_account");
  assert.equal((await enter(device,"192.0.2.2")).error,"battle_device");
  assert.equal(guard.lookup(first.entry,"pk","192.0.2.2"),null);
  time=59999;guard.sweep();
  assert.equal((await enter(device,ip)).error,"battle_device");
  time++;guard.sweep();
  assert.ok((await enter(device,ip)).entry);
});

test("same-network similarity or third seat requires proof, including IPv6 privacy addresses",async()=>{
  const guard=createBattleEntry({sitekey:"widget",verify:async proof=>proof==="verified"});
  const enter=(letter,proof)=>guard.enter({...candidate(guard.device(),"pk",letter),proof},"2001:db8::"+letter,host);
  assert.ok((await enter("a")).entry);
  assert.equal((await enter("a")).error,"battle_verify");
  assert.ok((await enter("b")).entry);
  assert.equal((await enter("c")).error,"battle_verify");
  assert.equal((await enter("c","invalid")).error,"battle_failed");
  assert.ok((await enter("c","verified")).entry);
  const fallback=createBattleEntry({});
  assert.ok((await fallback.enter(candidate(fallback.device()),ip,host)).entry);
  assert.equal((await fallback.enter(candidate(fallback.device()),ip,host)).error,"battle_limit");
});

test("only the original guild connection may use an extended party reservation",async()=>{
  let time=0;
  const guard=createBattleEntry({now:()=>time});
  const device=guard.device(), ws=new EventEmitter();
  const {entry}=await guard.enter(candidate(device,"guild"),ip,host);
  assert.ok(guard.waitForGuild(ws,entry,ip,120000));
  time=119000;
  guard.sweep();
  assert.equal((await guard.enter(candidate(device),ip,host)).error,"battle_device");
  assert.equal(guard.attach(new EventEmitter(),entry,"guild",ip,"member"),"battle_expired");
  assert.equal(guard.attach(ws,entry,"guild",ip,"member"),null);
  guard.joined(entry);
  ws.emit("close",1000);
  assert.ok((await guard.enter(candidate(device),ip,host)).entry);
});

test("production defaults to admission checks and rejects partial verification settings",()=>{
  const production={NODE_ENV:"production"};
  assert.ok(battleEntryFromEnv(production));
  assert.equal(battleEntryFromEnv({...production,BATTLE_ENTRY:"off"}),null);
  assert.throws(()=>battleEntryFromEnv({...production,BATTLE_TURNSTILE_SECRET:"secret"}),/both/);
  assert.throws(()=>battleEntryFromEnv({...production,GUILD_WAR_PUBLIC_KEY:"bad"}),/account/);
});

async function service(t,rotation=null) {
  let time=rotation ? Date.UTC(2026,11,11,5,BOSS_MODES[rotation.mode].startMinute)-5000 : Date.UTC(2026,11,11,4,5);
  const now=()=>time;
  const account=randomUUID(), valid=randomUUID(), passes=new Set();
  let dir;
  function hunt(mode) {
    const options={now,mode,times:"always",minutes:60,firstPool:100};
    if(rotation?.mode!==mode)return createWorldBoss(options);
    // A service update restores the previous boss five seconds before rollover.
    dir=mkdtempSync(join(tmpdir(),"battle-rotation-"));
    options.file=join(dir,"hunt.json");
    const first=createWorldBoss(options);
    first.view();first.save();
    const saved=JSON.parse(readFileSync(options.file));
    saved.event.boss=rotation.previous;
    writeFileSync(options.file,JSON.stringify(saved));
    return createWorldBoss(options);
  }
  const worldBoss=hunt("dungeon"), sharedBoss=hunt("world");
  const pkArena=createPkArena({now});
  const app=createPartyServer({worldBoss,sharedBoss,sharedBossArena:createWorldBossArena({worldBoss:sharedBoss}),
    pkArena,rateNow:now,battleEntry:{redeem:async pass=>pass===valid?account:null},
    guildWar:{arena:createGuildWar({now:()=>1000}),redeem:async token=>passes.delete(token)?{seat:"war-seat",guild:"guild",name:"Guild",emblem:1,entry_seat:account}:null}});
  const url=await app.listen(), sockets=[];
  t.after(async()=>{for(const ws of sockets)ws.terminate();await app.close();if(dir)rmSync(dir,{recursive:true,force:true});});
  async function post(path,data) {
    const res=await fetch(url+"/"+path,{method:"POST",headers:{"content-type":"application/json",origin:host},body:JSON.stringify(data)});
    return res.json();
  }
  const open=async(path,packet)=>{
    const ws=new WebSocket(url.replace("http","ws")+"/"+path+"/socket",{origin:host});
    sockets.push(ws);
    await once(ws,"open");
    const reply=once(ws,"message",{signal:AbortSignal.timeout(4000)});
    ws.send(JSON.stringify(packet));
    return {ws,reply:JSON.parse((await reply)[0])};
  };
  return {url,post,open,valid,advance:ms=>{time+=ms;},issue:()=>{const token=randomUUID();passes.add(token);return token;},
    device:async()=>(await post("battle-entry",{action:"device"})).device,
    enter:async(device,mode,letter,pass)=>post("battle-entry",{...candidate(device,mode,letter),pass})};
}

for (const mode of ["world","dungeon"]) test(mode+" admission follows the live boss across a rotation",async t=>{
  const {boss:next,path}=BOSS_MODES[mode], previous=next==="phreeoni"?"maya":"phreeoni";
  const {post,enter,device,open,advance}=await service(t,{mode,previous});
  const d=await device(), join=boss=>post("battle-entry",{...candidate(d,mode),boss});
  assert.equal((await join(next)).error,"battle_closed");
  const old=await join(previous);
  assert.ok(old.entry);
  assert.equal((await enter(d,"pk")).error,"battle_device");
  if(mode==="world"){
    const hello={t:"hello",v:ARENA_PROTOCOL,kind:"anon",id:old.pid,profile,entry:old.entry};
    assert.equal((await open(path,hello)).reply.t,"welcome");
  }
  const hit={kind:"anon",id:old.pid,entry:old.entry,eventId:old.eventId,run:old.run,seq:1,points:20,name:profile.name,job:"knight",boss:previous};
  assert.equal((await post(path,{...hit,boss:next})).error,"battle_expired");
  assert.equal((await post(path,hit)).report.accepted,20);
  advance(7000);
  // The previous admission is still inside the disconnect grace period.
  const other=await device();
  const request={...candidate(other,mode,"b"),boss:next};
  assert.equal((await post("battle-entry",{...request,boss:previous})).error,"battle_closed");
  assert.equal((await post("battle-entry",{...request,eventId:old.eventId})).error,"battle_closed");
  const fresh=await post("battle-entry",request);
  assert.ok(fresh.entry);
  assert.notEqual(fresh.eventId,old.eventId);
  assert.equal((await post(path,{...hit,seq:2,boss:next,eventId:fresh.eventId})).error,"battle_expired");
  assert.equal((await post(path+"/participation",{...hit,eventId:fresh.eventId,claimId:"a".repeat(24)})).error,"battle_expired");
  const state=await post(path,{kind:"anon",id:fresh.pid,boss:next});
  assert.equal(state.event.boss,next);
  assert.equal(state.event.players,0);
});

test("guest Phreeoni reports, participation and rank are bound to one entry, mode, event and run",async t=>{
  const {url,post,device,enter}=await service(t);
  const d=await device(), access=await enter(d,"dungeon");
  assert.equal((await enter(d,"world")).error,"battle_device");
  assert.equal((await enter(d,"pk")).error,"battle_device");
  const report={kind:"anon",id:access.pid,name:profile.name,job:"knight",boss:"phreeoni",run:access.run,eventId:access.eventId,seq:1,points:200};
  assert.equal((await post("world-boss",report)).error,"battle_expired");
  for(const change of [{run:"another-run"},{id:"another-player-0123"},{eventId:"202601010000"}])
    assert.equal((await post("world-boss",{...report,entry:access.entry,...change})).error,"battle_expired");
  const waiting=await enter(await device(),"dungeon","b");
  const endpoint=url+"/world-boss";
  const view=await (await fetch(endpoint)).json();
  const run=createWorldBossRun({endpoint,access,view,name:profile.name,job:"knight"});
  run.add(200);await run.flush();
  assert.equal(run.over(),"defeated");
  run.ended="defeated";
  await saveWorldBossRewards(run,prize=>{assert.equal(prize.rank,1);return true;});
  assert.equal(run.participationConfirmed,true);
  const claim={...report,claimId:"a".repeat(24)};
  assert.equal((await post("world-boss/rank-reward",claim)).error,"battle_expired");
  const idle={...claim,id:waiting.pid,run:waiting.run,entry:waiting.entry};
  assert.equal((await post("world-boss/participation",idle)).error,"battle_expired");
  assert.equal((await post("world-boss/participation",{...claim,entry:access.entry})).status,"claimed");
  await post("battle-entry",{action:"leave",entry:access.entry});
  assert.ok((await enter(d,"pk")).entry);
});

test("a support guest with a live Phreeoni heartbeat can claim without damage",async t=>{
  const {post,enter,device}=await service(t);
  const helper=await enter(await device(),"dungeon");
  const fighter=await enter(await device(),"dungeon","b");
  const me={kind:"anon",id:helper.pid,eventId:helper.eventId,entry:helper.entry,boss:"phreeoni"};
  assert.ok((await post("world-boss",{...me,liveRun:helper.run})).active);
  const hit=await post("world-boss",{...me,id:fighter.pid,entry:fighter.entry,run:fighter.run,
    seq:1,name:profile.name,job:"knight",points:200});
  assert.equal(hit.event.result,"defeated");
  const claim={...me,run:helper.run,claimId:"b".repeat(24)};
  assert.equal((await post("world-boss/participation",claim)).status,"granted");
  assert.equal((await post("world-boss/participation",claim)).status,"replayed");
});

test("The world boss requires a live map seat, supports reconnect and never broadcasts its proof",async t=>{
  const {device,enter,open,post,advance}=await service(t);
  const d=await device(), access=await enter(d,"world");
  const hello={t:"hello",v:ARENA_PROTOCOL,kind:"anon",id:access.pid,profile};
  const damage={kind:"anon",id:access.pid,entry:access.entry,eventId:access.eventId,run:access.run,seq:1,points:50,name:profile.name,job:"knight",boss:BOSS_MODES.world.boss};
  assert.equal((await post("shared-boss",damage)).error,"battle_expired");
  assert.equal((await open("shared-boss",hello)).reply.error,"battle_expired");
  hello.entry=access.entry;
  const {reply,ws}=await open("shared-boss",hello);
  assert.equal(reply.t,"welcome");
  assert.ok(!JSON.stringify(reply).includes(access.entry));
  assert.equal((await open("shared-boss",hello)).reply.error,"battle_expired");
  assert.equal((await post("shared-boss",damage)).report.accepted,50);
  ws.terminate();await once(ws,"close");
  await new Promise(resolve=>setTimeout(resolve,40));
  assert.equal((await post("shared-boss",damage)).error,"unavailable");
  advance(59000);
  assert.equal((await enter(d,"pk")).error,"battle_device");
  assert.equal((await open("shared-boss",hello)).reply.t,"welcome");
});

test("PK public/private hello and guild pass are enforced independently of guest access",async t=>{
  const {open,enter,device,issue,valid}=await service(t);
  const d=await device();
  const hello={t:"hello",v:PK_PROTOCOL,token:"t".repeat(24),code:"test",profile,
    kit:{level:80,stats:{str:60,agi:30,vit:50,int:1,dex:40,luk:1},talents:{},spec:null,awakened:false,gear:[["weapon",1105,3,3,5,[],[],[]]],pet:null}};
  assert.equal((await open("pk-arena",hello)).reply.error,"battle_expired");
  const pk=await enter(d,"pk");
  const player=await open("pk-arena",{...hello,entry:pk.entry});
  assert.equal(player.reply.t,"welcome");
  player.ws.close(1000);await once(player.ws,"close");
  const guild=await enter(d,"guild");
  const join={t:"join",v:WAR_PROTOCOL,entry:guild.entry,start:0,profile:{name:"守衛",look:{job:"swordsman",gender:"m"}},
    build:{...freshBuild("swordsman"),skills:["bash","magnum","sword_dance","shield_bash"]}};
  assert.equal((await open("guild-war",{...join,token:randomUUID()})).reply.error,"membership");
  assert.equal((await open("guild-war",{...join,entry:null,token:issue()})).reply.error,"battle_expired");
  assert.equal((await open("guild-war",{...join,token:issue()})).reply.t,"welcome");
  assert.equal((await enter(await device(),"pk","b",valid)).error,"battle_account");
});
