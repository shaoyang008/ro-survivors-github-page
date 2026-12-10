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
