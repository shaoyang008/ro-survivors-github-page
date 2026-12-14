import test from 'node:test';
import assert from 'node:assert/strict';
import {pvpBattleScript,pvpNaturalGrowth,pvpGemGrowth} from '../ro-survivors-frontend-2026-12-02/standalone-pvp-balance.js';
import {PVP_TRIP,PVP_RULES_VERSION,forwardedPvpMonster,pvpMonster,applyPvpMonster,validPvpMonster,currentPvpRoom} from '../ro-survivors-frontend-2026-12-02/standalone-pvp-protocol.js';
import {validateBattleData} from '../ro-survivors-frontend-2026-12-02/standalone-party-protocol.js';

test('natural PvP strength grows gradually for ten minutes and never increases speed or defenses',()=>{
 assert.deepEqual(pvpNaturalGrowth(0),{hp:1,damage:1});assert.deepEqual(pvpNaturalGrowth(300),{hp:1.5,damage:1.25});assert.deepEqual(pvpNaturalGrowth(600),{hp:2,damage:1.5});
 assert.deepEqual(pvpNaturalGrowth(900),pvpNaturalGrowth(600));assert.deepEqual(pvpNaturalGrowth(-20),pvpNaturalGrowth(0));assert.deepEqual(pvpNaturalGrowth(NaN),pvpNaturalGrowth(0));
});
test('Orc PvP replaces overlapping native strength curves without mutating the solo stage',()=>{
 const original={map:'gef_fild10',mobHp:.791,mobAtk:.857,hpGrowth:240,climb:2.059,hpClimb:2.091,mobCurve:{like:'payon_cave',mult:2},ramp:{hp:.104,damage:.3,gems:.25,full:450,early:{hp:.24,until:60}},bosses:[{id:'orc_hero'}],waves:[{from:0,to:90,pool:['orc_warrior']}]},before=structuredClone(original),script=pvpBattleScript(original,{hp:.5,dmg:.75});
 assert.deepEqual(original,before);assert.equal(script.map,'gef_fild10');assert.equal(script.mobHp,.791*.5);assert.equal(script.mobAtk,.857*.75);assert.equal(script.hpGrowth,Infinity);assert.equal(script.ramp.hp,.104*.24);assert.equal(script.ramp.damage,.3);assert.equal(script.ramp.full,Infinity);assert.equal(script.climb,undefined);assert.equal(script.hpClimb,undefined);assert.equal(script.mobCurve,undefined);assert.deepEqual(script.bosses,[]);assert.equal(script.waves,original.waves);
 assert.equal(pvpGemGrowth(original,0),1);assert.equal(pvpGemGrowth(original,450),4);assert.equal(pvpGemGrowth(original,600),4);assert.equal(pvpGemGrowth({},600),1);
});
test('one hundred transfers compound only current HP and attack, keeping movement, armor and lineage',()=>{
 const initial={id:'orc_warrior',hp:100,damage:20,speed:80,def:4,mdef:3};let monster=initial;
 for(let i=1;i<=100;i++){monster=forwardedPvpMonster(monster);assert.ok(Math.abs(monster.hp/(100*1.1**i)-1)<1e-12);assert.ok(Math.abs(monster.damage/(20*1.05**i)-1)<1e-12);assert.equal(monster.speed,80);assert.equal(monster.def,4);assert.equal(monster.mdef,3);assert.ok(validPvpMonster(monster));}
 assert.deepEqual(initial,{id:'orc_warrior',hp:100,damage:20,speed:80,def:4,mdef:3});assert.deepEqual(monster.base,{hp:100,damage:20,speed:80,def:4,mdef:3});
 const enemy={def:{id:'orc_warrior',speed:1},speedMult:1};applyPvpMonster(enemy,monster);assert.deepEqual(forwardedPvpMonster(pvpMonster(enemy)),forwardedPvpMonster(monster));
 for(let i=0;i<1000;i++)monster=forwardedPvpMonster(monster);assert.equal(monster.hp,1e12);assert.equal(monster.damage,1e12);assert.ok(validPvpMonster(monster));
 assert.equal(validPvpMonster({...monster,base:{...monster.base,hp:NaN}}),false);
});
test('forwarding bases are validated separately from legacy cooperative monster snapshots',()=>{
 const mobs={k:'mobs',n:[],u:[],d:[],g:[]};assert.equal(validateBattleData(mobs),true);assert.equal(validateBattleData({...mobs,pb:[[1,100,20,80,4,3]]}),true);
 for(const pb of [[[1,0,20,80,4,3]],[[1,100,NaN,80,4,3]],[[1,100,20,80,4]],[[0,100,20,80,4,3]]])assert.equal(validateBattleData({...mobs,pb}),false);
 assert.equal(PVP_TRIP.stage,'orc_village');assert.ok(currentPvpRoom({mode:'coop'}));assert.ok(currentPvpRoom({mode:'pvp',pvpRulesVersion:PVP_RULES_VERSION,trip:PVP_TRIP}));assert.equal(currentPvpRoom({mode:'pvp',trip:{stage:'prontera'}}),false);assert.equal(currentPvpRoom({mode:'pvp',pvpRulesVersion:2,trip:PVP_TRIP}),false);
});

