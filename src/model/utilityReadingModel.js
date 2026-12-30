const db = require('../config/db');
const pool = db.promise();

function toInt(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function toDecimal(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? Number(n.toFixed(2)) : fallback;
}

const UtilityReadingModel = {
    async getAllReadings({ room_id, billing_month } = {}) {
        let sql = `
      SELECT ur.reading_id,
             ur.room_id,
             ur.price_id,
             DATE_FORMAT(ur.billing_month, '%Y-%m-%d') AS billing_month,
             ur.electric_old,
             ur.electric_new,
             ur.electric_used,
             ur.electric_price,
             ur.water_old,
             ur.water_new,
             ur.water_used,
             ur.water_price,
             ur.recorded_by,
             ur.notes,
             ur.recorded_at,
             r.room_number,
             u.full_name AS recorded_by_name
      FROM utility_readings ur
      LEFT JOIN rooms r ON r.room_id = ur.room_id
      LEFT JOIN users u ON u.id = ur.recorded_by
      WHERE 1=1
    `;
        const params = [];

        if (room_id) {
            sql += ' AND ur.room_id = ?';
            params.push(Number(room_id));
        }
        if (billing_month) {
            sql += ' AND DATE_FORMAT(ur.billing_month, "%Y-%m") = ?';
            params.push(String(billing_month).slice(0, 7));
        }

        sql += ' ORDER BY ur.billing_month DESC, ur.reading_id DESC';
        const [rows] = await pool.query(sql, params);
        return rows;
    },

    async getReadingById(id) {
        const [rows] = await pool.query(
            `SELECT ur.*,
              r.room_number,
              u.full_name AS recorded_by_name
       FROM utility_readings ur
       LEFT JOIN rooms r ON r.room_id = ur.room_id
       LEFT JOIN users u ON u.id = ur.recorded_by
       WHERE ur.reading_id = ?`,
            [id]
        );
        return rows[0] || null;
    },

    // ទាញកំណត់ត្រាចុងក្រោយរបស់បន្ទប់ (ងាយស្រួលយក electric_new / water_new មកធ្វើជា old នៅខែថ្មី)
    async getLatestByRoom(roomId) {
        const [rows] = await pool.query(
            `SELECT * FROM utility_readings
       WHERE room_id = ?
       ORDER BY billing_month DESC, reading_id DESC
       LIMIT 1`,
            [roomId]
        );
        return rows[0] || null;
    },

    async getActiveUtilityPrice() {
        const [rows] = await pool.query(
            `SELECT * FROM utility_prices
       ORDER BY is_active DESC, effective_date DESC, price_id DESC
       LIMIT 1`
        );
        return rows[0] || null;
    },

    async createReading(payload) {
        const [result] = await pool.query(
            `INSERT INTO utility_readings (
        room_id, price_id, billing_month,
        electric_old, electric_new, electric_price,
        water_old, water_new, water_price,
        recorded_by, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                Number(payload.room_id),
                payload.price_id ? Number(payload.price_id) : null,
                payload.billing_month,
                toInt(payload.electric_old, 0),
                toInt(payload.electric_new, 0),
                toDecimal(payload.electric_price, 0),
                toInt(payload.water_old, 0),
                toInt(payload.water_new, 0),
                toDecimal(payload.water_price, 0),
                payload.recorded_by ? Number(payload.recorded_by) : null,
                payload.notes ? String(payload.notes).trim() : null,
            ]
        );

        return this.getReadingById(result.insertId);
    },

    async updateReading(id, current, payload) {
        await pool.query(
            `UPDATE utility_readings
       SET room_id = ?,
           price_id = ?,
           billing_month = ?,
           electric_old = ?,
           electric_new = ?,
           electric_price = ?,
           water_old = ?,
           water_new = ?,
           water_price = ?,
           recorded_by = ?,
           notes = ?
       WHERE reading_id = ?`,
            [
                payload.room_id !== undefined ? Number(payload.room_id) : current.room_id,
                payload.price_id !== undefined
                    ? payload.price_id ? Number(payload.price_id) : null
                    : current.price_id,
                payload.billing_month ?? current.billing_month,
                payload.electric_old !== undefined ? toInt(payload.electric_old) : current.electric_old,
                payload.electric_new !== undefined ? toInt(payload.electric_new) : current.electric_new,
                payload.electric_price !== undefined ? toDecimal(payload.electric_price) : current.electric_price,
                payload.water_old !== undefined ? toInt(payload.water_old) : current.water_old,
                payload.water_new !== undefined ? toInt(payload.water_new) : current.water_new,
                payload.water_price !== undefined ? toDecimal(payload.water_price) : current.water_price,
                payload.recorded_by !== undefined
                    ? payload.recorded_by ? Number(payload.recorded_by) : null
                    : current.recorded_by,
                payload.notes !== undefined
                    ? payload.notes === null ? null : String(payload.notes).trim()
                    : current.notes,
                id,
            ]
        );

        return this.getReadingById(id);
    },

    async deleteReading(id) {
        const [result] = await pool.query(
            'DELETE FROM utility_readings WHERE reading_id = ?',
            [id]
        );
        return result.affectedRows > 0;
    },
};

module.exports = UtilityReadingModel;