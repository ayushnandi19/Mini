const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.resolve(__dirname, 'pharmacy.db');
const schemaPath = path.resolve(__dirname, 'schema.sql');

const db = new Database(dbPath, {
    // verbose: console.log 
});

// Enable WAL mode for high concurrency
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
const schemaSql = fs.readFileSync(schemaPath, 'utf8');
db.exec(schemaSql);

console.log('✅ SQLite Database connected and schema initialized at:', dbPath);

module.exports = db;
