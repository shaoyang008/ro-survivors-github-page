import {
    pt,
    installPrivateTranslations
} from "./private-i18n.js?v=6";

import {accountSlot, guestPrefix, savePrefix, selectSaveSlot, setSaveSlotObserver} from "./save-slots.js";
import {readProgress, makeSave, readSaveEnvelope, replaceProgress, isProgressKey, registerPrivateSaveIntegration} from "./save-transfer.js";
import {progressStorage, progressSaved} from "./save-storage.js";
import {sameProgress} from "./cloud-save-sync.js";

installPrivateTranslations();


import {
    loadStandaloneReleaseNotes,
    standaloneLatestRelease,
    renderSplashRelease
} from "./standalone-news.js";

async function loadPrivateNews() {
    try {
        const notes = await loadStandaloneReleaseNotes();

        renderSplashRelease(
            notes ? standaloneLatestRelease() : null
        );
    } catch (error) {
        console.error("News loading failed", error);
    }
}

void loadPrivateNews();

const raw = window.localStorage;
const session = window.sessionStorage;

const BASE = "/api/private";
const ACTIVE = "ro-private.session-id";
const PREFIX = "ro-private.player.";

const STORAGE_KEY = "mochi-private.v1";
let id = null;
let revision = 0;
let baseline = null;
let timer = null;
let pending = null;
let blocked = false;
let activated = false;
let nativeReady = false;
let validateNative = null;
let setPlayBlocked = null;
let checkpointRun = null;
let pauseProgressSync = () => false;
let loadedSave = null;

const journalKey = () => PREFIX + id + ".pending"; // legacy migration only
const leaseKey = () => PREFIX + id + ".tab";
const metaKey = () => PREFIX + id + ".native";
const tab = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");

function snapshot() {
    return makeSave(readProgress(progressStorage));
}

function progressMap(save) {
    return new Map(Object.entries(save.data).map(([key,value]) => [key, JSON.stringify(value)]));
}

function equalSave(a, b) {
    return !!a && !!b && sameProgress(progressMap(a), progressMap(b));
}

function emptySave() {
    return makeSave(new Map());
}

function checkSave(save) {
    return readSaveEnvelope(JSON.stringify(save));
}

function guestSave() {
    // Use the same guest namespace as upstream. Never search other accounts.
    return checkSave(makeSave(readProgress(progressStorage, guestPrefix)));
}

function readMeta() {
    const value = raw.getItem(metaKey());
    if (value === null) return null;
    const metadata = JSON.parse(value);
    if (!Number.isSafeInteger(metadata?.revision) || metadata.revision < 0 ||
        typeof metadata.dirty !== "boolean") throw new Error("本機同步記錄損毀，未覆寫存檔");
    return metadata;
}

function mark(dirty) {
    raw.setItem(metaKey(), JSON.stringify({revision, dirty}));
}

function block(message) {
    blocked = true;
    clearTimeout(timer);
    setPlayBlocked?.(true);
    status(message, true);
    showRecoveryButton();
}

async function request(endpoint, method = "GET", body) {
    const options = {
        method,
        cache: "no-store",
        credentials: "same-origin"
    };

    if (body !== undefined) {
        options.headers = {
            "Content-Type": "application/json"
        };
        options.body = JSON.stringify(body);
    }

    const response = await fetch(BASE + endpoint, options);
    const result = await response.json();

    if (!response.ok) {
        const error = new Error(
            result.error || "HTTP " + response.status
        );
        error.status = response.status;
        throw error;
    }

    return result;
}

function status(message, error = false) {
    const el = document.getElementById("private-sync-status");

    if (el) {
        el.textContent = message;
        el.style.color = error ? "#ffaaaa" : "#ffffff";
    }
}

function ownsTab() {
    return id && raw.getItem(leaseKey()) === tab;
}


