const db = require('../config/db');

const getAllRoomTypes = async () => {
    const sql = 'SELECT * FROM room_types ORDER BY room_type_id DESC';
    const [rows] = await db.promise().query(sql);
    return rows;
};

const getRoomTypeById = async (room_type_id) => {
    const sql = 'SELECT * FROM room_types WHERE room_type_id = ?';
    const [rows] = await db.promise().query(sql, [room_type_id]);
    return rows[0];
};

const createRoomType = async (data) => {
    const { type_name, base_price, description } = data;
    const sql = `
    INSERT INTO room_types (type_name, base_price, description)
    VALUES (?, ?, ?)
  `;
    const [result] = await db.promise().query(sql, [
        type_name,
        base_price ?? 0.00,
        description || null,
    ]);
    return result;
};

const updateRoomType = async (data) => {
    const { room_type_id, type_name, base_price, description } = data;
    const sql = `
    UPDATE room_types
    SET type_name = ?, base_price = ?, description = ?
    WHERE room_type_id = ?
  `;
    const [result] = await db.promise().query(sql, [
        type_name,
        base_price ?? 0.00,
        description || null,
        room_type_id,
    ]);
    return result;
};

const deleteRoomType = async (room_type_id) => {
    const sql = 'DELETE FROM room_types WHERE room_type_id = ?';
    const [result] = await db.promise().query(sql, [room_type_id]);
    return result;
};

module.exports = {
    getAllRoomTypes,
    getRoomTypeById,
    createRoomType,
    updateRoomType,
    deleteRoomType,
};