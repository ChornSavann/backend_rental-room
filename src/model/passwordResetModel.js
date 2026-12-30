const db = require('../config/db');

const findUserByEmail = async (email) => {
    const sql = `
    SELECT id, username, email, status
    FROM users
    WHERE LOWER(email) = LOWER(?)
    LIMIT 1
  `;
    const [rows] = await db.promise().query(sql, [email]);
    return rows[0] || null;
};

const saveOtp = async (email, otpHash, expiresAt) => {
    await db
        .promise()
        .query('DELETE FROM password_resets WHERE LOWER(email) = LOWER(?)', [email]);

    const sql = `
    INSERT INTO password_resets (email, otp_hash, expires_at, verified)
    VALUES (?, ?, ?, 0)
  `;
    const [result] = await db.promise().query(sql, [email, otpHash, expiresAt]);
    return result;
};

const findLatestOtp = async (email) => {
    const sql = `
    SELECT id, email, otp_hash, expires_at, verified
    FROM password_resets
    WHERE LOWER(email) = LOWER(?)
    ORDER BY id DESC
    LIMIT 1
  `;
    const [rows] = await db.promise().query(sql, [email]);
    return rows[0] || null;
};

const markOtpVerified = async (id) => {
    await db
        .promise()
        .query('UPDATE password_resets SET verified = 1 WHERE id = ?', [id]);
};

const deleteOtpsByEmail = async (email) => {
    await db
        .promise()
        .query('DELETE FROM password_resets WHERE LOWER(email) = LOWER(?)', [email]);
};

const updateUserPasswordByEmail = async (email, passwordHash) => {
    const sql = `
    UPDATE users
    SET password_hash = ?
    WHERE LOWER(email) = LOWER(?)
  `;
    const [result] = await db.promise().query(sql, [passwordHash, email]);
    return result;
};

module.exports = {
    findUserByEmail,
    saveOtp,
    findLatestOtp,
    markOtpVerified,
    deleteOtpsByEmail,
    updateUserPasswordByEmail,
};