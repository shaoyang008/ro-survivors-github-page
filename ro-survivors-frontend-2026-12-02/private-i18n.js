const translations = {
    "zh-TW": {
        playerId: "玩家 ID",
        placeholder: "輸入你的玩家 ID",
        enter: "進入遊戲",
        description: "首次登入自動建立帳號，進度將自動儲存。",
        migration: "首次移轉舊角色（選用）",
        migrateGuest: "新帳號使用此瀏覽器原有的訪客角色",
        loading: "載入角色中…",
        invalidId: "請輸入有效的玩家 ID",
        loaded: "已登入",
        waiting: "等待儲存…",
        saving: "儲存中…",
        saved: "已儲存",
        saveFailed: "同步失敗，稍後重試",
        conflict: "存檔版本衝突，已停止同步",
        logout: "登出",
        invalidSave: "存檔格式不相容",
        reload: "請重新整理網頁",
        otherTab: "其他分頁已登入此 ID，請關閉本頁",
        pendingLogout: "存檔尚未完成，請稍後再登出。"
    },

    "en": {
        playerId: "Player ID",
        placeholder: "Enter your player ID",
        enter: "Play",
        description: "Your account is created on first login. Progress is saved automatically.",
        migration: "Import existing guest characters (optional)",
        migrateGuest: "Use existing guest characters from this browser",
        loading: "Loading characters…",
        invalidId: "Please enter a valid player ID",
        loaded: "Signed in as",
        waiting: "Waiting to save…",
        saving: "Saving…",
        saved: "Saved",
        saveFailed: "Sync failed. Retrying later.",
        conflict: "Save conflict. Synchronization stopped.",
        logout: "Sign out",
        invalidSave: "Incompatible save format",
        reload: "Please reload the page",
        otherTab: "This ID is active in another tab. Close this page.",
        pendingLogout: "Saving is not complete. Please try again shortly."
    }
};

export function privateLanguage() {
    return "zh-TW";
}

export function pt(key) {
    return translations[privateLanguage()][key]
        ?? translations.en[key]
        ?? key;
}

export function renderPrivateTranslations() {
    document.querySelectorAll("[data-private-i18n]")
        .forEach(el => {
            el.textContent = pt(el.dataset.privateI18n);
        });

    document.querySelectorAll("[data-private-placeholder]")
        .forEach(el => {
            el.placeholder = pt(el.dataset.privatePlaceholder);
        });
}

export function installPrivateTranslations() {
    renderPrivateTranslations();

    document.getElementById("sp-lang")
        ?.addEventListener("change", renderPrivateTranslations);

    new MutationObserver(renderPrivateTranslations)
        .observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["lang"]
        });
}
