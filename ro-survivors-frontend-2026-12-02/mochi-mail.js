// Independent Mochi mailbox client. Game-specific operations are injected.
export function createMochiMail({getStash, setStash, gearDefinition}) {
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

    // MOCHI_MAIL_GEAR_V1: plain equipment, stable UID from the GM attachment.
    const mailGearIds = new Set([1104,1105,1107,1108,1110,1117,1118,1124,1125,1126,1127,1128,1131,1133,1135,1138,1152,1158,1163,1166,1189,1202,1207,1208,1209,1210,1213,1214,1216,1217,1218,1219,1220,1221,1222,1228,1234,1250,1252,1253,1254,1256,1258,1261,1262,1265,1277,1302,1304,1309,1351,1352,1355,1370,1377,1402,1405,1407,1408,1409,1413,1416,1452,1460,1461,1466,1477,1479,1502,1504,1505,1506,1508,1511,1513,1517,1518,1519,1524,1525,1528,1530,1550,1553,1555,1557,1558,1602,1604,1607,1610,1612,1613,1648,1663,1702,1704,1707,1708,1710,1711,1718,1722,1724,1734,1801,1803,1805,1806,1809,1812,1813,1901,1905,1909,1913,1950,1954,1958,1964,2102,2103,2104,2107,2108,2110,2114,2115,2116,2124,2201,2205,2207,2209,2211,2212,2213,2214,2220,2221,2226,2227,2234,2235,2244,2245,2246,2247,2248,2250,2251,2252,2253,2254,2255,2256,2257,2260,2262,2263,2264,2265,2268,2272,2274,2275,2276,2277,2280,2282,2285,2286,2287,2288,2289,2291,2292,2296,2297,2298,2299,2302,2303,2304,2305,2306,2307,2308,2311,2314,2316,2320,2321,2322,2323,2324,2328,2329,2330,2333,2335,2336,2337,2353,2355,2357,2359,2367,2399,2402,2403,2404,2405,2406,2410,2411,2418,2419,2420,2424,2502,2503,2504,2505,2506,2507,2509,2511,2515,2526,2527,2553,2603,2604,2605,2607,2608,2609,2610,2614,2615,2616,2617,2619,2620,2623,2625,2626,2627,2629,2630,2666,2678,2679,2700,2708,2715,2986,5008,5010,5012,5013,5017,5019,5035,5038,5046,5087,5088,5089,5090,5113,5167,13001,13006,13007,13011,13030,13046,13104,13150,13151,13152,13156,13160,13301,13303,13420,13435,18677,18713,18725,18753,18893,20813,22847,28560]);
    function grantMailGear(stash, gear) {
        if (!Array.isArray(gear) || !gear.length || gear.length > 100 ||
            !Array.isArray(stash.inventory)) throw new Error('無效裝備附件');
        const used = new Set(stash.inventory.map(g => g?.uid));
        const result = [...stash.inventory];
        for (const g of gear) {
            const def = g && gearDefinition(g.itemId);
            if (!g || Object.keys(g).length !== 3 ||
                !/^mgear[0-9a-f]{32}$/.test(g.uid) || typeof g.uid !== 'string' ||
                !Number.isSafeInteger(g.itemId) || !mailGearIds.has(g.itemId) ||
                !def || def.starter || !Array.isArray(g.cards) || g.cards.length !== 0 ||
                used.has(g.uid)) throw new Error('無效或重複的裝備附件');
            used.add(g.uid);
            result.push({uid:g.uid, itemId:g.itemId, cards:[]});
        }
        return result;
    }
    function grant(stash, attach) {
        if (Object.keys(attach).some(k => !['ores','cards','jewels','kafra','gear'].includes(k)))
            throw new Error('不支援的附件類型');
        const out = {...stash};
        if (attach.gear !== undefined) out.inventory = grantMailGear(stash, attach.gear);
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
