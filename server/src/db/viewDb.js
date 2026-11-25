const db = require('./db');

console.log('\n📊 === PHARMACY DATABASE SUMMARY ===\n');

// 1. List all tables
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
console.log('📋 Existing Tables (' + tables.length + '):');
tables.forEach(t => {
    const count = db.prepare(`SELECT COUNT(*) as count FROM ${t.name}`).get().count;
    console.log(`   • ${t.name.padEnd(20)} (${count} records)`);
});

// 2. Sample Medicines & Batches
console.log('\n💊 Sample Medicines & Live Batches:');
const meds = db.prepare(`
    SELECT m.medicine_id, m.name, m.unit_price, b.batch_no, b.expiry_date, b.qty_on_hand, b.qty_reserved
    FROM medicines m
    JOIN batches b ON m.medicine_id = b.medicine_id
    LIMIT 6
`).all();
console.table(meds);

// 3. Registered Users
console.log('\n👥 Seeded Users:');
const users = db.prepare('SELECT user_id, email, name, role FROM users').all();
console.table(users);

console.log('\n✅ Database is active and healthy at: server/src/db/pharmacy.db\n');
