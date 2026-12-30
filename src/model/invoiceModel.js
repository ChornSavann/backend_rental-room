const db = require('../config/db');
const pool = db.promise();

function toDecimal(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? Number(n.toFixed(2)) : fallback;
}

function calcTotal(data) {
    const sum =
        toDecimal(data.room_fee) +
        toDecimal(data.electric_fee) +
        toDecimal(data.water_fee) +
        toDecimal(data.trash_fee) +
        toDecimal(data.wifi_fee) +
        toDecimal(data.other_fee) -
        toDecimal(data.discount);
    return Number(Math.max(0, sum).toFixed(2));
}

function computeStatus(totalAmount, paidAmount, dueDate, requestedStatus) {
    if (paidAmount >= totalAmount && totalAmount > 0) return 'paid';
    if (paidAmount > 0 && paidAmount < totalAmount) return 'partial';
    if (requestedStatus && ['unpaid', 'partial', 'paid', 'overdue'].includes(requestedStatus)) {
        return requestedStatus;
    }
    if (dueDate && new Date(dueDate) < new Date(new Date().toISOString().slice(0, 10))) {
        return 'overdue';
    }
    return 'unpaid';
}

const InvoiceModel = {
    async getAllInvoices({ status, billing_month, contract_id } = {}) {
        let sql = `
      SELECT i.*,
             c.room_id,
             c.tenant_id,
             r.room_number,
             t.name_kh AS tenant_name_kh,
             t.name_en AS tenant_name_en,
             t.full_name AS tenant_full_name,
             t.phone AS tenant_phone
      FROM invoices i
      LEFT JOIN contracts c ON c.contract_id = i.contract_id
      LEFT JOIN rooms r ON r.room_id = c.room_id
      LEFT JOIN tenants t ON t.id = c.tenant_id
      WHERE 1=1
    `;
        const params = [];

        if (status) {
            sql += ' AND i.status = ?';
            params.push(status);
        }
        if (billing_month) {
            sql += ' AND i.billing_month = ?';
            params.push(billing_month);
        }
        if (contract_id) {
            sql += ' AND i.contract_id = ?';
            params.push(Number(contract_id));
        }

        sql += ' ORDER BY i.billing_month DESC, i.invoice_id DESC';
        const [rows] = await pool.query(sql, params);
        return rows;
    },

    async getInvoiceById(id) {
        const [rows] = await pool.query(
            `SELECT i.*,
              c.room_id,
              c.tenant_id,
              r.room_number,
              t.name_kh AS tenant_name_kh,
              t.name_en AS tenant_name_en,
              t.full_name AS tenant_full_name,
              t.phone AS tenant_phone,
              ur.electric_old, ur.electric_new, ur.electric_used, ur.electric_price,
              ur.water_old, ur.water_new, ur.water_used, ur.water_price
       FROM invoices i
       LEFT JOIN contracts c ON c.contract_id = i.contract_id
       LEFT JOIN rooms r ON r.room_id = c.room_id
       LEFT JOIN tenants t ON t.id = c.tenant_id
       LEFT JOIN utility_readings ur ON ur.reading_id = i.reading_id
       WHERE i.invoice_id = ?`,
            [id]
        );
        return rows[0] || null;
    },

    async getContractById(contractId) {
        const [rows] = await pool.query(
            'SELECT * FROM contracts WHERE contract_id = ?',
            [contractId]
        );
        return rows[0] || null;
    },

    async getReadingWithPrices(readingId) {
        const [rows] = await pool.query(
            `SELECT ur.*,
              up.trash_fee AS default_trash_fee,
              up.wifi_fee AS default_wifi_fee
       FROM utility_readings ur
       LEFT JOIN utility_prices up ON up.price_id = ur.price_id
       WHERE ur.reading_id = ?`,
            [readingId]
        );
        return rows[0] || null;
    },

    async generateInvoiceNo(billingMonth) {
        const ym = String(billingMonth || new Date().toISOString().slice(0, 7))
            .slice(0, 7)
            .replace('-', '');
        const prefix = `INV-${ym}-`;
        const [rows] = await pool.query(
            `SELECT invoice_no FROM invoices
       WHERE invoice_no LIKE ?
       ORDER BY invoice_id DESC
       LIMIT 1`,
            [`${prefix}%`]
        );
        let nextSeq = 1;
        if (rows[0]?.invoice_no) {
            const parts = rows[0].invoice_no.split('-');
            const lastNum = Number(parts[parts.length - 1]);
            if (Number.isFinite(lastNum)) nextSeq = lastNum + 1;
        }
        return `${prefix}${String(nextSeq).padStart(4, '0')}`;
    },

    async createInvoice(payload) {
        const room_fee = toDecimal(payload.room_fee, 0);
        const electric_fee = toDecimal(payload.electric_fee, 0);
        const water_fee = toDecimal(payload.water_fee, 0);
        const trash_fee = toDecimal(payload.trash_fee, 0);
        const wifi_fee = toDecimal(payload.wifi_fee, 0);
        const other_fee = toDecimal(payload.other_fee, 0);
        const discount = toDecimal(payload.discount, 0);
        const paid_amount = toDecimal(payload.paid_amount, 0);
        const total_amount =
            payload.total_amount !== undefined
                ? toDecimal(payload.total_amount)
                : calcTotal({
                    room_fee,
                    electric_fee,
                    water_fee,
                    trash_fee,
                    wifi_fee,
                    other_fee,
                    discount,
                });
        const status = computeStatus(total_amount, paid_amount, payload.due_date, payload.status);

        const [result] = await pool.query(
            `INSERT INTO invoices (
        invoice_no, contract_id, reading_id, billing_month,
        room_fee, electric_fee, water_fee, trash_fee, wifi_fee, other_fee, discount,
        total_amount, paid_amount, due_date, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                payload.invoice_no,
                Number(payload.contract_id),
                payload.reading_id ? Number(payload.reading_id) : null,
                payload.billing_month,
                room_fee,
                electric_fee,
                water_fee,
                trash_fee,
                wifi_fee,
                other_fee,
                discount,
                total_amount,
                paid_amount,
                payload.due_date || null,
                status,
            ]
        );

        return this.getInvoiceById(result.insertId);
    },

    async updateInvoice(id, current, payload) {
        const merged = {
            invoice_no: payload.invoice_no ?? current.invoice_no,
            contract_id: payload.contract_id !== undefined ? Number(payload.contract_id) : current.contract_id,
            reading_id:
                payload.reading_id !== undefined
                    ? payload.reading_id ? Number(payload.reading_id) : null
                    : current.reading_id,
            billing_month: payload.billing_month ?? current.billing_month,
            room_fee: payload.room_fee !== undefined ? toDecimal(payload.room_fee) : toDecimal(current.room_fee),
            electric_fee: payload.electric_fee !== undefined ? toDecimal(payload.electric_fee) : toDecimal(current.electric_fee),
            water_fee: payload.water_fee !== undefined ? toDecimal(payload.water_fee) : toDecimal(current.water_fee),
            trash_fee: payload.trash_fee !== undefined ? toDecimal(payload.trash_fee) : toDecimal(current.trash_fee),
            wifi_fee: payload.wifi_fee !== undefined ? toDecimal(payload.wifi_fee) : toDecimal(current.wifi_fee),
            other_fee: payload.other_fee !== undefined ? toDecimal(payload.other_fee) : toDecimal(current.other_fee),
            discount: payload.discount !== undefined ? toDecimal(payload.discount) : toDecimal(current.discount),
            paid_amount: payload.paid_amount !== undefined ? toDecimal(payload.paid_amount) : toDecimal(current.paid_amount),
            due_date: payload.due_date !== undefined ? payload.due_date : current.due_date,
        };

        const total_amount =
            payload.total_amount !== undefined ? toDecimal(payload.total_amount) : calcTotal(merged);
        const status = computeStatus(total_amount, merged.paid_amount, merged.due_date, payload.status);

        await pool.query(
            `UPDATE invoices
       SET invoice_no = ?, contract_id = ?, reading_id = ?, billing_month = ?,
           room_fee = ?, electric_fee = ?, water_fee = ?, trash_fee = ?, wifi_fee = ?,
           other_fee = ?, discount = ?, total_amount = ?, paid_amount = ?,
           due_date = ?, status = ?
       WHERE invoice_id = ?`,
            [
                merged.invoice_no,
                merged.contract_id,
                merged.reading_id,
                merged.billing_month,
                merged.room_fee,
                merged.electric_fee,
                merged.water_fee,
                merged.trash_fee,
                merged.wifi_fee,
                merged.other_fee,
                merged.discount,
                total_amount,
                merged.paid_amount,
                merged.due_date || null,
                status,
                id,
            ]
        );

        return this.getInvoiceById(id);
    },

    async deleteInvoice(id) {
        const [result] = await pool.query('DELETE FROM invoices WHERE invoice_id = ?', [id]);
        return result.affectedRows > 0;
    },
};

module.exports = InvoiceModel;