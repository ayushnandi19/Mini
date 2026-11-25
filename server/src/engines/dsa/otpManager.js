/**
 * Engine E2: Data Structures & Algorithms
 * Component: OTP Expiration & Delivery Verification Manager
 * Owner: Pranit Halapanavar (01FE24BCS154)
 * 
 * Uses an O(1) in-memory HashMap combined with an expiry check mechanism
 * to generate, store, validate, and expire one-time delivery verification tokens.
 */

const crypto = require('crypto');

class OTPManager {
    constructor(ttlMinutes = 10) {
        this.ttlMs = ttlMinutes * 60 * 1000;
        this.otpStore = new Map(); // orderId -> { otp, hash, expiresAt, attempts }
    }

    /**
     * Generates a secure 6-digit numeric OTP for an order
     * @param {number} orderId 
     * @returns {Object} { otp, expiresAt }
     */
    generateOTP(orderId) {
        // Cryptographically strong random 6-digit number
        const randomNum = crypto.randomInt(100000, 999999).toString();
        const expiresAt = new Date(Date.now() + this.ttlMs);

        // Store SHA-256 hash for secure comparison
        const hash = crypto.createHash('sha256').update(randomNum).digest('hex');

        this.otpStore.set(Number(orderId), {
            otp: randomNum, // for demo display & SMS mock
            hash,
            expiresAt,
            attempts: 0
        });

        return {
            otp: randomNum,
            expiresAt
        };
    }

    /**
     * Verifies an OTP for a given order
     * @param {number} orderId 
     * @param {string} candidateOtp 
     * @returns {Object} { valid: boolean, reason?: string }
     */
    verifyOTP(orderId, candidateOtp) {
        const record = this.otpStore.get(Number(orderId));

        if (!record) {
            return { valid: false, reason: 'No OTP generated for this order or already verified.' };
        }

        // Check expiration
        if (new Date() > record.expiresAt) {
            this.otpStore.delete(Number(orderId));
            return { valid: false, reason: 'OTP has expired. Please request a new delivery OTP.' };
        }

        // Rate limiting: max 3 attempts
        record.attempts++;
        if (record.attempts > 3) {
            this.otpStore.delete(Number(orderId));
            return { valid: false, reason: 'Too many incorrect attempts. OTP invalidated.' };
        }

        const candidateHash = crypto.createHash('sha256').update(candidateOtp.trim()).digest('hex');

        if (candidateHash === record.hash) {
            // One-time use: delete on successful verification
            this.otpStore.delete(Number(orderId));
            return { valid: true };
        }

        return {
            valid: false,
            reason: `Invalid OTP. (${3 - record.attempts} attempts remaining)`
        };
    }

    getActiveOTP(orderId) {
        const record = this.otpStore.get(Number(orderId));
        if (record && new Date() <= record.expiresAt) {
            return record.otp;
        }
        return null;
    }
}

const globalOTPManager = new OTPManager(10); // 10 minute expiry

module.exports = {
    OTPManager,
    globalOTPManager
};
