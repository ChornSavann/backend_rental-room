const db = require('../config/db');
const pool = db.promise();

function toDecimal(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? Number(n.toFixed(2)) : fallback;
}

const VoucherModel = {
    async getAllVouchers({ status, room_id, tenant_id, invoice_id } = {}) {
        let sql = `
      SELECT v.*,
             i.invoice_no,
             i.billing_month,
             p.receipt_no,
             p.payment_method,
             r.room_number,
             t.name_kh AS tenant_name_kh,
             t.name_en AS tenant_name_en,
             t.full_name AS tenant_full_name,
             u.username AS issued_by_username
      FROM vouchers v
      LEFT JOIN invoices i ON i.invoice_id = v.invoice_id
      LEFT JOIN payments p ON p.payment_id = v.payment_id
      LEFT JOIN rooms r ON r.room_id = v.room_id
      LEFT JOIN tenants t ON t.id = v.tenant_id
      LEFT JOIN users u ON u.id = v.issued_by
      WHERE 1=1
    `;
        const params = [];

        if (status) {
            sql += ' AND v.status = ?';
            params.push(status);
        }
        if (room_id) {
            sql += ' AND v.room_id = ?';
            params.push(Number(room_id));
        }
        if (tenant_id) {
            sql += ' AND v.tenant_id = ?';
            params.push(Number(tenant_id));
        }
        if (invoice_id) {
            sql += ' AND v.invoice_id = ?';
            params.push(Number(invoice_id));
        }

        sql += ' ORDER BY v.issue_date DESC, v.voucher_id DESC';
        const [rows] = await pool.query(sql, params);
        return rows;
    },

    async getVoucherById(id) {
        const [rows] = await pool.query(
            `SELECT v.*,
              i.invoice_no,
              i.billing_month,
              p.receipt_no,
              p.payment_method,
              r.room_number,
              t.name_kh AS tenant_name_kh,
              t.name_en AS tenant_name_en,
              t.full_name AS tenant_full_name,
              u.username AS issued_by_username
       FROM vouchers v
       LEFT JOIN invoices i ON i.invoice_id = v.invoice_id
       LEFT JOIN payments p ON p.payment_id = v.payment_id
       LEFT JOIN rooms r ON r.room_id = v.room_id
       LEFT JOIN tenants t ON t.id = v.tenant_id
       LEFT JOIN users u ON u.id = v.issued_by
       WHERE v.voucher_id = ?`,
            [id]
        );
        return rows[0] || null;
    },

    async generateVoucherNo() {
        const ym = new Date().toISOString().slice(0, 7).replace('-', '');
        const prefix = `VCH-${ym}-`;
        const [rows] = await pool.query(
            `SELECT voucher_no FROM vouchers
       WHERE voucher_no LIKE ?
       ORDER BY voucher_id DESC
       LIMIT 1`,
            [`${prefix}%`]
        );
        let nextSeq = 1;
        if (rows[0]?.voucher_no) {
            const parts = rows[0].voucher_no.split('-');
            const lastNum = Number(parts[parts.length - 1]);
            if (Number.isFinite(lastNum)) nextSeq = lastNum + 1;
        }
        return `${prefix}${String(nextSeq).padStart(4, '0')}`;
    },

    async createVoucher(payload) {
        const [result] = await pool.query(
            `INSERT INTO vouchers (
        voucher_no, invoice_id, payment_id, room_id, tenant_id,
        issue_date, amount, description, issued_by, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                payload.voucher_no,
                payload.invoice_id ? Number(payload.invoice_id) : null,
                payload.payment_id ? Number(payload.payment_id) : null,
                Number(payload.room_id),
                Number(payload.tenant_id),
                payload.issue_date,
                toDecimal(payload.amount, 0),
                payload.description || null,
                payload.issued_by ? Number(payload.issued_by) : null,
                payload.status || 'issued',
            ]
        );
        return this.getVoucherById(result.insertId);
    },

    async updateVoucher(id, current, payload) {
        await pool.query(
            `UPDATE vouchers
       SET voucher_no = ?, invoice_id = ?, payment_id = ?,
           room_id = ?, tenant_id = ?, issue_date = ?,
           amount = ?, description = ?, issued_by = ?, status = ?
       WHERE voucher_id = ?`,
            [
                payload.voucher_no !== undefined ? payload.voucher_no : current.voucher_no,
                payload.invoice_id !== undefined
                    ? (payload.invoice_id ? Number(payload.invoice_id) : null)
                    : current.invoice_id,
                payload.payment_id !== undefined
                    ? (payload.payment_id ? Number(payload.payment_id) : null)
                    : current.payment_id,
                payload.room_id !== undefined ? Number(payload.room_id) : current.room_id,
                payload.tenant_id !== undefined ? Number(payload.tenant_id) : current.tenant_id,
                payload.issue_date !== undefined ? payload.issue_date : current.issue_date,
                payload.amount !== undefined ? toDecimal(payload.amount, 0) : toDecimal(current.amount, 0),
                payload.description !== undefined ? (payload.description || null) : current.description,
                payload.issued_by !== undefined
                    ? (payload.issued_by ? Number(payload.issued_by) : null)
                    : current.issued_by,
                payload.status ?? current.status,
                id,
            ]
        );
        return this.getVoucherById(id);
    },

    async deleteVoucher(id) {
        const [result] = await pool.query('DELETE FROM vouchers WHERE voucher_id = ?', [id]);
        return result.affectedRows > 0;
    },
};

module.exports = VoucherModel;