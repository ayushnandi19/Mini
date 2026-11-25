const express = require('express');
const router = express.Router();
const db = require('../db/db');
const { authenticateToken, requireRole } = require('../middleware/auth');

// All distributor routes require DISTRIBUTOR role
router.use(authenticateToken, requireRole('DISTRIBUTOR'));

// GET /api/distributor/inventory - Inventory overview with alert badges
router.get('/inventory', (req, res) => {
    try {
        const medicines = db.prepare(`
            SELECT 
                m.medicine_id,
                m.name,
                m.generic_name,
                m.category,
                m.unit_price,
                m.reorder_level,
                m.prescription_required,
                COALESCE(SUM(b.qty_on_hand), 0) AS total_qty_on_hand,
                COALESCE(SUM(b.qty_reserved), 0) AS total_qty_reserved,
                COALESCE(SUM(b.qty_on_hand - b.qty_reserved), 0) AS available_stock,
                COUNT(b.batch_id) AS batch_count
            FROM medicines m
            LEFT JOIN batches b ON m.medicine_id = b.medicine_id
            GROUP BY m.medicine_id
            ORDER BY m.name ASC
        `).all();

        const batches = db.prepare(`
            SELECT 
                b.batch_id,
                b.medicine_id,
                b.batch_no,
                b.expiry_date,
                b.qty_on_hand,
                b.qty_reserved,
                (b.qty_on_hand - b.qty_reserved) AS available_qty,
                CASE 
                    WHEN b.expiry_date < date('now') THEN 'EXPIRED'
                    WHEN b.expiry_date <= date('now', '+30 days') THEN 'EXPIRING_SOON'
                    ELSE 'HEALTHY'
                END AS expiry_status
            FROM batches b
            ORDER BY b.expiry_date ASC
        `).all();

        const batchMap = new Map();
        for (const b of batches) {
            if (!batchMap.has(b.medicine_id)) batchMap.set(b.medicine_id, []);
            batchMap.get(b.medicine_id).push(b);
        }

        const enriched = medicines.map(m => ({
            ...m,
            is_low_stock: m.available_stock < m.reorder_level,
            batches: batchMap.get(m.medicine_id) || []
        }));

        res.json(enriched);
    } catch (err) {
        console.error('Error in distributor inventory:', err);
        res.status(500).json({ error: 'Failed to load distributor inventory.' });
    }
});

// POST /api/distributor/medicines - Add new medicine master record
router.post('/medicines', (req, res) => {
    try {
        const { name, generic_name, category, unit_price, reorder_level = 50, prescription_required = 0, description } = req.body;

        if (!name || !unit_price) {
            return res.status(400).json({ error: 'Medicine name and unit price are required.' });
        }

        const insert = db.prepare(`
            INSERT INTO medicines (name, generic_name, category, unit_price, reorder_level, prescription_required, description)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        const result = insert.run(
            name,
            generic_name || null,
            category || 'General',
            Number(unit_price),
            Number(reorder_level),
            prescription_required ? 1 : 0,
            description || null
        );

        res.status(201).json({
            message: 'Medicine created successfully.',
            medicineId: result.lastInsertRowid
        });
    } catch (err) {
        console.error('Error adding medicine:', err);
        res.status(500).json({ error: 'Failed to add medicine.' });
    }
});

// POST /api/distributor/batches - Restock / add new batch with audit log
router.post('/batches', (req, res) => {
    try {
        const { medicine_id, batch_no, expiry_date, quantity } = req.body;

        if (!medicine_id || !batch_no || !expiry_date || !quantity || quantity <= 0) {
            return res.status(400).json({ error: 'All fields (medicine_id, batch_no, expiry_date, quantity > 0) are required.' });
        }

        const med = db.prepare('SELECT medicine_id FROM medicines WHERE medicine_id = ?').get(medicine_id);
        if (!med) {
            return res.status(404).json({ error: 'Medicine not found.' });
        }

        const addBatchTx = db.transaction(() => {
            const batchInsert = db.prepare(`
                INSERT INTO batches (medicine_id, batch_no, expiry_date, qty_on_hand, qty_reserved)
                VALUES (?, ?, ?, ?, 0)
            `).run(medicine_id, batch_no, expiry_date, quantity);

            const batchId = batchInsert.lastInsertRowid;

            // Log in append-only stock ledger
            db.prepare(`
                INSERT INTO stock_ledger (batch_id, order_id, performed_by, txn_type, qty_change, qty_after, notes)
                VALUES (?, NULL, ?, 'RECEIVE', ?, ?, 'Batch added/received by Distributor')
            `).run(batchId, req.user.userId, quantity, quantity);

            return batchId;
        });

        const newBatchId = addBatchTx();

        res.status(201).json({
            message: 'Batch added successfully and audit ledger updated.',
            batchId: newBatchId
        });
    } catch (err) {
        if (err.message && err.message.includes('UNIQUE constraint failed')) {
            return res.status(409).json({ error: `Batch number already exists for this medicine.` });
        }
        console.error('Error adding batch:', err);
        res.status(500).json({ error: 'Failed to add batch.' });
    }
});

// GET /api/distributor/ledger - Audit Trail View
router.get('/ledger', (req, res) => {
    try {
        const ledger = db.prepare(`
            SELECT 
                sl.ledger_id,
                sl.txn_type,
                sl.qty_change,
                sl.qty_after,
                sl.notes,
                sl.created_at,
                b.batch_no,
                m.name AS medicine_name,
                u.name AS performed_by_name,
                sl.order_id
            FROM stock_ledger sl
            JOIN batches b ON sl.batch_id = b.batch_id
            JOIN medicines m ON b.medicine_id = m.medicine_id
            LEFT JOIN users u ON sl.performed_by = u.user_id
            ORDER BY sl.ledger_id DESC
            LIMIT 100
        `).all();

        res.json(ledger);
    } catch (err) {
        console.error('Error fetching ledger:', err);
        res.status(500).json({ error: 'Failed to load stock audit ledger.' });
    }
});

// GET /api/distributor/stats - Dashboard KPIs
router.get('/stats', (req, res) => {
    try {
        const totalMedicines = db.prepare('SELECT COUNT(*) as count FROM medicines').get().count;
        const totalBatches = db.prepare('SELECT COUNT(*) as count FROM batches').get().count;
        const pendingOrders = db.prepare("SELECT COUNT(*) as count FROM orders WHERE status IN ('PLACED', 'PACKED')").get().count;
        const activeDeliveries = db.prepare("SELECT COUNT(*) as count FROM deliveries WHERE status IN ('ASSIGNED', 'IN_TRANSIT')").get().count;
        const totalRevenue = db.prepare("SELECT COALESCE(SUM(total_amount), 0) as total FROM orders WHERE status != 'CANCELLED'").get().total;

        res.json({
            totalMedicines,
            totalBatches,
            pendingOrders,
            activeDeliveries,
            totalRevenue
        });
    } catch (err) {
        console.error('Error fetching stats:', err);
        res.status(500).json({ error: 'Failed to load stats.' });
    }
});

module.exports = router;
