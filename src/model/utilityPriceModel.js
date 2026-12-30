const db = require('../config/db');
const pool = db.promise();

function toDecimal(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? Number(n.toFixed(6)) : fallback;
}

function toInt(val, fallback = 4000) {
    const n = Math.round(Number(val));
    return Number.isFinite(n) && n > 0 ? n : fallback;
}

function normalizeActive(val, fallback = 1) {
    if (val === undefined || val === null) return fallback;
    if (typeof val === 'boolean') return val ? 1 : 0;
    return Number(val) ? 1 : 0;
}

const UtilityPriceModel = {
    async getAllUtilityPrices(activeFilter) {
        let sql = 'SELECT * FROM utility_prices';
        const params = [];

        if (activeFilter === '1' || activeFilter === 'true') {
            sql += ' WHERE is_active = 1';
        } else if (activeFilter === '0' || activeFilter === 'false') {
            sql += ' WHERE is_active = 0';
        }

        sql += ' ORDER BY effective_date DESC, price_id DESC';
        const [rows] = await pool.query(sql, params);
        return rows;
    },

    async getCurrentUtilityPrice() {
        const [rows] = await pool.query(
            `SELECT * FROM utility_prices
             ORDER BY is_active DESC, effective_date DESC, price_id DESC
             LIMIT 1`
        );
        return rows[0] || null;
    },

    async getUtilityPriceById(id) {
        const [rows] = await pool.query(
            'SELECT * FROM utility_prices WHERE price_id = ?',
            [id]
        );
        return rows[0] || null;
    },

    async createUtilityPrice(payload) {
        const activeVal = normalizeActive(payload.is_active, 1);

        try {
            await pool.beginTransaction();

            if (activeVal === 1) {
                await pool.query('UPDATE utility_prices SET is_active = 0 WHERE is_active = 1');
            }

            const [result] = await pool.query(
                `INSERT INTO utility_prices
                 (electric_price, water_price, exchange_rate, trash_fee, wifi_fee, effective_date, is_active, notes)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    toDecimal(payload.electric_price, 0),
                    toDecimal(payload.water_price, 0),
                    toInt(payload.exchange_rate, 4000),
                    toDecimal(payload.trash_fee, 0),
                    toDecimal(payload.wifi_fee, 0),
                    payload.effective_date,
                    activeVal,
                    payload.notes ? String(payload.notes).trim() : null,
                ]
            );

            const [rows] = await pool.query(
                'SELECT * FROM utility_prices WHERE price_id = ?',
                [result.insertId]
            );

            await pool.commit();
            return rows[0];
        } catch (err) {
            await pool.rollback();
            throw err;
        }
    },

    async updateUtilityPrice(id, current, payload) {
        const activeVal = normalizeActive(payload.is_active, current.is_active);
        const notesVal =
            payload.notes !== undefined
                ? payload.notes === null
                    ? null
                    : String(payload.notes).trim()
                : current.notes;

        try {
            await pool.beginTransaction();

            if (activeVal === 1) {
                await pool.query(
                    'UPDATE utility_prices SET is_active = 0 WHERE price_id <> ?',
                    [id]
                );
            }

            await pool.query(
                `UPDATE utility_prices
                 SET electric_price = ?, water_price = ?, exchange_rate = ?, trash_fee = ?, wifi_fee = ?,
                     effective_date = ?, is_active = ?, notes = ?
                 WHERE price_id = ?`,
                [
                    payload.electric_price !== undefined
                        ? toDecimal(payload.electric_price)
                        : current.electric_price,
                    payload.water_price !== undefined
                        ? toDecimal(payload.water_price)
                        : current.water_price,
                    payload.exchange_rate !== undefined
                        ? toInt(payload.exchange_rate, current.exchange_rate || 4000)
                        : (current.exchange_rate || 4000),
                    payload.trash_fee !== undefined
                        ? toDecimal(payload.trash_fee)
                        : current.trash_fee,
                    payload.wifi_fee !== undefined
                        ? toDecimal(payload.wifi_fee)
                        : current.wifi_fee,
                    payload.effective_date,
                    activeVal,
                    notesVal,
                    id,
                ]
            );

            const [rows] = await pool.query(
                'SELECT * FROM utility_prices WHERE price_id = ?',
                [id]
            );

            await pool.commit();
            return rows[0];
        } catch (err) {
            await pool.rollback();
            throw err;
        }
    },

    async activateUtilityPrice(id) {
        try {
            await pool.beginTransaction();
            await pool.query('UPDATE utility_prices SET is_active = 0');
            await pool.query('UPDATE utility_prices SET is_active = 1 WHERE price_id = ?', [id]);
            const [rows] = await pool.query(
                'SELECT * FROM utility_prices WHERE price_id = ?',
                [id]
            );
            await pool.commit();
            return rows[0] || null;
        } catch (err) {
            await pool.rollback();
            throw err;
        }
    },

    async deleteUtilityPrice(id) {
        const [result] = await pool.query(
            'DELETE FROM utility_prices WHERE price_id = ?',
            [id]
        );
        return result.affectedRows > 0;
    },
};

module.exports = UtilityPriceModel;