class BatchMutexLockManager {
    constructor() {
        this.locks = new Map();
        this.activeLocks = new Set();
    }

    isLocked(batchId) {
        return this.activeLocks.has(Number(batchId));
    }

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
                if (this.locks.get(id) === nextPromise) {
                    this.locks.delete(id);
                }
                releaseFn();
            };
        });
    }

    async withLock(batchId, criticalSectionFn) {
        return this.withLocks([batchId], criticalSectionFn);
    }

    async withLocks(batchIds, criticalSectionFn) {
        if (!batchIds || batchIds.length === 0) {
            return await criticalSectionFn();
        }

        // Acquire batch locks in sorted ID order to avoid circular wait deadlocks
        const sortedBatchIds = [...new Set(batchIds.map(Number))].sort((a, b) => a - b);
        const releaseFns = [];

        for (const batchId of sortedBatchIds) {
            const release = await this._acquireSingleLock(batchId);
            releaseFns.push(release);
        }

        try {
            return await criticalSectionFn();
        } finally {
            for (let i = releaseFns.length - 1; i >= 0; i--) {
                try {
                    releaseFns[i]();
                } catch (err) {
                    console.error('Error releasing batch mutex lock:', err);
                }
            }
        }
    }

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
