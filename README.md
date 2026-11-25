# Pharmaceutical Order and Batch Management System

**Team No:** 16 | **Theme No:** 4  
**Project Guide:** Mrs. Manjula Pawar  

---

## 👥 Team & Academic Engines
| Student Name | SRN / USN | Roll No | Academic Engine | Responsibility |
| :--- | :--- | :--- | :--- | :--- |
| **Pranit Halapanavar** | 01FE24BCS154 | 318 | **E2: Data Structures & Algorithms** | FIFO reservation queue, FEFO (First-Expired, First-Out) merge sort batch selection, HashMaps, OTP generation & expiry |
| **K Susan** | 01FE24BCS309 | 308 | **E1: Web Technologies** | React UI, Express REST APIs, JWT authentication, RBAC, SMS & Route mapping |
| **Shubham Hanji** | 01FE24BCS055 | 307 | **E3: DBMS** | Relational 3NF schema, ACID transactions (`COMMIT`/`ROLLBACK`), constraints, Credit balance & Stock audit ledger |
| **Ayush Nandi** | 01FE24BCS049 | 301 | **E4: Operating Systems** | Per-batch Mutex locking, critical sections, deadlock prevention, race condition avoidance on stock & credit |

---

## 🚀 System Architecture
- **Client (Frontend):** React (Vite) + Tailwind CSS + Lucide Icons + Leaflet Maps
- **Server (Backend):** Node.js + Express.js + SQLite (`better-sqlite3`) + JWT Auth + Bcrypt
- **Core Algorithms:**
  - `FEFO` Batch Allocation using stable $O(n \log n)$ Merge Sort
  - `FIFO` Order Queue using sequential queue synchronization
  - $O(1)$ Hash lookup for active medicine & batch caches
  - Time-expiring OTP generation and verification for secure deliveries
  - Per-batch mutex locks avoiding double-selling / concurrency race conditions

---

## 📦 Getting Started

### 1. Backend Server
```bash
cd server
npm install
npm run seed     # Populates database with sample medicines, batches & users
npm run dev      # Starts server on http://localhost:5000
```

### 2. Frontend Client
```bash
cd client
npm install
npm run dev      # Starts frontend on http://localhost:5173
```

---

## 🔑 Demo Accounts (Pre-seeded)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Shop Owner** | `shop@citypharma.com` | `password123` |
| **Distributor (Admin)** | `distributor@medix.com` | `password123` |
| **Doctor** | `doctor@apollo.com` | `password123` |
| **Delivery Agent** | `delivery@express.com` | `password123` |
