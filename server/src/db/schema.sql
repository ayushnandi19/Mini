-- Pharmaceutical Order and Batch Management System Schema
-- Team 16 (Theme 4)

PRAGMA foreign_keys = ON;

-- 1. Users Table (RBAC: SHOP_OWNER, DISTRIBUTOR, DOCTOR, DELIVERY_AGENT)
CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('SHOP_OWNER', 'DISTRIBUTOR', 'DOCTOR', 'DELIVERY_AGENT')),
    shop_name TEXT,
    phone TEXT,
    address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Medicines Master Table
CREATE TABLE IF NOT EXISTS medicines (
    medicine_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    generic_name TEXT,
    category TEXT DEFAULT 'General',
    unit_price REAL NOT NULL CHECK (unit_price > 0),
    reorder_level INTEGER NOT NULL DEFAULT 50,
    prescription_required INTEGER NOT NULL DEFAULT 0 CHECK (prescription_required IN (0, 1)),
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. Batches Table (Tracks inventory with expiry date and batch number)
CREATE TABLE IF NOT EXISTS batches (
    batch_id INTEGER PRIMARY KEY AUTOINCREMENT,
    medicine_id INTEGER NOT NULL,
    batch_no TEXT NOT NULL,
    expiry_date DATE NOT NULL,
    qty_on_hand INTEGER NOT NULL DEFAULT 0,
    qty_reserved INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (medicine_id) REFERENCES medicines(medicine_id) ON DELETE CASCADE,
    UNIQUE (medicine_id, batch_no),
    CHECK (qty_on_hand >= 0),
    CHECK (qty_reserved >= 0),
    CHECK (qty_reserved <= qty_on_hand)
);

-- 4. Orders Table
CREATE TABLE IF NOT EXISTS orders (
    order_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('PLACED', 'PACKED', 'DISPATCHED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED')),
    order_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    total_amount REAL NOT NULL DEFAULT 0,
    payment_mode TEXT NOT NULL DEFAULT 'CASH' CHECK (payment_mode IN ('CASH', 'CREDIT')),
    prescription_status TEXT DEFAULT 'NONE' CHECK (prescription_status IN ('NONE', 'PENDING', 'VERIFIED', 'REJECTED')),
    delivery_notes TEXT,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- 5. Order Items Table
CREATE TABLE IF NOT EXISTS order_items (
    item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    medicine_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (medicine_id) REFERENCES medicines(medicine_id)
);

-- 6. Reservations Table (Maps order items to allocated batches in FEFO order)
CREATE TABLE IF NOT EXISTS reservations (
    reservation_id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    batch_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DISPENSED', 'RELEASED')),
    queue_seq INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES order_items(item_id) ON DELETE CASCADE,
    FOREIGN KEY (batch_id) REFERENCES batches(batch_id)
);

-- 7. Stock Ledger Table (Append-only audit trail)
CREATE TABLE IF NOT EXISTS stock_ledger (
    ledger_id INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id INTEGER NOT NULL,
    order_id INTEGER,
    performed_by INTEGER,
    txn_type TEXT NOT NULL CHECK (txn_type IN ('RECEIVE', 'RESERVE', 'RELEASE', 'DISPENSE', 'RETURN', 'ADJUST')),
    qty_change INTEGER NOT NULL,
    qty_after INTEGER NOT NULL,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (batch_id) REFERENCES batches(batch_id),
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    FOREIGN KEY (performed_by) REFERENCES users(user_id)
);

-- 8. Prescriptions Table
CREATE TABLE IF NOT EXISTS prescriptions (
    prescription_id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL UNIQUE,
    doctor_id INTEGER,
    image_url TEXT,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'REJECTED')),
    verified_at DATETIME,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (doctor_id) REFERENCES users(user_id)
);

-- 9. Deliveries Table
CREATE TABLE IF NOT EXISTS deliveries (
    delivery_id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL UNIQUE,
    agent_id INTEGER,
    otp_hash TEXT,
    otp_expiry DATETIME,
    status TEXT NOT NULL DEFAULT 'ASSIGNED' CHECK (status IN ('ASSIGNED', 'IN_TRANSIT', 'DELIVERED', 'FAILED')),
    dispatched_at DATETIME,
    delivered_at DATETIME,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (agent_id) REFERENCES users(user_id)
);

-- 10. Delivery Proof Table (Append-only proof of delivery)
CREATE TABLE IF NOT EXISTS delivery_proof (
    proof_id INTEGER PRIMARY KEY AUTOINCREMENT,
    delivery_id INTEGER NOT NULL UNIQUE,
    delivered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    latitude REAL,
    longitude REAL,
    otp_confirmed INTEGER NOT NULL DEFAULT 1 CHECK (otp_confirmed IN (0, 1)),
    receiver_name TEXT,
    FOREIGN KEY (delivery_id) REFERENCES deliveries(delivery_id) ON DELETE CASCADE
);

-- 11. Credit Accounts Table
CREATE TABLE IF NOT EXISTS credit_accounts (
    shop_id INTEGER PRIMARY KEY,
    credit_score INTEGER NOT NULL DEFAULT 750,
    credit_limit REAL NOT NULL DEFAULT 50000.0,
    credit_used REAL NOT NULL DEFAULT 0.0,
    last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (shop_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CHECK (credit_used <= credit_limit)
);

-- 12. SMS Notification Log Table
CREATE TABLE IF NOT EXISTS sms_log (
    message_id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    stage TEXT NOT NULL,
    phone TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'SENT' CHECK (status IN ('SENT', 'QUEUED', 'FAILED')),
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_batches_med_expiry ON batches(medicine_id, expiry_date);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_reservations_item ON reservations(item_id);
CREATE INDEX IF NOT EXISTS idx_ledger_batch ON stock_ledger(batch_id);

-- Append-only enforcement for stock_ledger (prohibits UPDATE and DELETE)
CREATE TRIGGER IF NOT EXISTS trg_prevent_stock_ledger_update
BEFORE UPDATE ON stock_ledger
BEGIN
    SELECT RAISE(ABORT, 'Stock ledger is append-only: UPDATE is prohibited.');
END;

CREATE TRIGGER IF NOT EXISTS trg_prevent_stock_ledger_delete
BEFORE DELETE ON stock_ledger
BEGIN
    SELECT RAISE(ABORT, 'Stock ledger is append-only: DELETE is prohibited.');
END;
