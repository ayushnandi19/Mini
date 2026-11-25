const express = require('express');
const router = express.Router();
const db = require('../db/db');
const { authenticateToken, requireRole } = require('../middleware/auth');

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

// POST /api/medicines - Create new medicine master record (E1 + E3 DBMS)
router.post('/', authenticateToken, requireRole('DISTRIBUTOR'), (req, res) => {
    try {
        const { 
            name, 
            generic_name, 
            category = 'General', 
            unit_price, 
            reorder_level = 50, 
            prescription_required = 0, 
            description 
        } = req.body;

        if (!name || unit_price === undefined || unit_price === null) {
            return res.status(400).json({ error: 'Medicine name and unit_price are required.' });
        }

        const price = Number(unit_price);
        if (isNaN(price) || price <= 0) {
            return res.status(400).json({ error: 'Unit price must be a positive number.' });
        }

        const insert = db.prepare(`
            INSERT INTO medicines (name, generic_name, category, unit_price, reorder_level, prescription_required, description)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        const result = insert.run(
            name.trim(),
            generic_name ? generic_name.trim() : null,
            category.trim(),
            price,
            Number(reorder_level) || 50,
            prescription_required ? 1 : 0,
            description ? description.trim() : null
        );

        res.status(201).json({
            message: 'Medicine created successfully.',
            medicineId: result.lastInsertRowid,
            medicine: {
                medicine_id: result.lastInsertRowid,
                name: name.trim(),
                generic_name: generic_name ? generic_name.trim() : null,
                category: category.trim(),
                unit_price: price,
                reorder_level: Number(reorder_level) || 50,
                prescription_required: prescription_required ? 1 : 0
            }
        });
    } catch (err) {
        console.error('Error creating medicine:', err);
        res.status(500).json({ error: 'Failed to create medicine.' });
    }
});

module.exports = router;
