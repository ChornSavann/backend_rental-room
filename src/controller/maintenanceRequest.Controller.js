const MaintenanceRequestModel = require('../model/maintenanceRequestModel');

const ALLOWED_STATUSES = ['pending', 'in_progress', 'completed'];

function parseId(rawId) {
    const id = Number(rawId);
    return Number.isInteger(id) && id > 0 ? id : null;
}

async function getMaintenanceRequests(req, res) {
    try {
        const { status, room_id, tenant_id } = req.query;
        const rows = await MaintenanceRequestModel.getAllRequests({
            status,
            room_id,
            tenant_id,
        });
        return res.status(200).json({ message: 'List of maintenance requests', data: rows });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getMaintenanceRequestById(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid request_id' });

        const row = await MaintenanceRequestModel.getRequestById(id);
        if (!row) return res.status(404).json({ message: 'Maintenance request not found' });

        return res.status(200).json({ message: 'Maintenance request details', data: row });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function createMaintenanceRequest(req, res) {
    try {
        const body = req.body || {};
        const { room_id, issue_title } = body;

        if (!room_id || !issue_title || !String(issue_title).trim()) {
            return res.status(400).json({
                message: 'room_id and issue_title are required',
            });
        }

        const status = body.status || 'pending';
        if (!ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({
                message: 'Invalid status (use pending, in_progress, or completed)',
            });
        }

        if (body.cost !== undefined && (Number(body.cost) < 0 || !Number.isFinite(Number(body.cost)))) {
            return res.status(400).json({ message: 'cost must be >= 0' });
        }

        const created = await MaintenanceRequestModel.createRequest({
            ...body,
            status,
        });

        return res.status(201).json({
            message: 'Maintenance request created successfully',
            data: created,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ message: 'Invalid room_id or tenant_id' });
        }
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function updateMaintenanceRequest(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid request_id' });

        const current = await MaintenanceRequestModel.getRequestById(id);
        if (!current) return res.status(404).json({ message: 'Maintenance request not found' });

        const body = req.body || {};

        if (body.status !== undefined && !ALLOWED_STATUSES.includes(body.status)) {
            return res.status(400).json({
                message: 'Invalid status (use pending, in_progress, or completed)',
            });
        }

        if (body.cost !== undefined && (Number(body.cost) < 0 || !Number.isFinite(Number(body.cost)))) {
            return res.status(400).json({ message: 'cost must be >= 0' });
        }

        const updated = await MaintenanceRequestModel.updateRequest(id, current, body);
        return res.status(200).json({
            message: 'Maintenance request updated successfully',
            data: updated,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ message: 'Invalid room_id or tenant_id' });
        }
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function deleteMaintenanceRequest(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid request_id' });

        const deleted = await MaintenanceRequestModel.deleteRequest(id);
        if (!deleted) return res.status(404).json({ message: 'Maintenance request not found' });

        return res.status(200).json({
            message: 'Maintenance request deleted successfully',
            request_id: id,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

module.exports = {
    getMaintenanceRequests,
    getMaintenanceRequestById,
    createMaintenanceRequest,
    updateMaintenanceRequest,
    deleteMaintenanceRequest,
};