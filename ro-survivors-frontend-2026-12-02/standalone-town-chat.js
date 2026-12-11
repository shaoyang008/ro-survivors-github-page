import {rememberTownChat,recentTownChat,nativeTownMessage} from "./standalone-town-chat-feed.js";
import { MAX_CHAT_LENGTH, cleanText } from "./standalone-town-protocol.js";
import { keepChatAboveKeyboard } from "./standalone-chat-keyboard.js";

// Reuse the game's chat controller and existing DOM, including its tabs,
// history, expression picker, keyboard focus and mobile collapse controls.
export function createNativeTownChat({ lobby, createChat, getNetwork, name, formatEmote = value => `/e${value}`, roomCommand = () => false }) {
  let disposed = false, composing = false, selected = null, lastIncoming = null, connected = false, mode = "general", source = null, relayState = null, chat;
  const drafts = { general: "", whisper: "" };
  const prefix = playerName => `/w ${JSON.stringify(playerName)} `;
  chat = createChat({
    send(channel, draft) {
      if (roomCommand(draft)) return true;
      if (draft.trim().startsWith("/")) {
        chat.input.value = draft;
        chat.system('無法辨識指令。密語請用 /w "玩家名稱" 訊息，或 /r 訊息。');
        return true;
      }
      if (!getNetwork()?.online) return false;
      if (channel === "whisper") {
        const target = visibleRecipient();
        if (!target) {
          chat.input.value = draft;
          chat.system('請先點玩家名字選擇密語對象，或輸入 /w "玩家名稱" 訊息。');
        } else void whisper(target, draft, `${prefix(target.name)}${draft}`, prefix(target.name));
        return true;
      }
      void send("general", draft);
      return true;
    },
    whisper(playerName, draft, _links, context) {
      const target = context?.reply ? lastIncoming : selected?.name === playerName ? selected : { name: playerName };
      chat.selectChannel("whisper");
      void whisper(target, draft, context?.draft ?? `${prefix(playerName)}${draft}`, prefix(playerName));
      return true;
    },
    emote(value) {
      if (!getNetwork()?.online) return;
      if (mode === "whisper") {
        const target = visibleRecipient();
        if (target) void whisper(target, formatEmote(value), `${prefix(target.name)}${formatEmote(value)}`, prefix(target.name));
        else chat.system("請先點玩家名字選擇密語對象。");
        return;
      }
      void getNetwork().sendEmote(value).then(ok => {
        if (ok && !disposed) lobby.showEmote(lobby.myId, value);
      }).catch(() => {});
    },
    command(text) { return roomCommand(text) || lobby.command(text); },
    onFocus() { lobby.keys.clear(); lobby.movePath = null; },
    pick(peerId, playerName) { whisperTo(peerId, playerName); },
    channelChanged,
    setLang() {},
  });
  const { root, input, log, form } = chat;
  root.lang = "zh-Hant";
  root.setAttribute("aria-label", "南門組隊聊天");
  input.maxLength = MAX_CHAT_LENGTH;
  input.setAttribute("aria-label", "聊天訊息");
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");
  log.setAttribute("aria-relevant", "additions");
  log.setAttribute("aria-label", "聊天紀錄");
  const startComposition = () => { composing = true; };
  const endComposition = () => { composing = false; };
  const edit = () => { if (mode === "whisper" && selected && !input.value.startsWith(prefix(selected.name))) selected = null; };
  const submit = event => {
    if (composing) { event.preventDefault(); event.stopImmediatePropagation(); }
  };
  input.addEventListener("compositionstart", startComposition);
  input.addEventListener("compositionend", endComposition);
  input.addEventListener("input", edit);
  form.addEventListener("submit", submit, true);
  const releaseKeyboard = keepChatAboveKeyboard({ root, input });
  function visibleRecipient() {
    return selected && input.value.startsWith(prefix(selected.name)) ? selected : null;
  }
  function refreshPlaceholder() {
    input.placeholder = !connected ? "正在連線，請稍候…" : mode === "whisper" ? '點玩家名字，或用 /w "玩家名稱" 訊息' : "Enter 聊天，寫下想說的話…";
  }
  function channelChanged(channel) {
    if (!chat) return;
    if (mode !== channel) {
      drafts[mode] = chat.input.value;
      mode = channel;
      let draft = drafts[mode] ?? "";
      if (mode === "whisper" && !draft) {
        selected ??= lastIncoming;
        if (selected) draft = prefix(selected.name);
      }
      chat.input.value = draft;
    }
    refreshPlaceholder();
  }
  function restoreDraft(channel, value, emptyPrefix = "") {
    if (mode === channel) {
      if (!input.value || input.value === emptyPrefix) input.value = value;
    } else if (!drafts[channel] || drafts[channel] === emptyPrefix) drafts[channel] = value;
  }
  async function send(channel, draft) {
    if (!cleanText(draft)) return;
    try {
      const result = await getNetwork().sendChat(draft, channel);
      if (disposed) return;
      if (result.ok) {
        const message={id:lobby.myId,name,text:result.text,messageId:result.messageId,self:true,source:result.source??source,origin:"town"};
        rememberTownChat(message);chat.push(nativeTownMessage(message));
        lobby.bubble(lobby.myId, result.text);
        return;
      }
      restoreDraft("general", draft);
      chat.system(result.reason === "wait" ? "請稍候片刻再傳送。" : "訊息尚未送出，請重新連線後再試。");
    } catch {
      if (disposed) return;
      restoreDraft("general", draft);
      chat.system("訊息尚未送出，請稍後重試。");
    }
  }
  function whisperTo(peerId, playerName) {
    const peer = getNetwork()?.peer(peerId);
    if (!peer) { chat.system(`${playerName} 已離開廣場，無法密語。`); return; }
    selected = { id: peer.id, name: peer.name };
    chat.whisperTo(peer.name);
  }
  async function whisper(target, draft, original, emptyPrefix) {
    const result = target ? await getNetwork()?.sendWhisper(target, draft).catch(() => ({ ok: false, reason: "offline" })) : { ok: false, reason: "missing" };
    if (disposed) return;
    if (result?.ok) {
      chat.whisper(true, result.name, result.text, result.id);
      if (mode === "whisper" && input.value === emptyPrefix) {
        selected = { id: result.id, name: result.name };
        input.value = prefix(result.name);
      }
      return;
    }
    restoreDraft("whisper", original, emptyPrefix);
    chat.system(({
      ambiguous: "同名玩家不只一位，請點聊天紀錄或地圖上的玩家名字來密語。",
      missing: "對方已離開廣場或找不到這個名字，密語未送出。",
      unsupported: "對方的版本尚不支援密語，請對方重新整理遊戲後再試。",
      wait: "請稍候片刻再傳送密語。",
      timeout: "尚未收到對方的收件確認，密語可能未送達，請稍後重試。",
    })[result?.reason] ?? "連線中斷，密語未送出。請重新連線後再試。");
  }
  return {
    chat, input,
    status(online) {
      connected = online;
      input.disabled = !online;
      chat.chBtn.disabled = !online;
      chat.emoteBtn.disabled = !online;
      refreshPlaceholder();
    },
    source(value){
      source=value;const ids=new Set(chat.history.map(message=>message.messageId));
      for(const message of recentTownChat(value))if(!ids.has(message.messageId))chat.push(nativeTownMessage(message));
    },
    relayStatus(value){
      if(value===relayState)return;const previous=relayState;relayState=value;
      if(previous==="online"&&value!=="online")chat.system("出團聊天暫時中斷，南門聊天仍可使用。");
    },
    message(message) {
      if(rememberTownChat({...message,source:message.source??source}))chat.push(nativeTownMessage(message));
    },
    whisper(message) {
      lastIncoming = { id: message.id, name: message.name };
      chat.whisper(false, message.name, message.text, message.id);
    },
    whisperTo,
    system(text) { chat.system(text); },
    destroy() {
      if (disposed) return;
      disposed = true;
      input.removeEventListener("compositionstart", startComposition);
      input.removeEventListener("compositionend", endComposition);
      input.removeEventListener("input", edit);
      form.removeEventListener("submit", submit, true);
      releaseKeyboard();
      root.removeAttribute("aria-label");
      chat.destroy();
    },
  };
}
