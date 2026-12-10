class FIFOOrderQueue {
    constructor() {
        this.queue = [];
        this.isProcessing = false;
        this.sequenceCounter = 0;
    }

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
