const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./db');

async function seedDatabase() {
    console.log('Starting Database Seeding (Team 16 Pharmaceutical System)...');
    await db.init();

    const salt = bcrypt.genSaltSync(10);
    const defaultPassword = bcrypt.hashSync('password123', salt);

    await db.transaction(async () => {
        await db.exec(`
            DROP TRIGGER IF EXISTS trg_prevent_stock_ledger_delete;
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
            CREATE TRIGGER IF NOT EXISTS trg_prevent_stock_ledger_delete
            BEFORE DELETE ON stock_ledger
            BEGIN
                SELECT RAISE(ABORT, 'Stock ledger is append-only: DELETE is prohibited.');
            END;
        `);

        const insertUser = db.prepare(`
            INSERT INTO users (email, password_hash, name, role, shop_name, phone, address)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        const shopUser = await insertUser.run(
            'shop@citypharma.com',
            defaultPassword,
            'Pranit (City Pharma)',
            'SHOP_OWNER',
            'City Pharma Hubli',
            '+91 9876543210',
            'Station Road, Hubli, Karnataka 580020'
        );

        const distUser = await insertUser.run(
            'distributor@medix.com',
            defaultPassword,
            'M/S Shivasagar Pharmaceuticals Depot',
            'DISTRIBUTOR',
            'Shivasagar Wholesale Vijayapur',
            '+91 9448035852',
            'Ward No. 24 Near Gajanan Temple, Kamankhan Bazar Road, Vijayapur-586104'
        );

        const docUser = await insertUser.run(
            'doctor@apollo.com',
            defaultPassword,
            'Dr. Manjunath (KMC)',
            'DOCTOR',
            'Apollo Clinic Hubli',
            '+91 9845012345',
            'Vidyanagar, Hubli'
        );

        const deliveryUser = await insertUser.run(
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

        await db.prepare(`
            INSERT INTO credit_accounts (shop_id, credit_score, credit_limit, credit_used)
            VALUES (?, 780, 50000.0, 4500.0)
        `).run(shopUserId);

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
            VALUES (?, NULL, ?, 'RECEIVE', ?, ?, ?)
        `);

        const getRelativeDate = (daysFromNow) => {
            const d = new Date();
            d.setDate(d.getDate() + daysFromNow);
            return d.toISOString().split('T')[0];
        };

        const coreMedicines = [
            {
                name: 'Paracetamol 650mg (Dolo)',
                generic_name: 'Paracetamol',
                category: 'Analgesics & Antipyretics',
                unit_price: 32.50,
                reorder_level: 100,
                prescription_required: 0,
                description: 'First-line antipyretic and pain reliever for fever and mild to moderate pain.',
                batches: [
                    { batch_no: 'DOL-2024-B1', expiry_date: getRelativeDate(18), qty_on_hand: 40 },
                    { batch_no: 'DOL-2025-B2', expiry_date: getRelativeDate(365), qty_on_hand: 250 },
                    { batch_no: 'DOL-2026-B3', expiry_date: getRelativeDate(540), qty_on_hand: 300 }
                ]
            },
            {
                name: 'Amoxicillin 500mg Trihydrate',
                generic_name: 'Amoxicillin',
                category: 'Antibiotics',
                unit_price: 88.00,
                reorder_level: 80,
                prescription_required: 1,
                description: 'Broad-spectrum penicillin antibiotic for bacterial infections. Schedule H1 prescription.',
                batches: [
                    { batch_no: 'AMX-2024-X1', expiry_date: getRelativeDate(22), qty_on_hand: 35 },
                    { batch_no: 'AMX-2025-X2', expiry_date: getRelativeDate(400), qty_on_hand: 120 }
                ]
            },
            {
                name: 'Azithromycin 500mg (Azithral)',
                generic_name: 'Azithromycin',
                category: 'Antibiotics',
                unit_price: 115.00,
                reorder_level: 60,
                prescription_required: 1,
                description: 'Macrolide antibiotic for upper respiratory tract and skin infections.',
                batches: [
                    { batch_no: 'AZI-2025-A1', expiry_date: getRelativeDate(280), qty_on_hand: 15 }
                ]
            },
            {
                name: 'Cetirizine 10mg (Cetzine)',
                generic_name: 'Cetirizine Hydrochloride',
                category: 'Antihistamines',
                unit_price: 24.00,
                reorder_level: 50,
                prescription_required: 0,
                description: 'Second-generation antihistamine used to relieve allergy symptoms.',
                batches: [
                    { batch_no: 'CET-2025-C1', expiry_date: getRelativeDate(180), qty_on_hand: 150 },
                    { batch_no: 'CET-2026-C2', expiry_date: getRelativeDate(500), qty_on_hand: 200 }
                ]
            },
            {
                name: 'Pantoprazole 40mg (Pan 40)',
                generic_name: 'Pantoprazole Sodium',
                category: 'Gastrointestinal',
                unit_price: 92.00,
                reorder_level: 70,
                prescription_required: 0,
                description: 'Proton-pump inhibitor for acid reflux, GERD, and peptic ulcer disease.',
                batches: [
                    { batch_no: 'PAN-2024-P1', expiry_date: getRelativeDate(12), qty_on_hand: 25 },
                    { batch_no: 'PAN-2025-P2', expiry_date: getRelativeDate(320), qty_on_hand: 180 }
                ]
            },
            {
                name: 'Metformin 500mg SR',
                generic_name: 'Metformin Hydrochloride',
                category: 'Antidiabetics',
                unit_price: 45.00,
                reorder_level: 90,
                prescription_required: 1,
                description: 'Biguanide medication used to treat type 2 diabetes.',
                batches: [
                    { batch_no: 'MET-2025-M1', expiry_date: getRelativeDate(240), qty_on_hand: 200 }
                ]
            },
            {
                name: 'Ciprofloxacin 500mg (Ciplox)',
                generic_name: 'Ciprofloxacin',
                category: 'Antibiotics',
                unit_price: 72.00,
                reorder_level: 50,
                prescription_required: 1,
                description: 'Fluoroquinolone antibiotic for urinary tract and gastrointestinal infections.',
                batches: [
                    { batch_no: 'CIP-2025-K1', expiry_date: getRelativeDate(300), qty_on_hand: 18 }
                ]
            },
            {
                name: 'Atorvastatin 10mg (Atorva)',
                generic_name: 'Atorvastatin Calcium',
                category: 'Cardiovascular',
                unit_price: 105.00,
                reorder_level: 60,
                prescription_required: 0,
                description: 'Statin medication used to prevent cardiovascular disease and treat abnormal lipid levels.',
                batches: [
                    { batch_no: 'ATV-2025-V1', expiry_date: getRelativeDate(350), qty_on_hand: 120 }
                ]
            }
        ];

        const insertedMedMap = {};
        let totalMedCount = 0;
        let totalBatchCount = 0;

        for (const m of coreMedicines) {
            const medRes = await insertMed.run(
                m.name,
                m.generic_name,
                m.category,
                m.unit_price,
                m.reorder_level,
                m.prescription_required,
                m.description
            );
            const medId = medRes.lastInsertRowid;
            insertedMedMap[m.name] = { medicine_id: medId, ...m };
            totalMedCount++;

            for (const b of m.batches) {
                const batchRes = await insertBatch.run(medId, b.batch_no, b.expiry_date, b.qty_on_hand);
                const batchId = batchRes.lastInsertRowid;
                totalBatchCount++;
                await insertLedger.run(
                    batchId,
                    distUserId,
                    b.qty_on_hand,
                    b.qty_on_hand,
                    `Initial warehouse inventory intake for ${m.name} (${b.batch_no})`
                );
            }
        }

        const jsonPath = path.resolve(__dirname, 'shivasagar_medicines.json');
        if (fs.existsSync(jsonPath)) {
            const realMeds = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
            for (const m of realMeds) {
                try {
                    const medRes = await insertMed.run(
                        m.name,
                        m.name,
                        m.category || 'General Healthcare',
                        m.unit_price,
                        50,
                        m.prescription_required ? 1 : 0,
                        `Genuine pharmaceutical supply sourced from Shivasagar Pharmaceuticals (${m.category}).`
                    );
                    const medId = medRes.lastInsertRowid;
                    totalMedCount++;

                    for (const b of m.batches) {
                        try {
                            const batchRes = await insertBatch.run(medId, b.batch_no, b.expiry_date, b.qty_on_hand);
                            const batchId = batchRes.lastInsertRowid;
                            totalBatchCount++;
                            await insertLedger.run(batchId, distUserId, b.qty_on_hand, b.qty_on_hand, 'Marg ERP stock intake');
                        } catch (err) {
                        }
                    }
                } catch (err) {
                }
            }
        }

        const doloMed = insertedMedMap['Paracetamol 650mg (Dolo)'];
        if (doloMed) {
            const doloBatch = await db.prepare('SELECT * FROM batches WHERE medicine_id = ? ORDER BY expiry_date ASC LIMIT 1').get(doloMed.medicine_id);
            const order1 = await db.prepare(`
                INSERT INTO orders (user_id, status, total_amount, payment_mode, prescription_status, delivery_notes)
                VALUES (?, 'PLACED', ?, 'CASH', 'NONE', 'Deliver during morning pharmacy hours')
            `).run(shopUserId, doloMed.unit_price * 10);
            const order1Id = order1.lastInsertRowid;

            const item1 = await db.prepare(`
                INSERT INTO order_items (order_id, medicine_id, quantity, unit_price)
                VALUES (?, ?, 10, ?)
            `).run(order1Id, doloMed.medicine_id, doloMed.unit_price);
            const item1Id = item1.lastInsertRowid;

            await db.prepare(`
                INSERT INTO reservations (item_id, batch_id, quantity, status, queue_seq)
                VALUES (?, ?, 10, 'ACTIVE', 1)
            `).run(item1Id, doloBatch.batch_id);

            await db.prepare(`UPDATE batches SET qty_reserved = qty_reserved + 10 WHERE batch_id = ?`).run(doloBatch.batch_id);

            await db.prepare(`
                INSERT INTO sms_log (order_id, stage, phone, message, status)
                VALUES (?, 'PLACED', '+91 9876543210', 'Order #1 placed successfully. Total: ₹325.00. Status: PLACED.', 'SENT')
            `).run(order1Id);
        }

        const amxMed = insertedMedMap['Amoxicillin 500mg Trihydrate'];
        if (amxMed) {
            const amxBatch = await db.prepare('SELECT * FROM batches WHERE medicine_id = ? ORDER BY expiry_date ASC LIMIT 1').get(amxMed.medicine_id);
            const order2 = await db.prepare(`
                INSERT INTO orders (user_id, status, total_amount, payment_mode, prescription_status, delivery_notes)
                VALUES (?, 'PLACED', ?, 'CREDIT', 'PENDING', 'Urgent bacterial infection prescription batch')
            `).run(shopUserId, amxMed.unit_price * 5);
            const order2Id = order2.lastInsertRowid;

            const item2 = await db.prepare(`
                INSERT INTO order_items (order_id, medicine_id, quantity, unit_price)
                VALUES (?, ?, 5, ?)
            `).run(order2Id, amxMed.medicine_id, amxMed.unit_price);
            const item2Id = item2.lastInsertRowid;

            await db.prepare(`
                INSERT INTO reservations (item_id, batch_id, quantity, status, queue_seq)
                VALUES (?, ?, 5, 'ACTIVE', 2)
            `).run(item2Id, amxBatch.batch_id);

            await db.prepare(`UPDATE batches SET qty_reserved = qty_reserved + 5 WHERE batch_id = ?`).run(amxBatch.batch_id);

            await db.prepare(`
                INSERT INTO prescriptions (order_id, doctor_id, image_url, notes, status)
                VALUES (?, NULL, 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500', 'Schedule H1 Antibiotic - Doctor clinical clearance required before packing', 'PENDING')
            `).run(order2Id);

            await db.prepare(`
                INSERT INTO sms_log (order_id, stage, phone, message, status)
                VALUES (?, 'PLACED', '+91 9876543210', 'Order #2 placed. Pending doctor prescription verification.', 'SENT')
            `).run(order2Id);
        }

        const cetMed = insertedMedMap['Cetirizine 10mg (Cetzine)'];
        if (cetMed) {
            const cetBatch = await db.prepare('SELECT * FROM batches WHERE medicine_id = ? ORDER BY expiry_date ASC LIMIT 1').get(cetMed.medicine_id);
            const order3 = await db.prepare(`
                INSERT INTO orders (user_id, status, total_amount, payment_mode, prescription_status, delivery_notes)
                VALUES (?, 'PACKED', ?, 'CASH', 'NONE', 'Packed in climate-controlled carton')
            `).run(shopUserId, cetMed.unit_price * 20);
            const order3Id = order3.lastInsertRowid;

            const item3 = await db.prepare(`
                INSERT INTO order_items (order_id, medicine_id, quantity, unit_price)
                VALUES (?, ?, 20, ?)
            `).run(order3Id, cetMed.medicine_id, cetMed.unit_price);
            const item3Id = item3.lastInsertRowid;

            await db.prepare(`
                INSERT INTO reservations (item_id, batch_id, quantity, status, queue_seq)
                VALUES (?, ?, 20, 'ACTIVE', 3)
            `).run(item3Id, cetBatch.batch_id);

            await db.prepare(`UPDATE batches SET qty_reserved = qty_reserved + 20 WHERE batch_id = ?`).run(cetBatch.batch_id);

            await db.prepare(`
                INSERT INTO sms_log (order_id, stage, phone, message, status)
                VALUES (?, 'PACKED', '+91 9876543210', 'Order #3 has been PACKED at the distributor warehouse.', 'SENT')
            `).run(order3Id);
        }

        console.log(`[OK] Seed Complete! ${totalMedCount} medicines, ${totalBatchCount} batches, and 3 active demo orders loaded!`);
    });
}

if (require.main === module) {
    require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
    seedDatabase()
        .then(() => process.exit(0))
        .catch(err => {
            console.error('Seed failed:', err);
            process.exit(1);
        });
}

module.exports = seedDatabase;
