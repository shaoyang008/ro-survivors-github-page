import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const HOST = '127.0.0.1';
const PORT = 8788;
const DATA_DIR = '/opt/ro-survivors-data';
const SAVE_DIR = path.join(DATA_DIR, 'saves');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const MAX_BODY = 8 * 1024 * 1024;

fs.mkdirSync(SAVE_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });

function validId(id) {
    return typeof id === 'string'
        && /^[a-zA-Z0-9_-]{1,32}$/.test(id);
}

function send(res, status, data) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(data));
}

async function readBody(req) {
    const chunks = [];
    let size = 0;

    for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BODY) {
            throw Object.assign(
                new Error('Request too large'),
                { status: 413 }
            );
        }
        chunks.push(chunk);
    }

    try {
        return JSON.parse(
            Buffer.concat(chunks).toString('utf8')
        );
    } catch {
        throw Object.assign(
            new Error('Invalid JSON'),
            { status: 400 }
        );
    }
}

function savePath(id) {
    return path.join(SAVE_DIR, `${id}.json`);
}

function loadSave(id) {
    const file = savePath(id);
    if (!fs.existsSync(file)) return null;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function atomicWrite(file, data) {
    const temp = `${file}.tmp`;
    fs.writeFileSync(
        temp,
        JSON.stringify(data, null, 2),
        { mode: 0o600 }
    );
    fs.renameSync(temp, file);
}


// Mochi mailbox: one independently written JSON file per message.
const MAIL_DIR = path.join(DATA_DIR, 'mailboxes');
const ACCOUNT_KEY = 'ro-survivors.account.v1';
const failMail = (status, message) => { throw Object.assign(new Error(message), {status}); };
const mailIdOK = id => Number.isSafeInteger(id) && id > 0;
function mailAccount(save) {
    const a = save?.data?.[ACCOUNT_KEY];
    return typeof a === 'string' ? JSON.parse(a) : a;
}
function mailReceipts(save) {
    const ids = mailAccount(save)?.mochiMailReceipts ?? [];
    if (!Array.isArray(ids) || !ids.every(mailIdOK) || new Set(ids).size !== ids.length)
        failMail(400, 'Invalid mail receipts');
    return new Set(ids);
}
function mailDir(id) {
    const dir = path.join(MAIL_DIR, id);
    fs.mkdirSync(dir, {recursive: true, mode: 0o700});
    return dir;
}
function mailFile(dir, id) { return path.join(dir, `${id}.json`); }
function readMail(dir, id) {
    const file = mailFile(dir, id);
    if (!fs.existsSync(file)) return null;
    const m = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (m.id !== id) failMail(500, 'Invalid mailbox file');
    return m;
}
function migrateMail(record) {
    const dir = mailDir(record.id);
    const marker = path.join(dir, '.migrated');
    if (fs.existsSync(marker)) return dir;
    const legacy = mailAccount(record.save)?.mochiMail ?? [];
    if (!Array.isArray(legacy) || !legacy.every(m => m && mailIdOK(m.id)) ||
        new Set(legacy.map(m => m.id)).size !== legacy.length)
        failMail(500, 'Invalid legacy mailbox');
    for (const m of legacy) {
        const existing = readMail(dir, m.id);
        if (existing && JSON.stringify(existing) !== JSON.stringify(m))
            failMail(500, 'Legacy mailbox ID collision');
        if (!existing) atomicWrite(mailFile(dir, m.id), m);
    }
    atomicWrite(marker, {done: true});
    return dir;
}
function reconcileMail(dir, ids) {
    // The save is the commit point. The mailbox flag is a durable secondary record.
    for (const id of ids) {
        try {
            const m = readMail(dir, id);
            if (m && !m.claimed) atomicWrite(mailFile(dir, id), {
                ...m, claimed: true, read: true, claimedAt: new Date().toISOString()
            });
        } catch (err) { console.error('Mail reconciliation:', id, err); }
    }
}
function listMail(record, dir) {
    const receipts = mailReceipts(record.save);
    reconcileMail(dir, receipts);
    const mail = fs.readdirSync(dir)
        .filter(f => /^\d+\.json$/.test(f))
        .map(f => readMail(dir, Number(f.slice(0, -5))))
        .filter(m => m && !m.deleted)
        .map(m => receipts.has(m.id) ? {...m, claimed: true, read: true} : m)
        .sort((a, b) => b.id - a.id);
    return {mail, pending: mail.filter(m => m.attach && !m.claimed).length};
}

// MOCHI_MAIL_GEAR_V1: validate each new gear receipt against its original mail.
const mochiMailGearIds = new Set([1104,1105,1107,1108,1110,1117,1118,1124,1125,1126,1127,1128,1131,1133,1135,1138,1152,1158,1163,1166,1189,1202,1207,1208,1209,1210,1213,1214,1216,1217,1218,1219,1220,1221,1222,1228,1234,1250,1252,1253,1254,1256,1258,1261,1262,1265,1277,1302,1304,1309,1351,1352,1355,1370,1377,1402,1405,1407,1408,1409,1413,1416,1452,1460,1461,1466,1477,1479,1502,1504,1505,1506,1508,1511,1513,1517,1518,1519,1524,1525,1528,1530,1550,1553,1555,1557,1558,1602,1604,1607,1610,1612,1613,1648,1663,1702,1704,1707,1708,1710,1711,1718,1722,1724,1734,1801,1803,1805,1806,1809,1812,1813,1901,1905,1909,1913,1950,1954,1958,1964,2102,2103,2104,2107,2108,2110,2114,2115,2116,2124,2201,2205,2207,2209,2211,2212,2213,2214,2220,2221,2226,2227,2234,2235,2244,2245,2246,2247,2248,2250,2251,2252,2253,2254,2255,2256,2257,2260,2262,2263,2264,2265,2268,2272,2274,2275,2276,2277,2280,2282,2285,2286,2287,2288,2289,2291,2292,2296,2297,2298,2299,2302,2303,2304,2305,2306,2307,2308,2311,2314,2316,2320,2321,2322,2323,2324,2328,2329,2330,2333,2335,2336,2337,2353,2355,2357,2359,2367,2399,2402,2403,2404,2405,2406,2410,2411,2418,2419,2420,2424,2502,2503,2504,2505,2506,2507,2509,2511,2515,2526,2527,2553,2603,2604,2605,2607,2608,2609,2610,2614,2615,2616,2617,2619,2620,2623,2625,2626,2627,2629,2630,2666,2678,2679,2700,2708,2715,2986,5008,5010,5012,5013,5017,5019,5035,5038,5046,5087,5088,5089,5090,5113,5167,13001,13006,13007,13011,13030,13046,13104,13150,13151,13152,13156,13160,13301,13303,13420,13435,18677,18713,18725,18753,18893,20813,22847,28560]);
function validateMochiMailGear(oldSave, newSave, gear, seen) {
    if (!Array.isArray(gear) || !gear.length || gear.length > 100)
        failMail(400, 'Invalid gear attachment');
    const oldInv = mailAccount(oldSave)?.inventory ?? [];
    const newInv = mailAccount(newSave)?.inventory;
    if (!Array.isArray(oldInv) || !Array.isArray(newInv))
        failMail(400, 'Invalid equipment inventory');
    const oldIds = new Set(oldInv.map(g => g?.uid));
    const nextByUid = new Map();
    for (const g of newInv) {
        if (!g || typeof g.uid !== 'string') continue;
        if (nextByUid.has(g.uid)) nextByUid.set(g.uid, null);
        else nextByUid.set(g.uid, g);
    }
    for (const g of gear) {
        if (!g || Object.keys(g).length !== 3 || typeof g.uid !== 'string' ||
            !/^mgear[0-9a-f]{32}$/.test(g.uid) || !Number.isSafeInteger(g.itemId) ||
            !mochiMailGearIds.has(g.itemId) || !Array.isArray(g.cards) || g.cards.length ||
            oldIds.has(g.uid) || seen.has(g.uid))
            failMail(400, 'Invalid or duplicate mailed equipment');
        const actual = nextByUid.get(g.uid);
        if (!actual || Object.keys(actual).length !== 3 || actual.itemId !== g.itemId ||
            !Array.isArray(actual.cards) || actual.cards.length)
            failMail(400, 'Mailed equipment does not match attachment');
        seen.add(g.uid);
    }
}

function checkMailSave(record, save) {
    // Migrate before an updated client can drop its old embedded mailbox.
    const dir = migrateMail(record);
    const old = mailReceipts(record.save);
    const next = mailReceipts(save);
    const legacy = mailAccount(save)?.mochiMail;
    if (legacy !== undefined && JSON.stringify(legacy) !==
        JSON.stringify(mailAccount(record.save)?.mochiMail ?? []))
        failMail(400, 'Mailbox updated: reload game');
    for (const id of old) if (!next.has(id)) failMail(400, 'Missing mail receipt: reload game');
    const added = [];
    const gearSeen = new Set();
    for (const id of next) {
        if (old.has(id)) continue;
        const m = readMail(dir, id);
        if (!m?.attach || m.claimed || m.deleted) failMail(400, 'Invalid or already claimed mail');
        if (m.attach.gear !== undefined) validateMochiMailGear(record.save, save, m.attach.gear, gearSeen);
        added.push(id);
    }
    return {dir, added};
}

const server = http.createServer(async (req, res) => {
    try {
        const url = new URL(req.url, 'http://localhost');

        // Health check
        if (req.method === 'GET'
            && url.pathname === '/api/private/health') {
            return send(res, 200, { status: 'ok' });
        }

        // Login or create account
        if (req.method === 'POST'
            && url.pathname === '/api/private/login') {

            const body = await readBody(req);
            const id = body?.id;

            if (!validId(id)) {
                return send(res, 400, {
                    error: 'Invalid player ID'
                });
            }

            let record = loadSave(id);
            const created = record === null;

            if (created) {
                record = {
                    id,
                    revision: 0,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    save: null
                };

                atomicWrite(savePath(id), record);
                console.log(`Created account: ${id}`);
            }

            return send(res, 200, {
                ...record,
                created
            });
        }


        const mm = url.pathname.match(/^\/api\/private\/mail\/([a-zA-Z0-9_-]{1,32})(?:\/(read|delete))?$/);
        if (mm) {
            const [, id, action] = mm;
            const isList = req.method === 'GET' && !action;
            const isPost = req.method === 'POST' && !!action;
            if (!isList && !isPost) return send(res, 405, {error: 'Method not allowed'});
            const body = isPost ? await readBody(req) : null;
            const record = loadSave(id);
            if (!record) return send(res, 404, {error: 'Player not found'});
            const dir = migrateMail(record);
            const receipts = mailReceipts(record.save);
            if (action === 'read') {
                if (!Array.isArray(body?.ids) || !body.ids.every(mailIdOK))
                    failMail(400, 'Invalid mail IDs');
                for (const mid of new Set(body.ids)) {
                    const m = readMail(dir, mid);
                    if (m && !m.deleted && !m.read)
                        atomicWrite(mailFile(dir, mid), {...m, read: true});
                }
            } else if (action === 'delete') {
                if (!mailIdOK(body?.id)) failMail(400, 'Invalid mail ID');
                const m = readMail(dir, body.id);
                if (m && !m.deleted) {
                    if (m.attach && !m.claimed && !receipts.has(m.id))
                        failMail(400, '請先領取附件');
                    // Keep a tombstone; never reuse a delivered mail ID.
                    atomicWrite(mailFile(dir, m.id), {...m, deleted: true});
                }
            }
            return send(res, 200, listMail(record, dir));
        }

        const match = url.pathname.match(
            /^\/api\/private\/save\/([a-zA-Z0-9_-]{1,32})$/
        );

        if (match) {
            const id = match[1];

            // Download save
            if (req.method === 'GET') {
                const record = loadSave(id);

                if (!record) {
                    return send(res, 404, {
                        error: 'Player not found'
                    });
                }

                return send(res, 200, record);
            }

            // Upload save
            if (req.method === 'PUT') {
                const body = await readBody(req);
                const record = loadSave(id);

                if (!record) {
                    return send(res, 404, {
                        error: 'Player not found'
                    });
                }

                if (body?.revision !== record.revision) {
                    return send(res, 409, {
                        error: 'Save conflict',
                        currentRevision: record.revision
                    });
                }

                if (!body.save
                    || typeof body.save !== 'object'
                    || Array.isArray(body.save)) {
                    return send(res, 400, {
                        error: 'Invalid save data'
                    });
                }

                const mailCommit = checkMailSave(record, body.save);

                // Keep previous version
                atomicWrite(
                    path.join(BACKUP_DIR, `${id}.json`),
                    record
                );

                const updated = {
                    ...record,
                    revision: record.revision + 1,
                    updatedAt: new Date().toISOString(),
                    save: body.save
                };

                atomicWrite(savePath(id), updated);
                reconcileMail(mailCommit.dir, mailCommit.added);

                console.log(
                    `Saved ${id}, revision ${updated.revision}`
                );

                return send(res, 200, {
                    id,
                    revision: updated.revision,
                    updatedAt: updated.updatedAt
                });
            }
        }

        return send(res, 404, { error: 'Not found' });

    } catch (err) {
        console.error(err);
        if (!res.headersSent) {
            send(res, err.status || 500, {
                error: err.status
                    ? err.message
                    : 'Internal server error'
            });
        }
    }
});

server.listen(PORT, HOST, () => {
    console.log(`Save server: http://${HOST}:${PORT}`);
});
