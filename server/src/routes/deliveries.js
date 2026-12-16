const express = require('express');
const router = express.Router();
const db = require('../db/db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { globalOTPManager } = require('../engines/dsa/otpManager');
const { resolveCoordinatesFromAddress, calculateDistanceKm } = require('../db/geoHelpers');

router.get('/', authenticateToken, (req, res) => {
    try {
        const query = `
            SELECT 
                d.delivery_id,
                d.order_id,
                d.status AS delivery_status,
                d.dispatched_at,
                d.delivered_at,
                o.status AS order_status,
                o.total_amount,
                o.payment_mode,
                u.name AS shop_owner_name,
                u.shop_name,
                u.phone AS shop_phone,
                u.address AS delivery_address,
                dp.proof_id,
                dp.latitude,
                dp.longitude
            FROM deliveries d
            JOIN orders o ON d.order_id = o.order_id
            JOIN users u ON o.user_id = u.user_id
            LEFT JOIN delivery_proof dp ON d.delivery_id = dp.delivery_id
            ORDER BY d.delivery_id DESC
        `;

        const deliveries = db.prepare(query).all();
        res.json(deliveries);
    } catch (err) {
        console.error('Error fetching deliveries:', err);
        res.status(500).json({ error: 'Failed to retrieve deliveries.' });
    }
});

router.post('/:orderId/start', authenticateToken, requireRole('DELIVERY_AGENT', 'DISTRIBUTOR'), (req, res) => {
    try {
        const orderId = req.params.orderId;
        const delivery = db.prepare('SELECT * FROM deliveries WHERE order_id = ?').get(orderId);

        if (!delivery) {
            return res.status(404).json({ error: 'Delivery record not found.' });
        }
        if (delivery.status === 'DELIVERED') {
            return res.status(400).json({ error: 'Order has already been delivered.' });
        }
        if (delivery.status === 'IN_TRANSIT') {
            return res.status(400).json({ error: 'Delivery is already out for delivery.' });
        }

        db.prepare("UPDATE deliveries SET status = 'IN_TRANSIT' WHERE order_id = ?").run(orderId);
        db.prepare("UPDATE orders SET status = 'OUT_FOR_DELIVERY' WHERE order_id = ?").run(orderId);

        const user = db.prepare(`
            SELECT u.phone FROM users u 
            JOIN orders o ON u.user_id = o.user_id 
            WHERE o.order_id = ?
        `).get(orderId);

        if (user && user.phone) {
            db.prepare(`
                INSERT INTO sms_log (order_id, stage, phone, message, status)
                VALUES (?, 'OUT_FOR_DELIVERY', ?, ?, 'SENT')
            `).run(
                orderId,
                user.phone,
                `Delivery update: Order #${orderId} is now OUT FOR DELIVERY with our agent.`
            );
        }

        res.json({ message: 'Delivery marked OUT FOR DELIVERY.' });
    } catch (err) {
        console.error('Error starting delivery:', err);
        res.status(500).json({ error: 'Failed to start delivery.' });
    }
});

router.post('/:orderId/otp', authenticateToken, requireRole('DELIVERY_AGENT', 'DISTRIBUTOR'), (req, res) => {
    try {
        const orderId = req.params.orderId;
        const delivery = db.prepare('SELECT * FROM deliveries WHERE order_id = ?').get(orderId);

        if (!delivery) {
            return res.status(404).json({ error: 'Delivery record not found for this order.' });
        }
        if (delivery.status === 'DELIVERED') {
            return res.status(400).json({ error: 'Order has already been delivered.' });
        }

        const { otp, expiresAt } = globalOTPManager.generateOTP(orderId);

        const user = db.prepare(`
            SELECT u.phone, u.name FROM users u
            JOIN orders o ON u.user_id = o.user_id
            WHERE o.order_id = ?
        `).get(orderId);

        if (user && user.phone) {
            db.prepare(`
                INSERT INTO sms_log (order_id, stage, phone, message, status)
                VALUES (?, 'OTP_GENERATED', ?, ?, 'SENT')
            `).run(
                orderId,
                user.phone,
                `Your secure delivery verification OTP for Order #${orderId} is: ${otp}. Valid for 10 minutes. Share this ONLY with your delivery executive.`
            );
        }

        res.json({
            message: 'OTP generated and transmitted via SMS to shop owner.',
            orderId,
            expiresAt,
            demoOtp: otp
        });
    } catch (err) {
        console.error('Error generating delivery OTP:', err);
        res.status(500).json({ error: 'Failed to generate delivery OTP.' });
    }
});

router.post('/:orderId/verify', authenticateToken, requireRole('DELIVERY_AGENT', 'DISTRIBUTOR'), (req, res) => {
    try {
        const orderId = req.params.orderId;
        const { otp, latitude, longitude, receiverName } = req.body;

        if (!otp || !String(otp).trim()) {
            return res.status(400).json({ error: 'OTP is required for doorstep verification.' });
        }

        const delivery = db.prepare('SELECT * FROM deliveries WHERE order_id = ?').get(orderId);
        if (!delivery) {
            return res.status(404).json({ error: 'Delivery record not found.' });
        }
        if (delivery.status === 'DELIVERED') {
            return res.status(400).json({ error: 'Order has already been delivered.' });
        }
        if (delivery.status === 'IN_TRANSIT') {
            return res.status(400).json({ error: 'Delivery is already out for delivery.' });
        }

        const parsedLat = latitude !== undefined && latitude !== null && latitude !== '' ? Number(latitude) : null;
        const parsedLng = longitude !== undefined && longitude !== null && longitude !== '' ? Number(longitude) : null;
        if ((parsedLat !== null && !Number.isFinite(parsedLat)) || (parsedLng !== null && !Number.isFinite(parsedLng))) {
            return res.status(400).json({ error: 'Invalid GPS coordinates provided.' });
        }

        const recipientRow = db.prepare(`
            SELECT u.name, u.shop_name FROM orders o
            JOIN users u ON o.user_id = u.user_id
            WHERE o.order_id = ?
        `).get(orderId);
        const resolvedReceiver = (receiverName && String(receiverName).trim()) ||
            (recipientRow && (recipientRow.name || recipientRow.shop_name)) ||
            null;

        const verifyResult = globalOTPManager.verifyOTP(orderId, otp);
        if (!verifyResult.valid) {
            return res.status(400).json({ error: verifyResult.reason });
        }

        const completeDelivery = db.transaction(() => {
            db.prepare(`
                UPDATE deliveries 
                SET status = 'DELIVERED', delivered_at = CURRENT_TIMESTAMP
                WHERE order_id = ?
            `).run(orderId);

            const proofRes = db.prepare(`
                INSERT INTO delivery_proof (delivery_id, latitude, longitude, otp_confirmed, receiver_name)
                VALUES (?, ?, ?, 1, ?)
            `).run(delivery.delivery_id, parsedLat, parsedLng, resolvedReceiver);

            db.prepare("UPDATE orders SET status = 'DELIVERED' WHERE order_id = ?").run(orderId);

            const reservations = db.prepare(`
                SELECT r.reservation_id, r.batch_id, r.quantity, b.batch_no
                FROM reservations r
                JOIN order_items oi ON r.item_id = oi.item_id
                JOIN batches b ON r.batch_id = b.batch_id
                WHERE oi.order_id = ? AND r.status = 'ACTIVE'
            `).all(orderId);

            const deductStock = db.prepare(`
                UPDATE batches 
                SET qty_on_hand = qty_on_hand - ?,
                    qty_reserved = qty_reserved - ?
                WHERE batch_id = ?
            `);

            const insertLedger = db.prepare(`
                INSERT INTO stock_ledger (batch_id, order_id, performed_by, txn_type, qty_change, qty_after, notes)
                VALUES (?, ?, ?, 'DISPENSE', ?, (SELECT qty_on_hand FROM batches WHERE batch_id = ?), ?)
            `);

            for (const r of reservations) {
                deductStock.run(r.quantity, r.quantity, r.batch_id);
                insertLedger.run(
                    r.batch_id,
                    orderId,
                    req.user.userId,
                    -r.quantity,
                    r.batch_id,
                    `Final stock dispensed upon verified OTP delivery for Order #${orderId}`
                );
            }

            db.prepare("UPDATE reservations SET status = 'DISPENSED' WHERE item_id IN (SELECT item_id FROM order_items WHERE order_id = ?)").run(orderId);

            const user = db.prepare(`
                SELECT u.phone FROM users u 
                JOIN orders o ON u.user_id = o.user_id 
                WHERE o.order_id = ?
            `).get(orderId);

            if (user && user.phone) {
                db.prepare(`
                    INSERT INTO sms_log (order_id, stage, phone, message, status)
                    VALUES (?, 'DELIVERED', ?, ?, 'SENT')
                `).run(
                    orderId,
                    user.phone,
                    `Order #${orderId} has been successfully delivered and verified with OTP. Thank you for ordering!`
                );
            }

            return proofRes.lastInsertRowid;
        });

        const proofId = completeDelivery();

        res.json({
            message: 'OTP verified successfully. Order marked DELIVERED and stock dispensed.',
            orderId,
            proofId,
            status: 'DELIVERED'
        });
    } catch (err) {
        console.error('Error verifying delivery OTP:', err);
        res.status(500).json({ error: 'Failed to verify OTP and complete delivery.' });
    }
});

router.get('/:orderId/route', authenticateToken, (req, res) => {
    try {
        const orderId = req.params.orderId;
        const order = db.prepare(`
            SELECT o.order_id, u.shop_name, u.phone, u.address, dp.latitude, dp.longitude
            FROM orders o
            JOIN users u ON o.user_id = u.user_id
            LEFT JOIN deliveries d ON d.order_id = o.order_id
            LEFT JOIN delivery_proof dp ON dp.delivery_id = d.delivery_id
            WHERE o.order_id = ?
        `).get(orderId);

        if (!order) {
            return res.status(404).json({ error: 'Order not found.' });
        }

        const warehouse = db.prepare(`
            SELECT shop_name, address FROM users WHERE role = 'DISTRIBUTOR' ORDER BY user_id ASC LIMIT 1
        `).get();

        const warehouseFallback = resolveCoordinatesFromAddress(warehouse && warehouse.address, { lat: 16.8302, lng: 75.7100 });
        const originLat = process.env.WAREHOUSE_LAT ? Number(process.env.WAREHOUSE_LAT) : warehouseFallback.lat;
        const originLng = process.env.WAREHOUSE_LNG ? Number(process.env.WAREHOUSE_LNG) : warehouseFallback.lng;

        const destFallback = resolveCoordinatesFromAddress(`${order.shop_name || ''} ${order.address || ''}`);
        const destLat = order.latitude ?? destFallback.lat;
        const destLng = order.longitude ?? destFallback.lng;
        const hasVerifiedProofGps = order.latitude != null && order.longitude != null;

        const distanceKmValue = calculateDistanceKm(originLat, originLng, destLat, destLng);
        const distanceKm = distanceKmValue != null ? `${distanceKmValue} km` : 'N/A';
        const estimatedTimeMin = distanceKmValue != null
            ? `${Math.max(12, Math.round((distanceKmValue / 42) * 60))} mins`
            : 'N/A';

        res.json({
            orderId,
            shopName: order.shop_name,
            address: order.address,
            phone: order.phone,
            hasVerifiedProofGps,
            distanceKm,
            estimatedTimeMin,
            origin: {
                lat: originLat,
                lng: originLng,
                label: (warehouse && (warehouse.shop_name || warehouse.address)) || 'Distributor Warehouse'
            },
            destination: {
                lat: destLat,
                lng: destLng,
                label: order.shop_name || order.address
            }
        });
    } catch (err) {
        console.error('Error getting delivery route:', err);
        res.status(500).json({ error: 'Failed to retrieve delivery route.' });
    }
});

module.exports = router;
