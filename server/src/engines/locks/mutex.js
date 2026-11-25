/**
 * Engine E4: Operating Systems
 * Component: Per-Batch Mutex Lock & Critical Section Manager
 * Focus: Concurrency Control & Race Condition Prevention
 * 
 * Provides mutex locking on medicine batch IDs to prevent simultaneous
 * requests (e.g. concurrent order reservations, concurrent restocking)
 * on the exact same batch from causing race conditions, dirty reads, or overselling.
 * 
 * Deadlock Prevention:
 * When multiple batches are requested, locks are acquired in strictly ascending order
 * of batch_id. By imposing a total ordering on resource allocation, Coffman's
 * Circular Wait condition is mathematically broken, guaranteeing deadlock freedom.
 */

class BatchMutexLockManager {
    constructor() {
        // Map<number, Promise<void>>: maps batch_id to the tail Promise of its queue
        this.locks = new Map();
        // Set<number>: tracks currently active locks for observability/monitoring
        this.activeLocks = new Set();
    }

    /**
     * Checks if a specific batch is currently locked by a critical section.
     * @param {number} batchId 
     * @returns {boolean}
     */
    isLocked(batchId) {
        return this.activeLocks.has(Number(batchId));
    }

    /**
     * Internal helper to acquire a lock on a single batch ID.
     * Queues behind any existing operation on this batch.
     * @param {number} batchId 
     * @returns {Promise<Function>} A release function to be called when the critical section finishes.
     */
    _acquireSingleLock(batchId) {
        const id = Number(batchId);
        let releaseFn;
        const nextPromise = new Promise(resolve => {
            releaseFn = resolve;
        });

        const currentTail = this.locks.get(id) || Promise.resolve();
        this.locks.set(id, nextPromise);

        return currentTail.then(() => {
            this.activeLocks.add(id);
            return () => {
                this.activeLocks.delete(id);
                // Clean up map entry if this was the tail
                if (this.locks.get(id) === nextPromise) {
                    this.locks.delete(id);
                }
                releaseFn();
            };
        });
    }

    /**
     * Acquires lock for a single batch and executes the critical section.
     * @param {number} batchId 
     * @param {Function} criticalSectionFn 
     * @returns {Promise<*>}
     */
    async withLock(batchId, criticalSectionFn) {
        return this.withLocks([batchId], criticalSectionFn);
    }

    /**
     * Acquires locks for multiple batch IDs in strictly ascending order to prevent deadlocks.
     * Executes the criticalSectionFn, then safely releases the locks in reverse order.
     * @param {Array<number>} batchIds 
     * @param {Function} criticalSectionFn 
     * @returns {Promise<*>}
     */
    async withLocks(batchIds, criticalSectionFn) {
        if (!batchIds || batchIds.length === 0) {
            return await criticalSectionFn();
        }

        // 1. Deduplicate & sort batch IDs in ascending order (Deadlock Prevention: Total Resource Ordering)
        const sortedBatchIds = [...new Set(batchIds.map(Number))].sort((a, b) => a - b);

        // 2. Chain promises sequentially for all sorted batch IDs
        const releaseFns = [];

        for (const batchId of sortedBatchIds) {
            const release = await this._acquireSingleLock(batchId);
            releaseFns.push(release);
        }

        try {
            // Execute the critical section (e.g. ACID DB stock mutation or check)
            const result = await criticalSectionFn();
            return result;
        } finally {
            // Release all locks in reverse acquisition order
            for (let i = releaseFns.length - 1; i >= 0; i--) {
                try {
                    releaseFns[i]();
                } catch (err) {
                    console.error('Error releasing batch mutex lock:', err);
                }
            }
        }
    }

    /**
     * Debugging / metrics: returns current number of locked batches
     */
    getLockStatus() {
        return {
            lockedBatchCount: this.activeLocks.size,
            lockedBatchIds: Array.from(this.activeLocks)
        };
    }
}

const batchLockManager = new BatchMutexLockManager();

module.exports = {
    BatchMutexLockManager,
    batchLockManager
};
