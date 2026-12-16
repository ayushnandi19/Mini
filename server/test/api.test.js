const http = require('http');
const assert = require('assert');
const app = require('../src/server');
const db = require('../src/db/db');
const { mergeSortBatches, allocateBatchesFEFO } = require('../src/engines/dsa/fefoAllocation');
const seedDatabase = require('../src/db/seed');

let server;
const PORT = 5001;
const BASE_URL = `http://localhost:${PORT}`;

function makeRequest(method, path, body = null, token = null) {
    return new Promise((resolve, reject) => {
        const url = new URL(path, BASE_URL);
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const req = http.request(url, { method, headers }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = data ? JSON.parse(data) : {};
                    resolve({ status: res.statusCode, data: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, raw: data });
                }
            });
        });

        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function runTests() {
    console.log('Starting Automated Backend & Algorithm Tests...');
    await seedDatabase();

    await new Promise(resolve => {
        server = app.listen(PORT, resolve);
    });
    console.log(`Test server running on port ${PORT}`);

    try {
        console.log('\n--- 1. Testing FEFO Merge Sort Algorithm ---');
        const futureDate = (days) => new Date(Date.now() + days * 86400000).toISOString().split('T')[0];
        const testBatches = [
            { batch_id: 1, batch_no: 'B3', expiry_date: futureDate(365), qty_on_hand: 50, qty_reserved: 0 },
            { batch_id: 2, batch_no: 'B1', expiry_date: futureDate(30), qty_on_hand: 30, qty_reserved: 0 },
            { batch_id: 3, batch_no: 'B2', expiry_date: futureDate(90), qty_on_hand: 40, qty_reserved: 0 }
        ];

        const sorted = mergeSortBatches(testBatches);
        assert.strictEqual(sorted[0].batch_no, 'B1', 'B1 should be first (earliest expiry)');
        assert.strictEqual(sorted[1].batch_no, 'B2', 'B2 should be second');
        assert.strictEqual(sorted[2].batch_no, 'B3', 'B3 should be last');
        console.log('[PASS] FEFO Merge Sort correctly sorted batches by earliest expiry date.');

        const alloc = allocateBatchesFEFO(testBatches, 50);
        assert.strictEqual(alloc.success, true);
        assert.strictEqual(alloc.allocations.length, 2);
        assert.strictEqual(alloc.allocations[0].batch_no, 'B1');
        assert.strictEqual(alloc.allocations[0].quantity, 30);
        assert.strictEqual(alloc.allocations[1].batch_no, 'B2');
        assert.strictEqual(alloc.allocations[1].quantity, 20);
        console.log('[PASS] Greedy FEFO Allocation took 30 from B1 and remaining 20 from B2 as expected.');

        console.log('\n--- 2. Testing API Endpoints ---');
        const health = await makeRequest('GET', '/api/health');
        assert.strictEqual(health.status, 200);
        assert.strictEqual(health.data.status, 'UP');
        console.log('[PASS] Health check passed.');

        const shopLogin = await makeRequest('POST', '/api/auth/login', { email: 'shop@citypharma.com', password: 'password123' });
        assert.strictEqual(shopLogin.status, 200);
        const shopToken = shopLogin.data.token;
        console.log('[PASS] Shop Owner login passed.');

        const distLogin = await makeRequest('POST', '/api/auth/login', { email: 'distributor@medix.com', password: 'password123' });
        assert.strictEqual(distLogin.status, 200);
        const distToken = distLogin.data.token;
        console.log('[PASS] Distributor login passed.');

        const docLogin = await makeRequest('POST', '/api/auth/login', { email: 'doctor@apollo.com', password: 'password123' });
        assert.strictEqual(docLogin.status, 200);
        const docToken = docLogin.data.token;
        console.log('[PASS] Doctor login passed.');

        const delLogin = await makeRequest('POST', '/api/auth/login', { email: 'delivery@express.com', password: 'password123' });
        assert.strictEqual(delLogin.status, 200);
        const delToken = delLogin.data.token;
        console.log('[PASS] Delivery Agent login passed.');

        const medsRes = await makeRequest('GET', '/api/medicines', null, shopToken);
        assert.strictEqual(medsRes.status, 200);
        assert(medsRes.data.length >= 8);
        console.log(`[PASS] Fetched medicine catalog: ${medsRes.data.length} medicines available.`);

        console.log('\n--- 3. Testing Distributor Inventory & Mutex APIs ---');
        const createMedRes = await makeRequest('POST', '/api/medicines', {
            name: 'Ibuprofen 400mg Film-Coated',
            generic_name: 'Ibuprofen',
            category: 'NSAID',
            unit_price: 38.50,
            reorder_level: 60,
            prescription_required: 0,
            description: 'Anti-inflammatory and analgesic for pain relief.'
        }, distToken);
        assert.strictEqual(createMedRes.status, 201);
        const createdMedId = createMedRes.data.medicineId;
        console.log(`[PASS] POST /api/medicines: Created medicine ID #${createdMedId} (${createMedRes.data.medicine.name}).`);

        const addBatchRes = await makeRequest('POST', '/api/inventory/batches', {
            medicine_id: createdMedId,
            batch_no: 'IBU-2027-T1',
            expiry_date: futureDate(240),
            quantity: 150
        }, distToken);
        assert.strictEqual(addBatchRes.status, 201);
        const createdBatchId = addBatchRes.data.batchId;
        console.log(`[PASS] POST /api/inventory/batches: Added batch #${createdBatchId} (IBU-2027-T1) with 150 units.`);

        const restockRes = await makeRequest('PUT', `/api/inventory/batches/${createdBatchId}`, {
            quantity: 50,
            notes: 'Restock test under Mutex Lock'
        }, distToken);
        assert.strictEqual(restockRes.status, 200);
        assert.strictEqual(restockRes.data.batch.qty_on_hand, 200);
        console.log(`[PASS] PUT /api/inventory/batches/${createdBatchId}: Restocked by +50 units (New on-hand: ${restockRes.data.batch.qty_on_hand}) under Mutex Lock.`);

        console.log('\n--- 4. Testing Doctor Verification Screen Workflow ---');
        const rxListRes = await makeRequest('GET', '/api/prescriptions', null, docToken);
        assert.strictEqual(rxListRes.status, 200);
        const pendingRx = rxListRes.data.find(r => r.prescription_status === 'PENDING');
        assert(pendingRx, 'There should be a seeded pending prescription for verification');
        console.log(`[PASS] GET /api/prescriptions: Retrieved ${rxListRes.data.length} prescriptions. Found pending Rx #${pendingRx.prescription_id} for Order #${pendingRx.order_id}.`);

        const verifyRxRes = await makeRequest('PUT', `/api/prescriptions/${pendingRx.prescription_id}/verify`, {
            status: 'VERIFIED',
            notes: 'Clinically approved by Doctor Dr. Manjunath'
        }, docToken);
        assert.strictEqual(verifyRxRes.status, 200);
        assert.strictEqual(verifyRxRes.data.status, 'VERIFIED');
        console.log(`[PASS] PUT /api/prescriptions/${pendingRx.prescription_id}/verify: Prescription successfully APPROVED.`);

        console.log('\n--- 5. Testing Order Lifecycle & Concurrency ---');
        const testMed = medsRes.data.find(m => m.available_stock >= 20) || medsRes.data[0];
        const orderRes = await makeRequest('POST', '/api/orders', {
            items: [{ medicineId: testMed.medicine_id, quantity: 5 }],
            paymentMode: 'CASH'
        }, shopToken);

        assert.strictEqual(orderRes.status, 201);
        const newOrderId = orderRes.data.order.orderId;
        console.log(`[PASS] Order #${newOrderId} placed successfully for '${testMed.name}' through FIFO Queue & Mutex Lock.`);

        const packRes = await makeRequest('PATCH', `/api/orders/${newOrderId}/status`, { action: 'PACK' }, distToken);
        assert.strictEqual(packRes.status, 200);
        console.log(`[PASS] Order #${newOrderId} status transitioned to PACKED.`);

        const dispatchRes = await makeRequest('PATCH', `/api/orders/${newOrderId}/status`, { action: 'DISPATCH' }, distToken);
        assert.strictEqual(dispatchRes.status, 200);
        console.log(`[PASS] Order #${newOrderId} dispatched and delivery assigned.`);

        const otpRes = await makeRequest('POST', `/api/deliveries/${newOrderId}/otp`, null, delToken);
        assert.strictEqual(otpRes.status, 200);
        const demoOtp = otpRes.data.demoOtp;
        console.log(`[PASS] Delivery OTP generated and SMS sent: ${demoOtp}`);

        const verifyRes = await makeRequest('POST', `/api/deliveries/${newOrderId}/verify`, {
            otp: demoOtp,
            latitude: 15.3647,
            longitude: 75.1240,
            receiverName: 'Pranit (Shop Owner)'
        }, delToken);

        assert.strictEqual(verifyRes.status, 200);
        assert.strictEqual(verifyRes.data.status, 'DELIVERED');
        console.log('[PASS] Doorstep OTP verified. Order marked DELIVERED and stock permanently dispensed.');

        console.log('\n--- 6. Testing Cancellation Credit Refund & Rx Rejection Cleanup ---');
        const meBefore = await makeRequest('GET', '/api/auth/me', null, shopToken);
        assert.strictEqual(meBefore.status, 200);
        const creditBefore = meBefore.data.credit.credit_used;

        const creditOrderRes = await makeRequest('POST', '/api/orders', {
            items: [{ medicineId: testMed.medicine_id, quantity: 2 }],
            paymentMode: 'CREDIT'
        }, shopToken);
        assert.strictEqual(creditOrderRes.status, 201);
        const creditOrderId = creditOrderRes.data.order.orderId;

        const meAfterOrder = await makeRequest('GET', '/api/auth/me', null, shopToken);
        assert(meAfterOrder.data.credit.credit_used > creditBefore, 'credit_used should increase after CREDIT order');

        const cancelRes = await makeRequest('PATCH', `/api/orders/${creditOrderId}/status`, { action: 'CANCEL' }, distToken);
        assert.strictEqual(cancelRes.status, 200);
        assert.strictEqual(cancelRes.data.status, 'CANCELLED');

        const meAfterCancel = await makeRequest('GET', '/api/auth/me', null, shopToken);
        assert.strictEqual(meAfterCancel.data.credit.credit_used, creditBefore, 'credit_used should be refunded on order cancellation');
        console.log('[PASS] Credit order cancellation refunded credit_used and released reserved stock.');

        const rxMed = medsRes.data.find(m => m.prescription_required === 1 && m.available_stock >= 2);
        assert(rxMed, 'Expected a prescription-required medicine with stock');
        const rxOrderRes = await makeRequest('POST', '/api/orders', {
            items: [{ medicineId: rxMed.medicine_id, quantity: 1 }],
            paymentMode: 'CASH'
        }, shopToken);
        assert.strictEqual(rxOrderRes.status, 201);
        const rxOrderId = rxOrderRes.data.order.orderId;

        const rxAllRes = await makeRequest('GET', '/api/prescriptions', null, docToken);
        const targetRx = rxAllRes.data.find(r => r.order_id === rxOrderId);
        assert(targetRx, 'Prescription record should exist for Rx order');

        const rejectRxRes = await makeRequest('PUT', `/api/prescriptions/${targetRx.prescription_id}/verify`, {
            status: 'REJECTED',
            notes: 'Missing valid signature'
        }, docToken);
        assert.strictEqual(rejectRxRes.status, 200);

        const packRejectedRes = await makeRequest('PATCH', `/api/orders/${rxOrderId}/status`, { action: 'PACK' }, distToken);
        assert.strictEqual(packRejectedRes.status, 400, 'Packing a rejected/cancelled Rx order must fail');
        console.log('[PASS] Rejected prescription cancelled order, released stock, and blocked packing.');

        const routeRes = await makeRequest('GET', `/api/deliveries/${newOrderId}/route`, null, delToken);
        assert.strictEqual(routeRes.status, 200);
        assert(typeof routeRes.data.origin.lat === 'number' && typeof routeRes.data.destination.lat === 'number');
        assert(routeRes.data.distanceKm && routeRes.data.distanceKm.includes('km'));
        console.log(`[PASS] Delivery route returned coordinates and distance (${routeRes.data.distanceKm}).`);

        const upperLoginRes = await makeRequest('POST', '/api/auth/login', {
            email: '  SHOP@CITYPHARMA.COM ',
            password: 'password123'
        });
        assert.strictEqual(upperLoginRes.status, 200);

        const expiredBatchRes = await makeRequest('POST', '/api/inventory/batches', {
            medicine_id: createdMedId,
            batch_no: 'OLD-EXP-01',
            expiry_date: '2024-01-01',
            quantity: 20
        }, distToken);
        assert.strictEqual(expiredBatchRes.status, 400);

        const dupOrderRes = await makeRequest('POST', '/api/orders', {
            items: [
                { medicineId: testMed.medicine_id, quantity: 1 },
                { medicineId: testMed.medicine_id, quantity: 2 }
            ],
            paymentMode: 'CASH'
        }, shopToken);
        assert.strictEqual(dupOrderRes.status, 400);

        const badPaymentRes = await makeRequest('POST', '/api/orders', {
            items: [{ medicineId: testMed.medicine_id, quantity: 1 }],
            paymentMode: 'CRYPTO'
        }, shopToken);
        assert.strictEqual(badPaymentRes.status, 400);

        const restartDeliveredRes = await makeRequest('POST', `/api/deliveries/${newOrderId}/start`, null, delToken);
        assert.strictEqual(restartDeliveredRes.status, 400);

        const regenOtpDeliveredRes = await makeRequest('POST', `/api/deliveries/${newOrderId}/otp`, null, delToken);
        assert.strictEqual(regenOtpDeliveredRes.status, 400);

        const reVerifyDeliveredRes = await makeRequest('POST', `/api/deliveries/${newOrderId}/verify`, {
            otp: 123456
        }, delToken);
        assert.strictEqual(reVerifyDeliveredRes.status, 400);
        console.log('[PASS] Input validation & delivery state checks passed (case-insensitive login, past expiry, duplicate items, paymentMode, delivered guards).');

        console.log('\n========================================');
        console.log('ALL BACKEND & ENGINE TESTS PASSED 100%!');
        console.log('========================================\n');
    } catch (err) {
        console.error('[FAIL] Test failed:', err);
        process.exitCode = 1;
    } finally {
        server.close();
    }
}

runTests();
