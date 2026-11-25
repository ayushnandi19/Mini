/**
 * Engine E2: Data Structures & Algorithms
 * Component: FEFO (First-Expired, First-Out) Batch Allocation
 * Owner: Pranit Halapanavar (01FE24BCS154)
 * 
 * Mechanism:
 * Uses a stable O(n log n) Merge Sort algorithm to sort available batches
 * by their expiry_date (earliest first), and greedily allocates requested quantity.
 */

// 1. Stable Merge Sort Implementation
function merge(left, right) {
    const result = [];
    let i = 0;
    let j = 0;

    while (i < left.length && j < right.length) {
        // Compare expiry dates: earliest date comes first
        const dateA = new Date(left[i].expiry_date).getTime();
        const dateB = new Date(right[j].expiry_date).getTime();

        if (dateA <= dateB) {
            result.push(left[i]);
            i++;
        } else {
            result.push(right[j]);
            j++;
        }
    }

    return result.concat(left.slice(i)).concat(right.slice(j));
}

function mergeSortBatches(batches) {
    if (batches.length <= 1) {
        return batches;
    }

    const mid = Math.floor(batches.length / 2);
    const left = mergeSortBatches(batches.slice(0, mid));
    const right = mergeSortBatches(batches.slice(mid));

    return merge(left, right);
}

/**
 * Greedily allocates the requested quantity across batches sorted by earliest expiry.
 * @param {Array} rawBatches - List of batch records { batch_id, batch_no, expiry_date, qty_on_hand, qty_reserved }
 * @param {number} requestedQty - Total quantity to reserve
 * @returns {Object} { success: boolean, allocations: Array, totalAvailable: number, error: string }
 */
function allocateBatchesFEFO(rawBatches, requestedQty) {
    const today = new Date().toISOString().split('T')[0];

    // Filter out expired batches and batches with 0 available stock
    const eligibleBatches = rawBatches
        .map(b => ({
            ...b,
            available_qty: b.qty_on_hand - (b.qty_reserved || 0)
        }))
        .filter(b => b.expiry_date >= today && b.available_qty > 0);

    // Apply Merge Sort (Earliest expiry first)
    const sortedBatches = mergeSortBatches(eligibleBatches);

    let remainingNeeded = requestedQty;
    const allocations = [];
    let totalAvailable = 0;

    for (const batch of sortedBatches) {
        totalAvailable += batch.available_qty;
    }

    if (totalAvailable < requestedQty) {
        return {
            success: false,
            allocations: [],
            totalAvailable,
            error: `Insufficient stock. Requested: ${requestedQty}, Available (Unexpired): ${totalAvailable}`
        };
    }

    for (const batch of sortedBatches) {
        if (remainingNeeded <= 0) break;

        const take = Math.min(remainingNeeded, batch.available_qty);
        allocations.push({
            batch_id: batch.batch_id,
            batch_no: batch.batch_no,
            expiry_date: batch.expiry_date,
            quantity: take
        });

        remainingNeeded -= take;
    }

    return {
        success: true,
        allocations,
        totalAvailable,
        error: null
    };
}

module.exports = {
    mergeSortBatches,
    allocateBatchesFEFO
};
