const UtilityPriceModel = require('../model/utilityPriceModel');

function isValidDate(str) {
    return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function parseId(rawId) {
    const id = Number(rawId);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function isValidExchangeRate(val) {
    if (val === undefined || val === null || val === '') return true; // optional, defaults to 4000
    const n = Number(val);
    return Number.isFinite(n) && n > 0;
}

async function getUtilityPrices(req, res) {
    try {
        const rows = await UtilityPriceModel.getAllUtilityPrices(req.query.active);
        return res.status(200).json({ message: 'List of utility prices', data: rows });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getCurrentUtilityPrice(req, res) {
    try {
        const row = await UtilityPriceModel.getCurrentUtilityPrice();
        if (!row) {
            return res.status(404).json({ message: 'Utility price not found' });
        }
        return res.status(200).json({ message: 'Current utility price', data: row });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getUtilityPriceById(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) {
            return res.status(400).json({ message: 'Invalid price_id' });
        }

        const row = await UtilityPriceModel.getUtilityPriceById(id);
        if (!row) {
            return res.status(404).json({ message: 'Utility price not found' });
        }
        return res.status(200).json({ message: 'Utility price details', data: row });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function createUtilityPrice(req, res) {
    try {
        const { effective_date, exchange_rate } = req.body || {};
        if (!isValidDate(effective_date)) {
            return res.status(400).json({
                message: 'effective_date is required and must be YYYY-MM-DD',
            });
        }
        if (!isValidExchangeRate(exchange_rate)) {
            return res.status(400).json({
                message: 'exchange_rate must be a positive number',
            });
        }

        const created = await UtilityPriceModel.createUtilityPrice(req.body);
        return res.status(201).json({
            message: 'Utility price created successfully',
            data: created,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function updateUtilityPrice(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) {
            return res.status(400).json({ message: 'Invalid price_id' });
        }

        const current = await UtilityPriceModel.getUtilityPriceById(id);
        if (!current) {
            return res.status(404).json({ message: 'Utility price not found' });
        }

        const body = req.body || {};
        if (!isValidExchangeRate(body.exchange_rate)) {
            return res.status(400).json({
                message: 'exchange_rate must be a positive number',
            });
        }

        const rawDate = body.effective_date ?? current.effective_date;
        const formattedDate =
            rawDate instanceof Date
                ? rawDate.toISOString().slice(0, 10)
                : String(rawDate).slice(0, 10);

        if (!isValidDate(formattedDate)) {
            return res.status(400).json({ message: 'effective_date must be YYYY-MM-DD' });
        }

        const updated = await UtilityPriceModel.updateUtilityPrice(id, current, {
            ...body,
            effective_date: formattedDate,
        });

        return res.status(200).json({
            message: 'Utility price updated successfully',
            data: updated,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function activateUtilityPrice(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) {
            return res.status(400).json({ message: 'Invalid price_id' });
        }

        const existing = await UtilityPriceModel.getUtilityPriceById(id);
        if (!existing) {
            return res.status(404).json({ message: 'Utility price not found' });
        }

        const activated = await UtilityPriceModel.activateUtilityPrice(id);
        return res.status(200).json({
            message: 'Utility price activated successfully',
            data: activated,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function deleteUtilityPrice(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) {
            return res.status(400).json({ message: 'Invalid price_id' });
        }

        const deleted = await UtilityPriceModel.deleteUtilityPrice(id);
        if (!deleted) {
            return res.status(404).json({ message: 'Utility price not found' });
        }

        return res.status(200).json({
            message: 'Utility price deleted successfully',
            price_id: id,
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

module.exports = {
    getUtilityPrices,
    getCurrentUtilityPrice,
    getUtilityPriceById,
    createUtilityPrice,
    updateUtilityPrice,
    activateUtilityPrice,
    deleteUtilityPrice,
};