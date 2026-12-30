const db = require('../config/db');
const fs = require('fs');
const path = require('path');

// Folder សម្រាប់ផ្ទុករូបភាព user
const USER_IMAGE_DIR = path.join(__dirname, '..', 'assets', 'users');

// បង្កើត folder assets/users ដោយស្វ័យប្រវត្តិបើមិនទាន់មាន
if (!fs.existsSync(USER_IMAGE_DIR)) {
    fs.mkdirSync(USER_IMAGE_DIR, { recursive: true });
}

// លុបរូបភាពចាស់ចេញពី assets/users ពេល update ឬ delete
const removeUserImageFile = (imagePath) => {
    if (!imagePath) return;
    const filename = path.basename(imagePath);
    const fullPath = path.join(USER_IMAGE_DIR, filename);
    if (fs.existsSync(fullPath)) {
        try {
            fs.unlinkSync(fullPath);
        } catch (err) {
            console.error('Failed to delete old user image:', err.message);
        }
    }
};

const getAllUsers = async () => {
    const sql = `
    SELECT id, username, full_name, name_kh, name_en, email, image, phone, role, status, created_at
    FROM users
    ORDER BY id DESC
  `;
    const [rows] = await db.promise().query(sql);
    return rows;
};

const createUser = async (userData) => {
    const {
        username,
        password_hash,
        full_name,
        name_kh,
        name_en,
        email,
        image,
        phone,
        role,
        status,
    } = userData;

    const sql = `
    INSERT INTO users (username, password_hash, full_name, name_kh, name_en, email, image, phone, role, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
    const [result] = await db.promise().query(sql, [
        username,
        password_hash,
        full_name || name_kh || name_en || username,
        name_kh || null,
        name_en || null,
        email || null,
        image || null,
        phone || null,
        role || 'admin',
        status || 'active',
    ]);
    return result;
};

const getUserById = async (user_id) => {
    const sql = `
    SELECT id, username, full_name, name_kh, name_en, email, image, phone, role, status, created_at
    FROM users
    WHERE id = ?
  `;
    const [rows] = await db.promise().query(sql, [user_id]);
    return rows[0];
};

const updateUser = async (userData) => {
    const {
        user_id,
        id,
        username,
        password_hash,
        full_name,
        name_kh,
        name_en,
        email,
        image,
        phone,
        role,
        status,
    } = userData;

    const targetId = user_id || id;
    const current = await getUserById(targetId);

    // បើមានរូបថ្មីជំនួសរូបចាស់ លុបរូបចាស់ចោល
    if (image !== undefined && current?.image && image !== current.image) {
        removeUserImageFile(current.image);
    }

    const finalImage = image !== undefined ? image : (current?.image || null);
    const fields = [
        'username = ?',
        'full_name = ?',
        'name_kh = ?',
        'name_en = ?',
        'email = ?',
        'image = ?',
        'phone = ?',
        'role = ?',
        'status = ?',
    ];
    const params = [
        username ?? current?.username,
        full_name ?? current?.full_name,
        name_kh !== undefined ? (name_kh || null) : (current?.name_kh || null),
        name_en !== undefined ? (name_en || null) : (current?.name_en || null),
        email !== undefined ? (email || null) : (current?.email || null),
        finalImage,
        phone !== undefined ? (phone || null) : (current?.phone || null),
        role || current?.role || 'admin',
        status || current?.status || 'active',
    ];

    if (password_hash) {
        fields.push('password_hash = ?');
        params.push(password_hash);
    }

    params.push(targetId);

    const sql = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;
    const [result] = await db.promise().query(sql, params);
    return result;
};

const deleteUser = async (userData) => {
    const id = typeof userData === 'object' ? userData.id : userData;
    const current = await getUserById(id);

    const sql = 'DELETE FROM users WHERE id = ?';
    const [result] = await db.promise().query(sql, [id]);

    if (result.affectedRows > 0 && current?.image) {
        removeUserImageFile(current.image);
    }
    return result;
};

const getUserByUsername = async (username) => {
    const sql = `
    SELECT id, username, password_hash, full_name, name_kh, name_en, email, image, phone, role, status, created_at
    FROM users
    WHERE username = ?
    LIMIT 1
  `;
    const [rows] = await db.promise().query(sql, [username]);
    return rows[0];
};

module.exports = {
    getAllUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser,
    getUserByUsername,
    USER_IMAGE_DIR,
    removeUserImageFile,
};