/**
 * Engine E4: Operating Systems
 * Component: Per-Batch Mutex Lock & Critical Section Manager
 * Focus: Concurrency Control & Race Condition Prevention
 * 
 * Provides mutex locking on medicine batch IDs to prevent simultaneous
 * reservations on the exact same batch from causing overselling / negative stock.
 * Uses ordered lock acquisition (sorted by batch_id) to mathematically guarantee deadlock freedom.
 */

class BatchMutexLockManager {
    constructor() {
        this.locks = new Map(); // batch_id -> Promise chain tail
    }

    /**
     * Acquires locks for multiple batch IDs in ascending order to prevent deadlocks.
     * Executes the criticalSectionFn, then safely releases the locks.
     * @param {Array<number>} batchIds 
     * @param {Function} criticalSectionFn 
     * @returns {Promise}
     */
    async withLocks(batchIds, criticalSectionFn) {
        if (!batchIds || batchIds.length === 0) {
            return await criticalSectionFn();
        }

        // 1. Sort batch IDs in ascending order to prevent Coffman's Circular Wait condition (Deadlock prevention)
        const sortedBatchIds = [...new Set(batchIds)].sort((a, b) => a - b);

        // 2. Chain promises sequentially for all sorted batch IDs
        const releaseFns = [];

        for (const batchId of sortedBatchIds) {
            const release = await this._acquireSingleLock(batchId);
            releaseFns.push(release);
        }

        try {
            // Execute the critical section (ACID DB transaction)
            const result = await criticalSectionFn();
            return result;
        } finally {
            // Release all locks in reverse order
            for (let i = releaseFns.length - 1; i >= 0; i--) {
                releaseFns[i]();
            }
        }
    }

    _acquireSingleLock(batchId) {
        let releaseFn;
        const nextPromise = new Promise(resolve => {
            releaseFn = resolve;
        });

        const currentTail = this.locks.get(batchId) || Promise.resolve();
        this.locks.set(batchId, nextPromise);

        return currentTail.then(() => releaseFn);
    }
}

const batchLockManager = new BatchMutexLockManager();

module.exports = {
    BatchMutexLockManager,
    batchLockManager
};
