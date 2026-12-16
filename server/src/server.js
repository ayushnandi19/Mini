require('dotenv').config();
const path = require('path');
const fs = require('fs');
const os = require('os');
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const db = require('./db/db');
const authRoutes = require('./routes/auth');
const medicineRoutes = require('./routes/medicines');
const orderRoutes = require('./routes/orders');
const deliveryRoutes = require('./routes/deliveries');
const distributorRoutes = require('./routes/distributor');
const inventoryRoutes = require('./routes/inventory');
const prescriptionRoutes = require('./routes/prescriptions');

app.use('/api/auth', authRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/deliveries', deliveryRoutes);
app.use('/api/distributor', distributorRoutes);
app.use('/api/prescriptions', prescriptionRoutes);

app.get('/api/health', (req, res) => {
    res.json({
        status: 'UP',
        service: 'Pharmaceutical Order Management API',
        storage: db.isRemote ? 'turso' : 'sqlite-local',
        timestamp: new Date().toISOString(),
        team: 16
    });
});

app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
});

const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.use((req, res) => {
        res.sendFile(path.join(clientDistPath, 'index.html'));
    });
} else {
    app.get('/', (req, res) => {
        res.json({
            status: 'UP',
            service: 'Pharmaceutical Order Management API',
            health: '/api/health'
        });
    });
}

app.use((err, req, res, next) => {
    console.error('Unhandled Server Error:', err);
    res.status(err.status || 500).json({
        error: err.message || 'Internal Server Error'
    });
});

async function ensureSeeded() {
    await db.init();
    const row = await db.prepare('SELECT COUNT(*) AS count FROM users').get();
    if (!row || row.count === 0) {
        const seedDatabase = require('./db/seed');
        await seedDatabase();
    }
}

function getLanIPs() {
    const interfaces = os.networkInterfaces();
    const ips = [];
    for (const iface of Object.values(interfaces)) {
        for (const info of iface || []) {
            if (info.family === 'IPv4' && !info.internal) {
                ips.push(info.address);
            }
        }
    }
    return ips;
}

if (require.main === module) {
    ensureSeeded()
        .then(() => {
            const HOST = process.env.HOST || '0.0.0.0';
            app.listen(PORT, HOST, () => {
                console.log(`Pharmaceutical Management Server running on http://localhost:${PORT}`);
                for (const ip of getLanIPs()) {
                    console.log(`Network / Same Wi-Fi URL: http://${ip}:${PORT}`);
                }
            });
        })
        .catch(err => {
            console.error('Failed to initialize server database:', err);
            process.exit(1);
        });
}

module.exports = app;
