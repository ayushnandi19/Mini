const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db/db');
const { JWT_SECRET, authenticateToken } = require('../middleware/auth');

router.post('/register', async (req, res) => {
    try {
        const { email, password, name, role = 'SHOP_OWNER', shopName, phone, address } = req.body;
        const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
        const cleanName = typeof name === 'string' ? name.trim() : '';

        if (!normalizedEmail || !password || !cleanName) {
            return res.status(400).json({ error: 'Email, password, and name are required.' });
        }

        if (String(password).length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        }

        const validRoles = ['SHOP_OWNER', 'DISTRIBUTOR', 'DOCTOR', 'DELIVERY_AGENT'];
        if (!validRoles.includes(role)) {
            return res.status(400).json({ error: `Invalid role. Must be one of: ${validRoles.join(', ')}` });
        }

        const existing = await db.prepare('SELECT user_id FROM users WHERE LOWER(email) = ?').get(normalizedEmail);
        if (existing) {
            return res.status(409).json({ error: 'An account with this email already exists.' });
        }

        const salt = bcrypt.genSaltSync(10);
        const passwordHash = bcrypt.hashSync(password, salt);

        const cleanShop = typeof shopName === 'string' && shopName.trim() ? shopName.trim() : null;
        const cleanPhone = typeof phone === 'string' && phone.trim() ? phone.trim() : null;
        const cleanAddress = typeof address === 'string' && address.trim() ? address.trim() : null;

        const userId = await db.transaction(async () => {
            const insertUser = db.prepare(`
                INSERT INTO users (email, password_hash, name, role, shop_name, phone, address)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `);

            const result = await insertUser.run(normalizedEmail, passwordHash, cleanName, role, cleanShop, cleanPhone, cleanAddress);
            const newUserId = result.lastInsertRowid;

            if (role === 'SHOP_OWNER') {
                await db.prepare(`
                    INSERT INTO credit_accounts (shop_id, credit_score, credit_limit, credit_used)
                    VALUES (?, 750, 50000.0, 0.0)
                `).run(newUserId);
            }

            return newUserId;
        });

        const token = jwt.sign(
            { userId, email: normalizedEmail, name: cleanName, role, shopName: cleanShop },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.status(201).json({
            message: 'User registered successfully',
            token,
            user: { userId, email: normalizedEmail, name: cleanName, role, shopName: cleanShop }
        });
    } catch (err) {
        console.error('Registration error:', err);
        res.status(500).json({ error: 'Internal server error during registration.' });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

        if (!normalizedEmail || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }

        const user = await db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(normalizedEmail);
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const match = bcrypt.compareSync(password, user.password_hash);
        if (!match) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const token = jwt.sign(
            { userId: user.user_id, email: user.email, name: user.name, role: user.role, shopName: user.shop_name },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            token,
            user: {
                userId: user.user_id,
                email: user.email,
                name: user.name,
                role: user.role,
                shopName: user.shop_name,
                phone: user.phone,
                address: user.address
            }
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Internal server error during login.' });
    }
});

router.get('/me', authenticateToken, async (req, res) => {
    try {
        const user = await db.prepare(`
            SELECT user_id, email, name, role, shop_name, phone, address, created_at 
            FROM users WHERE user_id = ?
        `).get(req.user.userId);

        if (!user) {
            return res.status(404).json({ error: 'User not found.' });
        }

        let credit = null;
        if (user.role === 'SHOP_OWNER') {
            credit = await db.prepare('SELECT * FROM credit_accounts WHERE shop_id = ?').get(user.user_id);
        }

        res.json({ user, credit });
    } catch (err) {
        console.error('Error fetching profile:', err);
        res.status(500).json({ error: 'Failed to retrieve user profile.' });
    }
});

module.exports = router;
