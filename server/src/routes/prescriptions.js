const express = require('express');
const router = express.Router();
const db = require('../db/db');
const { authenticateToken, requireRole } = require('../middleware/auth');

// GET /api/prescriptions - List all prescriptions pending review
router.get('/', authenticateToken, requireRole('DOCTOR', 'DISTRIBUTOR'), (req, res) => {
    try {
        const query = `
            SELECT 
                p.prescription_id,
                p.order_id,
                p.image_url,
                p.notes,
                p.status AS prescription_status,
                p.verified_at,
                o.order_date,
                o.total_amount,
                u.name AS shop_owner_name,
                u.shop_name,
                u.phone
            FROM prescriptions p
            JOIN orders o ON p.order_id = o.order_id
            JOIN users u ON o.user_id = u.user_id
            ORDER BY p.prescription_id DESC
        `;

        const prescriptions = db.prepare(query).all();

        // Attach prescription items
        for (const p of prescriptions) {
            p.items = db.prepare(`
                SELECT oi.quantity, m.name, m.generic_name
                FROM order_items oi
                JOIN medicines m ON oi.medicine_id = m.medicine_id
                WHERE oi.order_id = ? AND m.prescription_required = 1
            `).all(p.order_id);
        }

        res.json(prescriptions);
    } catch (err) {
        console.error('Error fetching prescriptions:', err);
        res.status(500).json({ error: 'Failed to retrieve prescriptions.' });
    }
});

// PUT /api/prescriptions/:id/verify - Approve or Reject Prescription
router.put('/:id/verify', authenticateToken, requireRole('DOCTOR'), (req, res) => {
    try {
        const { status, notes } = req.body; // 'VERIFIED' or 'REJECTED'
        const prescriptionId = req.params.id;

        if (!['VERIFIED', 'REJECTED'].includes(status)) {
            return res.status(400).json({ error: "Status must be either 'VERIFIED' or 'REJECTED'." });
        }

        const rx = db.prepare('SELECT * FROM prescriptions WHERE prescription_id = ?').get(prescriptionId);
        if (!rx) {
            return res.status(404).json({ error: 'Prescription record not found.' });
        }

        db.transaction(() => {
            db.prepare(`
                UPDATE prescriptions 
                SET status = ?, doctor_id = ?, notes = ?, verified_at = CURRENT_TIMESTAMP
                WHERE prescription_id = ?
            `).run(status, req.user.userId, notes || null, prescriptionId);

            db.prepare('UPDATE orders SET prescription_status = ? WHERE order_id = ?').run(status, rx.order_id);
        })();

        res.json({
            message: `Prescription has been ${status}.`,
            prescriptionId,
            status
        });
    } catch (err) {
        console.error('Error verifying prescription:', err);
        res.status(500).json({ error: 'Failed to verify prescription.' });
    }
});

module.exports = router;
