const InvoiceModel = require('../model/invoiceModel');

function parseId(rawId) {
    const id = Number(rawId);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function isValidDate(str) {
    return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function formatDate(d) {
    if (!d) return null;
    return d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10);
}

async function getInvoices(req, res) {
    try {
        const { status, billing_month, contract_id } = req.query;
        const rows = await InvoiceModel.getAllInvoices({ status, billing_month, contract_id });
        return res.status(200).json({ message: 'List of invoices', data: rows });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getInvoiceById(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid invoice_id' });

        const row = await InvoiceModel.getInvoiceById(id);
        if (!row) return res.status(404).json({ message: 'Invoice not found' });

        return res.status(200).json({ message: 'Invoice details', data: row });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function createInvoice(req, res) {
    try {
        const body = req.body || {};
        const { contract_id, billing_month } = body;

        if (!contract_id || !isValidDate(billing_month)) {
            return res.status(400).json({
                message: 'contract_id and billing_month (YYYY-MM-DD) are required',
            });
        }

        const contract = await InvoiceModel.getContractById(contract_id);
        if (!contract) {
            return res.status(400).json({ message: 'Invalid contract_id (contract does not exist)' });
        }

        let reading = null;
        if (body.reading_id) {
            reading = await InvoiceModel.getReadingWithPrices(body.reading_id);
            if (!reading) {
                return res.status(400).json({ message: 'Invalid reading_id (reading does not exist)' });
            }
        }

        const invoice_no = body.invoice_no
            ? String(body.invoice_no).trim()
            : await InvoiceModel.generateInvoiceNo(billing_month);

        const eUsed = reading
            ? Number(reading.electric_used ?? (Number(reading.electric_new) - Number(reading.electric_old)))
            : 0;
        const wUsed = reading
            ? Number(reading.water_used ?? (Number(reading.water_new) - Number(reading.water_old)))
            : 0;

        const payload = {
            ...body,
            invoice_no,
            room_fee: body.room_fee !== undefined ? body.room_fee : contract.monthly_rent,
            electric_fee:
                body.electric_fee !== undefined
                    ? body.electric_fee
                    : reading
                        ? eUsed * Number(reading.electric_price || 0)
                        : 0,
            water_fee:
                body.water_fee !== undefined
                    ? body.water_fee
                    : reading
                        ? wUsed * Number(reading.water_price || 0)
                        : 0,
            trash_fee:
                body.trash_fee !== undefined
                    ? body.trash_fee
                    : reading?.default_trash_fee ?? 0,
            wifi_fee:
                body.wifi_fee !== undefined
                    ? body.wifi_fee
                    : reading?.default_wifi_fee ?? 0,
        };

        const created = await InvoiceModel.createInvoice(payload);
        return res.status(201).json({
            message: 'Invoice created successfully',
            data: created,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'invoice_no already exists' });
        }
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ message: 'Invalid contract_id or reading_id' });
        }
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function updateInvoice(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid invoice_id' });

        const current = await InvoiceModel.getInvoiceById(id);
        if (!current) return res.status(404).json({ message: 'Invoice not found' });

        const body = req.body || {};
        const billing_month = body.billing_month !== undefined
            ? formatDate(body.billing_month)
            : formatDate(current.billing_month);
        const due_date = body.due_date !== undefined
            ? formatDate(body.due_date)
            : formatDate(current.due_date);

        if (!isValidDate(billing_month)) {
            return res.status(400).json({ message: 'billing_month must be YYYY-MM-DD' });
        }

        const updated = await InvoiceModel.updateInvoice(id, current, {
            ...body,
            billing_month,
            due_date,
        });

        return res.status(200).json({
            message: 'Invoice updated successfully',
            data: updated,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'invoice_no already exists' });
        }
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ message: 'Invalid contract_id or reading_id' });
        }
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function deleteInvoice(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid invoice_id' });

        const deleted = await InvoiceModel.deleteInvoice(id);
        if (!deleted) return res.status(404).json({ message: 'Invoice not found' });

        return res.status(200).json({
            message: 'Invoice deleted successfully',
            invoice_id: id,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

module.exports = {
    getInvoices,
    getInvoiceById,
    createInvoice,
    updateInvoice,
    deleteInvoice,
};