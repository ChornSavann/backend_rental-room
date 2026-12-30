const db = require('../config/db');

const getAllTenants = async () => {
    const sql = 'SELECT * FROM tenants ORDER BY id DESC';
    const [rows] = await db.promise().query(sql);
    return rows;
};

const getTenantById = async (id) => {
    const sql = 'SELECT * FROM tenants WHERE id = ?';
    const [rows] = await db.promise().query(sql, [id]);
    return rows[0];
};

const createTenant = async (data) => {
    const {
        name_kh,
        name_en,
        full_name,
        telegram,
        gender,
        date_of_birth,
        nationality,
        occupation,
        phone,
        id_card_number,
        id_card_image,
        address,
        current_address,
        emergency_contact,
        status,
        notes,
    } = data;

    const sql = `
    INSERT INTO tenants (
      name_kh, name_en, full_name, telegram, gender, date_of_birth,
      nationality, occupation, phone, id_card_number, id_card_image,
      address, current_address, emergency_contact, status, notes
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

    const [result] = await db.promise().query(sql, [
        name_kh,
        name_en,
        full_name,
        telegram || null,
        gender || 'other',
        date_of_birth || null,
        nationality || 'Cambodian',
        occupation || null,
        phone,
        id_card_number || null,
        id_card_image || null,
        address || null,
        current_address || null,
        emergency_contact || null,
        status || 'active',
        notes || null,
    ]);

    return result;
};

const updateTenant = async (data) => {
    const {
        id,
        name_kh,
        name_en,
        full_name,
        telegram,
        gender,
        date_of_birth,
        nationality,
        occupation,
        phone,
        id_card_number,
        id_card_image,
        address,
        current_address,
        emergency_contact,
        status,
        notes,
    } = data;

    const sql = `
    UPDATE tenants
    SET
      name_kh = ?, name_en = ?, full_name = ?, telegram = ?, gender = ?,
      date_of_birth = ?, nationality = ?, occupation = ?, phone = ?,
      id_card_number = ?, id_card_image = ?, address = ?, current_address = ?,
      emergency_contact = ?, status = ?, notes = ?
    WHERE id = ?
  `;

    const [result] = await db.promise().query(sql, [
        name_kh,
        name_en,
        full_name,
        telegram || null,
        gender || 'other',
        date_of_birth || null,
        nationality || 'Cambodian',
        occupation || null,
        phone,
        id_card_number || null,
        id_card_image || null,
        address || null,
        current_address || null,
        emergency_contact || null,
        status || 'active',
        notes || null,
        id,
    ]);

    return result;
};

const deleteTenant = async (id) => {
    const sql = 'DELETE FROM tenants WHERE id = ?';
    const [result] = await db.promise().query(sql, [id]);
    return result;
};

module.exports = {
    getAllTenants,
    getTenantById,
    createTenant,
    updateTenant,
    deleteTenant,
};