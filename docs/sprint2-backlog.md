# Sprint 2 Backlog & Gate 3 Execution Register
**Project:** Pharmaceutical Order and Batch Management System  
**Institution:** KLE Technological University, Hubballi  
**Course:** 23ECSP303 - Mini Project (Sem 5)  
**Theme:** Theme 4 - Healthcare / Pharmaceutical Supply Chain  
**Team 16:**
- **Pranit Halapanavar** (01FE24BCS154, Roll 318) - Engine E2: Data Structures & Algorithms
- **K Susan** (01FE24BCS309, Roll 308) - Engine E1: Web Technologies
- **Shubham Hanji** (01FE24BCS055, Roll 307) - Engine E3: Database Management Systems
- **Ayush Nandi** (01FE24BCS049, Roll 301) - Engine E4: Operating Systems Concepts

---

## 1. Sprint 2 Scope & Objectives
Sprint 2 delivers the full integration of all four foundational computer science engines into a single, cohesive full-stack web application with automated end-to-end and gate verification testing.

| Engine | Discipline | Core Capability Delivered in Sprint 2 | Acceptance Criteria | Status |
| :--- | :--- | :--- | :--- | :--- |
| **E1** | Web Tech | React SPA + Node.js Express REST API, JWT auth, Role-Based Access Control, Doctor verification flow | Token expiry, 401/403 guards, reactive state updates | **COMPLETED** |
| **E2** | DSA | Stable Merge Sort $O(n \log n)$ for FEFO expiry sorting, FIFO Request Queue, $O(1)$ HashMaps, Sliding-Window OTP Manager | Earliest-expiry batch first allocation, greedy knapsack fulfillment, replay-proof OTPs | **COMPLETED** |
| **E3** | DBMS | Normalized 3NF SQLite schema, ACID transactions (`better-sqlite3`), CHECK constraints, append-only audit trigger on `stock_ledger` | Atomic multi-table commits, zero partial writes on rollback, schema constraints enforced | **COMPLETED** |
| **E4** | OS | Per-batch Mutex locking with strict ascending ID lock acquisition | Mutual exclusion during race conditions, strict deadlock freedom | **COMPLETED** |

---

## 2. Sprint 2 Backlog Stories & Task Breakdown

### Story 1: FEFO Inventory Allocation (E2 - Pranit Halapanavar)
- **Task 1.1:** Implement stable Merge Sort algorithm to order candidate batches in ascending expiry date order: $O(n \log n)$.
- **Task 1.2:** Greedy knapsack allocation across multiple batches when requested quantity exceeds a single batch.
- **Task 1.3:** Filter out expired batches automatically relative to system date (`2026-11-26`).
- **Task 1.4:** Unit and property-based test suites covering exact-stock matches, partial allocations, and total shortage exceptions.

