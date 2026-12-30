const TenantModel = require('../model/tenantModel');

async function getTenants(req, res) {
    try {
        const tenants = await TenantModel.getAllTenants();
        return res.status(200).json({
            message: 'List of tenants',
            data: tenants,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function getTenantById(req, res) {
    try {
        const { id } = req.params;
        const tenant = await TenantModel.getTenantById(id);

        if (!tenant) {
            return res.status(404).json({
                message: 'Tenant not found',
            });
        }

        return res.status(200).json({
            message: 'Tenant details',
            data: tenant,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function createTenant(req, res) {
    try {
        const {
            name_kh,
            name_en,
            full_name,
            telegram,
            gender,
            date_of_birth,
            nationality,
            occupation,
            phone,
            id_card_number,
            id_card_image,
            address,
            current_address,
            emergency_contact,
            status,
            notes,
        } = req.body || {};

        if (!name_kh || !name_en || !full_name || !phone) {
            return res.status(400).json({
                message: 'name_kh, name_en, full_name, and phone are required',
            });
        }

        const result = await TenantModel.createTenant({
            name_kh,
            name_en,
            full_name,
            telegram,
            gender,
            date_of_birth,
            nationality,
            occupation,
            phone,
            id_card_number,
            id_card_image,
            address,
            current_address,
            emergency_contact,
            status,
            notes,
        });

        return res.status(201).json({
            message: 'Tenant created successfully',
            data: {
                id: result.insertId,
                name_kh,
                name_en,
                full_name,
                telegram: telegram || null,
                gender: gender || 'other',
                date_of_birth: date_of_birth || null,
                nationality: nationality || 'Cambodian',
                occupation: occupation || null,
                phone,
                id_card_number: id_card_number || null,
                id_card_image: id_card_image || null,
                address: address || null,
                current_address: current_address || null,
                emergency_contact: emergency_contact || null,
                status: status || 'active',
                notes: notes || null,
            },
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'ID card number already exists',
            });
        }

        if (err.code === 'WARN_DATA_TRUNCATED' || err.code === 'ER_DATA_TOO_LONG' || err.code === 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD') {
            return res.status(400).json({
                message: 'Invalid value for gender/status/date_of_birth or data is too long',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function updateTenant(req, res) {
    try {
        const { id } = req.params;
        const body = req.body || {};

        const existing = await TenantModel.getTenantById(id);
        if (!existing) {
            return res.status(404).json({
                message: 'Tenant not found',
            });
        }

        const updatedData = {
            id,
            name_kh: body.name_kh !== undefined ? body.name_kh : existing.name_kh,
            name_en: body.name_en !== undefined ? body.name_en : existing.name_en,
            full_name: body.full_name !== undefined ? body.full_name : existing.full_name,
            telegram: body.telegram !== undefined ? body.telegram : existing.telegram,
            gender: body.gender !== undefined ? body.gender : existing.gender,
            date_of_birth: body.date_of_birth !== undefined ? body.date_of_birth : existing.date_of_birth,
            nationality: body.nationality !== undefined ? body.nationality : existing.nationality,
            occupation: body.occupation !== undefined ? body.occupation : existing.occupation,
            phone: body.phone !== undefined ? body.phone : existing.phone,
            id_card_number: body.id_card_number !== undefined ? body.id_card_number : existing.id_card_number,
            id_card_image: body.id_card_image !== undefined ? body.id_card_image : existing.id_card_image,
            address: body.address !== undefined ? body.address : existing.address,
            current_address: body.current_address !== undefined ? body.current_address : existing.current_address,
            emergency_contact: body.emergency_contact !== undefined ? body.emergency_contact : existing.emergency_contact,
            status: body.status !== undefined ? body.status : existing.status,
            notes: body.notes !== undefined ? body.notes : existing.notes,
        };

        await TenantModel.updateTenant(updatedData);

        return res.status(200).json({
            message: 'Tenant updated successfully',
            data: {
                ...updatedData,
                id: Number(id),
            },
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'ID card number already exists',
            });
        }

        if (err.code === 'WARN_DATA_TRUNCATED' || err.code === 'ER_DATA_TOO_LONG' || err.code === 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD') {
            return res.status(400).json({
                message: 'Invalid value for gender/status/date_of_birth or data is too long',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function deleteTenant(req, res) {
    try {
        const { id } = req.params;

        const existing = await TenantModel.getTenantById(id);
        if (!existing) {
            return res.status(404).json({
                message: 'Tenant not found',
            });
        }

        await TenantModel.deleteTenant(id);

        return res.status(200).json({
            message: 'Tenant deleted successfully',
            id: Number(id),
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: 'Cannot delete tenant because it is referenced by contracts or vouchers',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

module.exports = {
    getTenants,
    getTenantById,
    createTenant,
    updateTenant,
    deleteTenant,
};