const crypto = require('crypto');

class OTPManager {
    constructor(ttlMinutes = 10) {
        this.ttlMs = ttlMinutes * 60 * 1000;
        this.otpStore = new Map();
    }

    generateOTP(orderId) {
        const randomNum = crypto.randomInt(100000, 999999).toString();
        const expiresAt = new Date(Date.now() + this.ttlMs);
        const hash = crypto.createHash('sha256').update(randomNum).digest('hex');

        this.otpStore.set(Number(orderId), {
            otp: randomNum,
            hash,
            expiresAt,
            attempts: 0
        });

        return {
            otp: randomNum,
            expiresAt
        };
    }

    verifyOTP(orderId, candidateOtp) {
        if (candidateOtp === null || candidateOtp === undefined) {
            return { valid: false, reason: 'OTP is required.' };
        }

        const trimmedOtp = String(candidateOtp).trim();
        if (!trimmedOtp) {
            return { valid: false, reason: 'OTP is required.' };
        }

        const record = this.otpStore.get(Number(orderId));

        if (!record) {
            return { valid: false, reason: 'No OTP generated for this order or already verified.' };
        }

        if (new Date() > record.expiresAt) {
            this.otpStore.delete(Number(orderId));
            return { valid: false, reason: 'OTP has expired. Please request a new delivery OTP.' };
        }

        record.attempts++;
        if (record.attempts > 3) {
            this.otpStore.delete(Number(orderId));
            return { valid: false, reason: 'Too many incorrect attempts. OTP invalidated.' };
        }

        const candidateHash = crypto.createHash('sha256').update(trimmedOtp).digest('hex');

        if (candidateHash === record.hash) {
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

const globalOTPManager = new OTPManager(10);

module.exports = {
    OTPManager,
    globalOTPManager
};
