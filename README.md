# Pharmaceutical Order and Batch Management System

**Team No:** 16 | **Theme No:** 4  
**Project Guide:** Mrs. Manjula Pawar  

---

## Team & Academic Engines
| Student Name | SRN / USN | Roll No | Academic Engine | Responsibility |
| :--- | :--- | :--- | :--- | :--- |
| **Pranit Halapanavar** | 01FE24BCS154 | 318 | **E2: Data Structures & Algorithms** | FIFO reservation queue, FEFO (First-Expired, First-Out) merge sort batch selection, HashMaps, OTP generation & expiry |
| **K Susan** | 01FE24BCS309 | 308 | **E1: Web Technologies** | React UI, Express REST APIs, JWT authentication, RBAC, SMS & delivery route mapping |
| **Shubham Hanji** | 01FE24BCS055 | 307 | **E3: DBMS** | Relational 3NF schema, ACID transactions (`COMMIT`/`ROLLBACK`), constraints, Credit balance & Stock audit ledger |
| **Ayush Nandi** | 01FE24BCS049 | 301 | **E4: Operating Systems** | Per-batch Mutex locking, critical sections, deadlock prevention, race condition avoidance on stock & credit |

---

## System Architecture
- **Client (Frontend):** React (Vite) + Custom CSS Design Tokens + Lucide Icons + OpenStreetMap / Route Map
- **Server (Backend):** Node.js + Express.js + Turso/libSQL (`@libsql/client`, SQLite-compatible) + JWT Auth + Bcrypt
- **Core Algorithms:**
  - `FEFO` Batch Allocation using stable $O(n \log n)$ Merge Sort
  - `FIFO` Order Queue using sequential queue synchronization
  - $O(1)$ Hash lookup for active medicine & OTP records
  - Time-expiring OTP generation and verification for secure deliveries
  - Per-batch mutex locks avoiding double-selling and race conditions

---

## Getting Started

```bash
npm run seed          # Populates SQLite DB with Marg ERP medicines, batches & users
npm start             # Starts Express backend (:5000) and Vite frontend (:5173) concurrently
npm test              # Runs API & lifecycle integration suite
npm run test:engines  # Runs unit tests for FIFO queue, FEFO allocation, OTP manager, mutex & geo helpers
npm run test:gate3    # Runs 24 mandatory Gate 3 tests across all 4 engines
npm run build         # Builds production client bundle
```

### Deployment Environment Variables
- **Frontend (`client/.env`):** `VITE_API_URL` (backend base URL when deployed separately on Vercel/Render)
- **Backend (`server/.env`):** `PORT`, `JWT_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` (set Turso credentials on Render for persistent storage across restarts; leave unset locally to use `server/src/db/pharmacy.db`), optional `WAREHOUSE_LAT` / `WAREHOUSE_LNG`

---

## Demo Accounts (Pre-seeded)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Shop Owner** | `shop@citypharma.com` | `password123` |
| **Distributor (Admin)** | `distributor@medix.com` | `password123` |
| **Doctor** | `doctor@apollo.com` | `password123` |
| **Delivery Agent** | `delivery@express.com` | `password123` |
