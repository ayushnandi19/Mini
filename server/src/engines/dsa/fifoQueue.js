/**
 * Engine E2: Data Structures & Algorithms
 * Component: FIFO (First-In, First-Out) Order Reservation Queue
 * Owner: Pranit Halapanavar (01FE24BCS154)
 * 
 * Ensures orders arriving simultaneously are processed sequentially in exact FIFO order,
 * preventing race conditions and unfair stock allocation.
 */

class FIFOOrderQueue {
    constructor() {
        this.queue = [];
        this.isProcessing = false;
        this.sequenceCounter = 0;
    }

    /**
     * Enqueue an order processing task
     * @param {Function} taskFn - Async function returning a promise
     * @returns {Promise} Resolves with the result of taskFn
     */
    enqueue(taskFn) {
        this.sequenceCounter++;
        const currentSeq = this.sequenceCounter;

        return new Promise((resolve, reject) => {
            this.queue.push({
                seq: currentSeq,
                taskFn,
                resolve,
                reject,
                enqueuedAt: Date.now()
            });

            this.processNext();
        });
    }

    async processNext() {
        if (this.isProcessing || this.queue.length === 0) {
            return;
        }

        this.isProcessing = true;
        const current = this.queue.shift();

        try {
            const result = await current.taskFn(current.seq);
            current.resolve(result);
        } catch (err) {
            current.reject(err);
        } finally {
            this.isProcessing = false;
            // Immediate tail recursion to process next queued order
            setImmediate(() => this.processNext());
        }
    }

    getQueueLength() {
        return this.queue.length;
    }
}

const globalOrderQueue = new FIFOOrderQueue();

module.exports = {
    FIFOOrderQueue,
    globalOrderQueue
};
