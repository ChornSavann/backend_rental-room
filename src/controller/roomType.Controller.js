const RoomTypeModel = require('../model/roomTypeModel');

async function getRoomTypes(req, res) {
    try {
        const roomTypes = await RoomTypeModel.getAllRoomTypes();
        return res.status(200).json({
            message: 'List of room types',
            data: roomTypes,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function getRoomTypeById(req, res) {
    try {
        const { id } = req.params;
        const roomType = await RoomTypeModel.getRoomTypeById(id);

        if (!roomType) {
            return res.status(404).json({
                message: 'Room type not found',
            });
        }

        return res.status(200).json({
            message: 'Room type details',
            data: roomType,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function createRoomType(req, res) {
    try {
        const { type_name, base_price, description } = req.body || {};

        if (!type_name) {
            return res.status(400).json({
                message: 'type_name is required',
            });
        }

        const result = await RoomTypeModel.createRoomType({
            type_name,
            base_price,
            description,
        });

        return res.status(201).json({
            message: 'Room type created successfully',
            data: {
                room_type_id: result.insertId,
                type_name,
                base_price: base_price ?? 0.00,
                description: description || null,
            },
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Room type name already exists',
            });
        }

        if (err.code === 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD' || err.code === 'ER_DATA_TOO_LONG') {
            return res.status(400).json({
                message: 'Invalid base_price or data is too long',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function updateRoomType(req, res) {
    try {
        const { id } = req.params;
        const { type_name, base_price, description } = req.body || {};

        const existing = await RoomTypeModel.getRoomTypeById(id);
        if (!existing) {
            return res.status(404).json({
                message: 'Room type not found',
            });
        }

        const updatedData = {
            room_type_id: id,
            type_name: type_name || existing.type_name,
            base_price: base_price !== undefined ? base_price : existing.base_price,
            description: description !== undefined ? description : existing.description,
        };

        await RoomTypeModel.updateRoomType(updatedData);

        return res.status(200).json({
            message: 'Room type updated successfully',
            data: {
                ...updatedData,
                room_type_id: Number(id),
            },
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Room type name already exists',
            });
        }

        if (err.code === 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD' || err.code === 'ER_DATA_TOO_LONG') {
            return res.status(400).json({
                message: 'Invalid base_price or data is too long',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function deleteRoomType(req, res) {
    try {
        const { id } = req.params;

        const existing = await RoomTypeModel.getRoomTypeById(id);
        if (!existing) {
            return res.status(404).json({
                message: 'Room type not found',
            });
        }

        await RoomTypeModel.deleteRoomType(id);

        return res.status(200).json({
            message: 'Room type deleted successfully',
            room_type_id: Number(id),
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: 'Cannot delete room type because it is used by existing rooms',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

module.exports = {
    getRoomTypes,
    getRoomTypeById,
    createRoomType,
    updateRoomType,
    deleteRoomType,
};