import {PARTY_VERSION, PARTY_DEFAULT_TRIP, partyText, validRoomCode, validatePartyProfile} from "./standalone-party-protocol.js";

const messages = {
  full:"隊伍已滿，最多三人。", started:"這個隊伍已經出發，請加入新的房間。", missing:"找不到房間，請確認房號。",
  name_taken:"隊伍中已有同名角色，請換一個角色加入。", capacity:"戰鬥服務目前已滿，請稍後再試。", rate:"操作過於頻繁，請稍後再試。",
  not_ready:"請等候至少兩人加入，並確認所有隊員都已準備。", leader_only:"這個操作需要由隊長執行。",
  bad_request:"房間資料無效，請重新建立隊伍。", chat_wait:"訊息送得太快，請稍後再試。",
  replaced:"這個角色已由另一個連線接手，本次連線已結束。",
  upgrade_required:"隊伍版本不同，請所有隊員更新遊戲後重新組隊。",
  bad_trip:"戰鬥服務尚未支援這個地圖或難度，請稍後再試。", already_running:"隊伍已經出發，無法更改地圖。",
};
export const partyErrorText = code => messages[code] ?? "戰鬥連線發生問題，請重新建立隊伍。";

export function partyServerURL(address) {
  const url = new URL(address);
  if (url.username || url.password || url.search || url.hash || !(url.protocol === "https:" || url.protocol === "http:" && (["127.0.0.1","localhost"].includes(url.hostname) || url.origin === globalThis.location?.origin))) throw Error("Invalid party server URL");
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url;
}

// The party slot survives a page reload: this tab keeps its room credentials
// so it can reconnect to the same slot (and role) instead of joining again.
const SAVED_PARTY = "ro-party-session";
function sessionStore(){try{return globalThis.sessionStorage??null;}catch{return null;}}
export function savedParty(serverUrl, name, storage=sessionStore()) {
  try {
    const value=JSON.parse(storage?.getItem(SAVED_PARTY) ?? "null");
    if(value?.server===partyServerURL(serverUrl).href && value.name===name && validRoomCode(value.code) && Number.isInteger(value.mid) && typeof value.token==="string")return value;
  } catch {}
  return null;
}

// A battle this tab dropped out of and can still rejoin: the room was running
// when this tab last heard from it, and the service still holds the slot.
// Read locally, so it is a best guess: the battle may have ended since.
export function waitingPartyBattle(serverUrl, name, storage=sessionStore(), now=Date.now()) {
  const value=savedParty(serverUrl, partyText(name,16), storage);
  if(value?.phase!=="running" || !Number.isFinite(value.at) || !Number.isFinite(value.hold))return null;
  const left=value.at+value.hold-now;
  return left>5000 && left<=value.hold ? {...value,left} : null;
}

// One heartbeat tick. Only a ping left unanswered for 12 s counts against the
// connection: a background tab's timer may tick once a minute, long after the
// last reply arrived, and that alone is not a dead connection.
export function partyHeartbeat(now, lastPacketAt, pingSentAt) {
  const waiting=pingSentAt>0&&lastPacketAt<pingSentAt;
  if(waiting&&now-pingSentAt>12000)return {offline:true,pingSentAt};
  return {offline:false,pingSentAt:waiting?pingSentAt:now};
}

