const crypto = require('crypto');
const bcrypt = require('bcrypt');
const ResetModel = require('../model/passwordResetModel');

function hashOtp(otp) {
    const secret = process.env.OTP_SECRET || process.env.JWT_SECRET || 'otp_secret';
    return crypto.createHmac('sha256', secret).update(String(otp)).digest('hex');
}

async function sendOtpEmail(toEmail, otp) {
    const apiKey = process.env.BREVO_API_KEY;

    if (!apiKey) {
        console.log(`[DEV OTP] Email: ${toEmail} | OTP: ${otp}`);
        return;
    }

    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'application/json',
        },
        body: JSON.stringify({
            sender: {
                name: process.env.MAIL_FROM_NAME || 'Rental Management',
                email: process.env.MAIL_FROM_EMAIL || 'chornsavann11@gmail.com',
            },
            to: [{ email: toEmail }],
            subject: 'Password Reset OTP Code',
            htmlContent: `
                <div style="font-family:sans-serif;line-height:1.5">
                    <h3>កំណត់ពាក្យសម្ងាត់ថ្មី (Password Reset)</h3>
                    <p>លេខកូដ OTP របស់អ្នកគឺ៖ <strong style="font-size:22px;letter-spacing:4px">${otp}</strong></p>
                    <p>លេខកូដនេះផុតកំណត់ក្នុងរយៈពេល 10 នាទី។</p>
                </div>
            `,
        }),
    });

    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Brevo API error (${res.status}): ${errorText}`);
    }
}

async function forgotPassword(req, res) {
    try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        if (!email) {
            return res.status(400).json({ message: 'email is required' });
        }

        const user = await ResetModel.findUserByEmail(email);
        if (!user) {
            return res.status(404).json({ message: 'Email not found in system' });
        }

        if (user.status && user.status !== 'active') {
            return res.status(403).json({ message: 'This account is inactive' });
        }

        const otp = String(crypto.randomInt(100000, 999999));
        const otpHash = hashOtp(otp);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        await ResetModel.saveOtp(email, otpHash, expiresAt);
        await sendOtpEmail(email, otp);

        return res.status(200).json({
            message: 'OTP code sent to your email',
        });
    } catch (err) {
        console.error('forgotPassword error:', err);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function verifyOtp(req, res) {
    try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        const otp = String(req.body?.otp || '').trim();

        if (!email || !otp) {
            return res.status(400).json({ message: 'email and otp are required' });
        }

        const record = await ResetModel.findLatestOtp(email);
        if (!record) {
            return res.status(400).json({ message: 'Invalid or expired OTP code' });
        }

        if (new Date(record.expires_at).getTime() < Date.now()) {
            return res.status(400).json({ message: 'OTP code has expired' });
        }

        const incomingHash = hashOtp(otp);
        const isValid = crypto.timingSafeEqual(
            Buffer.from(record.otp_hash, 'hex'),
            Buffer.from(incomingHash, 'hex'),
        );

        if (!isValid) {
            return res.status(400).json({ message: 'Invalid OTP code' });
        }

        await ResetModel.markOtpVerified(record.id);

        return res.status(200).json({
            message: 'OTP verified successfully',
        });
    } catch (err) {
        console.error('verifyOtp error:', err);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function resetPassword(req, res) {
    try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        const otp = String(req.body?.otp || '').trim();
        const newPassword = String(req.body?.new_password || '');

        if (!email || !otp || !newPassword) {
            return res.status(400).json({
                message: 'email, otp, and new_password are required',
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                message: 'Password must be at least 6 characters',
            });
        }

        const record = await ResetModel.findLatestOtp(email);
        if (!record || !record.verified) {
            return res.status(400).json({ message: 'OTP is not verified' });
        }

        if (new Date(record.expires_at).getTime() < Date.now()) {
            return res.status(400).json({ message: 'OTP code has expired' });
        }

        const incomingHash = hashOtp(otp);
        const isValid = crypto.timingSafeEqual(
            Buffer.from(record.otp_hash, 'hex'),
            Buffer.from(incomingHash, 'hex'),
        );

        if (!isValid) {
            return res.status(400).json({ message: 'Invalid OTP code' });
        }

        const passwordHash = await bcrypt.hash(newPassword, 10);
        await ResetModel.updateUserPasswordByEmail(email, passwordHash);
        await ResetModel.deleteOtpsByEmail(email);

        return res.status(200).json({
            message: 'Password reset successfully',
        });
    } catch (err) {
        console.error('resetPassword error:', err);
        return res.status(500).json({ message: 'Server Error' });
    }
}

module.exports = {
    forgotPassword,
    verifyOtp,
    resetPassword,
};