test('an old battle service refuses new PvP before creating a room',async()=>{
 const {openParty}=await import('../ro-survivors-frontend-2026-12-02/standalone-party-client.js');const calls=[];
 await assert.rejects(openParty({serverUrl:'https://party.example/',mode:'pvp',pvpRules:'character',profile:{name:'新版玩家',look:{job:'swordsman',gender:'m',equip:{}}},storage:null,fetchImpl:async url=>{calls.push(new URL(url).pathname);return {ok:true,json:async()=>({modes:['coop','pvp'],pvpRules:['fair','character'],quickPvp:true,pvpRulesVersion:2,pvpStage:'orc_village'})};}}),/pvp_upgrade_required/);
 assert.deepEqual(calls,['/health']);
});
test('PvP requires the Orc rules at creation, admission and reconnect without fencing a compatible player',async t=>{
 const {createPartyServer}=await import('../server/party-server.mjs'),{PVP_CAPABILITY}=await import('../ro-survivors-frontend-2026-12-02/standalone-pvp-protocol.js'),{WebSocket}=await import('ws');
 const app=createPartyServer(),base=await app.listen();t.after(()=>app.close());
 const profile=name=>({name,look:{job:'swordsman',gender:'m',equip:{}}}),caps=['pvp-orc-v2','pvp-preparation-v1','pvp-1v1-v1','pvp-character-v1','pvp-quick-v1'],post=async(path,body)=>{const response=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({v:2,capabilities:caps,...body})});return {status:response.status,...await response.json()};};
 assert.equal((await post('/rooms',{mode:'pvp',teamSize:1,pvpRules:'character',profile:profile('舊版')})).error,'upgrade_required');assert.equal(app.rooms.size,0);
 const owner=await post('/rooms',{mode:'pvp',teamSize:1,pvpRules:'character',capabilities:[...caps,PVP_CAPABILITY],profile:profile('相容玩家')});assert.equal(owner.room.trip.stage,'orc_village');assert.equal(owner.room.pvpRulesVersion,PVP_RULES_VERSION);
 assert.equal((await post(`/rooms/${owner.code}/join`,{profile:profile('舊版加入')})).error,'upgrade_required');assert.equal(app.rooms.get(owner.code).members.size,1);
 const socket=new WebSocket(base.replace('http:','ws:')+'/socket',{origin:'http://127.0.0.1'}),messages=[];socket.on('message',data=>messages.push(JSON.parse(data)));await new Promise(r=>socket.once('open',r));const closed=new Promise(r=>socket.once('close',r));socket.send(JSON.stringify({t:'hello',v:2,code:owner.code,mid:owner.mid,token:owner.token,capabilities:caps}));await closed;assert.ok(messages.some(m=>m.error==='upgrade_required'));
 const health=await(await fetch(base+'/health')).json();assert.equal(health.pvpRulesVersion,PVP_RULES_VERSION);assert.equal(health.pvpStage,'orc_village');
 const coop=await post('/rooms',{profile:profile('一般組隊')});assert.equal(coop.status,201);assert.equal(coop.room.trip.stage,'prontera','ordinary co-op remains backward compatible');
});

