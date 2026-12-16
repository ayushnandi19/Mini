const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { AsyncLocalStorage } = require('async_hooks');
const { createClient } = require('@libsql/client');

const schemaPath = path.resolve(__dirname, 'schema.sql');
const tursoUrl = process.env.TURSO_DATABASE_URL ? process.env.TURSO_DATABASE_URL.trim() : '';
const tursoAuthToken = process.env.TURSO_AUTH_TOKEN ? process.env.TURSO_AUTH_TOKEN.trim() : undefined;
const localDbPath = process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.resolve(__dirname, 'pharmacy.db');

const isRemote = Boolean(tursoUrl);
const dbUrl = isRemote ? tursoUrl : pathToFileURL(localDbPath).href;

const client = createClient(
    isRemote
        ? { url: dbUrl, authToken: tursoAuthToken }
        : { url: dbUrl }
);

const txStorage = new AsyncLocalStorage();
let initPromise = null;

function normalizeArgs(params) {
    const raw = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
    return raw.map(v => (v === undefined ? null : v));
}

async function init() {
    if (!initPromise) {
        initPromise = (async () => {
            const schemaSql = fs.readFileSync(schemaPath, 'utf8');
            if (!isRemote) {
                await client.execute('PRAGMA journal_mode = WAL;');
            }
            await client.execute('PRAGMA foreign_keys = ON;');
            await client.executeMultiple(schemaSql);
            console.log(
                isRemote
                    ? `Turso/libSQL connected: ${dbUrl}`
                    : `SQLite/libSQL connected: ${localDbPath}`
            );
        })().catch(err => {
            initPromise = null;
            throw err;
        });
    }
    return initPromise;
}

function getExecutor() {
    return txStorage.getStore() || client;
}

function prepare(sql) {
    return {
        async get(...params) {
            await init();
            const res = await getExecutor().execute({
                sql,
                args: normalizeArgs(params)
            });
            return res.rows[0];
        },
        async all(...params) {
            await init();
            const res = await getExecutor().execute({
                sql,
                args: normalizeArgs(params)
            });
            return res.rows;
        },
        async run(...params) {
            await init();
            const res = await getExecutor().execute({
                sql,
                args: normalizeArgs(params)
            });
            return {
                changes: Number(res.rowsAffected || 0),
                lastInsertRowid: res.lastInsertRowid !== undefined && res.lastInsertRowid !== null
                    ? Number(res.lastInsertRowid)
                    : 0
            };
        }
    };
}

async function exec(sql) {
    await init();
    return getExecutor().executeMultiple(sql);
}

async function batch(statements) {
    await init();
    const normalized = statements.map(s => ({
        sql: s.sql,
        args: normalizeArgs(s.args || [])
    }));
    const activeTx = txStorage.getStore();
    if (activeTx) {
        return activeTx.batch(normalized);
    }
    return client.batch(normalized, 'write');
}

async function transaction(fn) {
    await init();
    const existingTx = txStorage.getStore();
    if (existingTx) {
        return fn();
    }

    const tx = await client.transaction('write');
    try {
        const result = await txStorage.run(tx, fn);
        await tx.commit();
        return result;
    } catch (err) {
        try {
            await tx.rollback();
        } catch (_) {}
        throw err;
    } finally {
        try {
            tx.close();
        } catch (_) {}
    }
}

module.exports = {
    client,
    isRemote,
    init,
    prepare,
    exec,
    batch,
    transaction
};
