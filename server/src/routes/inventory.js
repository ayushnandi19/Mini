const express = require('express');
const router = express.Router();
const db = require('../db/db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { batchLockManager } = require('../engines/locks/mutex');

router.use(authenticateToken, requireRole('DISTRIBUTOR'));

router.get('/', async (req, res) => {
    try {
        const medicines = await db.prepare(`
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

        const batches = await db.prepare(`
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
        console.error('Error in GET /api/inventory:', err);
        res.status(500).json({ error: 'Failed to load inventory.' });
    }
});

router.put('/batches/:id', async (req, res) => {
    const batchId = Number(req.params.id);
    const { quantity, batch_no, expiry_date, notes } = req.body;

    if (!batchId) {
        return res.status(400).json({ error: 'Valid batch ID is required.' });
    }

    try {
        const result = await batchLockManager.withLock(batchId, async () => {
            const batch = await db.prepare('SELECT * FROM batches WHERE batch_id = ?').get(batchId);
            if (!batch) {
                return { status: 404, data: { error: 'Batch not found.' } };
            }

            const qtyToAdd = Number(quantity) || 0;
            const newExpiry = expiry_date || batch.expiry_date;
            const newBatchNo = batch_no || batch.batch_no;

            if (qtyToAdd < 0 && (batch.qty_on_hand + qtyToAdd < batch.qty_reserved)) {
                return { 
                    status: 400, 
                    data: { error: 'Cannot reduce stock below currently reserved quantity.' } 
                };
            }

            const updatedBatch = await db.transaction(async () => {
                const newOnHand = batch.qty_on_hand + qtyToAdd;
                
                await db.prepare(`
                    UPDATE batches 
                    SET qty_on_hand = ?, expiry_date = ?, batch_no = ?
                    WHERE batch_id = ?
                `).run(newOnHand, newExpiry, newBatchNo, batchId);

                if (qtyToAdd !== 0) {
                    await db.prepare(`
                        INSERT INTO stock_ledger (batch_id, order_id, performed_by, txn_type, qty_change, qty_after, notes)
                        VALUES (?, NULL, ?, ?, ?, ?, ?)
                    `).run(
                        batchId,
                        req.user.userId,
                        qtyToAdd > 0 ? 'RECEIVE' : 'ADJUST',
                        qtyToAdd,
                        newOnHand,
                        notes || `Batch ${batch.batch_no} restocked by Distributor (+${qtyToAdd} units)`
                    );
                }

                return await db.prepare('SELECT * FROM batches WHERE batch_id = ?').get(batchId);
            });

            return {
                status: 200,
                data: {
                    message: 'Batch stock restocked and audit ledger updated successfully.',
                    batch: updatedBatch
                }
            };
        });

        return res.status(result.status).json(result.data);
    } catch (err) {
        console.error('Error restocking batch:', err);
        res.status(500).json({ error: 'Failed to update batch stock.' });
    }
});

router.post('/batches', async (req, res) => {
    try {
        const { medicine_id, batch_no, expiry_date, quantity } = req.body;
        const cleanBatchNo = typeof batch_no === 'string' ? batch_no.trim() : '';

        if (!medicine_id || !cleanBatchNo || !expiry_date || !quantity || Number(quantity) <= 0) {
            return res.status(400).json({
                error: 'medicine_id, batch_no, expiry_date, and positive quantity are required.'
            });
        }

        const today = new Date().toISOString().split('T')[0];
        if (String(expiry_date) < today) {
            return res.status(400).json({ error: 'Expiry date cannot be in the past for newly received stock.' });
        }

        const med = await db.prepare('SELECT medicine_id, name FROM medicines WHERE medicine_id = ?').get(medicine_id);
        if (!med) {
            return res.status(404).json({ error: 'Medicine not found.' });
        }

        const newBatchId = await db.transaction(async () => {
            const batchInsert = await db.prepare(`
                INSERT INTO batches (medicine_id, batch_no, expiry_date, qty_on_hand, qty_reserved)
                VALUES (?, ?, ?, ?, 0)
            `).run(medicine_id, batch_no.trim(), expiry_date, Number(quantity));

            const batchId = batchInsert.lastInsertRowid;

            await db.prepare(`
                INSERT INTO stock_ledger (batch_id, order_id, performed_by, txn_type, qty_change, qty_after, notes)
                VALUES (?, NULL, ?, 'RECEIVE', ?, ?, ?)
            `).run(
                batchId,
                req.user.userId,
                Number(quantity),
                Number(quantity),
                `New batch ${batch_no.trim()} received for ${med.name}`
            );

            return batchId;
        });

        res.status(201).json({
            message: 'New batch created and stock ledger logged successfully.',
            batchId: newBatchId
        });
    } catch (err) {
        if (err.message && err.message.includes('UNIQUE constraint failed')) {
            return res.status(409).json({ error: 'Batch number already exists for this medicine.' });
        }
        console.error('Error adding batch:', err);
        res.status(500).json({ error: 'Failed to add batch.' });
    }
});

module.exports = router;
