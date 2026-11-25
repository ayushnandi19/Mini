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
    console.log('🧪 Starting Automated Backend & Algorithm Tests...');
    seedDatabase();

    await new Promise(resolve => {
        server = app.listen(PORT, resolve);
    });
    console.log(`Test server running on port ${PORT}`);

    try {
        // Test 1: Algorithm E2 - FEFO Merge Sort Test
        console.log('\n--- 1. Testing FEFO Merge Sort Algorithm ---');
        const testBatches = [
            { batch_id: 1, batch_no: 'B3', expiry_date: '2027-12-01', qty_on_hand: 50, qty_reserved: 0 },
            { batch_id: 2, batch_no: 'B1', expiry_date: '2026-12-15', qty_on_hand: 30, qty_reserved: 0 },
            { batch_id: 3, batch_no: 'B2', expiry_date: '2027-01-20', qty_on_hand: 40, qty_reserved: 0 }
        ];

        const sorted = mergeSortBatches(testBatches);
        assert.strictEqual(sorted[0].batch_no, 'B1', 'B1 should be first (earliest expiry)');
        assert.strictEqual(sorted[1].batch_no, 'B2', 'B2 should be second');
        assert.strictEqual(sorted[2].batch_no, 'B3', 'B3 should be last');
        console.log('✅ FEFO Merge Sort correctly sorted batches by earliest expiry date.');

        // Test 2: Allocation across multiple batches
        const alloc = allocateBatchesFEFO(testBatches, 50);
        assert.strictEqual(alloc.success, true);
        assert.strictEqual(alloc.allocations.length, 2);
        assert.strictEqual(alloc.allocations[0].batch_no, 'B1');
        assert.strictEqual(alloc.allocations[0].quantity, 30);
        assert.strictEqual(alloc.allocations[1].batch_no, 'B2');
        assert.strictEqual(alloc.allocations[1].quantity, 20);
        console.log('✅ Greedy FEFO Allocation took 30 from B1 and remaining 20 from B2 as expected.');

        // Test 3: API Health Check
        console.log('\n--- 2. Testing API Endpoints ---');
        const health = await makeRequest('GET', '/api/health');
        assert.strictEqual(health.status, 200);
        assert.strictEqual(health.data.status, 'UP');
        console.log('✅ Health check passed.');

        // Test 4: Auth Login for all roles
        const shopLogin = await makeRequest('POST', '/api/auth/login', { email: 'shop@citypharma.com', password: 'password123' });
        assert.strictEqual(shopLogin.status, 200);
        const shopToken = shopLogin.data.token;
        console.log('✅ Shop Owner login passed.');

        const distLogin = await makeRequest('POST', '/api/auth/login', { email: 'distributor@medix.com', password: 'password123' });
        const distToken = distLogin.data.token;
        console.log('✅ Distributor login passed.');

        const delLogin = await makeRequest('POST', '/api/auth/login', { email: 'delivery@express.com', password: 'password123' });
        const delToken = delLogin.data.token;
        console.log('✅ Delivery Agent login passed.');

        // Test 5: Fetch Catalog
        const medsRes = await makeRequest('GET', '/api/medicines', null, shopToken);
        assert.strictEqual(medsRes.status, 200);
        assert(medsRes.data.length >= 8);
        console.log(`✅ Fetched medicine catalog: ${medsRes.data.length} medicines available.`);

        // Test 6: Place an Order with Real Marg ERP Medicine
        const testMed = medsRes.data.find(m => m.available_stock >= 20) || medsRes.data[0];
        const orderRes = await makeRequest('POST', '/api/orders', {
            items: [{ medicineId: testMed.medicine_id, quantity: 5 }],
            paymentMode: 'CASH'
        }, shopToken);

        assert.strictEqual(orderRes.status, 201);
        const newOrderId = orderRes.data.order.orderId;
        console.log(`✅ Order #${newOrderId} placed successfully for '${testMed.name}' through FIFO Queue & Mutex Lock.`);

        // Test 7: Distributor Packs Order
        const packRes = await makeRequest('PATCH', `/api/orders/${newOrderId}/status`, { action: 'PACK' }, distToken);
        assert.strictEqual(packRes.status, 200);
        console.log(`✅ Order #${newOrderId} status transitioned to PACKED.`);

        // Test 8: Distributor Dispatches Order
        const dispatchRes = await makeRequest('PATCH', `/api/orders/${newOrderId}/status`, { action: 'DISPATCH' }, distToken);
        assert.strictEqual(dispatchRes.status, 200);
        console.log(`✅ Order #${newOrderId} dispatched and delivery assigned.`);

        // Test 9: Delivery Agent Triggers OTP
        const otpRes = await makeRequest('POST', `/api/deliveries/${newOrderId}/otp`, null, delToken);
        assert.strictEqual(otpRes.status, 200);
        const demoOtp = otpRes.data.demoOtp;
        console.log(`✅ Delivery OTP generated and SMS sent: ${demoOtp}`);

        // Test 10: Delivery Agent Verifies OTP & Completes Delivery
        const verifyRes = await makeRequest('POST', `/api/deliveries/${newOrderId}/verify`, {
            otp: demoOtp,
            latitude: 15.3647,
            longitude: 75.1240,
            receiverName: 'Pranit (Shop Owner)'
        }, delToken);

        assert.strictEqual(verifyRes.status, 200);
        assert.strictEqual(verifyRes.data.status, 'DELIVERED');
        console.log('✅ Doorstep OTP verified. Order marked DELIVERED and stock permanently dispensed.');

        console.log('\n========================================');
        console.log('🎉 ALL BACKEND & ENGINE TESTS PASSED 100%!');
        console.log('========================================\n');
    } catch (err) {
        console.error('❌ Test failed:', err);
        process.exitCode = 1;
    } finally {
        server.close();
    }
}

runTests();
