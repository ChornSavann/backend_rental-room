const db = require('../config/db');
const pool = db.promise();

function toDecimal(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? Number(n.toFixed(2)) : fallback;
}

function computeInvoiceStatus(totalAmount, paidAmount, dueDate) {
    if (paidAmount >= totalAmount && totalAmount > 0) return 'paid';
    if (paidAmount > 0 && paidAmount < totalAmount) return 'partial';
    if (dueDate) {
        const dueStr = dueDate instanceof Date ? dueDate.toISOString().slice(0, 10) : String(dueDate).slice(0, 10);
        const todayStr = new Date().toISOString().slice(0, 10);
        if (dueStr < todayStr) return 'overdue';
    }
    return 'unpaid';
}

async function acquireConn() {
    if (typeof pool.getConnection === 'function') {
        const conn = await pool.getConnection();
        return { conn, isPoolConn: true, hasTx: typeof conn.beginTransaction === 'function' };
    }
    return { conn: pool, isPoolConn: false, hasTx: typeof pool.beginTransaction === 'function' };
}

const PaymentModel = {
    async getAllPayments({ invoice_id, status, payment_method, include_offset } = {}) {
        let sql = `
      SELECT p.*,
             i.invoice_no,
             i.billing_month,
             i.total_amount AS invoice_total,
             i.paid_amount AS invoice_paid,
             i.status AS invoice_status,
             c.room_id,
             r.room_number,
             t.name_kh AS tenant_name_kh,
             t.name_en AS tenant_name_en,
             t.full_name AS tenant_full_name,
             u.username AS recorded_by_username
      FROM payments p
      LEFT JOIN invoices i ON i.invoice_id = p.invoice_id
      LEFT JOIN contracts c ON c.contract_id = i.contract_id
      LEFT JOIN rooms r ON r.room_id = c.room_id
      LEFT JOIN tenants t ON t.id = c.tenant_id
      LEFT JOIN users u ON u.id = p.user_id
      WHERE 1=1
    `;
        const params = [];

        if (invoice_id) {
            sql += ' AND p.invoice_id = ?';
            params.push(Number(invoice_id));
        }
        if (status) {
            sql += ' AND p.status = ?';
            params.push(status);
        }
        if (payment_method) {
            sql += ' AND p.payment_method = ?';
            params.push(payment_method);
        }
        if (include_offset === false) {
            sql += ' AND COALESCE(p.is_deposit_offset, 0) = 0';
        }

        sql += ' ORDER BY p.payment_date DESC, p.payment_id DESC';
        const [rows] = await pool.query(sql, params);
        return rows;
    },

    async getPaymentById(id, conn = pool) {
        const [rows] = await conn.query(
            `SELECT p.*,
              i.invoice_no,
              i.billing_month,
              i.total_amount AS invoice_total,
              i.paid_amount AS invoice_paid,
              i.status AS invoice_status,
              c.room_id,
              r.room_number,
              t.name_kh AS tenant_name_kh,
              t.name_en AS tenant_name_en,
              t.full_name AS tenant_full_name,
              u.username AS recorded_by_username
       FROM payments p
       LEFT JOIN invoices i ON i.invoice_id = p.invoice_id
       LEFT JOIN contracts c ON c.contract_id = i.contract_id
       LEFT JOIN rooms r ON r.room_id = c.room_id
       LEFT JOIN tenants t ON t.id = c.tenant_id
       LEFT JOIN users u ON u.id = p.user_id
       WHERE p.payment_id = ?`,
            [id]
        );
        return rows[0] || null;
    },

    async getInvoiceById(invoiceId, conn = pool) {
        const [rows] = await conn.query(
            'SELECT * FROM invoices WHERE invoice_id = ?',
            [invoiceId]
        );
        return rows[0] || null;
    },

    async generateReceiptNo() {
        const ym = new Date().toISOString().slice(0, 7).replace('-', '');
        const prefix = `REC-${ym}-`;
        const [rows] = await pool.query(
            `SELECT receipt_no FROM payments
       WHERE receipt_no LIKE ?
       ORDER BY payment_id DESC
       LIMIT 1`,
            [`${prefix}%`]
        );
        let nextSeq = 1;
        if (rows[0]?.receipt_no) {
            const parts = rows[0].receipt_no.split('-');
            const lastNum = Number(parts[parts.length - 1]);
            if (Number.isFinite(lastNum)) nextSeq = lastNum + 1;
        }
        return `${prefix}${String(nextSeq).padStart(4, '0')}`;
    },

    async syncInvoicePaidAmount(invoiceId, conn = pool) {
        const [invRows] = await conn.query(
            'SELECT * FROM invoices WHERE invoice_id = ?',
            [invoiceId]
        );
        const invoice = invRows[0];
        if (!invoice) return null;

        const [payRows] = await conn.query(
            `SELECT COALESCE(SUM(amount), 0) AS cash_paid
       FROM payments
       WHERE invoice_id = ? AND status = 'completed'`,
            [invoiceId]
        );

        const [offsetRows] = await conn.query(
            `SELECT COALESCE(SUM(amount), 0) AS offset_paid
       FROM deposit_applications
       WHERE invoice_id = ?`,
            [invoiceId]
        );

        const paidAmount = toDecimal(
            Number(payRows[0]?.cash_paid || 0) + Number(offsetRows[0]?.offset_paid || 0),
            0
        );
        const totalAmount = toDecimal(invoice.total_amount, 0);
        const status = computeInvoiceStatus(totalAmount, paidAmount, invoice.due_date);

        await conn.query(
            'UPDATE invoices SET paid_amount = ?, status = ? WHERE invoice_id = ?',
            [paidAmount, status, invoiceId]
        );
        return { paid_amount: paidAmount, status };
    },

    async createPayment(payload) {
        const { conn, isPoolConn, hasTx } = await acquireConn();
        try {
            if (hasTx) await conn.beginTransaction();

            const invoiceId = Number(payload.invoice_id);
            const [invRows] = await conn.query(
                `SELECT * FROM invoices WHERE invoice_id = ?${hasTx ? ' FOR UPDATE' : ''}`,
                [invoiceId]
            );
            const invoice = invRows[0];
            if (!invoice) {
                const err = new Error('Invoice not found');
                err.statusCode = 404;
                throw err;
            }

            const cashAmount = toDecimal(payload.amount, 0);
            const offset = payload.deposit_offset || null;
            const offsetEnabled = Boolean(offset?.enabled) && toDecimal(offset?.amount, 0) > 0;
            const offsetAmount = offsetEnabled ? toDecimal(offset.amount, 0) : 0;

            let paymentId = null;

            if (cashAmount > 0 || !offsetEnabled) {
                const [result] = await conn.query(
                    `INSERT INTO payments (
            receipt_no, invoice_id, user_id, amount,
            payment_date, payment_method, is_deposit_offset, reference_no, status, note
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        payload.receipt_no || null,
                        invoiceId,
                        payload.user_id ? Number(payload.user_id) : null,
                        cashAmount,
                        payload.payment_date || new Date(),
                        payload.payment_method || 'cash',
                        payload.is_deposit_offset ? 1 : 0,
                        payload.reference_no || null,
                        payload.status || 'completed',
                        payload.note || null,
                    ]
                );
                paymentId = result.insertId;
            }

            if (offsetEnabled) {
                const depositId = Number(offset.deposit_id);
                const [depRows] = await conn.query(
                    `SELECT * FROM deposits WHERE deposit_id = ?${hasTx ? ' FOR UPDATE' : ''}`,
                    [depositId]
                );
                const deposit = depRows[0];
                if (!deposit) {
                    const err = new Error('Deposit not found');
                    err.statusCode = 404;
                    throw err;
                }

                const remainingDeposit = Math.max(
                    0,
                    Number(deposit.deposit_amount || 0)
                    - Number(deposit.applied_amount || 0)
                    - Number(deposit.utility_arrears || 0)
                    - Number(deposit.damage_fee || 0)
                    - Number(deposit.other_deductions || 0)
                    - Number(deposit.refund_amount || 0)
                );

                if (offsetAmount > remainingDeposit + 0.0001) {
                    const err = new Error('Deposit offset exceeds remaining deposit balance');
                    err.statusCode = 400;
                    throw err;
                }

                await conn.query(
                    `INSERT INTO deposit_applications (
            deposit_id, contract_id, invoice_id, amount,
            currency, fx_rate_snapshot, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [
                        depositId,
                        Number(offset.contract_id || deposit.contract_id || invoice.contract_id),
                        invoiceId,
                        offsetAmount,
                        offset.currency || deposit.currency || 'USD',
                        toDecimal(offset.fx_rate_snapshot || deposit.fx_rate_snapshot || 4000, 4000),
                        offset.notes || payload.note || null,
                    ]
                );

                await conn.query(
                    `UPDATE deposits
           SET applied_amount = ROUND(COALESCE(applied_amount, 0) + ?, 2),
               status = CASE
                 WHEN (
                   deposit_amount
                   - (COALESCE(applied_amount, 0) + ?)
                   - utility_arrears
                   - damage_fee
                   - other_deductions
                   - refund_amount
                 ) <= 0 THEN 'settled'
                 ELSE status
               END
           WHERE deposit_id = ?`,
                    [offsetAmount, offsetAmount, depositId]
                );
            }

            await this.syncInvoicePaidAmount(invoiceId, conn);

            if (hasTx) await conn.commit();
            return paymentId
                ? this.getPaymentById(paymentId)
                : { invoice_id: invoiceId, offset_amount: offsetAmount };
        } catch (err) {
            if (hasTx) {
                try { await conn.rollback(); } catch (_) { }
            }
            throw err;
        } finally {
            if (isPoolConn && typeof conn.release === 'function') {
                conn.release();
            }
        }
    },

    async updatePayment(id, current, payload) {
        const { conn, isPoolConn, hasTx } = await acquireConn();
        try {
            if (hasTx) await conn.beginTransaction();

            const invoiceId = payload.invoice_id !== undefined ? Number(payload.invoice_id) : current.invoice_id;
            const userId =
                payload.user_id !== undefined
                    ? (payload.user_id ? Number(payload.user_id) : null)
                    : current.user_id;

            await conn.query(
                `UPDATE payments
         SET receipt_no = ?, invoice_id = ?, user_id = ?, amount = ?,
             payment_date = ?, payment_method = ?, is_deposit_offset = ?,
             reference_no = ?, status = ?, note = ?
         WHERE payment_id = ?`,
                [
                    payload.receipt_no !== undefined ? (payload.receipt_no || null) : current.receipt_no,
                    invoiceId,
                    userId,
                    payload.amount !== undefined ? toDecimal(payload.amount) : toDecimal(current.amount),
                    payload.payment_date !== undefined ? payload.payment_date : current.payment_date,
                    payload.payment_method ?? current.payment_method,
                    payload.is_deposit_offset !== undefined ? (payload.is_deposit_offset ? 1 : 0) : (current.is_deposit_offset || 0),
                    payload.reference_no !== undefined ? (payload.reference_no || null) : current.reference_no,
                    payload.status ?? current.status,
                    payload.note !== undefined ? (payload.note || null) : current.note,
                    id,
                ]
            );

            await this.syncInvoicePaidAmount(current.invoice_id, conn);
            if (invoiceId !== current.invoice_id) {
                await this.syncInvoicePaidAmount(invoiceId, conn);
            }

            if (hasTx) await conn.commit();
            return this.getPaymentById(id);
        } catch (err) {
            if (hasTx) {
                try { await conn.rollback(); } catch (_) { }
            }
            throw err;
        } finally {
            if (isPoolConn && typeof conn.release === 'function') {
                conn.release();
            }
        }
    },

    async deletePayment(id) {
        const { conn, isPoolConn, hasTx } = await acquireConn();
        try {
            if (hasTx) await conn.beginTransaction();

            const current = await this.getPaymentById(id, conn);
            if (!current) {
                if (hasTx) await conn.rollback();
                return false;
            }

            const [result] = await conn.query('DELETE FROM payments WHERE payment_id = ?', [id]);
            if (result.affectedRows === 0) {
                if (hasTx) await conn.rollback();
                return false;
            }

            const [leftPays] = await conn.query(
                'SELECT COUNT(*) AS cnt FROM payments WHERE invoice_id = ?',
                [current.invoice_id]
            );
            if (Number(leftPays[0]?.cnt || 0) === 0) {
                const [apps] = await conn.query(
                    'SELECT application_id, deposit_id, amount FROM deposit_applications WHERE invoice_id = ?',
                    [current.invoice_id]
                );
                for (const app of apps) {
                    const appAmount = toDecimal(app.amount, 0);
                    await conn.query(
                        `UPDATE deposits
             SET applied_amount = GREATEST(0, ROUND(COALESCE(applied_amount, 0) - ?, 2)),
                 status = CASE
                   WHEN status = 'settled' AND (
                     deposit_amount
                     - GREATEST(0, COALESCE(applied_amount, 0) - ?)
                     - utility_arrears
                     - damage_fee
                     - other_deductions
                     - refund_amount
                   ) > 0 THEN 'held'
                   ELSE status
                 END
             WHERE deposit_id = ?`,
                        [appAmount, appAmount, app.deposit_id]
                    );
                }
                if (apps.length > 0) {
                    await conn.query('DELETE FROM deposit_applications WHERE invoice_id = ?', [current.invoice_id]);
                }
            }

            await this.syncInvoicePaidAmount(current.invoice_id, conn);

            if (hasTx) await conn.commit();
            return true;
        } catch (err) {
            if (hasTx) {
                try { await conn.rollback(); } catch (_) { }
            }
            throw err;
        } finally {
            if (isPoolConn && typeof conn.release === 'function') {
                conn.release();
            }
        }
    },
};

module.exports = PaymentModel;