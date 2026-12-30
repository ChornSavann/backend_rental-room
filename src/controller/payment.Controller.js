const PaymentModel = require('../model/paymentModel');

const ALLOWED_METHODS = ['cash', 'khqr', 'bakong_khqr', 'bank_transfer', 'deposit_offset'];
const ALLOWED_STATUSES = ['completed', 'cancelled'];

function parseId(rawId) {
    const id = Number(rawId);
    return Number.isInteger(id) && id > 0 ? id : null;
}

async function getPayments(req, res) {
    try {
        const { invoice_id, status, payment_method, include_offset } = req.query;
        const rows = await PaymentModel.getAllPayments({
            invoice_id,
            status,
            payment_method,
            include_offset: include_offset === 'false' ? false : undefined,
        });
        return res.status(200).json({ message: 'List of payments', data: rows });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getPaymentById(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid payment_id' });

        const row = await PaymentModel.getPaymentById(id);
        if (!row) return res.status(404).json({ message: 'Payment not found' });

        return res.status(200).json({ message: 'Payment details', data: row });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function createPayment(req, res) {
    try {
        const body = req.body || {};
        const invoiceId = parseId(body.invoice_id);
        const amount = Number(body.amount ?? 0);
        const hasOffset =
            Boolean(body.deposit_offset?.enabled) &&
            Number(body.deposit_offset?.amount) > 0;

        if (
            !invoiceId ||
            !Number.isFinite(amount) ||
            amount < 0 ||
            (amount === 0 && !hasOffset)
        ) {
            return res.status(400).json({
                message: 'invoice_id and amount (> 0) or valid deposit_offset are required',
            });
        }

        const invoice = await PaymentModel.getInvoiceById(invoiceId);
        if (!invoice) {
            return res.status(400).json({ message: 'Invalid invoice_id (invoice does not exist)' });
        }

        const payment_method = body.payment_method || (hasOffset && amount === 0 ? 'deposit_offset' : 'cash');
        if (!ALLOWED_METHODS.includes(payment_method)) {
            return res.status(400).json({ message: 'Invalid payment_method' });
        }

        const status = body.status || 'completed';
        if (!ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const receipt_no = body.receipt_no
            ? String(body.receipt_no).trim()
            : await PaymentModel.generateReceiptNo();

        const userId = body.user_id ?? req.user?.user_id ?? req.user?.id ?? null;

        const created = await PaymentModel.createPayment({
            ...body,
            invoice_id: invoiceId,
            amount,
            receipt_no,
            user_id: userId,
            payment_method,
            status,
        });

        return res.status(201).json({
            message: 'Payment recorded successfully',
            data: created,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.statusCode) {
            return res.status(err.statusCode).json({ message: err.message });
        }
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'receipt_no already exists' });
        }
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ message: 'Invalid invoice_id or user_id' });
        }
        if (err.code === 'ER_BAD_FIELD_ERROR' || err.code === 'ER_NO_SUCH_TABLE') {
            return res.status(500).json({ message: err.sqlMessage || 'Database schema mismatch' });
        }
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function updatePayment(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid payment_id' });

        const current = await PaymentModel.getPaymentById(id);
        if (!current) return res.status(404).json({ message: 'Payment not found' });

        const body = req.body || {};

        if (body.amount !== undefined && (Number(body.amount) <= 0 || !Number.isFinite(Number(body.amount)))) {
            return res.status(400).json({ message: 'amount must be greater than 0' });
        }
        if (body.payment_method !== undefined && !ALLOWED_METHODS.includes(body.payment_method)) {
            return res.status(400).json({ message: 'Invalid payment_method' });
        }
        if (body.status !== undefined && !ALLOWED_STATUSES.includes(body.status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const updated = await PaymentModel.updatePayment(id, current, body);
        return res.status(200).json({
            message: 'Payment updated successfully',
            data: updated,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.statusCode) {
            return res.status(err.statusCode).json({ message: err.message });
        }
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'receipt_no already exists' });
        }
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ message: 'Invalid invoice_id or user_id' });
        }
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function deletePayment(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid payment_id' });

        const deleted = await PaymentModel.deletePayment(id);
        if (!deleted) return res.status(404).json({ message: 'Payment not found' });

        return res.status(200).json({
            message: 'Payment deleted successfully',
            payment_id: id,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

module.exports = {
    getPayments,
    getPaymentById,
    createPayment,
    updatePayment,
    deletePayment,
};