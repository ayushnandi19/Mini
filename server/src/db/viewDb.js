require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const db = require('./db');

async function viewDatabase() {
    await db.init();
    console.log('\n--- Pharmacy Database Summary ---\n');

    const tables = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
    console.log('Tables (' + tables.length + '):');
    for (const t of tables) {
        const countRow = await db.prepare(`SELECT COUNT(*) as count FROM ${t.name}`).get();
        console.log(`  - ${t.name.padEnd(20)} (${countRow.count} records)`);
    }

    console.log('\nSample Medicines & Batches:');
    const meds = await db.prepare(`
        SELECT m.medicine_id, m.name, m.unit_price, b.batch_no, b.expiry_date, b.qty_on_hand, b.qty_reserved
        FROM medicines m
        JOIN batches b ON m.medicine_id = b.medicine_id
        LIMIT 6
    `).all();
    console.table(meds);

    console.log('\nUsers:');
    const users = await db.prepare('SELECT user_id, email, name, role FROM users').all();
    console.table(users);
}

viewDatabase()
    .then(() => process.exit(0))
    .catch(err => {
        console.error('Failed to view database:', err);
        process.exit(1);
    });
