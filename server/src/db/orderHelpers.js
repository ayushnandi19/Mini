const db = require('./db');

/**
 * Releases active batch reservations, logs stock_ledger entries, refunds credit_used
 * if paid by CREDIT, and marks the order as CANCELLED. Must be called inside a transaction
 * or will open one via db.transaction.
 */
function releaseOrderReservationsAndCredit(order, performedByUserId, ledgerNote) {
    const reservations = db.prepare(`
        SELECT r.batch_id, r.quantity
        FROM reservations r
        JOIN order_items oi ON r.item_id = oi.item_id
        WHERE oi.order_id = ? AND r.status = 'ACTIVE'
    `).all(order.order_id);

    for (const r of reservations) {
        db.prepare('UPDATE batches SET qty_reserved = MAX(0, qty_reserved - ?) WHERE batch_id = ?').run(r.quantity, r.batch_id);
        db.prepare(`
            INSERT INTO stock_ledger (batch_id, order_id, performed_by, txn_type, qty_change, qty_after, notes)
            VALUES (?, ?, ?, 'RELEASE', ?, (SELECT qty_on_hand FROM batches WHERE batch_id = ?), ?)
        `).run(r.batch_id, order.order_id, performedByUserId, r.quantity, r.batch_id, ledgerNote);
    }

    db.prepare(`
        UPDATE reservations
        SET status = 'RELEASED'
        WHERE item_id IN (SELECT item_id FROM order_items WHERE order_id = ?) AND status = 'ACTIVE'
    `).run(order.order_id);

    if (order.payment_mode === 'CREDIT' && order.total_amount > 0) {
        db.prepare(`
            UPDATE credit_accounts
            SET credit_used = MAX(0, credit_used - ?), last_updated = CURRENT_TIMESTAMP
            WHERE shop_id = ?
        `).run(order.total_amount, order.user_id);
    }

    db.prepare("UPDATE orders SET status = 'CANCELLED' WHERE order_id = ?").run(order.order_id);
}

module.exports = {
    releaseOrderReservationsAndCredit
};
