const RoomModel = require('../model/roomModel');

async function getRooms(req, res) {
    try {
        const rooms = await RoomModel.getAllRooms();
        return res.status(200).json({
            message: 'List of rooms',
            data: rooms,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function getRoomById(req, res) {
    try {
        const { id } = req.params;
        const room = await RoomModel.getRoomById(id);

        if (!room) {
            return res.status(404).json({
                message: 'Room not found',
            });
        }

        return res.status(200).json({
            message: 'Room details',
            data: room,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function createRoom(req, res) {
    try {
        const { room_type_id, room_number, floor, monthly_price, status, notes } = req.body || {};

        if (!room_number || monthly_price === undefined) {
            return res.status(400).json({
                message: 'room_number and monthly_price are required',
            });
        }

        const result = await RoomModel.createRoom({
            room_type_id,
            room_number,
            floor,
            monthly_price,
            status,
            notes,
        });

        return res.status(201).json({
            message: 'Room created successfully',
            data: {
                room_id: result.insertId,
                room_type_id: room_type_id || null,
                room_number,
                floor: floor || null,
                monthly_price,
                status: status || 'available',
                notes: notes || null,
            },
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Room number already exists',
            });
        }

        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                message: 'Invalid room_type_id (room type does not exist)',
            });
        }

        if (err.code === 'WARN_DATA_TRUNCATED' || err.code === 'ER_DATA_TOO_LONG' || err.code === 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD') {
            return res.status(400).json({
                message: 'Invalid status/monthly_price value or data is too long',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function updateRoom(req, res) {
    try {
        const { id } = req.params;
        const { room_type_id, room_number, floor, monthly_price, status, notes } = req.body || {};

        const existing = await RoomModel.getRoomById(id);
        if (!existing) {
            return res.status(404).json({
                message: 'Room not found',
            });
        }

        const updatedData = {
            room_id: id,
            room_type_id: room_type_id !== undefined ? room_type_id : existing.room_type_id,
            room_number: room_number || existing.room_number,
            floor: floor !== undefined ? floor : existing.floor,
            monthly_price: monthly_price !== undefined ? monthly_price : existing.monthly_price,
            status: status || existing.status,
            notes: notes !== undefined ? notes : existing.notes,
        };

        await RoomModel.updateRoom(updatedData);

        return res.status(200).json({
            message: 'Room updated successfully',
            data: {
                ...updatedData,
                room_id: Number(id),
            },
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Room number already exists',
            });
        }

        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                message: 'Invalid room_type_id (room type does not exist)',
            });
        }

        if (err.code === 'WARN_DATA_TRUNCATED' || err.code === 'ER_DATA_TOO_LONG' || err.code === 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD') {
            return res.status(400).json({
                message: 'Invalid status/monthly_price value or data is too long',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function deleteRoom(req, res) {
    try {
        const { id } = req.params;

        const existing = await RoomModel.getRoomById(id);
        if (!existing) {
            return res.status(404).json({
                message: 'Room not found',
            });
        }

        await RoomModel.deleteRoom(id);

        return res.status(200).json({
            message: 'Room deleted successfully',
            room_id: Number(id),
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: 'Cannot delete room because it is referenced by contracts or other records',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

module.exports = {
    getRooms,
    getRoomById,
    createRoom,
    updateRoom,
    deleteRoom,
};