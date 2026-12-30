const DepositApplicationModel = require('../model/depositApplicationModel');

const DepositApplicationController = {
    async list(req, res) {
        try {
            const { deposit_id, contract_id, invoice_id } = req.query;
            const data = await DepositApplicationModel.list({
                deposit_id,
                contract_id,
                invoice_id,
            });
            return res.json({ success: true, data });
        } catch (err) {
            return res.status(err.statusCode || 500).json({
                success: false,
                message: err.message || 'Failed to load deposit applications',
            });
        }
    },

    async getById(req, res) {
        try {
            const row = await DepositApplicationModel.getById(req.params.id);
            if (!row) {
                return res.status(404).json({
                    success: false,
                    message: 'Deposit application not found',
                });
            }
            return res.json({ success: true, data: row });
        } catch (err) {
            return res.status(err.statusCode || 500).json({
                success: false,
                message: err.message || 'Failed to fetch deposit application',
            });
        }
    },

    async create(req, res) {
        try {
            const created = await DepositApplicationModel.create(req.body || {});
            return res.status(201).json({
                success: true,
                message: 'Deposit applied to invoice successfully',
                data: created,
            });
        } catch (err) {
            return res.status(err.statusCode || 500).json({
                success: false,
                message: err.message || 'Failed to apply deposit',
            });
        }
    },

    async remove(req, res) {
        try {
            const deleted = await DepositApplicationModel.remove(req.params.id);
            if (!deleted) {
                return res.status(404).json({
                    success: false,
                    message: 'Deposit application not found',
                });
            }
            return res.json({
                success: true,
                message: 'Deposit application reversed successfully',
            });
        } catch (err) {
            return res.status(err.statusCode || 500).json({
                success: false,
                message: err.message || 'Failed to reverse deposit application',
            });
        }
    },
};

module.exports = DepositApplicationController;