function exportRecoverySave(save) {
    const blob = new Blob(
        [JSON.stringify(save, null, 2)],
        {type: "application/json"}
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
        "mochi-" + id + "-recovery-" + Date.now() + ".json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function chooseRemoteSave(recovery, remoteRevision) {
    return new Promise(resolve => {
        const panel = document.createElement("div");

        panel.style.cssText =
            "background:#302725;color:white;" +
            "padding:14px;border:1px solid #bc8866;" +
            "border-radius:8px;margin-top:12px;" +
            "display:flex;flex-direction:column;gap:8px;";

        const title = document.createElement("strong");
        title.textContent = "存檔版本衝突";
        panel.appendChild(title);

        const detail = document.createElement("div");
        detail.textContent =
            "本機版本：" + recovery.revision +
            " / 伺服器版本：" + remoteRevision;
        panel.appendChild(detail);

        const description = document.createElement("div");
        description.textContent =
            "伺服器已有較新的存檔。" +
            "你可以匯出本機進度，或放棄尚未同步的進度，" +
            "使用伺服器存檔繼續遊戲。";
        panel.appendChild(description);

        function button(text, callback) {
            const b = document.createElement("button");
            b.type = "button";
            b.textContent = text;
            b.style.cssText =
                "padding:8px;cursor:pointer;" +
                "border-radius:5px;pointer-events:auto;";
            b.addEventListener("click", callback);
            panel.appendChild(b);
        }

        button("匯出本機存檔", () => {
            exportRecoverySave(recovery.save);
        });

        button("使用伺服器存檔", () => {
            if (!confirm(
                "確定放棄尚未同步的本機進度？" +
                "伺服器存檔不會受到影響。"
            )) return;

            panel.remove();
            resolve(true);
        });

        button("取消", () => {
            panel.remove();
            resolve(false);
        });

        document.getElementById(
            "private-login-form"
        ).appendChild(panel);
    });
}

function reloadForRecovery() {
    clearTimeout(timer);
    if (id) session.setItem(ACTIVE, id);
    location.reload();
}

function showRecoveryButton() {
    if (!document.getElementById("private-sync-status"))
        return;

    if (document.getElementById("private-recovery-button"))
        return;

    const b = document.createElement("button");
    b.id = "private-recovery-button";
    b.type = "button";
    b.textContent = "重新同步存檔";

    b.style.cssText =
        "position:fixed;bottom:38px;right:8px;" +
        "z-index:10001;background:#a74636;color:white;" +
        "padding:8px 14px;border:1px solid #dfaa88;" +
        "border-radius:5px;cursor:pointer;";

    b.addEventListener("click", reloadForRecovery);
    document.body.appendChild(b);
}


// The native account namespace is the durable local recovery copy. Store the
// dirty flag before the native write; no extra full-size JSON journal.
function beforeProgressWrite(key) {
    if (!activated || blocked || !ownsTab()) {
        if (!blocked) block(pt("otherTab"));
        throw new Error("Mochi save slot is not writable");
    }
    if (isProgressKey(key)) {
        try { mark(true); }
        catch (error) {
            block("本機儲存空間不足，已停止寫入");
            throw error;
        }
    }
}

function afterProgressWrite(key) {
    if (!isProgressKey(key) || !nativeReady) return;
    status(pt("waiting"));
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), 5000);
}

async function flush() {
    if (!activated || !nativeReady || blocked || !ownsTab() || pauseProgressSync()) return false;
    if (pending) return pending;
    const task = (async () => {
        if (!await progressSaved(progressStorage)) {
            status("本機存檔尚未完成，未上傳", true);
            return false;
        }
        if (!activated || !nativeReady || blocked || !ownsTab() || pauseProgressSync()) return false;
        let save;
        try {
            save = validateNative(snapshot());
            if (equalSave(save, baseline)) {
                mark(false);
                return true;
            }
            mark(true);
        } catch (error) {
            console.error("Native save validation", error);
            block("存檔驗證失敗，未上傳：" + error.message);
            return false;
        }

        const sentRevision = revision;
        const owner = id;
        status(pt("saving"));
        try {
            const result = await request("/save/" + encodeURIComponent(owner), "PUT", {revision: sentRevision, save});
            if (result.revision !== sentRevision + 1) throw new Error("存檔版本回應錯誤");
            if (id !== owner || !ownsTab()) return false;
            revision = result.revision;
            baseline = save;
            const dirty = !equalSave(snapshot(), baseline);
            mark(dirty);
            status(pt(dirty ? "waiting" : "saved"));
            if (dirty) {
                clearTimeout(timer);
                timer = setTimeout(() => void flush(), 5000);
            }
            return true;
        } catch (error) {
            console.error("Save failed", error);
            if (error.status === 409) block("存檔版本衝突，請重新同步");
            else if (ownsTab()) status(pt("saveFailed"), true);
            return false;
        }
    })();
    pending = task;
    try { return await task; }
    finally { pending = null; }
}