test('joining a stale PvP room refuses before game launch and releases the reserved seat',async t=>{
 const {createPartyServer}=await import('../server/party-server.mjs'),{openParty}=await import('../ro-survivors-frontend-2026-12-02/standalone-party-client.js'),{WebSocket}=await import('ws');
 const app=createPartyServer(),base=await app.listen();const clients=[];t.after(async()=>{for(const c of clients)c.close();await app.close();});
 class Socket extends WebSocket{constructor(url){super(url,{origin:'http://127.0.0.1'});}}
 class StaleSocket extends Socket{addEventListener(type,handler,options){if(type!=='message')return super.addEventListener(type,handler,options);return super.addEventListener(type,event=>{const data=JSON.parse(event.data);if(data.room?.mode==='pvp')delete data.room.pvpRulesVersion;handler({data:JSON.stringify(data)});},options);}}
 const profile=name=>({name,look:{job:'swordsman',gender:'m',equip:{}}}),wait=async fn=>{const end=Date.now()+5000;while(!fn()){if(Date.now()>end)throw Error('client version refusal did not settle');await new Promise(r=>setTimeout(r,10));}};
 const a=await openParty({serverUrl:base,mode:'pvp',teamSize:1,pvpRules:'character',profile:profile('新版房主'),storage:null,WebSocketImpl:Socket});clients.push(a);await wait(()=>a.online);
 const errors=[],starts=[];const b=await openParty({serverUrl:base,code:a.room.code,profile:profile('拒絕舊房'),storage:null,WebSocketImpl:StaleSocket,onError:e=>errors.push(e),onStart:r=>starts.push(r)});clients.push(b);
 await wait(()=>b.closed&&app.rooms.get(a.room.code).members.size===1);assert.ok(errors.includes('pvp_upgrade_required'));assert.deepEqual(starts,[]);assert.equal(a.online,true);
});

test('fractional max HP and timed chest receipts validate without changing ordinary co-op snapshots',()=>{
 const mobs={k:'mobs',n:[],u:[],d:[],g:[]};assert.equal(validateBattleData({...mobs,ps:[[1,7.35,80,4,3,1,1,0,101.2]],ptc:[1,2,59]}),true);
 for(const ptc of [[0],[60],[1.5],[NaN],Array(60).fill(1)])assert.equal(validateBattleData({...mobs,ptc}),false);
 for(const hp of [0,-1,Infinity,1e13])assert.equal(validateBattleData({...mobs,ps:[[1,7.35,80,4,3,1,1,0,hp]]}),false);
 assert.equal(validateBattleData({...mobs,ps:[[1,7.35,80,4,3,1,1,0]]}),true);
});

test('timed opened-pickup receipts and the allocation cursor reject malformed resync data',()=>{
 const mobs={k:'mobs',n:[],u:[],d:[],g:[]};assert.equal(validateBattleData({...mobs,poc:[1,99],pnx:100}),true);assert.equal(validateBattleData({k:'chest',cost:30,pct:99}),true);assert.equal(validateBattleData({k:'chest',cost:30}),true);
 for(const n of [0,-1,NaN,1.5,1e13]){assert.equal(validateBattleData({...mobs,pnx:n}),false);assert.equal(validateBattleData({...mobs,poc:[n]}),false);assert.equal(validateBattleData({k:'chest',cost:30,pct:n}),false);}
});
