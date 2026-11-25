const bcrypt = require('bcryptjs');
const db = require('./db');

function seedDatabase() {
    console.log('🌱 Starting Database Seeding...');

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

        // 1. Seed Users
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
            'Medix Wholesale Depot',
            'DISTRIBUTOR',
            'Medix Karnataka Central',
            '+91 9123456780',
            'Industrial Area, Gokul Road, Hubli'
        );

        const docUser = insertUser.run(
            'doctor@apollo.com',
            defaultPassword,
            'Dr. Manjunath (KMC)',
            'DOCTOR',
            'Apollo Clinic',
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

        // 3. Seed Medicines
        const insertMed = db.prepare(`
            INSERT INTO medicines (name, generic_name, category, unit_price, reorder_level, prescription_required, description)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        const meds = [
            {
                name: 'Dolo 650 Tablet',
                generic: 'Paracetamol 650mg',
                category: 'Analgesic / Antipyretic',
                price: 32.50,
                reorder: 100,
                rx: 0,
                desc: 'Fast relief from fever and mild to moderate body ache.'
            },
            {
                name: 'Augmentin 625 Duo',
                generic: 'Amoxicillin + Clavulanic Acid',
                category: 'Antibiotic',
                price: 185.00,
                reorder: 60,
                rx: 1,
                desc: 'Broad spectrum penicillin antibiotic for bacterial infections.'
            },
            {
                name: 'Azithral 500',
                generic: 'Azithromycin 500mg',
                category: 'Antibiotic',
                price: 124.00,
                reorder: 50,
                rx: 1,
                desc: 'Macrolide antibiotic used for respiratory and skin infections.'
            },
            {
                name: 'Pan 40 Tablet',
                generic: 'Pantoprazole 40mg',
                category: 'Antacid / PPI',
                price: 95.00,
                reorder: 80,
                rx: 0,
                desc: 'Reduces stomach acid production for acidity, GERD and ulcers.'
            },
            {
                name: 'Cetzine 10mg',
                generic: 'Cetirizine Hydrochloride',
                category: 'Antihistamine',
                price: 22.00,
                reorder: 90,
                rx: 0,
                desc: 'Allergy relief for running nose, sneezing and itching.'
            },
            {
                name: 'Glycomet 500 SR',
                generic: 'Metformin Hydrochloride 500mg',
                category: 'Antidiabetic',
                price: 45.00,
                reorder: 70,
                rx: 1,
                desc: 'First-line medication for the treatment of type 2 diabetes.'
            },
            {
                name: 'Limcee 500 Chewable',
                generic: 'Vitamin C + Zinc',
                category: 'Supplements',
                price: 28.00,
                reorder: 120,
                rx: 0,
                desc: 'Daily antioxidant and immunity support chewable tablet.'
            },
            {
                name: 'Combiflam',
                generic: 'Ibuprofen + Paracetamol',
                category: 'Pain Relief',
                price: 41.50,
                reorder: 80,
                rx: 0,
                desc: 'Combination anti-inflammatory and pain reliever.'
            }
        ];

        const medMap = {};
        for (const m of meds) {
            const res = insertMed.run(m.name, m.generic, m.category, m.price, m.reorder, m.rx, m.desc);
            medMap[m.name] = res.lastInsertRowid;
        }

        // 4. Seed Batches (Multi-batch for FEFO demonstration)
        const insertBatch = db.prepare(`
            INSERT INTO batches (medicine_id, batch_no, expiry_date, qty_on_hand, qty_reserved)
            VALUES (?, ?, ?, ?, ?)
        `);

        const insertLedger = db.prepare(`
            INSERT INTO stock_ledger (batch_id, order_id, performed_by, txn_type, qty_change, qty_after, notes)
            VALUES (?, NULL, ?, 'RECEIVE', ?, ?, 'Initial inventory stock arrival')
        `);

        const batches = [
            // Dolo 650: 3 batches with different expiry dates (FEFO testing!)
            { med: 'Dolo 650 Tablet', batch: 'DL-2026-A1', expiry: '2026-12-15', qty: 150 },
            { med: 'Dolo 650 Tablet', batch: 'DL-2027-B2', expiry: '2027-04-30', qty: 300 },
            { med: 'Dolo 650 Tablet', batch: 'DL-2027-C3', expiry: '2027-09-15', qty: 200 },

            // Augmentin 625: 2 batches
            { med: 'Augmentin 625 Duo', batch: 'AUG-26-09', expiry: '2026-10-10', qty: 80 },
            { med: 'Augmentin 625 Duo', batch: 'AUG-27-01', expiry: '2027-03-25', qty: 120 },

            // Azithral 500: 2 batches
            { med: 'Azithral 500', batch: 'AZ-26-11', expiry: '2026-11-20', qty: 60 },
            { med: 'Azithral 500', batch: 'AZ-27-06', expiry: '2027-06-15', qty: 90 },

            // Pan 40: 2 batches
            { med: 'Pan 40 Tablet', batch: 'PAN-26-12', expiry: '2026-12-31', qty: 140 },
            { med: 'Pan 40 Tablet', batch: 'PAN-27-08', expiry: '2027-08-30', qty: 250 },

            // Cetzine 10mg: 1 batch
            { med: 'Cetzine 10mg', batch: 'CET-27-02', expiry: '2027-02-28', qty: 180 },

            // Glycomet 500: 2 batches
            { med: 'Glycomet 500 SR', batch: 'GLY-26-10', expiry: '2026-10-05', qty: 75 },
            { med: 'Glycomet 500 SR', batch: 'GLY-27-05', expiry: '2027-05-20', qty: 150 },

            // Limcee: 2 batches
            { med: 'Limcee 500 Chewable', batch: 'LIM-27-01', expiry: '2027-01-15', qty: 220 },
            { med: 'Limcee 500 Chewable', batch: 'LIM-27-11', expiry: '2027-11-30', qty: 350 },

            // Combiflam: 1 batch
            { med: 'Combiflam', batch: 'COM-27-03', expiry: '2027-03-15', qty: 110 }
        ];

        for (const b of batches) {
            const medId = medMap[b.med];
            const batchRes = insertBatch.run(medId, b.batch, b.expiry, b.qty, 0);
            const batchId = batchRes.lastInsertRowid;
            insertLedger.run(batchId, distUserId, b.qty, b.qty);
        }

        // 5. Seed 1 Sample Placed Order for demonstration
        const sampleOrder = db.prepare(`
            INSERT INTO orders (user_id, status, total_amount, payment_mode, prescription_status)
            VALUES (?, 'PLACED', 650.0, 'CASH', 'NONE')
        `).run(shopUserId);
        const orderId = sampleOrder.lastInsertRowid;

        const itemRes = db.prepare(`
            INSERT INTO order_items (order_id, medicine_id, quantity, unit_price)
            VALUES (?, ?, 20, 32.50)
        `).run(orderId, medMap['Dolo 650 Tablet']);
        const itemId = itemRes.lastInsertRowid;

        // Allocate from earliest batch (DL-2026-A1)
        const earliestBatch = db.prepare('SELECT batch_id FROM batches WHERE batch_no = ?').get('DL-2026-A1');
        db.prepare(`
            INSERT INTO reservations (item_id, batch_id, quantity, status, queue_seq)
            VALUES (?, ?, 20, 'ACTIVE', 1)
        `).run(itemId, earliestBatch.batch_id);

        db.prepare(`
            UPDATE batches SET qty_reserved = 20 WHERE batch_id = ?
        `).run(earliestBatch.batch_id);

        db.prepare(`
            INSERT INTO sms_log (order_id, stage, phone, message, status)
            VALUES (?, 'PLACED', '+91 9876543210', 'Your Order #1 has been received and confirmed by Medix Depot.', 'SENT')
        `).run(orderId);

        console.log('✅ Seed finished successfully! 4 users, 8 medicines, 15 batches created.');
    });

    runInTx();
}

if (require.main === module) {
    seedDatabase();
}

module.exports = seedDatabase;
