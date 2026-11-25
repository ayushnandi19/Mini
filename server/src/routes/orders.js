const express = require('express');
const router = express.Router();
const db = require('../db/db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { globalOrderQueue } = require('../engines/dsa/fifoQueue');
const { allocateBatchesFEFO } = require('../engines/dsa/fefoAllocation');
const { batchLockManager } = require('../engines/locks/mutex');

// POST /api/orders - Place a new order
// Orchestrates: FIFO Queue -> FEFO Merge Sort -> Mutex Lock -> ACID SQLite Transaction
router.post('/', authenticateToken, requireRole('SHOP_OWNER'), async (req, res) => {
    try {
        const { items, paymentMode = 'CASH', prescriptionUrl = null, deliveryNotes = '' } = req.body;
        const userId = req.user.userId;

        if (!items || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ error: 'Order must contain at least one medicine item.' });
        }

        // Validate items format
        for (const it of items) {
            if (!it.medicineId || !it.quantity || it.quantity <= 0) {
                return res.status(400).json({ error: 'Each item must have a valid medicineId and quantity > 0.' });
            }
        }

        // Pass order request through FIFO Queue (Engine E2)
        const orderResult = await globalOrderQueue.enqueue(async (queueSeq) => {
            // 1. Gather all medicine details and batch candidates
            const medicineMap = new Map();
            let totalAmount = 0;
            let rxRequired = false;

            for (const it of items) {
                const med = db.prepare('SELECT * FROM medicines WHERE medicine_id = ?').get(it.medicineId);
                if (!med) {
                    throw { status: 404, message: `Medicine ID ${it.medicineId} not found.` };
                }

                if (med.prescription_required === 1) {
                    rxRequired = true;
                }

                medicineMap.set(it.medicineId, med);
                totalAmount += med.unit_price * it.quantity;
            }

            // 2. Check Credit Limit if payment mode is CREDIT
            if (paymentMode === 'CREDIT') {
                const credit = db.prepare('SELECT * FROM credit_accounts WHERE shop_id = ?').get(userId);
                if (!credit) {
                    throw { status: 400, message: 'No credit account found for this shop.' };
                }

                if ((credit.credit_used + totalAmount) > credit.credit_limit) {
                    const availableCredit = credit.credit_limit - credit.credit_used;
                    throw {
                        status: 409,
                        message: `CREDIT_LIMIT_EXCEEDED: Available credit is ₹${availableCredit.toFixed(2)}, order total is ₹${totalAmount.toFixed(2)}.`
                    };
                }
            }

            // 3. For each item, run FEFO Merge Sort allocation (Engine E2)
            const itemAllocations = [];
            const involvedBatchIds = [];

            for (const it of items) {
                const candidateBatches = db.prepare(`
                    SELECT batch_id, medicine_id, batch_no, expiry_date, qty_on_hand, qty_reserved
                    FROM batches
                    WHERE medicine_id = ? AND qty_on_hand > qty_reserved
                    ORDER BY expiry_date ASC
                `).all(it.medicineId);

                const allocResult = allocateBatchesFEFO(candidateBatches, it.quantity);
                if (!allocResult.success) {
                    const med = medicineMap.get(it.medicineId);
                    throw {
                        status: 409,
                        message: `INSUFFICIENT_STOCK for ${med.name}: ${allocResult.error}`
                    };
                }

                itemAllocations.push({
                    medicineId: it.medicineId,
                    quantity: it.quantity,
                    unitPrice: medicineMap.get(it.medicineId).unit_price,
                    batches: allocResult.allocations
                });

                allocResult.allocations.forEach(a => involvedBatchIds.push(a.batch_id));
            }

            // 4. Acquire Per-Batch Mutex Locks in sorted order (Engine E4 OS Lock Manager)
            return await batchLockManager.withLocks(involvedBatchIds, async () => {
                // 5. Execute ACID DB Transaction (Engine E3 DBMS)
                const executeOrderTransaction = db.transaction(() => {
                    // Create Order
                    const initialStatus = 'PLACED';
                    const rxStatus = rxRequired ? 'PENDING' : 'NONE';

                    const orderInsert = db.prepare(`
                        INSERT INTO orders (user_id, status, total_amount, payment_mode, prescription_status, delivery_notes)
                        VALUES (?, ?, ?, ?, ?, ?)
                    `).run(userId, initialStatus, totalAmount, paymentMode, rxStatus, deliveryNotes);

                    const orderId = orderInsert.lastInsertRowid;

                    // If prescription required, link prescription record
                    if (rxRequired) {
                        db.prepare(`
                            INSERT INTO prescriptions (order_id, image_url, status)
                            VALUES (?, ?, 'PENDING')
                        `).run(orderId, prescriptionUrl || 'uploads/sample-prescription.jpg');
                    }

                    // Insert Order Items and Reservations
                    const insertItem = db.prepare(`
                        INSERT INTO order_items (order_id, medicine_id, quantity, unit_price)
                        VALUES (?, ?, ?, ?)
                    `);

                    const insertReservation = db.prepare(`
                        INSERT INTO reservations (item_id, batch_id, quantity, status, queue_seq)
                        VALUES (?, ?, ?, 'ACTIVE', ?)
                    `);

                    const updateBatchReserved = db.prepare(`
                        UPDATE batches 
                        SET qty_reserved = qty_reserved + ?
                        WHERE batch_id = ?
                    `);

                    const insertLedger = db.prepare(`
                        INSERT INTO stock_ledger (batch_id, order_id, performed_by, txn_type, qty_change, qty_after, notes)
                        VALUES (?, ?, ?, 'RESERVE', ?, (SELECT qty_on_hand FROM batches WHERE batch_id = ?), ?)
                    `);

                    for (const ia of itemAllocations) {
                        const itemRes = insertItem.run(orderId, ia.medicineId, ia.quantity, ia.unitPrice);
                        const itemId = itemRes.lastInsertRowid;

                        for (const b of ia.batches) {
                            insertReservation.run(itemId, b.batch_id, b.quantity, queueSeq);
                            updateBatchReserved.run(b.quantity, b.batch_id);
                            insertLedger.run(
                                b.batch_id,
                                orderId,
                                userId,
                                -b.quantity,
                                b.batch_id,
                                `Stock reserved for Order #${orderId} (Batch: ${b.batch_no})`
                            );
                        }
                    }

                    // Update credit account if paying with credit
                    if (paymentMode === 'CREDIT') {
                        db.prepare(`
                            UPDATE credit_accounts
                            SET credit_used = credit_used + ?, last_updated = CURRENT_TIMESTAMP
                            WHERE shop_id = ?
                        `).run(totalAmount, userId);
                    }

                    // Record SMS Notification for PLACED stage
                    const userPhone = req.user.phone || '+91 9876543210';
                    db.prepare(`
                        INSERT INTO sms_log (order_id, stage, phone, message, status)
                        VALUES (?, 'PLACED', ?, ?, 'SENT')
                    `).run(
                        orderId,
                        userPhone,
                        `Order #${orderId} has been successfully placed (Total: ₹${totalAmount.toFixed(2)}). Status: PLACED.`
                    );

                    return {
                        orderId,
                        queueSeq,
                        status: initialStatus,
                        totalAmount,
                        paymentMode,
                        prescriptionStatus: rxStatus,
                        itemCount: items.length
                    };
                });

                return executeOrderTransaction();
            });
        });

        res.status(201).json({
            message: 'Order created successfully with FEFO batch allocation.',
            order: orderResult
        });
    } catch (err) {
        console.error('Order creation error:', err);
        const status = err.status || 500;
        res.status(status).json({ error: err.message || 'Failed to place order.' });
    }
});

