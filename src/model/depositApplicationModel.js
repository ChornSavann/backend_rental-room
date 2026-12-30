const db = require('../config/db');
const pool = db.promise();
const PaymentModel = require('./paymentModel');

function toDecimal(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? Number(n.toFixed(2)) : fallback;
}

async function acquireConn() {
    if (typeof pool.getConnection === 'function') {
        const conn = await pool.getConnection();
        return {
            conn,
            isPoolConn: true,
            hasTx: typeof conn.beginTransaction === 'function',
        };
    }
    return {
        conn: pool,
        isPoolConn: false,
        hasTx: typeof pool.beginTransaction === 'function',
    };
}

const DepositApplicationModel = {
    async list({ deposit_id, contract_id, invoice_id } = {}) {
        let sql = `
      SELECT da.*,
             d.deposit_amount,
             d.applied_amount AS deposit_applied_amount,
             d.status AS deposit_status,
             i.invoice_no,
             i.billing_month,
             i.total_amount AS invoice_total,
             i.paid_amount AS invoice_paid,
             c.room_id,
             r.room_number
      FROM deposit_applications da
      LEFT JOIN deposits d ON d.deposit_id = da.deposit_id
      LEFT JOIN invoices i ON i.invoice_id = da.invoice_id
      LEFT JOIN contracts c ON c.contract_id = da.contract_id
      LEFT JOIN rooms r ON r.room_id = c.room_id
      WHERE 1=1
    `;
        const params = [];

        if (deposit_id) {
            sql += ' AND da.deposit_id = ?';
            params.push(Number(deposit_id));
        }
        if (contract_id) {
            sql += ' AND da.contract_id = ?';
            params.push(Number(contract_id));
        }
        if (invoice_id) {
            sql += ' AND da.invoice_id = ?';
            params.push(Number(invoice_id));
        }

        sql += ' ORDER BY da.applied_at DESC, da.application_id DESC';
        const [rows] = await pool.query(sql, params);
        return rows;
    },

    async getById(id) {
        const [rows] = await pool.query(
            'SELECT * FROM deposit_applications WHERE application_id = ?',
            [Number(id)]
        );
        return rows[0] || null;
    },

    async create(payload) {
        const { conn, isPoolConn, hasTx } = await acquireConn();
        try {
            if (hasTx) await conn.beginTransaction();

            const depositId = Number(payload.deposit_id);
            const invoiceId = Number(payload.invoice_id);
            const amount = toDecimal(payload.amount, 0);

            if (!depositId || !invoiceId || amount <= 0) {
                const err = new Error('deposit_id, invoice_id, and positive amount are required');
                err.statusCode = 400;
                throw err;
            }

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

            const remainingDeposit = Math.max(
                0,
                Number(deposit.deposit_amount || 0) -
                Number(deposit.applied_amount || 0) -
                Number(deposit.utility_arrears || 0) -
                Number(deposit.damage_fee || 0) -
                Number(deposit.other_deductions || 0) -
                Number(deposit.refund_amount || 0)
            );

            if (amount > remainingDeposit + 0.0001) {
                const err = new Error('Deposit offset exceeds remaining deposit balance');
                err.statusCode = 400;
                throw err;
            }

            const invoiceRemaining = Math.max(
                0,
                Number(invoice.total_amount || 0) - Number(invoice.paid_amount || 0)
            );
            if (amount > invoiceRemaining + 0.0001) {
                const err = new Error('Deposit offset exceeds invoice remaining balance');
                err.statusCode = 400;
                throw err;
            }

            const contractId = Number(
                payload.contract_id || deposit.contract_id || invoice.contract_id
            );

            const [result] = await conn.query(
                `INSERT INTO deposit_applications (
          deposit_id, contract_id, invoice_id, amount,
          currency, fx_rate_snapshot, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    depositId,
                    contractId,
                    invoiceId,
                    amount,
                    payload.currency || deposit.currency || 'USD',
                    toDecimal(payload.fx_rate_snapshot || deposit.fx_rate_snapshot || 4000, 4000),
                    payload.notes ? String(payload.notes).trim() : null,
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
                [amount, amount, depositId]
            );

            await PaymentModel.syncInvoicePaidAmount(invoiceId, conn);

            if (hasTx) await conn.commit();

            const [createdRows] = await pool.query(
                'SELECT * FROM deposit_applications WHERE application_id = ?',
                [result.insertId]
            );
            return createdRows[0] || null;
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

    async remove(id) {
        const { conn, isPoolConn, hasTx } = await acquireConn();
        try {
            if (hasTx) await conn.beginTransaction();

            const [rows] = await conn.query(
                `SELECT * FROM deposit_applications WHERE application_id = ?${hasTx ? ' FOR UPDATE' : ''}`,
                [Number(id)]
            );
            const current = rows[0];
            if (!current) {
                if (hasTx) await conn.rollback();
                return false;
            }

            await conn.query(
                'DELETE FROM deposit_applications WHERE application_id = ?',
                [Number(id)]
            );

            const appAmount = toDecimal(current.amount, 0);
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
                [appAmount, appAmount, current.deposit_id]
            );

            await PaymentModel.syncInvoicePaidAmount(current.invoice_id, conn);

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

module.exports = DepositApplicationModel;