async function login(playerId, migrateGuest) {
    const record = await request("/login", "POST", {id: playerId});
    if (record.id !== playerId || !Number.isSafeInteger(record.revision) || record.revision < 0)
        throw new Error("伺服器回應不正確");

    id = playerId;
    revision = record.revision;
    const remote = record.save === null ? emptySave() : checkSave(record.save);
    let selected = remote;
    const metadata = readMeta();
    const prefix = accountSlot(STORAGE_KEY, id);
    const cache = readProgress(progressStorage, prefix);
    const legacyPending = raw.getItem(journalKey());
    let recovery = null;

    const missingRemote = !!metadata && metadata.revision > 0 && record.save === null;
    if (metadata?.dirty || (missingRemote && cache.size) || (metadata && cache.size && metadata.revision === revision &&
        !equalSave(makeSave(cache), remote))) {
        if (!cache.size) throw new Error("本機進度遺失或損毀，未覆寫存檔");
        recovery = {revision: metadata.revision, save: checkSave(makeSave(cache))};
    } else if (!metadata && legacyPending !== null) {
        const old = JSON.parse(legacyPending);
        if (!Number.isSafeInteger(old.revision) || old.revision < 0)
            throw new Error("舊版本機暫存損毀");
        recovery = {revision: old.revision, save: checkSave(old.save)};
    } else if (!metadata && cache.size) {
        // Unknown provenance: never silently upload or overwrite a native slot.
        recovery = {revision: -1, save: checkSave(makeSave(cache))};
    }

    if (recovery && !equalSave(recovery.save, remote)) {
        if (recovery.revision === revision && !missingRemote) selected = recovery.save;
        else {
            const accepted = await chooseRemoteSave(recovery, revision);
            if (!accepted) throw new Error("已取消登入，本機存檔仍保留");
            // Detect writes from an already-open tab while the dialog was visible.
            if (raw.getItem(journalKey()) !== legacyPending ||
                !sameProgress(readProgress(progressStorage, prefix), cache) ||
                JSON.stringify(readMeta()) !== JSON.stringify(metadata))
                throw new Error("本機存檔已變動，請重新登入");
        }
    } else if (!recovery && !metadata && record.save === null && migrateGuest) {
        selected = guestSave();
    }

    // Claim the existing same-browser tab lease before changing its account slot.
    raw.setItem(leaseKey(), tab);
    selectSaveSlot(STORAGE_KEY, id);
    if (!ownsTab()) throw new Error("其他分頁已取得帳號使用權");
    const selectedPrefix = savePrefix();
    const previous = readProgress(progressStorage);
    if (!sameProgress(previous, cache)) throw new Error("本機存檔已變動，請重新登入");
    await replaceProgress(progressStorage, previous, selected.data, () =>
        ownsTab() && savePrefix() === selectedPrefix &&
        sameProgress(readProgress(progressStorage), previous));
    if (!ownsTab()) throw new Error("其他分頁已取得帳號使用權");
    baseline = remote;
    loadedSave = selected;
    blocked = false;
    mark(!equalSave(selected, remote));
    session.setItem(ACTIVE, id);
    activated = true;
    setSaveSlotObserver({before: beforeProgressWrite, after: afterProgressWrite});
}

// Called by upstream installSaveTransfer after it has the game's job/stage
// validators and native checkpoint callbacks. Never initialize Supabase.
registerPrivateSaveIntegration(({validate, setPlayBlocked: setBlocked, checkpointRun: checkpoint, pauseProgressSync: pause}) => {
    validateNative = validate;
    setPlayBlocked = setBlocked;
    checkpointRun = checkpoint;
    pauseProgressSync = pause ?? (() => false);
    if (blocked || !ownsTab()) { if (!blocked) block(pt("otherTab")); return; }
    try {
        validateNative(loadedSave);
        validateNative(snapshot());
    } catch (error) {
        console.error("Mochi native save compatibility", error);
        block("舊存檔不符合新版驗證，未上傳：" + error.message);
        const message = document.getElementById("private-login-message");
        if (message) message.textContent = "存檔不相容，已保留原資料：" + error.message;
        const recovery = document.createElement("button");
        recovery.type = "button";
        recovery.textContent = "匯出原始存檔";
        recovery.onclick = () => exportRecoverySave(loadedSave);
        document.getElementById("private-login-form")?.appendChild(recovery);
        return;
    }
    // Validation succeeded; the native slot now owns the legacy recovery data.
    raw.removeItem(journalKey());
    nativeReady = true;
    window.dispatchEvent(new Event("mochi-native-save-ready"));
    void flush();
});

function installStatus() {
    const el = document.createElement("div");
    el.id = "private-sync-status";
    el.style.cssText =
        "position:fixed;bottom:8px;right:8px;" +
        "z-index:10000;background:#222c;" +
        "color:white;padding:5px 10px;border-radius:5px;" +
        "font-size:12px;pointer-events:none;";

    document.body.appendChild(el);
    status(pt("loaded") + " " + id);
}