// GET /api/orders - List orders (Shop Owner: own; Distributor/Doctor: all)
router.get('/', authenticateToken, (req, res) => {
    try {
        let query = `
            SELECT 
                o.order_id,
                o.user_id,
                u.name AS customer_name,
                u.shop_name,
                u.phone,
                u.address,
                o.status,
                o.order_date,
                o.total_amount,
                o.payment_mode,
                o.prescription_status,
                COUNT(oi.item_id) AS total_items
            FROM orders o
            JOIN users u ON o.user_id = u.user_id
            LEFT JOIN order_items oi ON o.order_id = oi.order_id
        `;

        const params = [];
        if (req.user.role === 'SHOP_OWNER') {
            query += ` WHERE o.user_id = ?`;
            params.push(req.user.userId);
        }

        query += ` GROUP BY o.order_id ORDER BY o.order_id DESC`;

        const orders = db.prepare(query).all(...params);
        res.json(orders);
    } catch (err) {
        console.error('Error fetching orders:', err);
        res.status(500).json({ error: 'Failed to retrieve orders.' });
    }
});

// GET /api/orders/:id - Detailed order info including items & allocated batches
router.get('/:id', authenticateToken, (req, res) => {
    try {
        const order = db.prepare(`
            SELECT 
                o.*,
                u.name AS customer_name,
                u.shop_name,
                u.phone,
                u.address
            FROM orders o
            JOIN users u ON o.user_id = u.user_id
            WHERE o.order_id = ?
        `).get(req.params.id);

        if (!order) {
            return res.status(404).json({ error: 'Order not found.' });
        }

        // Restrict shop owner from seeing other users' orders
        if (req.user.role === 'SHOP_OWNER' && order.user_id !== req.user.userId) {
            return res.status(403).json({ error: 'Access denied to this order.' });
        }

        const items = db.prepare(`
            SELECT 
                oi.item_id,
                oi.medicine_id,
                m.name AS medicine_name,
                m.generic_name,
                oi.quantity,
                oi.unit_price,
                (oi.quantity * oi.unit_price) AS subtotal
            FROM order_items oi
            JOIN medicines m ON oi.medicine_id = m.medicine_id
            WHERE oi.order_id = ?
        `).all(req.params.id);

        // Fetch allocations per item
        for (const item of items) {
            item.allocations = db.prepare(`
                SELECT 
                    r.reservation_id,
                    r.batch_id,
                    b.batch_no,
                    b.expiry_date,
                    r.quantity
                FROM reservations r
                JOIN batches b ON r.batch_id = b.batch_id
                WHERE r.item_id = ?
            `).all(item.item_id);
        }

        // Fetch prescription if any
        const prescription = db.prepare('SELECT * FROM prescriptions WHERE order_id = ?').get(req.params.id);

        // Fetch delivery status if any
        const delivery = db.prepare('SELECT * FROM deliveries WHERE order_id = ?').get(req.params.id);

        // Fetch SMS history
        const smsHistory = db.prepare('SELECT * FROM sms_log WHERE order_id = ? ORDER BY sent_at ASC').all(req.params.id);

        res.json({
            ...order,
            items,
            prescription,
            delivery,
            smsHistory
        });
    } catch (err) {
        console.error('Error fetching order details:', err);
        res.status(500).json({ error: 'Failed to retrieve order details.' });
    }
});

