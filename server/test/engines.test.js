const assert = require('assert');
const { FIFOOrderQueue } = require('../src/engines/dsa/fifoQueue');
const { OTPManager } = require('../src/engines/dsa/otpManager');
const { BatchMutexLockManager } = require('../src/engines/locks/mutex');
const { allocateBatchesFEFO, mergeSortBatches } = require('../src/engines/dsa/fefoAllocation');
const { resolveCoordinatesFromAddress, calculateDistanceKm } = require('../src/db/geoHelpers');

async function runUnitTests() {
    const queue = new FIFOOrderQueue();
    const trace = [];
    await Promise.all([
        queue.enqueue(async () => trace.push(1)),
        queue.enqueue(async () => { throw new Error('expected failure'); }).catch(() => trace.push('err')),
        queue.enqueue(async () => trace.push(3))
    ]);
    assert.deepStrictEqual(trace, [1, 'err', 3]);

    const otpMgr = new OTPManager(5);
    const { otp } = otpMgr.generateOTP(501);
    assert.strictEqual(otp.length, 6);
    assert.strictEqual(otpMgr.verifyOTP(501, null).valid, false);
    assert.strictEqual(otpMgr.verifyOTP(501, '   ').valid, false);
    assert.strictEqual(otpMgr.verifyOTP(501, '000000').valid, false);
    assert.strictEqual(otpMgr.verifyOTP(501, otp).valid, true);
    assert.strictEqual(otpMgr.verifyOTP(501, otp).valid, false);

    const { otp: numOtp } = otpMgr.generateOTP(502);
    assert.strictEqual(otpMgr.verifyOTP(502, Number(numOtp)).valid, true);

    otpMgr.generateOTP(503);
    assert.strictEqual(otpMgr.verifyOTP(503, '111111').valid, false);
    assert.strictEqual(otpMgr.verifyOTP(503, '222222').valid, false);
    assert.strictEqual(otpMgr.verifyOTP(503, '333333').valid, false);
    const lockedOut = otpMgr.verifyOTP(503, '444444');
    assert.strictEqual(lockedOut.valid, false);
    assert(lockedOut.reason.includes('Too many incorrect attempts'));

    const mutex = new BatchMutexLockManager();
    let counter = 0;
    const lockOrder = [];
    await Promise.all([
        mutex.withLocks([10, 2], async () => {
            lockOrder.push('first-start');
            await new Promise(r => setTimeout(r, 15));
            counter += 1;
            lockOrder.push('first-end');
        }),
        mutex.withLocks([2, 10], async () => {
            lockOrder.push('second-start');
            counter += 1;
            lockOrder.push('second-end');
        })
    ]);
    assert.strictEqual(counter, 2);
    assert.deepStrictEqual(lockOrder, ['first-start', 'first-end', 'second-start', 'second-end']);

    const vjp = resolveCoordinatesFromAddress('Kamankhan Bazar Road, Vijayapur');
    const hub = resolveCoordinatesFromAddress('Station Road, Hubli');
    const dist = calculateDistanceKm(vjp.lat, vjp.lng, hub.lat, hub.lng);
    assert(dist > 150 && dist < 210);
    assert.strictEqual(calculateDistanceKm(vjp.lat, vjp.lng, vjp.lat, vjp.lng), 0);
    const fallbackCoords = resolveCoordinatesFromAddress('Unknown Locality');
    assert(typeof fallbackCoords.lat === 'number' && typeof fallbackCoords.lng === 'number');

    // FEFO Merge Sort & Allocation checks
    const sorted = mergeSortBatches([
        { batch_id: 2, expiry_date: '2028-12-01' },
        { batch_id: 1, expiry_date: '2027-06-01' }
    ]);
    assert.deepStrictEqual(sorted.map(b => b.batch_id), [1, 2]);

    const fefoOk = allocateBatchesFEFO([
        { batch_id: 1, batch_no: 'OLD-EXP', expiry_date: '2020-01-01', qty_on_hand: 100, qty_reserved: 0 },
        { batch_id: 2, batch_no: 'LATER', expiry_date: '2029-05-01', qty_on_hand: 30, qty_reserved: 5 },
        { batch_id: 3, batch_no: 'SOONER', expiry_date: '2028-03-01', qty_on_hand: 20, qty_reserved: 5 }
    ], 25);
    assert.strictEqual(fefoOk.success, true);
    assert.deepStrictEqual(fefoOk.allocations.map(a => [a.batch_no, a.quantity]), [['SOONER', 15], ['LATER', 10]]);

    const fefoFail = allocateBatchesFEFO([
        { batch_id: 3, batch_no: 'SOONER', expiry_date: '2028-03-01', qty_on_hand: 10, qty_reserved: 5 }
    ], 10);
    assert.strictEqual(fefoFail.success, false);
    assert.strictEqual(fefoFail.totalAvailable, 5);

    console.log('[PASS] Engine unit tests (FIFOQueue, OTPManager, Mutex, GeoHelpers, FEFO) passed.');
}

runUnitTests().catch(err => {
    console.error('[FAIL] Unit tests failed:', err);
    process.exit(1);
});
