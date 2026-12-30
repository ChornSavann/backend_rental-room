const db = require('../config/db');
const pool = db.promise();

const TenantRoomDetailModel = {
    async getAll({
        room_id,
        tenant_id,
        contract_id,
        billing_month,
        payment_status,
        room_status,
        search,
    } = {}) {
        let sql = 'SELECT * FROM v_tenant_room_details WHERE 1=1';
        const params = [];

        if (room_id) {
            sql += ' AND room_id = ?';
            params.push(Number(room_id));
        }
        if (tenant_id) {
            sql += ' AND tenant_id = ?';
            params.push(Number(tenant_id));
        }
        if (contract_id) {
            sql += ' AND contract_id = ?';
            params.push(Number(contract_id));
        }
        if (billing_month) {
            sql += ' AND billing_month = ?';
            params.push(billing_month);
        }
        if (payment_status) {
            sql += ' AND payment_status = ?';
            params.push(payment_status);
        }
        if (room_status) {
            sql += ' AND room_status = ?';
            params.push(room_status);
        }
        if (search && String(search).trim() !== '') {
            const kw = `%${String(search).trim()}%`;
            sql += ` AND (
        room_number LIKE ? OR
        name_kh LIKE ? OR
        name_en LIKE ? OR
        phone LIKE ? OR
        invoice_no LIKE ?
      )`;
            params.push(kw, kw, kw, kw, kw);
        }

        sql += ' ORDER BY billing_month DESC, room_number ASC, invoice_id DESC';
        const [rows] = await pool.query(sql, params);
        return rows;
    },

    async getByRoomId(roomId) {
        const [rows] = await pool.query(
            `SELECT * FROM v_tenant_room_details
       WHERE room_id = ?
       ORDER BY billing_month DESC, invoice_id DESC`,
            [roomId]
        );
        return rows;
    },

    async getByTenantId(tenantId) {
        const [rows] = await pool.query(
            `SELECT * FROM v_tenant_room_details
       WHERE tenant_id = ?
       ORDER BY billing_month DESC, invoice_id DESC`,
            [tenantId]
        );
        return rows;
    },

    async getByInvoiceId(invoiceId) {
        const [rows] = await pool.query(
            'SELECT * FROM v_tenant_room_details WHERE invoice_id = ? LIMIT 1',
            [invoiceId]
        );
        return rows[0] || null;
    },
};

module.exports = TenantRoomDetailModel;