// POST /api/orders/:id/reorder - Quick reorder of past order items
router.post('/:id/reorder', authenticateToken, requireRole('SHOP_OWNER'), (req, res) => {
    try {
        const pastOrder = db.prepare('SELECT * FROM orders WHERE order_id = ? AND user_id = ?').get(req.params.id, req.user.userId);
        if (!pastOrder) {
            return res.status(404).json({ error: 'Past order not found.' });
        }

        const pastItems = db.prepare(`
            SELECT oi.medicine_id, oi.quantity, m.name, m.unit_price,
                   COALESCE(SUM(b.qty_on_hand - b.qty_reserved), 0) AS current_available
            FROM order_items oi
            JOIN medicines m ON oi.medicine_id = m.medicine_id
            LEFT JOIN batches b ON m.medicine_id = b.medicine_id AND b.expiry_date >= date('now')
            WHERE oi.order_id = ?
            GROUP BY oi.medicine_id
        `).all(req.params.id);

        const cartItems = [];
        const unavailableItems = [];

        for (const item of pastItems) {
            if (item.current_available >= item.quantity) {
                cartItems.push({
                    medicineId: item.medicine_id,
                    name: item.name,
                    quantity: item.quantity,
                    unitPrice: item.unit_price
                });
            } else {
                unavailableItems.push({
                    medicineId: item.medicine_id,
                    name: item.name,
                    requested: item.quantity,
                    available: item.current_available
                });
            }
        }

        res.json({
            message: 'Reorder cart prepared from previous order.',
            cartItems,
            unavailableItems
        });
    } catch (err) {
        console.error('Reorder error:', err);
        res.status(500).json({ error: 'Failed to process reorder.' });
    }
});

