// Independent Mochi mailbox client. Game-specific operations are injected.
export function createMochiMail({getStash, setStash}) {
    let busy = false;
    let seen = [];
    const sync = () => globalThis.mochiMailSync;
    async function api(action = '', body) {
        const id = sessionStorage.getItem('ro-private.session-id');
        if (!id) throw new Error('尚未登入');
        const res = await fetch('/api/private/mail/' + encodeURIComponent(id) + action, {
            method: body === undefined ? 'GET' : 'POST',
            cache: 'no-store', credentials: 'same-origin',
            ...(body === undefined ? {} : {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)})
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error ?? ('HTTP ' + res.status));
        return result;
    }
    async function list() {
        const result = await api();
        seen = result.mail.map(m => m.id);
        return result;
    }
    async function read() { await api('/read', {ids: [...seen]}); }
    async function remove(id) { return api('/delete', {id}); }
    function grant(stash, attach) {
        if (Object.keys(attach).some(k => !['ores','cards','jewels','kafra'].includes(k)))
            throw new Error('不支援的附件類型');
        const out = {...stash};
        for (const [source, target] of [['ores','materials'],['cards','cards'],['jewels','jewels']]) {
            if (attach[source] === undefined) continue;
            const values = out[target] = {...stash[target]};
            for (const [key, amount] of Object.entries(attach[source])) {
                if (!key || ['__proto__','constructor','prototype'].includes(key) ||
                    !Number.isSafeInteger(amount) || amount <= 0 ||
                    (source !== 'jewels' && !/^\d+$/.test(key))) throw new Error('無效附件');
                const next = (values[key] ?? 0) + amount;
                if (!Number.isSafeInteger(next) || next < 0) throw new Error('附件數量超過上限');
                values[key] = next;
            }
        }
        if (attach.kafra !== undefined) {
            if (!Number.isSafeInteger(attach.kafra) || attach.kafra <= 0) throw new Error('無效點數');
            out.kafra = (stash.kafra ?? 0) + attach.kafra;
            if (!Number.isSafeInteger(out.kafra)) throw new Error('點數超過上限');
        }
        return out;
    }
    async function claim(id) {
        if (busy) throw new Error('郵件處理中');
        busy = true;
        try {
            const m = (await api()).mail.find(m => m.id === id);
            if (!m?.attach) throw new Error('找不到郵件附件');
            if (m.claimed) return {ok: true};
            if (!sync()?.canWrite()) throw new Error('請先處理存檔同步');
            const stash = getStash();
            const receipts = stash.mochiMailReceipts ?? [];
            // A retry after a network error must not grant again.
            if (!receipts.includes(id)) {
                const next = grant(stash, m.attach);
                next.mochiMailReceipts = [...receipts, id];
                setStash(next);
                if (!getStash().mochiMailReceipts?.includes(id))
                    throw new Error('郵件本機存檔失敗');
            }
            if (!await sync().flush()) throw new Error('附件已寫入本機，尚未同步；請重試或處理存檔衝突');
            const confirmed = (await api()).mail.find(m => m.id === id);
            if (!confirmed?.claimed) throw new Error('領取尚未確認，請重試');
            return {ok: true};
        } finally { busy = false; }
    }
    return {list, claim, remove, read};
}