export async function openParty({serverUrl,profile,code=null,trip=PARTY_DEFAULT_TRIP,saved=null,onRoom=()=>{},onStart=()=>{},onStatus=()=>{},onError=()=>{},onChat=()=>{},WebSocketImpl=globalThis.WebSocket,fetchImpl=globalThis.fetch,documentImpl=globalThis.document,storage=sessionStore()}) {
  const base=partyServerURL(serverUrl), own=validatePartyProfile(profile);
  if(!own)throw Error("bad_request");
  let credentials;
  if(saved){
    credentials={v:PARTY_VERSION,code:saved.code,mid:saved.mid,token:saved.token,room:null};
  }else{
    const normalized=code===null?null:String(code).trim().toUpperCase();
    if(normalized!==null&&!validRoomCode(normalized))throw Error("missing");
    const response=await fetchImpl(new URL(normalized?`rooms/${normalized}/join`:"rooms",base),{
      method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({v:PARTY_VERSION,profile:own,...normalized?{}:{trip}}),signal:AbortSignal.timeout(15000),
    });
    credentials=await response.json();
    if(!response.ok)throw Error(credentials.error ?? "bad_request");
    if(credentials.v!==PARTY_VERSION)throw Error("upgrade_required");
  }
  const forget=()=>{try{if(JSON.parse(storage?.getItem(SAVED_PARTY) ?? "null")?.token===credentials.token)storage.removeItem(SAVED_PARTY);}catch{}};
  let socket=null,closed=false,welcomed=false,runJoined=false,callbacks=null,timer=null,timeout=null,retry=500,lastRun=null,fatalReason=null;
  // again: the room service can return a finished match to the lobby; afterRun: we asked it to.
  let again=false,afterRun=false,connection="connecting";
  let room=credentials.room, reconnectDeadline=0,lastPacketAt=Date.now(),pingSentAt=0,reportsAway=false;
  // How long the service holds this slot in a running battle (older services: their one window).
  let hold=30000;
  // Kept with the slot: the last phase seen and when, so another page of this
  // tab (the central plaza) can offer to rejoin a battle this page dropped out of.
  function remember(){
    if(closed)return;
    try{storage?.setItem(SAVED_PARTY,JSON.stringify({server:base.href,name:own.name,code:credentials.code,mid:credentials.mid,token:credentials.token,phase:room?.phase??null,at:Date.now(),hold}));}catch{}
  }
  remember();
  // Background tabs run timers late (once a minute after a while), so time
  // spent hidden must not count as a dead connection or a missed deadline.
  const hidden=()=>documentImpl?.visibilityState==="hidden";
  const socketURL=new URL("socket",base);socketURL.protocol=base.protocol==="https:"?"wss:":"ws:";
  const online=()=>!closed&&welcomed&&socket?.readyState===1;
  const raw=value=>{if(socket?.readyState!==1||closed)return false;socket.send(JSON.stringify(value));return true;};
  // A hidden tab stops the frame loop. Tell the room so a foreground teammate
  // takes over the battle instead of the party freezing with this player.
  function reportAway(){if(reportsAway&&online())raw({t:"away",away:documentImpl?.visibilityState==="hidden"});}
  function status(value){connection=value;onStatus(value);callbacks?.status(value==="online"&&runJoined?"online":value==="online"?"connecting":value);}
  function fatal(reason){
    if(closed)return;
    fatalReason=reason;closed=true;welcomed=false;runJoined=false;clearTimeout(timer);clearTimeout(timeout);clearInterval(heartbeat);forget();
    socket?.close();onStatus("error");onError(reason);callbacks?.fatal?.(partyErrorText(reason));
    globalThis.removeEventListener?.("online",retryNow);
    globalThis.removeEventListener?.("offline",offlineNow);
    documentImpl?.removeEventListener?.("visibilitychange",reportAway);
    documentImpl?.removeEventListener?.("visibilitychange",wake);
  }
  function update(value){
    if(!value||value.v!==PARTY_VERSION||value.code!==credentials.code||!Array.isArray(value.members))return;
    room=value;if(room.phase==="lobby")afterRun=false;remember();onRoom(room);
  }
  function started(){if(room.run!==lastRun){lastRun=room.run;onStart(room);}}
  function receive(message){
    if(closed)return;
    lastPacketAt=Date.now();
    switch(message.t){
      case "welcome":
        welcomed=true;retry=500;reconnectDeadline=0;clearTimeout(timeout);again=message.again===true;
        hold=[message.runReconnectMs,message.reconnectMs].find(value=>Number.isInteger(value)&&value>0)??hold;
        update(message.room);status("online");
        reportsAway=message.away===true;if(documentImpl?.visibilityState==="hidden")reportAway();
        if(callbacks&&room.phase!=="lobby")raw({t:"runReady"});
        else if(!callbacks&&afterRun&&room.phase==="finished")raw({t:"lobby"});
        // A reloaded page comes back to a battle that is still going: rejoin it
        // instead of waiting in the south gate for a start that already happened.
        else if(!callbacks&&room.phase==="running")started();
        break;
      case "room": update(message.room);break;
      case "start":
        update(message.room);started();
        break;
      case "runWelcome":
        if(!callbacks)break;
        runJoined=true;callbacks.welcome(message.me,message.host,message.mates);callbacks.status("online");break;
      case "runJoin": callbacks?.join(message.m);break;
      case "runLeave": callbacks?.leave(message.mid);break;
      case "runHost": callbacks?.host(message.mid,message.why);break;
      case "run":
        if(message.d?.k==="over"){room={...room,phase:"finished"};remember();}
        if(runJoined)callbacks?.data(message.from,message.d);
        break;
      case "loot": if(runJoined)callbacks?.loot?.(message.d);break;
      case "chat": if(callbacks)callbacks.chat(message);else onChat(message);break;
      case "error": onError(message.error);break;
    }
  }
  function connect(){
    if(closed)return;
    const previous=socket;socket=null;previous?.close();
    clearTimeout(timer);welcomed=false;runJoined=false;pingSentAt=0;status("connecting");
    const ws=new WebSocketImpl(socketURL.href);socket=ws;
    timeout=setTimeout(()=>{if(!welcomed&&socket===ws)ws.close();},10000);
    ws.addEventListener("open",()=>{if(socket===ws)raw({t:"hello",v:PARTY_VERSION,code:credentials.code,mid:credentials.mid,token:credentials.token});});
    ws.addEventListener("message",event=>{if(socket!==ws)return;let value;try{value=JSON.parse(event.data);}catch{return;}receive(value);});
    ws.addEventListener("error",()=>{});
    ws.addEventListener("close",event=>{
      if(closed||socket!==ws)return;
      socket=null;welcomed=false;runJoined=false;clearTimeout(timeout);status("offline");
      // 4001: another tab took the slot. 1008/1009: the session is over. Every
      // other close, including the service's slow-connection and rate-limit
      // closes (4002/4003), keeps the slot, so try again with the same token.
      if(event.code===4001)return fatal("replaced");
      if(event.code===1008||event.code===1009)return fatal("expired");
      if(!reconnectDeadline)reconnectDeadline=Date.now()+25000;
      if(Date.now()>=reconnectDeadline&&!hidden())return fatal("expired");
      timer=setTimeout(connect,retry);retry=Math.min(5000,retry*2);
    });
  }
  function retryNow(){if(!closed&&!online()){clearTimeout(timer);connect();}}
  function offlineNow(){if(!closed){welcomed=false;runJoined=false;status("offline");socket?.close();}}
  // Back in the foreground: reconnect now rather than at the next slowed retry,
  // and allow a fresh window when the deadline ran out while hidden.
  function wake(){
    if(closed||hidden()||online())return;
    if(reconnectDeadline)reconnectDeadline=Math.max(reconnectDeadline,Date.now()+10000);
    retryNow();
  }
  globalThis.addEventListener?.("online",retryNow);
  globalThis.addEventListener?.("offline",offlineNow);
  documentImpl?.addEventListener?.("visibilitychange",reportAway);
  documentImpl?.addEventListener?.("visibilitychange",wake);
  const heartbeat=setInterval(()=>{
    if(online()){
      const beat=partyHeartbeat(Date.now(),lastPacketAt,pingSentAt);
      if(beat.offline)offlineNow();
      else{pingSentAt=beat.pingSentAt;raw({t:"ping",at:Date.now()});remember();}
    }
  },5000);heartbeat.unref?.();
  connect();
  return Object.freeze({
    get room(){return room;},get me(){return credentials.mid;},get online(){return online();},get closed(){return closed;},
    setProfile:value=>raw({t:"profile",profile:value}),
    ready:ready=>raw({t:"ready",ready}),
    setTrip:trip=>raw({t:"trip",trip}),
    start:()=>raw({t:"start"}),
    say:text=>raw({t:"chat",text:partyText(text,160)}),
    createRunLink(handlers){
      callbacks=handlers;
      if(fatalReason)queueMicrotask(()=>handlers.fatal?.(partyErrorText(fatalReason)));
      else if(online())raw({t:"runReady"});
      // After backToLobby() this link is stale: it no longer speaks for the
      // party, and closing it (battle teardown) keeps the party together.
      const current=()=>callbacks===handlers;
      return Object.freeze({get online(){return current()&&online()&&runJoined;},
        send:data=>current()&&online()&&runJoined&&room.phase==="running"&&raw({t:"run",d:data}),
        shareLoot:data=>current()&&online()&&runJoined&&room.phase==="running"&&raw({t:"loot",d:data}),
        say:text=>current()&&online()&&runJoined&&raw({t:"chat",text:partyText(text,160)}),
        close:()=>{if(current())close();},
      });
    },
    // Leaving a finished battle keeps the party: the room returns to the lobby
    // with the same members. Quitting mid-battle, or a room service that cannot
    // do this, still leaves the party. Returns whether the party was kept.
    backToLobby(){
      if(closed)return false;
      if(!again||room.phase==="running"){close();return false;}
      callbacks=null;runJoined=false;
      if(room.phase==="finished"){afterRun=true;raw({t:"lobby"});}
      return true;
    },
    // The south gate that picks the party up after a battle takes over its events.
    rebind(next={}){
      if(closed)return false;
      onRoom=next.onRoom??(()=>{});onStart=next.onStart??(()=>{});onStatus=next.onStatus??(()=>{});
      onError=next.onError??(()=>{});onChat=next.onChat??(()=>{});
      onStatus(connection==="online"&&!online()?"connecting":connection);onRoom(room);return true;
    },
    close,
  });
  function close(){
    if(closed)return;
    raw({t:"leave"});closed=true;welcomed=false;runJoined=false;clearTimeout(timer);clearTimeout(timeout);clearInterval(heartbeat);forget();
    globalThis.removeEventListener?.("online",retryNow);globalThis.removeEventListener?.("offline",offlineNow);documentImpl?.removeEventListener?.("visibilitychange",reportAway);documentImpl?.removeEventListener?.("visibilitychange",wake);
    socket?.close(1000,"left");socket=null;callbacks=null;
  }
}