// PATCH /api/orders/:id/status - Status transitions (Distributor action)
router.patch('/:id/status', authenticateToken, requireRole('DISTRIBUTOR'), (req, res) => {
    try {
        const { action } = req.body; // PACK, DISPATCH, CANCEL
        const orderId = req.params.id;

        const order = db.prepare('SELECT * FROM orders WHERE order_id = ?').get(orderId);
        if (!order) {
            return res.status(404).json({ error: 'Order not found.' });
        }

        let newStatus;
        if (action === 'PACK') {
            if (order.status !== 'PLACED') {
                return res.status(400).json({ error: `Cannot PACK order in status '${order.status}'. Must be PLACED.` });
            }
            if (order.prescription_status === 'PENDING') {
                return res.status(400).json({ error: 'Cannot pack: Prescription is pending doctor verification.' });
            }
            newStatus = 'PACKED';
        } else if (action === 'DISPATCH') {
            if (order.status !== 'PACKED') {
                return res.status(400).json({ error: `Cannot DISPATCH order in status '${order.status}'. Must be PACKED.` });
            }
            newStatus = 'DISPATCHED';

            // Auto-assign delivery agent and create delivery record
            const agent = db.prepare("SELECT user_id FROM users WHERE role = 'DELIVERY_AGENT' LIMIT 1").get();
            const agentId = agent ? agent.user_id : null;

            db.prepare(`
                INSERT INTO deliveries (order_id, agent_id, status, dispatched_at)
                VALUES (?, ?, 'ASSIGNED', CURRENT_TIMESTAMP)
            `).run(orderId, agentId);

        } else if (action === 'CANCEL') {
            if (['DELIVERED', 'CANCELLED'].includes(order.status)) {
                return res.status(400).json({ error: `Order is already ${order.status}.` });
            }
            newStatus = 'CANCELLED';

            // Release reserved stock back to available
            const reservations = db.prepare(`
                SELECT r.batch_id, r.quantity 
                FROM reservations r
                JOIN order_items oi ON r.item_id = oi.item_id
                WHERE oi.order_id = ? AND r.status = 'ACTIVE'
            `).all(orderId);

            db.transaction(() => {
                for (const r of reservations) {
                    db.prepare('UPDATE batches SET qty_reserved = qty_reserved - ? WHERE batch_id = ?').run(r.quantity, r.batch_id);
                    db.prepare(`
                        INSERT INTO stock_ledger (batch_id, order_id, performed_by, txn_type, qty_change, qty_after, notes)
                        VALUES (?, ?, ?, 'RELEASE', ?, (SELECT qty_on_hand FROM batches WHERE batch_id = ?), 'Released on order cancellation')
                    `).run(r.batch_id, orderId, req.user.userId, r.quantity, r.batch_id);
                }
                db.prepare("UPDATE reservations SET status = 'RELEASED' WHERE item_id IN (SELECT item_id FROM order_items WHERE order_id = ?)").run(orderId);
            })();
        } else {
            return res.status(400).json({ error: 'Invalid action. Must be PACK, DISPATCH, or CANCEL.' });
        }

        db.prepare('UPDATE orders SET status = ? WHERE order_id = ?').run(newStatus, orderId);

        // Record Stage SMS
        const user = db.prepare('SELECT phone FROM users WHERE user_id = ?').get(order.user_id);
        if (user && user.phone) {
            db.prepare(`
                INSERT INTO sms_log (order_id, stage, phone, message, status)
                VALUES (?, ?, ?, ?, 'SENT')
            `).run(
                orderId,
                newStatus,
                user.phone,
                `Your Order #${orderId} status has changed to: ${newStatus}.`
            );
        }

        res.json({ message: `Order status updated to ${newStatus}`, orderId, status: newStatus });
    } catch (err) {
        console.error('Order status update error:', err);
        res.status(500).json({ error: 'Failed to update order status.' });
    }
});

module.exports = router;
