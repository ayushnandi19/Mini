const express = require('express');
const router = express.Router();
const db = require('../db/db');
const { authenticateToken } = require('../middleware/auth');

// GET /api/medicines - Catalog with live stock breakdown & batch insights
router.get('/', (req, res) => {
    try {
        const { search = '', category = '' } = req.query;

        let query = `
            SELECT 
                m.medicine_id,
                m.name,
                m.generic_name,
                m.category,
                m.unit_price,
                m.reorder_level,
                m.prescription_required,
                m.description,
                COALESCE(SUM(b.qty_on_hand - b.qty_reserved), 0) AS available_stock,
                COALESCE(SUM(b.qty_reserved), 0) AS reserved_stock,
                COUNT(b.batch_id) AS batch_count
            FROM medicines m
            LEFT JOIN batches b ON m.medicine_id = b.medicine_id AND b.expiry_date >= date('now')
            WHERE 1=1
        `;

        const params = [];

        if (search) {
            query += ` AND (m.name LIKE ? OR m.generic_name LIKE ? OR m.description LIKE ?)`;
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        if (category) {
            query += ` AND m.category = ?`;
            params.push(category);
        }

        query += ` GROUP BY m.medicine_id ORDER BY m.name ASC`;

        const medicines = db.prepare(query).all(...params);
        res.json(medicines);
    } catch (err) {
        console.error('Error fetching medicines:', err);
        res.status(500).json({ error: 'Failed to retrieve medicine catalogue.' });
    }
});

// GET /api/medicines/:id - Specific medicine with detailed batch list
router.get('/:id', (req, res) => {
    try {
        const medicine = db.prepare('SELECT * FROM medicines WHERE medicine_id = ?').get(req.params.id);
        if (!medicine) {
            return res.status(404).json({ error: 'Medicine not found.' });
        }

        const batches = db.prepare(`
            SELECT batch_id, batch_no, expiry_date, qty_on_hand, qty_reserved,
                   (qty_on_hand - qty_reserved) as available_qty
            FROM batches
            WHERE medicine_id = ?
            ORDER BY expiry_date ASC
        `).all(req.params.id);

        res.json({
            ...medicine,
            batches
        });
    } catch (err) {
        console.error('Error fetching medicine details:', err);
        res.status(500).json({ error: 'Failed to retrieve medicine details.' });
    }
});

module.exports = router;