async function logout() {
    if (blocked || !ownsTab()) {
        if (confirm(
            "目前存檔未同步，是否重新登入處理版本衝突？"
        )) {
            reloadForRecovery();
        }
        return;
    }

    clearTimeout(timer);

    // Wait for any upload already running.
    if (pending) await pending;

    const success = await flush();

    if (!success || !equalSave(snapshot(), baseline)) {
        alert(pt("pendingLogout"));
        return;
    }

    session.removeItem(ACTIVE);

    if (ownsTab()) {
        raw.removeItem(leaseKey());
    }

    location.reload();
}


function installPrivateProfile() {
    const name = document.getElementById("pb-name");

    if (!name) return;

    function refreshName() {
        if (name.textContent !== id) {
            name.textContent = id;
        }
    }

    refreshName();

    const observer = new MutationObserver(refreshName);

    observer.observe(name, {
        childList: true,
        characterData: true,
        subtree: true
    });
}

async function startGame() {
    installStatus();

    document.documentElement.classList.add("private-logged-in");

    globalThis.mochiMailSync = {
        canWrite: () => activated && nativeReady && !blocked && ownsTab(),
        flush: async () => {
            if (pending) await pending;
            return await flush();
        }
    };
    await import("./build/main-B5fPZH1M.js");

    installPrivateProfile();

    const exit = document.getElementById("pb-exit");

    exit.addEventListener("click", event => {
        event.preventDefault();
        event.stopImmediatePropagation();
        void logout();
    }, true);

    // Use the existing character-selection startup.
    const play = document.getElementById("sp-play");

    let entered = false;
    const startWhenReady = () => {
        if (entered) return true;
        if (!nativeReady || blocked || !ownsTab() || play.disabled || !play.classList.contains("ready")) return false;

        entered = true;
        document.getElementById("private-login-form").hidden = true;
        play.click();
        return true;
    };

    if (!startWhenReady()) {
        const observer = new MutationObserver(() => {
            if (startWhenReady()) observer.disconnect();
        });

        observer.observe(play, {
            attributes: true,
            attributeFilter: ["disabled", "class"]
        });

        window.addEventListener("mochi-native-save-ready", () => { if (startWhenReady()) observer.disconnect(); }, {once:true});
        setTimeout(() => observer.disconnect(), 60000);
    }

    // Maximum delay even when gameplay keeps writing progress.
    setInterval(() => void flush(), 15000);

    document.addEventListener("visibilitychange", () => {
        if (document.hidden && nativeReady && !blocked && ownsTab()) {
            checkpointRun?.();
            void flush();
        }
    });

    window.addEventListener("online", () => void flush());
    window.addEventListener("ro-save-important", () => {
        if (!nativeReady || blocked || !ownsTab()) return;
        // The native checkpoint already wrote the account/run; debounce uploads.
        clearTimeout(timer);
        timer = setTimeout(() => void flush(), 1000);
    });
    window.addEventListener("pagehide", () => {
        if (nativeReady && !blocked && ownsTab()) { checkpointRun?.(); void flush(); }
    });

    progressStorage.addEventListener?.("externalchange", event => {
        if (activated && event.detail === savePrefix()) block(pt("otherTab"));
    });
    window.addEventListener("storage", event => {
        if (event.key === leaseKey() && !ownsTab()) {
            block(pt("otherTab"));
        }
    });
}

const form = document.getElementById("private-login-form");
const input = document.getElementById("private-player-id");
const message = document.getElementById("private-login-message");
const migrate = document.getElementById("private-migrate");

input.value = session.getItem(ACTIVE) || "";

let starting = false;

async function enter(migrateGuest = false) {
    if (starting) return;

    const playerId = input.value.trim();

    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(playerId)) {
        message.textContent = pt("invalidId");
        return;
    }

    starting = true;
    input.disabled = true;
    form.querySelector("button").disabled = true;
    message.textContent = pt("loading");

    try {
        await login(playerId, migrateGuest);
        await startGame();
    } catch (error) {
        console.error(error);
        message.textContent = error.message;

        // Once the game has selected a native save slot, restart cleanly.
        if (activated) {
            session.removeItem(ACTIVE);
            message.textContent += "，請重新整理網頁";
            return;
        }

        if (id && ownsTab()) raw.removeItem(leaseKey());
        selectSaveSlot(STORAGE_KEY, null);
        id = null;
        starting = false;
        input.disabled = false;
        form.querySelector("button").disabled = false;
    }
}

form.addEventListener("submit", event => {
    event.preventDefault();
    void enter(migrate.checked);
});

// Restore the account when refreshing this browser tab.
if (input.value) void enter();
