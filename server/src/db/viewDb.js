const db = require('./db');

console.log('\n=== PHARMACY DATABASE SUMMARY ===\n');

const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
console.log('Existing Tables (' + tables.length + '):');
tables.forEach(t => {
    const count = db.prepare(`SELECT COUNT(*) as count FROM ${t.name}`).get().count;
    console.log(`   - ${t.name.padEnd(20)} (${count} records)`);
});

console.log('\nSample Medicines & Live Batches:');
const meds = db.prepare(`
    SELECT m.medicine_id, m.name, m.unit_price, b.batch_no, b.expiry_date, b.qty_on_hand, b.qty_reserved
    FROM medicines m
    JOIN batches b ON m.medicine_id = b.medicine_id
    LIMIT 6
`).all();
console.table(meds);

console.log('\nSeeded Users:');
const users = db.prepare('SELECT user_id, email, name, role FROM users').all();
console.table(users);

console.log('\nDatabase ready at: server/src/db/pharmacy.db\n');
