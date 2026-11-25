const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./db');

function seedDatabase() {
    console.log('🌱 Starting Database Seeding with Real Marg ERP Data (SHIVASAGAR PHARMACEUTICALS)...');

    const salt = bcrypt.genSaltSync(10);
    const defaultPassword = bcrypt.hashSync('password123', salt);

    const runInTx = db.transaction(() => {
        // Clear existing data
        db.exec(`
            DELETE FROM delivery_proof;
            DELETE FROM deliveries;
            DELETE FROM sms_log;
            DELETE FROM prescriptions;
            DELETE FROM stock_ledger;
            DELETE FROM reservations;
            DELETE FROM order_items;
            DELETE FROM orders;
            DELETE FROM credit_accounts;
            DELETE FROM batches;
            DELETE FROM medicines;
            DELETE FROM users;
        `);

        // 1. Seed Demo Role Users
        const insertUser = db.prepare(`
            INSERT INTO users (email, password_hash, name, role, shop_name, phone, address)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        const shopUser = insertUser.run(
            'shop@citypharma.com',
            defaultPassword,
            'Pranit (City Pharma)',
            'SHOP_OWNER',
            'City Pharma Hubli',
            '+91 9876543210',
            'Station Road, Hubli, Karnataka 580020'
        );

        const distUser = insertUser.run(
            'distributor@medix.com',
            defaultPassword,
            'M/S Shivasagar Pharmaceuticals Depot',
            'DISTRIBUTOR',
            'Shivasagar Wholesale Vijayapur',
            '+91 9448035852',
            'Ward No. 24 Near Gajanan Temple, Kamankhan Bazar Road, Vijayapur-586104'
        );

        const docUser = insertUser.run(
            'doctor@apollo.com',
            defaultPassword,
            'Dr. Manjunath (KMC)',
            'DOCTOR',
            'Apollo Clinic Hubli',
            '+91 9845012345',
            'Vidyanagar, Hubli'
        );

        const deliveryUser = insertUser.run(
            'delivery@express.com',
            defaultPassword,
            'Ramesh Delivery Fleet',
            'DELIVERY_AGENT',
            'PharmaSpeed Logistics',
            '+91 9988776655',
            'Hubli Hub'
        );

        const shopUserId = shopUser.lastInsertRowid;
        const distUserId = distUser.lastInsertRowid;

        // 2. Seed Credit Account for Shop Owner
        db.prepare(`
            INSERT INTO credit_accounts (shop_id, credit_score, credit_limit, credit_used)
            VALUES (?, 780, 50000.0, 4500.0)
        `).run(shopUserId);

        // 3. Load Real Marg ERP Medicines & Batches from JSON
        const jsonPath = path.resolve(__dirname, 'shivasagar_medicines.json');
        let realMeds = [];
        if (fs.existsSync(jsonPath)) {
            realMeds = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
        }

        const insertMed = db.prepare(`
            INSERT INTO medicines (name, generic_name, category, unit_price, reorder_level, prescription_required, description)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        const insertBatch = db.prepare(`
            INSERT INTO batches (medicine_id, batch_no, expiry_date, qty_on_hand, qty_reserved)
            VALUES (?, ?, ?, ?, 0)
        `);

        const insertLedger = db.prepare(`
            INSERT INTO stock_ledger (batch_id, order_id, performed_by, txn_type, qty_change, qty_after, notes)
            VALUES (?, NULL, ?, 'RECEIVE', ?, ?, 'Stock valuation imported from Shivasagar Pharmaceuticals ERP')
        `);

        let medCount = 0;
        let batchCount = 0;
        let firstBatchId = null;
        let firstMedId = null;

        for (const m of realMeds) {
            const medRes = insertMed.run(
                m.name,
                m.name,
                m.category || 'General Healthcare',
                m.unit_price,
                50,
                m.prescription_required ? 1 : 0,
                `Genuine pharmaceutical supply sourced from Shivasagar Pharmaceuticals (${m.category}).`
            );
            const medId = medRes.lastInsertRowid;
            if (!firstMedId) firstMedId = medId;
            medCount++;

            for (const b of m.batches) {
                try {
                    const batchRes = insertBatch.run(medId, b.batch_no, b.expiry_date, b.qty_on_hand);
                    const batchId = batchRes.lastInsertRowid;
                    if (!firstBatchId) firstBatchId = batchId;
                    batchCount++;

                    insertLedger.run(batchId, distUserId, b.qty_on_hand, b.qty_on_hand);
                } catch (err) {
                    // Skip duplicates if any
                }
            }
        }

        // 4. Create 1 Initial Placed Order for Demonstration
        const suitableBatch = db.prepare('SELECT b.batch_id, b.medicine_id, m.unit_price FROM batches b JOIN medicines m ON b.medicine_id = m.medicine_id WHERE b.qty_on_hand >= 10 LIMIT 1').get();

        if (suitableBatch) {
            const sampleOrder = db.prepare(`
                INSERT INTO orders (user_id, status, total_amount, payment_mode, prescription_status)
                VALUES (?, 'PLACED', ?, 'CASH', 'NONE')
            `).run(shopUserId, suitableBatch.unit_price * 5);
            const orderId = sampleOrder.lastInsertRowid;

            const itemRes = db.prepare(`
                INSERT INTO order_items (order_id, medicine_id, quantity, unit_price)
                VALUES (?, ?, 5, ?)
            `).run(orderId, suitableBatch.medicine_id, suitableBatch.unit_price);
            const itemId = itemRes.lastInsertRowid;

            db.prepare(`
                INSERT INTO reservations (item_id, batch_id, quantity, status, queue_seq)
                VALUES (?, ?, 5, 'ACTIVE', 1)
            `).run(itemId, suitableBatch.batch_id);

            db.prepare(`
                UPDATE batches SET qty_reserved = 5 WHERE batch_id = ?
            `).run(suitableBatch.batch_id);

            db.prepare(`
                INSERT INTO sms_log (order_id, stage, phone, message, status)
                VALUES (?, 'PLACED', '+91 9876543210', 'Your Order #1 has been confirmed by Shivasagar Pharmaceuticals Wholesale Depot.', 'SENT')
            `).run(orderId);
        }

        console.log(`✅ Real Marg ERP Seeding Complete! ${medCount} medicines, ${batchCount} batches loaded into pharmacy.db!`);
    });

    runInTx();
}

if (require.main === module) {
    seedDatabase();
}

module.exports = seedDatabase;
