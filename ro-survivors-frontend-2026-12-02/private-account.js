import {
    pt,
    installPrivateTranslations
} from "./private-i18n.js?v=6";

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

const progressKeys = new Set([
    "ro-survivors.characters.v1",
    "ro-survivors.account.v1",
    "ro-survivors.pets.v1",
    "ro-survivors.achievements.v1",
    "ro-survivors.cosmetics.v1",
    "ro-survivors.presets.v1"
]);

const isProgress = key =>
    progressKeys.has(key) ||
    /^ro-survivors\.(run|stages-seen)\.v1\.[\w-]{1,40}$/.test(key);

let id = null;
let revision = 0;
let baseline = "";
let timer = null;
let pending = null;
let blocked = false;
let values = new Map();

const charKey = "ro-survivors.characters.v1";

const journalKey = () => PREFIX + id + ".pending";
const leaseKey = () => PREFIX + id + ".tab";

const tab = Array.from(
    crypto.getRandomValues(new Uint32Array(4))
).join("-");

function snapshot() {
    const data = Object.fromEntries(
        [...values.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([key, value]) => [key, JSON.parse(value)])
    );

    data[charKey] ??= [];

    return {
        format: "ro-survivors-save",
        version: 1,
        exportedAt: new Date().toISOString(),
        data
    };
}

function signature(save) {
    return JSON.stringify(
        Object.entries(save.data)
            .sort(([a], [b]) => a.localeCompare(b))
    );
}

function emptySave() {
    return {
        format: "ro-survivors-save",
        version: 1,
        exportedAt: new Date().toISOString(),
        data: { [charKey]: [] }
    };
}

function checkSave(save) {
    if (
        !save ||
        save.format !== "ro-survivors-save" ||
        save.version !== 1 ||
        !save.data ||
        !Array.isArray(save.data[charKey])
    ) {
        throw new Error(pt("invalidSave"));
    }

    for (const key of Object.keys(save.data)) {
        if (!isProgress(key)) {
            throw new Error("未知存檔欄位：" + key);
        }
    }

    return save;
}

