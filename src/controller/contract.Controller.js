const ContractModel = require('../model/contractModel');

function toDateOnly(val) {
    if (!val) return null;
    if (val instanceof Date) return val.toISOString().slice(0, 10);
    return String(val).slice(0, 10);
}

async function getContracts(req, res) {
    try {
        const contracts = await ContractModel.getAllContracts();
        return res.status(200).json({
            message: 'List of contracts',
            data: contracts,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function getContractById(req, res) {
    try {
        const { id } = req.params;
        const contract = await ContractModel.getContractById(id);

        if (!contract) {
            return res.status(404).json({
                message: 'Contract not found',
            });
        }

        return res.status(200).json({
            message: 'Contract details',
            data: contract,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function createContract(req, res) {
    try {
        const {
            room_id,
            tenant_id,
            start_date,
            end_date,
            monthly_rent,
            deposit_amount,
            status,
            notes,
        } = req.body || {};

        if (!room_id || !tenant_id || !start_date || monthly_rent === undefined) {
            return res.status(400).json({
                message: 'room_id, tenant_id, start_date, and monthly_rent are required',
            });
        }

        const contractStatus = status || 'active';
        const normalizedStart = toDateOnly(start_date);
        const normalizedEnd = toDateOnly(end_date);

        const result = await ContractModel.createContract({
            room_id: Number(room_id),
            tenant_id: Number(tenant_id),
            start_date: normalizedStart,
            end_date: normalizedEnd,
            monthly_rent: Number(monthly_rent),
            deposit_amount: deposit_amount ?? 0.00,
            status: contractStatus,
            notes: notes || null,
        });

        return res.status(201).json({
            message: 'Contract created successfully',
            data: {
                contract_id: result.insertId,
                room_id: Number(room_id),
                tenant_id: Number(tenant_id),
                start_date: normalizedStart,
                end_date: normalizedEnd,
                monthly_rent: Number(monthly_rent),
                deposit_amount: Number(deposit_amount ?? 0.00),
                status: contractStatus,
                notes: notes || null,
            },
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                message: 'Invalid room_id or tenant_id (room or tenant does not exist)',
            });
        }

        if (
            err.code === 'WARN_DATA_TRUNCATED' ||
            err.code === 'ER_DATA_TOO_LONG' ||
            err.code === 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD'
        ) {
            return res.status(400).json({
                message: 'Invalid value for date, monthly_rent, deposit_amount, or status',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function updateContract(req, res) {
    try {
        const { id } = req.params;
        const body = req.body || {};

        const existing = await ContractModel.getContractById(id);
        if (!existing) {
            return res.status(404).json({
                message: 'Contract not found',
            });
        }

        const updatedData = {
            contract_id: Number(id),
            room_id: Number(body.room_id !== undefined ? body.room_id : existing.room_id),
            tenant_id: Number(body.tenant_id !== undefined ? body.tenant_id : existing.tenant_id),
            start_date: toDateOnly(body.start_date !== undefined ? body.start_date : existing.start_date),
            end_date: toDateOnly(body.end_date !== undefined ? body.end_date : existing.end_date),
            monthly_rent: Number(body.monthly_rent !== undefined ? body.monthly_rent : existing.monthly_rent),
            deposit_amount: Number(body.deposit_amount !== undefined ? body.deposit_amount : existing.deposit_amount),
            status: body.status !== undefined ? body.status : existing.status,
            notes: body.notes !== undefined ? body.notes : existing.notes,
        };

        await ContractModel.updateContract(updatedData);

        return res.status(200).json({
            message: 'Contract updated successfully',
            data: updatedData,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                message: 'Invalid room_id or tenant_id (room or tenant does not exist)',
            });
        }

        if (
            err.code === 'WARN_DATA_TRUNCATED' ||
            err.code === 'ER_DATA_TOO_LONG' ||
            err.code === 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD'
        ) {
            return res.status(400).json({
                message: 'Invalid value for date, monthly_rent, deposit_amount, or status',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function deleteContract(req, res) {
    try {
        const { id } = req.params;

        const existing = await ContractModel.getContractById(id);
        if (!existing) {
            return res.status(404).json({
                message: 'Contract not found',
            });
        }

        await ContractModel.deleteContract(id);

        return res.status(200).json({
            message: 'Contract deleted successfully',
            contract_id: Number(id),
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: 'Cannot delete contract because it is referenced by invoices or other records',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

module.exports = {
    getContracts,
    getContractById,
    createContract,
    updateContract,
    deleteContract,
};