const assert = require('assert');
const { FIFOOrderQueue } = require('../src/engines/dsa/fifoQueue');
const { OTPManager } = require('../src/engines/dsa/otpManager');
const { BatchMutexLockManager } = require('../src/engines/locks/mutex');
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
    await Promise.all([
        mutex.withLocks([10, 2], async () => { counter += 1; }),
        mutex.withLocks([2, 10], async () => { counter += 1; })
    ]);
    assert.strictEqual(counter, 2);

    const vjp = resolveCoordinatesFromAddress('Kamankhan Bazar Road, Vijayapur');
    const hub = resolveCoordinatesFromAddress('Station Road, Hubli');
    const dist = calculateDistanceKm(vjp.lat, vjp.lng, hub.lat, hub.lng);
    assert(dist > 150 && dist < 210);

    console.log('[PASS] Engine unit tests (FIFOQueue, OTPManager, Mutex, GeoHelpers) passed.');
}

runUnitTests().catch(err => {
    console.error('[FAIL] Unit tests failed:', err);
    process.exit(1);
});