function guestSave() {
    const save = emptySave();

    for (const key of Object.keys(raw)) {
        if (isProgress(key)) {
            save.data[key] = JSON.parse(raw.getItem(key));
        }
    }

    return checkSave(save);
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

function preserveConflictSave() {
    if (!id || !ownsTab()) return;

    try {
        raw.setItem(journalKey(), JSON.stringify({
            revision,
            save: snapshot()
        }));
    } catch (error) {
        console.error("Recovery journal failed", error);
    }
}

function reloadForRecovery() {
    clearTimeout(timer);

    if (blocked && ownsTab())
        preserveConflictSave();

    session.setItem(ACTIVE, id);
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


function persistPending() {
    if (!ownsTab() || blocked) return;

    const save = snapshot();

    if (signature(save) === baseline && !pending) {
        raw.removeItem(journalKey());
        return;
    }

    raw.setItem(journalKey(), JSON.stringify({
        revision,
        save
    }));
}

function changed() {
    if (!id || !ownsTab()) return;

    if (blocked) {
        preserveConflictSave();
        return;
    }

    try {
        persistPending();
        status(pt("waiting"));
    } catch (error) {
        console.error(error);
        status("本機暫存失敗，嘗試同步", true);
    }

    clearTimeout(timer);
    timer = setTimeout(() => void flush(), 5000);
}

async function flush() {
    if (!id || blocked || !ownsTab()) return false;
    if (pending) return pending;

    const save = snapshot();
    const sig = signature(save);

    if (sig === baseline) return true;

    const task = (async () => {
        status(pt("saving"));

        try {
            const result = await request(
                "/save/" + encodeURIComponent(id),
                "PUT",
                { revision, save }
            );

            if (result.revision !== revision + 1) {
                throw new Error("存檔版本回應錯誤");
            }

            revision = result.revision;
            baseline = sig;

            status(pt("saved"));
            return true;

        } catch (error) {
            console.error("Save failed", error);

            if (error.status === 409) {
                blocked = true;
                clearTimeout(timer);
                preserveConflictSave();
                status("存檔版本衝突，請停止遊玩並重新同步", true);
                showRecoveryButton();
            } else {
                status(pt("saveFailed"), true);
            }

            return false;
        }
    })();

    pending = task;

    try {
        return await task;
    } finally {
        pending = null;

        if (!blocked && ownsTab()) {
            try {
                persistPending();
            } catch (error) {
                console.error(error);
                status("本機暫存失敗", true);
            }
        }
    }
}

// Keep the original game's storage interface, but isolate
// player progress from the browser's original guest data.
function installStorage() {
    function keys() {
        return [
            ...Object.keys(raw).filter(key =>
                !isProgress(key) &&
                !key.startsWith(PREFIX)
            ),
            ...values.keys()
        ];
    }

    function getItem(key) {
        key = String(key);

        return isProgress(key)
            ? values.get(key) ?? null
            : raw.getItem(key);
    }

    function setItem(key, value) {
        key = String(key);
        value = String(value);

        if (!isProgress(key)) {
            raw.setItem(key, value);
            return;
        }

        if (values.get(key) === value) return;

        values.set(key, value);
        changed();
    }

    function removeItem(key) {
        key = String(key);

        if (!isProgress(key)) {
            raw.removeItem(key);
            return;
        }

        if (values.delete(key)) changed();
    }

    const methods = {
        getItem,
        setItem,
        removeItem,
        key: index => keys()[index] ?? null,
        clear: () => {
            values.clear();
            changed();
        }
    };

    const storage = new Proxy({}, {
        get(target, key) {
            if (key === "length") return keys().length;
            if (typeof key !== "string") return undefined;

            if (Object.hasOwn(methods, key)) {
                return methods[key];
            }

            return getItem(key) ?? undefined;
        },

        set(target, key, value) {
            setItem(key, value);
            return true;
        },

        deleteProperty(target, key) {
            removeItem(key);
            return true;
        },

        ownKeys() {
            return [...new Set(keys())];
        },

        getOwnPropertyDescriptor(target, key) {
            const value = getItem(key);

            if (value === null) return undefined;

            return {
                configurable: true,
                enumerable: true,
                writable: true,
                value
            };
        }
    });

    Object.defineProperty(window, "localStorage", {
        configurable: true,
        value: storage
    });
}

async function login(playerId, migrateGuest) {
    const record = await request("/login", "POST", {
        id: playerId
    });

    if (
        record.id !== playerId ||
        !Number.isSafeInteger(record.revision)
    ) {
        throw new Error("伺服器回應不正確");
    }

    id = playerId;
    revision = record.revision;

    const remote = record.save === null
        ? emptySave()
        : checkSave(record.save);

    let selected = remote;

    // Recover progress that had not reached the server.
    const localPending = raw.getItem(journalKey());

    if (localPending) {
        const recovery = JSON.parse(localPending);
        checkSave(recovery.save);

        if (signature(recovery.save) === signature(remote)) {
            selected = remote;
        } else if (recovery.revision === revision) {
            selected = recovery.save;
        } else {
            const accepted = await chooseRemoteSave(
                recovery, revision
            );

            if (!accepted)
                throw new Error("已取消登入，本機存檔仍保留");

            if (raw.getItem(journalKey()) !== localPending)
                throw new Error("本機存檔已變動，請重新登入");

            raw.removeItem(journalKey());
            selected = remote;
        }
    } else if (record.save === null && migrateGuest) {
        selected = guestSave();
    }

    values = new Map(
        Object.entries(selected.data).map(
            ([key, value]) => [key, JSON.stringify(value)]
        )
    );

    baseline = record.save === null
        ? ""
        : signature(remote);

    raw.setItem(leaseKey(), tab);
    blocked = false;
    persistPending();
    await flush();

    if (blocked)
        throw new Error("存檔版本已變動，請再次登入");

    session.setItem(ACTIVE, id);
    installStorage();
}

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

    if (!success || signature(snapshot()) !== baseline) {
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
        canWrite: () => !!id && !blocked && ownsTab(),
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

    const startWhenReady = () => {
        if (play.disabled || !play.classList.contains("ready")) return false;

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

        setTimeout(() => observer.disconnect(), 60000);
    }

    // Maximum delay even when gameplay keeps writing progress.
    setInterval(() => void flush(), 15000);

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) void flush();
    });

    window.addEventListener("online", () => void flush());

    window.addEventListener("storage", event => {
        if (event.key === leaseKey() && !ownsTab()) {
            blocked = true;
            status(pt("otherTab"), true);
            showRecoveryButton();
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

        // If storage was already installed, restart cleanly.
        if (window.localStorage !== raw) {
            session.removeItem(ACTIVE);
            message.textContent += "，請重新整理網頁";
            return;
        }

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
