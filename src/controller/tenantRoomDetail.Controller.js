const TenantRoomDetailModel = require('../model/tenantRoomDetailModel');

function parseId(rawId) {
    const id = Number(rawId);
    return Number.isInteger(id) && id > 0 ? id : null;
}

async function getTenantRoomDetails(req, res) {
    try {
        const {
            room_id,
            tenant_id,
            contract_id,
            billing_month,
            payment_status,
            room_status,
            search,
        } = req.query;

        const rows = await TenantRoomDetailModel.getAll({
            room_id,
            tenant_id,
            contract_id,
            billing_month,
            payment_status,
            room_status,
            search,
        });

        return res.status(200).json({
            message: 'List of tenant room details',
            data: rows,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getDetailsByRoom(req, res) {
    try {
        const roomId = parseId(req.params.roomId);
        if (!roomId) return res.status(400).json({ message: 'Invalid room_id' });

        const rows = await TenantRoomDetailModel.getByRoomId(roomId);
        return res.status(200).json({
            message: 'Tenant room details by room',
            data: rows,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getDetailsByTenant(req, res) {
    try {
        const tenantId = parseId(req.params.tenantId);
        if (!tenantId) return res.status(400).json({ message: 'Invalid tenant_id' });

        const rows = await TenantRoomDetailModel.getByTenantId(tenantId);
        return res.status(200).json({
            message: 'Tenant room details by tenant',
            data: rows,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getDetailByInvoice(req, res) {
    try {
        const invoiceId = parseId(req.params.invoiceId);
        if (!invoiceId) return res.status(400).json({ message: 'Invalid invoice_id' });

        const row = await TenantRoomDetailModel.getByInvoiceId(invoiceId);
        if (!row) return res.status(404).json({ message: 'Record not found' });

        return res.status(200).json({
            message: 'Tenant room detail by invoice',
            data: row,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

module.exports = {
    getTenantRoomDetails,
    getDetailsByRoom,
    getDetailsByTenant,
    getDetailByInvoice,
};