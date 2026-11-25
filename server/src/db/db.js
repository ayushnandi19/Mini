const path = require('path');
const fs = require('fs');

const dbPath = path.resolve(__dirname, 'pharmacy.db');
const schemaPath = path.resolve(__dirname, 'schema.sql');

let db;

try {
    const Database = require('better-sqlite3');
    db = new Database(dbPath, {});
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
} catch (err) {
    // Fallback to Node.js built-in node:sqlite (Node 22+)
    const { DatabaseSync } = require('node:sqlite');
    const rawDb = new DatabaseSync(dbPath);

    rawDb.exec('PRAGMA journal_mode = WAL;');
    rawDb.exec('PRAGMA foreign_keys = ON;');

    let inTransaction = false;

    db = {
        _raw: rawDb,
        pragma(cmd) {
            return rawDb.exec(`PRAGMA ${cmd};`);
        },
        exec(sql) {
            return rawDb.exec(sql);
        },
        prepare(sql) {
            const stmt = rawDb.prepare(sql);
            return {
                all(...params) {
                    if (params.length === 1 && Array.isArray(params[0])) {
                        return stmt.all(...params[0]);
                    }
                    return stmt.all(...params);
                },
                get(...params) {
                    if (params.length === 1 && Array.isArray(params[0])) {
                        return stmt.get(...params[0]);
                    }
                    return stmt.get(...params);
                },
                run(...params) {
                    let result;
                    if (params.length === 1 && Array.isArray(params[0])) {
                        result = stmt.run(...params[0]);
                    } else {
                        result = stmt.run(...params);
                    }
                    return {
                        changes: Number(result.changes),
                        lastInsertRowid: Number(result.lastInsertRowid)
                    };
                }
            };
        },
        transaction(fn) {
            return function (...args) {
                if (inTransaction) {
                    return fn(...args);
                }
                rawDb.exec('BEGIN');
                inTransaction = true;
                try {
                    const result = fn(...args);
                    rawDb.exec('COMMIT');
                    inTransaction = false;
                    return result;
                } catch (txErr) {
                    try {
                        rawDb.exec('ROLLBACK');
                    } catch (_) {}
                    inTransaction = false;
                    throw txErr;
                }
            };
        }
    };
}

// Initialize schema
const schemaSql = fs.readFileSync(schemaPath, 'utf8');
db.exec(schemaSql);

console.log('✅ SQLite Database connected and schema initialized at:', dbPath);

module.exports = db;
