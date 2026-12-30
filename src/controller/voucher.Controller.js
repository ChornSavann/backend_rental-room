const VoucherModel = require('../model/voucherModel');

const ALLOWED_STATUSES = ['issued', 'void'];

function parseId(rawId) {
    const id = Number(rawId);
    return Number.isInteger(id) && id > 0 ? id : null;
}

async function getVouchers(req, res) {
    try {
        const { status, room_id, tenant_id, invoice_id } = req.query;
        const rows = await VoucherModel.getAllVouchers({
            status,
            room_id,
            tenant_id,
            invoice_id,
        });
        return res.status(200).json({ message: 'List of vouchers', data: rows });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getVoucherById(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid voucher_id' });

        const row = await VoucherModel.getVoucherById(id);
        if (!row) return res.status(404).json({ message: 'Voucher not found' });

        return res.status(200).json({ message: 'Voucher details', data: row });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function createVoucher(req, res) {
    try {
        const body = req.body || {};
        const { room_id, tenant_id, issue_date } = body;

        if (!room_id || !tenant_id || !issue_date) {
            return res.status(400).json({
                message: 'room_id, tenant_id, and issue_date are required',
            });
        }

        const status = body.status || 'issued';
        if (!ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ message: 'Invalid status (use issued or void)' });
        }

        const voucher_no = body.voucher_no
            ? String(body.voucher_no).trim()
            : await VoucherModel.generateVoucherNo();

        const created = await VoucherModel.createVoucher({
            ...body,
            voucher_no,
            issued_by: body.issued_by || req.user?.id || null,
            status,
        });

        return res.status(201).json({
            message: 'Voucher created successfully',
            data: created,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'voucher_no already exists' });
        }
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                message: 'Invalid foreign key (invoice_id, payment_id, room_id, tenant_id, or issued_by)',
            });
        }
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function updateVoucher(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid voucher_id' });

        const current = await VoucherModel.getVoucherById(id);
        if (!current) return res.status(404).json({ message: 'Voucher not found' });

        const body = req.body || {};

        if (body.status !== undefined && !ALLOWED_STATUSES.includes(body.status)) {
            return res.status(400).json({ message: 'Invalid status (use issued or void)' });
        }

        const updated = await VoucherModel.updateVoucher(id, current, body);
        return res.status(200).json({
            message: 'Voucher updated successfully',
            data: updated,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'voucher_no already exists' });
        }
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                message: 'Invalid foreign key (invoice_id, payment_id, room_id, tenant_id, or issued_by)',
            });
        }
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function deleteVoucher(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid voucher_id' });

        const deleted = await VoucherModel.deleteVoucher(id);
        if (!deleted) return res.status(404).json({ message: 'Voucher not found' });

        return res.status(200).json({
            message: 'Voucher deleted successfully',
            voucher_id: id,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

module.exports = {
    getVouchers,
    getVoucherById,
    createVoucher,
    updateVoucher,
    deleteVoucher,
};