const db = require('../config/db');

const getAllRooms = async () => {
    const sql = `
    SELECT r.*, rt.type_name, rt.base_price
    FROM rooms r
    LEFT JOIN room_types rt ON r.room_type_id = rt.room_type_id
    ORDER BY r.room_id DESC
  `;
    const [rows] = await db.promise().query(sql);
    return rows;
};

const getRoomById = async (room_id) => {
    const sql = `
    SELECT r.*, rt.type_name, rt.base_price
    FROM rooms r
    LEFT JOIN room_types rt ON r.room_type_id = rt.room_type_id
    WHERE r.room_id = ?
  `;
    const [rows] = await db.promise().query(sql, [room_id]);
    return rows[0];
};

const createRoom = async (data) => {
    const { room_type_id, room_number, floor, monthly_price, status, notes } = data;
    const sql = `
    INSERT INTO rooms (room_type_id, room_number, floor, monthly_price, status, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
    const [result] = await db.promise().query(sql, [
        room_type_id || null,
        room_number,
        floor || null,
        monthly_price,
        status || 'available',
        notes || null,
    ]);
    return result;
};

const updateRoom = async (data) => {
    const { room_id, room_type_id, room_number, floor, monthly_price, status, notes } = data;
    const sql = `
    UPDATE rooms
    SET room_type_id = ?, room_number = ?, floor = ?, monthly_price = ?, status = ?, notes = ?
    WHERE room_id = ?
  `;
    const [result] = await db.promise().query(sql, [
        room_type_id || null,
        room_number,
        floor || null,
        monthly_price,
        status || 'available',
        notes || null,
        room_id,
    ]);
    return result;
};

const deleteRoom = async (room_id) => {
    const sql = 'DELETE FROM rooms WHERE room_id = ?';
    const [result] = await db.promise().query(sql, [room_id]);
    return result;
};

module.exports = {
    getAllRooms,
    getRoomById,
    createRoom,
    updateRoom,
    deleteRoom,
};