### Story 2: Concurrency & Deadlock Freedom (E4 - Ayush Nandi)
- **Task 2.1:** Implement fine-grained per-batch Mutex (`server/src/engines/locks/mutex.js`).
- **Task 2.2:** Enforce global resource acquisition order: sort all batch IDs ascending before acquiring locks to prevent circular wait condition (Coffman condition #4).
- **Task 2.3:** Ensure safe release of all locks in `finally` blocks even when business logic raises exceptions.
- **Task 2.4:** Concurrent stress test with 50 parallel requests across 10 batches.

### Story 3: Relational Schema & ACID Consistency (E3 - Shubham Hanji)
- **Task 3.1:** Implement 12 relational 3NF tables in `server/src/db/schema.sql` with foreign keys and cascade rules.
- **Task 3.2:** Configure WAL (Write-Ahead Logging) mode and busy timeouts in SQLite.
- **Task 3.3:** Add `BEFORE UPDATE` and `BEFORE DELETE` triggers on `stock_ledger` to enforce append-only compliance.
- **Task 3.4:** Add database-level `CHECK` constraints on `qty_reserved <= qty_on_hand`, `qty_on_hand >= 0`, and `credit_used <= credit_limit`.

### Story 4: Secure Web APIs & Client Portals (E1 - K Susan)
- **Task 4.1:** Express middleware for JWT validation and role checking (Shop Owner, Distributor, Doctor, Delivery Agent).
- **Task 4.2:** Prescription upload and doctor review/verification workflow.
- **Task 4.3:** Order status state machine enforcement (`PENDING -> VERIFIED -> PLACED -> DISPATCHED -> DELIVERED`).
- **Task 4.4:** Secure OTP verification for final proof of delivery.

---

## 3. Mandatory Gate 3 Test Register Summary (24/24 Passed)

```text
===============================================================================
  SPRINT 2 / GATE 3 MANDATORY TEST CASE REGISTER (TEAM 16)
===============================================================================
--- GROUP 1: ENGINE E2 (DSA - Pranit Halapanavar) ---
[PASS] TC-E2-01: Need 120 across 3 batches allocated earliest-expiry first -> Allocated: B-26(40), B-27(50), B-28(30) = Total 120
[PASS] TC-E2-02: Need exactly total available stock (60 of 60) -> Fully exhausted all eligible batches, remaining unallocated: 0
[PASS] TC-E2-03: Request with only expired batches rejected -> InsufficientStock error raised: Insufficient stock. Requested: 20, Available: 0
[PASS] TC-E2-04: Three requests executed in exact FIFO arrival order -> Execution sequence: [R1, R2, R3]
[PASS] TC-E2-05: Queue resilience: R2 error does not block R3 -> R1 and R3 completed successfully despite R2 exception
[PASS] TC-E2-06: OTP generation and single verification -> Generated 6-digit OTP verified successfully on 1st attempt
[PASS] TC-E2-07: OTP verification after expiration rejected -> Rejected: OTP has expired. Please request a new delivery OTP.
[PASS] TC-E2-08: Lockout after exceeding max attempts -> Correct OTP rejected after rate limit exceeded
[PASS] TC-E2-09: Replaying used OTP rejected -> Replay attack rejected: OTP evicted on first successful use

--- GROUP 2: ENGINE E3 (DBMS - Shubham Hanji) ---
[PASS] TC-E3-01: Multi-table atomic write on order submission -> All 4 tables written atomically (Order #18)
[PASS] TC-E3-02: Rollback verification: shortage leaves zero partial rows -> Transaction rolled back: orders count unchanged (8 -> 8)
[PASS] TC-E3-03: CHECK constraint: qty_reserved <= qty_on_hand -> Rejected: SQLite CHECK constraint prevented over-reservation
[PASS] TC-E3-04: CHECK constraint: qty_on_hand >= 0 -> Rejected: SQLite CHECK constraint prevented negative stock
[PASS] TC-E3-05: CHECK constraint: credit_used <= credit_limit -> Rejected: SQLite CHECK constraint prevented credit limit violation
[PASS] TC-E3-06: Append-only audit trigger on stock_ledger -> UPDATE blocked: true, DELETE blocked: true
[PASS] TC-E3-07: Foreign key enforcement on non-existent parent order -> Rejected: Foreign key constraint error on invalid order_id

--- GROUP 3: ENGINE E4 (OS - Ayush Nandi) ---
[PASS] TC-E4-01: Mutual exclusion under simultaneous checkout -> Exactly one 201 SUCCESS, one 409 CONFLICT; Final stock: 0
[PASS] TC-E4-02: Deadlock freedom: ascending order locking (4,9) vs (9,4) -> Both orders completed in parallel without deadlock hang
[PASS] TC-E4-03: Mutex lock released in finally block upon exception -> Subsequent request acquired lock immediately after error
[PASS] TC-E4-04: 50 concurrent requests across 10 batches -> All 50 operations serialized without data loss: Total = 50

--- GROUP 4: ENGINE E1 (Web Tech - K Susan) ---
[PASS] TC-E1-01: Unauthenticated request to protected endpoint -> Returned HTTP 401 Unauthorized
[PASS] TC-E1-02: Unauthorized role access rejected via RBAC -> Returned HTTP 403 Forbidden
[PASS] TC-E1-03: Invalid state transition rejected (PLACED -> DISPATCHED) -> Returned HTTP 400 Bad Request
[PASS] TC-E1-04: Doctor prescription clearance workflow -> Doctor verified Rx, order moved from PENDING to VERIFIED

===============================================================================
  TOTAL TESTS: 24 | PASSED: 24 | FAILED: 0 (100% PASS RATE)
===============================================================================
```

---

## 4. Real ERP Stock Dataset Integration
- **Source:** Marg ERP 9+ stock valuation report (`SHIVASAGAR1.XLS`) from **M/S Shivasagar Pharmaceuticals**, Station Road, Vijayapur - 586101.
- **Data Ingested:** 307 real pharmaceutical items, 437 multi-expiry batches, real salts, HSN codes, manufacturing companies, pack sizes, and MRP pricing.
- **Location:** Seeded into relational SQLite tables in `server/src/db/pharmacy.db`.
