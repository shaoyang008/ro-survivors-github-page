import {openParty, partyErrorText, partyServerURL, savedParty, waitingPartyBattle} from "./standalone-party-client.js";
import {PARTY_DEFAULT_TRIP, PARTY_LIMIT} from "./standalone-party-protocol.js";
import {consumePartyInvitation,partyInvitationURL} from "./standalone-party-invite.js";

const escape = value => String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));

const loadPartyConfig=configLoader=>configLoader?configLoader():fetch(new URL("./standalone-party-config.json",import.meta.url)).then(r=>r.json());

// The central plaza asks this on entry: a party battle this tab dropped out of
// (a reload, a lost connection) that the south gate can still take it back to.
export async function waitingStandalonePartyBattle(name,{configLoader=null}={}) {
  try{
    const config=await loadPartyConfig(configLoader);
    return config?.enabled===true ? waitingPartyBattle(config.serverUrl,name) : null;
  }catch{return null;}
}

// Extends the native NPC dialog and town action row; no second window system.
export async function mountStandaloneParty({actions,profile,showDialog,hideDialog,dialogRoot,optionsRoot,canStart,onStart,onError=()=>{},interactionBlocked=()=>false,configLoader,describeTrip=null,stageName=null,chooseTrip=null,pendingRun=()=>null,abandonRun=null,onChange=()=>{},resume=null}) {
  let config;
  try {config=await loadPartyConfig(configLoader);}
  catch{resume?.close();return null;}
  if(config?.enabled!==true){resume?.close();return null;}
  try{partyServerURL(config.serverUrl);}catch{resume?.close();return null;}
  let client=null,room=null,opened=false,destroyed=false,starting=false,busy=false,code="",error="",connection="connecting",invited=false,notice="",more=true,focusMore=false,confirming=false;
  const button=document.createElement("button");button.id="town-party";button.type="button";button.className="ro-btn";button.textContent="組隊";
  actions.insertBefore(button,actions.querySelector("#town-exit"));
  actions.classList.add("has-party");
  // On phones the action row wraps below the place heading, whose height
  // depends on the town buttons it holds; follow its measured bottom.
  const heading=actions.parentElement?.querySelector(".town-heading");
  const placeActions=()=>{if(heading)actions.style.setProperty("--town-heading-bottom",`${Math.ceil(heading.getBoundingClientRect().bottom)}px`);};
  const headingObserver=heading&&typeof ResizeObserver==="function"?new ResizeObserver(placeActions):null;
  headingObserver?.observe(heading);window.addEventListener("resize",placeActions);placeActions();
  button.onclick=()=>{opened=true;render();};
  const closeDialog=()=>{opened=false;hideDialog();};
  // Notifies the south-gate party window; battle uses its own teammate frame.
  const readyBlocked=()=>{
    if(!client||!room||room.phase!=="lobby"||connection!=="online"||busy||starting||destroyed)return true;
    try{return !!canStart(room.trip);}catch{return true;}
  };
  const changed=()=>{try{onChange({room:destroyed||starting?null:room,me:client?.me??null,connection,canReady:!readyBlocked()});}catch{}};
  // Shared by the dialog's 準備 button and the south-gate party window.
  function toggleReady(){
    if(readyBlocked()||interactionBlocked())return false;
    const me=room.members.find(member=>member.mid===client.me);
    client.setProfile(profile());return client.ready(!me?.ready)!==false;
  }
  const updateButton=()=>{button.textContent=room?`組隊 ${room.members.length}/${PARTY_LIMIT}`:"組隊";changed();};
  function showFailure(reason){error=partyErrorText(reason);if(!destroyed)render();else onError(error);}
  const handlers={
    onRoom:value=>{room=value;updateButton();render();},
    onStatus:value=>{connection=value;changed();render();},onError:showFailure,
    onStart:value=>{
      if(destroyed||starting)return;
      const blocked=canStart(value.trip);
      if(blocked){error=blocked;client?.close();client=null;room=null;updateButton();render();return;}
      starting=true;opened=false;hideDialog();changed();onStart(client,value);
    },
  };
  // After a party battle the same connection comes back here: the team stays
  // together in the lobby and can ready up for another run.
  if(resume&&!resume.closed&&resume.room){
    client=resume;room=resume.room;
    notice="戰鬥結束，隊伍仍保留。全員準備後，由隊長再次出發。";
    resume.rebind(handlers);updateButton();
  }else{
    resume?.close();
    let saved=null;try{saved=savedParty(config.serverUrl,profile()?.name);}catch{}
    if(saved)void restore(saved);
  }
  // A page reload drops the connection but not the party slot: reconnect to it
  // with the saved token, keeping the same slot and role. If the slot is gone,
  // fall back quietly to the no-party menu.
  async function restore(saved){
    if(busy||client||destroyed)return;
    // Buttons stay disabled until the service answers either way.
    busy=true;let restoring=true,next=null;
    const settle=()=>{if(!restoring)return false;restoring=false;busy=false;return true;};
    try{
      next=await openParty({serverUrl:config.serverUrl,profile:profile(),saved,...handlers,
        onRoom:value=>{settle();handlers.onRoom(value);},
        onError:reason=>{
          if(!settle())return showFailure(reason);
          if(client===next){client=null;room=null;updateButton();}
          render();
        }});
      if(destroyed){next.close();return;}
      if(next.closed)settle();else client=next;
    }catch{settle();}
    render();
  }
  async function enter(join,trip=PARTY_DEFAULT_TRIP){
    if(busy||client||destroyed)return false;
    busy=true;error="";notice="";render();
    try{
      const next=await openParty({serverUrl:config.serverUrl,profile:profile(),code:join?code:null,trip,...handlers});
      if(destroyed){next.close();return;}
      client=next;room=next.room;invited=false;more=false;updateButton();return true;
    }catch(reason){showFailure(reason.message);return false;}
    finally{busy=false;render();}
  }
  const tripName=trip=>{try{return stageName?.(trip.stage)||"遠征地圖";}catch{return "遠征地圖";}};
  function tripSummary(trip){
    let html=null;try{html=describeTrip?.(trip);}catch{}
    return html||`<strong>${escape(tripName(trip))}</strong>`;
  }
  // The leader reuses the native stage picker and difficulty dialog; the room
  // service resets readiness whenever the trip changes.
  function pickTrip(){
    if(!chooseTrip||!client||!room||room.phase!=="lobby"||room.leader!==client.me||busy||starting||destroyed)return;
    opened=false;hideDialog();let settled=false;
    const back=()=>{if(settled||destroyed)return false;settled=true;opened=true;return true;};
    chooseTrip(trip=>{
      if(!back())return;
      if(client&&room?.phase==="lobby"&&room.leader===client.me&&client.setTrip(trip))notice="已更新地圖與難度，請所有隊員重新準備。";
      else error="目前無法更改地圖，請確認戰鬥連線後再試。";
      render();
    },()=>{if(back())render();});
  }
  const pending=()=>{try{return pendingRun?.()??null;}catch{return null;}};
  const clock=seconds=>`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`;
  // An unfinished solo run blocks party battles; settle it here instead of sending the player away.
  function pendingBox(run){
    return `<div class="party-pending" role="group" aria-labelledby="party-pending-title"><div class="party-pending-text"><p id="party-pending-title"><strong>這個角色有一局未完成的單人戰鬥</strong></p><p class="party-note">${escape(run.stage)} · ${clock(run.time)} · Lv ${escape(run.level)}。放棄後會結算當時的經驗與掉落，才能加入組隊戰鬥。</p></div>${abandonRun?'<button type="button" class="ro-btn party-abandon" data-party-abandon>放棄進度</button>':""}</div>`;
  }
  function confirmAbandon(){
    const run=pending();
    if(!run||!abandonRun||busy||starting||destroyed)return;
    confirming=true;
    const back=()=>{confirming=false;if(destroyed)return;opened=true;render();};
    showDialog("放棄進度",`<div class="standalone-party"><p>確定放棄 <strong>${escape(run.stage)}</strong>（${clock(run.time)} · Lv ${escape(run.level)}）這一局？</p><p class="party-note">會立即結算當時獲得的經驗與掉落，這一局無法再繼續。</p></div>`,[
      {label:"取消",run:back},
      {label:"放棄並結算",primary:true,run:()=>{
        let result=null;
        try{result=abandonRun();}catch{error="無法放棄這一局，請稍後再試。";return back();}
        error="";
        notice=result?`已放棄並結算：Base EXP +${result.exp}、Job EXP +${result.jobExp}，掉落已存入角色。`:"已放棄未完成的戰鬥。";
        if(client&&room?.phase==="lobby")client.setProfile(profile());
        back();
      }},
    ]);
  }
  function leaveParty(){client?.close();client=null;room=null;error="";notice="";more=false;updateButton();render();}
  function receiveInvitation(){
    const invitation=consumePartyInvitation();if(!invitation)return;
    code=invitation;invited=true;opened=!interactionBlocked();notice="";
    error=client?"目前已有隊伍，請先離開隊伍，再接受新的邀請。":"";render();
  }
  async function shareInvitation(){
    if(!room)return;
    const code=room.code;
    let copied=false;

    try {
      if(navigator.clipboard?.writeText){
        await navigator.clipboard.writeText(code);
        copied=true;
      }
    }catch{}

    if(!copied){
      const field=document.createElement("textarea");
      field.value=code;
      field.style.position="fixed";
      field.style.opacity="0";
      document.body.appendChild(field);
      field.select();

      try{copied=document.execCommand("copy");}
      catch{}
      finally{field.remove();}
    }

    notice=copied
      ? "房號已複製："+code
      : "請手動複製房號："+code;

    render();
  }
  function render(){
    if(destroyed||!opened||confirming)return;
    const focus=optionsRoot()?.querySelector(":focus")?.dataset.partyAction;
    const run=pending();
    let html,buttons;
    if(!room){
      // Direct invitations in the south gate are the main path; the room code is a folded fallback.
      const codeField=`<label for="party-room-code">${invited?"受邀隊伍":"房號"}</label><input id="party-room-code" class="ro-input" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${escape(code)}">`;
      html=`<div class="standalone-party"><p>${invited?"已收到隊伍邀請。使用目前選擇的角色，確認後加入隊伍。":"建立隊伍或輸入朋友的房號加入，由隊長選擇地圖與難度。"}</p>${invited?codeField:""}<p class="party-note">各自使用自己的角色；掉落裝備、卡片與寵物蛋每人各一份，結算後存入本機。</p>${run?pendingBox(run):""}${notice?`<p class="party-note" role="status">${escape(notice)}</p>`:""}${invited?"":`<details class="party-more"${more?" open":""}><summary>其他加入方式</summary><div class="party-more-body">${codeField}<p class="party-note">朋友給你房號時，輸入後按「用房號加入」。</p></div></details>`}${busy?'<p role="status">正在加入隊伍…</p>':""}${error?`<p class="error" role="alert">${escape(error)}</p>`:""}</div>`;
      buttons=[...(invited?[{label:"接受邀請並加入",primary:true,key:"join",row:"main",run:()=>enter(true)},{label:"自行建立隊伍",key:"create",row:"main",run:()=>enter(false)}]:[{label:"建立隊伍",primary:true,key:"create",row:"main",run:()=>enter(false)},...more?[{label:"用房號加入",key:"join",row:"main",run:()=>enter(true)}]:[]]),{label:"返回南門",key:"close",row:"quiet",run:closeDialog}];
    }else{
      const me=room.members.find(member=>member.mid===client?.me),leader=room.leader===client?.me;
      const blocked=canStart(room.trip),ready=room.members.length>=2&&room.members.every(member=>member.online&&member.ready);
      const rows=Array.from({length:PARTY_LIMIT},(_,index)=>{
        const member=room.members[index];
        return member?`<li><strong>${escape(member.name)}${member.mid===room.leader?' <small>隊長</small>':""}</strong><span>${!member.online?"重新連線中":member.ready?"已準備":"尚未準備"}</span></li>`:'<li class="party-empty"><span>等待隊員加入</span></li>';
      }).join("");
      const full=room.members.length>=PARTY_LIMIT;
      html=`<div class="standalone-party">${full?"":'<p class="party-note">將房號分享給朋友，即可邀請入隊。</p>'}<div class="party-trip"><div class="party-trip-text">${tripSummary(room.trip)}</div>${chooseTrip&&!leader?'<p class="party-note">由隊長選擇地圖與難度。</p>':""}</div><ul class="party-members">${rows}</ul><p class="party-note" role="status">${notice|| (connection!=="online"?"戰鬥連線中斷，正在重連…":room.phase==="lobby"?"全員準備後，由隊長出發。":"隊伍正在戰鬥中，結束後可以一起再出發。")}</p>${run?pendingBox(run):blocked?`<p class="error">${escape(blocked)}</p>`:""}${error?`<p class="error" role="alert">${escape(error)}</p>`:""}<details class="party-more"${more?" open":""}><summary>其他加入方式</summary><div class="party-more-body"><label for="party-current-code">房號</label><input id="party-current-code" class="ro-input" value="${escape(room.code)}" readonly></div></details></div>`;
      buttons=[{label:me?.ready?"取消準備":"準備",primary:!me?.ready,key:"ready",row:"main",disabled:connection!=="online"||!!blocked,
        run:toggleReady},
        {label:"複製房號",key:"share",row:"sub",run:()=>void shareInvitation()},
        ...leader&&chooseTrip?[{label:"選擇地圖",key:"trip",row:"sub",disabled:connection!=="online",run:pickTrip}]:[],
        ...leader?[{label:"出發",primary:true,key:"start",row:"main",disabled:!ready||connection!=="online",run:()=>client.start()}]:[],
        {label:"離開隊伍",key:"leave",row:"quiet",run:leaveParty},{label:"返回南門",key:"close",row:"quiet",run:closeDialog}];
    }
    showDialog("組隊",html,buttons);
    const input=dialogRoot()?.querySelector("#party-room-code");
    if(input){input.disabled=busy;input.oninput=()=>{code=input.value.trim().toUpperCase();};input.onkeydown=event=>{if(event.key==="Enter"){event.preventDefault();code=input.value.trim().toUpperCase();void enter(true);}};}
    const current=dialogRoot()?.querySelector("#party-current-code");if(current)current.onclick=()=>current.select();
    const invite=dialogRoot()?.querySelector("#party-invite-link");if(invite)invite.onclick=()=>invite.select();
    const abandon=dialogRoot()?.querySelector("[data-party-abandon]");
    if(abandon){abandon.disabled=busy||starting;abandon.onclick=confirmAbandon;}
    const details=dialogRoot()?.querySelector(".party-more");
    if(details){
      details.ontoggle=()=>{if(details.open===more)return;more=details.open;focusMore=true;render();};
      if(focusMore){focusMore=false;details.querySelector("summary").focus();}
    }
    // Group the native dialog buttons: main actions, then room tools, then quiet exits.
    const options=optionsRoot(),rows=new Map();
    options?.querySelector(".spacer")?.remove();
    for(const [index,node]of [...(options?.querySelectorAll("button")??[])].entries()){
      const spec=buttons[index],kind=spec.row??"sub";
      node.dataset.partyAction=spec.key;node.disabled=busy||spec.disabled===true;
      node.classList.add("party-action");node.classList.toggle("party-primary",spec.primary===true);
      if(!rows.has(kind)){const row=document.createElement("div");row.className=`party-row party-row-${kind}`;rows.set(kind,row);}
      rows.get(kind).appendChild(node);
    }
    for(const kind of ["main","sub","quiet"])if(rows.has(kind))options.appendChild(rows.get(kind));
    const refocus=focus&&options?.querySelector(`[data-party-action="${focus}"]`);
    if(refocus&&!refocus.disabled)refocus.focus();
  }
  window.addEventListener("hashchange",receiveInvitation);receiveInvitation();
  return Object.freeze({
    get room(){return room;},
    get working(){return busy||starting||destroyed;},
    get busy(){return busy||starting||destroyed||interactionBlocked();},
    open(){if(destroyed)return;opened=true;render();},
    toggleReady,
    // The party window's 退出: leaves and, if the menu is open, shows it without a party.
    quit(){if(busy||starting||destroyed||!client)return false;leaveParty();return true;},
    hide(){opened=false;},
    leave(){if(busy||starting||destroyed)return false;opened=false;leaveParty();return true;},
    get me(){return client?.me??null;},
    get canReady(){return !readyBlocked();},
    // Quick party creates its room with the matched trip and joins without
    // opening the party dialog.
    async ensureRoom(trip){if(!client)await enter(false,trip);return room;},
    async joinInvitation(value,{quiet=false}={}){
      if(client||busy||starting||destroyed||(!quiet&&interactionBlocked()))return false;
      code=value;opened=!quiet;invited=!quiet;return await enter(true);
    },
    setReady(value){
      if(readyBlocked())return false;
      const me=room.members.find(member=>member.mid===client.me);
      if(!!me?.ready===!!value)return true;
      client.setProfile(profile());return client.ready(!!value)!==false;
    },
    start(){
      if(!client||!room||room.phase!=="lobby"||room.leader!==client.me||connection!=="online"||busy||starting||destroyed)return false;
      return client.start()!==false;
    },
    editingCharacter(){if(client&&room?.phase==="lobby")client.ready(false);},
    destroy(){destroyed=true;changed();window.removeEventListener("hashchange",receiveInvitation);button.remove();actions.classList.remove("has-party");headingObserver?.disconnect();window.removeEventListener("resize",placeActions);actions.style.removeProperty("--town-heading-bottom");if(!starting)client?.close();},
  });
}
