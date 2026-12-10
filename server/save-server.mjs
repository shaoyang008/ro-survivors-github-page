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
    for (const id of next) {
        if (old.has(id)) continue;
        const m = readMail(dir, id);
        if (!m?.attach || m.claimed || m.deleted) failMail(400, 'Invalid or already claimed mail');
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
