const UtilityReadingModel = require('../model/utilityReadingModel');

function parseId(rawId) {
    const id = Number(rawId);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function isValidDate(str) {
    return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

async function getUtilityReadings(req, res) {
    try {
        const { room_id, billing_month } = req.query;
        const rows = await UtilityReadingModel.getAllReadings({ room_id, billing_month });
        return res.status(200).json({ message: 'List of utility readings', data: rows });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getUtilityReadingById(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) {
            return res.status(400).json({ message: 'Invalid reading_id' });
        }

        const row = await UtilityReadingModel.getReadingById(id);
        if (!row) {
            return res.status(404).json({ message: 'Utility reading not found' });
        }
        return res.status(200).json({ message: 'Utility reading details', data: row });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getLatestReadingByRoom(req, res) {
    try {
        const roomId = parseId(req.params.roomId);
        if (!roomId) {
            return res.status(400).json({ message: 'Invalid room_id' });
        }

        const row = await UtilityReadingModel.getLatestByRoom(roomId);
        return res.status(200).json({
            message: row ? 'Latest utility reading' : 'No previous reading found',
            data: row,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function createUtilityReading(req, res) {
    try {
        const body = req.body || {};
        const { room_id, billing_month } = body;

        if (!room_id || !isValidDate(billing_month)) {
            return res.status(400).json({
                message: 'room_id and billing_month (YYYY-MM-DD) are required',
            });
        }

        const eOld = Number(body.electric_old ?? 0);
        const eNew = Number(body.electric_new ?? 0);
        const wOld = Number(body.water_old ?? 0);
        const wNew = Number(body.water_new ?? 0);

        if (eNew < eOld) {
            return res.status(400).json({ message: 'electric_new must be >= electric_old' });
        }
        if (wNew < wOld) {
            return res.status(400).json({ message: 'water_new must be >= water_old' });
        }

        // ប្រសិនបើមិនបានផ្ញើ price_id / តម្លៃមកទេ ទាញយកតម្លៃ active បច្ចុប្បន្នដោយស្វ័យប្រវត្តិ
        let priceId = body.price_id ?? null;
        let electricPrice = body.electric_price;
        let waterPrice = body.water_price;

        if (!priceId || electricPrice === undefined || waterPrice === undefined) {
            const activePrice = await UtilityReadingModel.getActiveUtilityPrice();
            if (activePrice) {
                if (!priceId) priceId = activePrice.price_id;
                if (electricPrice === undefined) electricPrice = activePrice.electric_price;
                if (waterPrice === undefined) waterPrice = activePrice.water_price;
            }
        }

        const created = await UtilityReadingModel.createReading({
            ...body,
            price_id: priceId,
            electric_price: electricPrice ?? 0,
            water_price: waterPrice ?? 0,
            recorded_by: body.recorded_by ?? req.user?.id ?? null,
        });

        return res.status(201).json({
            message: 'Utility reading created successfully',
            data: created,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Utility reading for this room and billing_month already exists',
            });
        }
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                message: 'Invalid room_id, price_id, or recorded_by',
            });
        }

        return res.status(500).json({ message: 'Server Error' });
    }
}

async function updateUtilityReading(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) {
            return res.status(400).json({ message: 'Invalid reading_id' });
        }

        const current = await UtilityReadingModel.getReadingById(id);
        if (!current) {
            return res.status(404).json({ message: 'Utility reading not found' });
        }

        const body = req.body || {};
        const eOld = Number(body.electric_old ?? current.electric_old);
        const eNew = Number(body.electric_new ?? current.electric_new);
        const wOld = Number(body.water_old ?? current.water_old);
        const wNew = Number(body.water_new ?? current.water_new);

        if (eNew < eOld) {
            return res.status(400).json({ message: 'electric_new must be >= electric_old' });
        }
        if (wNew < wOld) {
            return res.status(400).json({ message: 'water_new must be >= water_old' });
        }

        let billingMonth = body.billing_month;
        if (billingMonth !== undefined) {
            const formatted =
                billingMonth instanceof Date
                    ? billingMonth.toISOString().slice(0, 10)
                    : String(billingMonth).slice(0, 10);
            if (!isValidDate(formatted)) {
                return res.status(400).json({ message: 'billing_month must be YYYY-MM-DD' });
            }
            billingMonth = formatted;
        }

        const updated = await UtilityReadingModel.updateReading(id, current, {
            ...body,
            billing_month: billingMonth,
        });

        return res.status(200).json({
            message: 'Utility reading updated successfully',
            data: updated,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Utility reading for this room and billing_month already exists',
            });
        }
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                message: 'Invalid room_id, price_id, or recorded_by',
            });
        }

        return res.status(500).json({ message: 'Server Error' });
    }
}

async function deleteUtilityReading(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) {
            return res.status(400).json({ message: 'Invalid reading_id' });
        }

        const deleted = await UtilityReadingModel.deleteReading(id);
        if (!deleted) {
            return res.status(404).json({ message: 'Utility reading not found' });
        }

        return res.status(200).json({
            message: 'Utility reading deleted successfully',
            reading_id: id,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

module.exports = {
    getUtilityReadings,
    getUtilityReadingById,
    getLatestReadingByRoom,
    createUtilityReading,
    updateUtilityReading,
    deleteUtilityReading,
};