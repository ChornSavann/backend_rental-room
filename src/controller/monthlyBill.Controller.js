const {
    MonthlyBill,
    ALLOWED_BILL_TYPES,
    ALLOWED_PAYMENT_METHODS,
    ALLOWED_STATUSES,
} = require("../model/monthlyBillModel");

const YM_REGEX = /^\d{4}-\d{2}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isNonNegativeNumber(v) {
    const n = Number(v);
    return !Number.isNaN(n) && Number.isFinite(n) && n >= 0;
}

// GET /api/v1/monthly-bills
exports.listMonthlyBills = async (req, res) => {
    try {
        const {
            building_id,
            bill_type,
            billing_month,
            year,
            month,
            status,
            search,
        } = req.query;

        const rows = await MonthlyBill.findAll({
            building_id,
            bill_type,
            billing_month,
            year,
            month,
            status,
            search,
        });

        res.json({ success: true, data: rows });
    } catch (err) {
        console.error("listMonthlyBills error:", err);
        res.status(500).json({
            success: false,
            message: err.message || "Failed to load monthly bills",
        });
    }
};

// GET /api/v1/monthly-bills/summary
exports.getMonthlyBillSummary = async (req, res) => {
    try {
        const summary = await MonthlyBill.getSummary(req.query);
        res.json({ success: true, data: summary });
    } catch (err) {
        console.error("getMonthlyBillSummary error:", err);
        res.status(500).json({
            success: false,
            message: err.message || "Failed to load summary",
        });
    }
};

// GET /api/v1/monthly-bills/:id
exports.getMonthlyBillById = async (req, res) => {
    try {
        const bill = await MonthlyBill.findById(req.params.id);
        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Monthly bill not found",
            });
        }
        res.json({ success: true, data: bill });
    } catch (err) {
        console.error("getMonthlyBillById error:", err);
        res.status(500).json({
            success: false,
            message: err.message || "Failed to load monthly bill",
        });
    }
};

// POST /api/v1/monthly-bills
exports.createMonthlyBill = async (req, res) => {
    try {
        const {
            building_id,
            bill_type,
            billing_month,
            invoice_no,
            usage_unit = 0,
            amount,
            tax_amount = 0,
            payment_method = "bank_transfer",
            paid_date,
            status = "paid",
            notes,
        } = req.body;

        if (!ALLOWED_BILL_TYPES.has(bill_type)) {
            return res.status(400).json({ success: false, message: "Invalid bill_type" });
        }
        if (!YM_REGEX.test(String(billing_month || ""))) {
            return res.status(400).json({
                success: false,
                message: "billing_month must be in YYYY-MM format",
            });
        }
        if (!DATE_REGEX.test(String(paid_date || ""))) {
            return res.status(400).json({
                success: false,
                message: "paid_date must be in YYYY-MM-DD format",
            });
        }
        if (!ALLOWED_PAYMENT_METHODS.has(payment_method)) {
            return res.status(400).json({ success: false, message: "Invalid payment_method" });
        }
        if (!ALLOWED_STATUSES.has(status)) {
            return res.status(400).json({ success: false, message: "Invalid status" });
        }
        if (
            !isNonNegativeNumber(amount) ||
            !isNonNegativeNumber(tax_amount) ||
            !isNonNegativeNumber(usage_unit)
        ) {
            return res.status(400).json({
                success: false,
                message: "amount, tax_amount, and usage_unit must be valid numbers >= 0",
            });
        }

        const created = await MonthlyBill.create({
            building_id,
            bill_type,
            billing_month,
            invoice_no,
            usage_unit,
            amount,
            tax_amount,
            payment_method,
            paid_date,
            status,
            notes,
        });

        res.status(201).json({
            success: true,
            message: "Monthly bill created successfully",
            data: created,
        });
    } catch (err) {
        console.error("createMonthlyBill error:", err);
        res.status(500).json({
            success: false,
            message: err.message || "Failed to create monthly bill",
        });
    }
};

// PUT /api/v1/monthly-bills/:id
exports.updateMonthlyBill = async (req, res) => {
    try {
        const existing = await MonthlyBill.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Monthly bill not found",
            });
        }

        const {
            bill_type,
            billing_month,
            paid_date,
            payment_method,
            status,
            amount,
            tax_amount,
            usage_unit,
        } = req.body;

        if (bill_type !== undefined && !ALLOWED_BILL_TYPES.has(bill_type)) {
            return res.status(400).json({ success: false, message: "Invalid bill_type" });
        }
        if (billing_month !== undefined && !YM_REGEX.test(String(billing_month))) {
            return res.status(400).json({ success: false, message: "billing_month must be YYYY-MM" });
        }
        if (paid_date !== undefined && !DATE_REGEX.test(String(paid_date))) {
            return res.status(400).json({ success: false, message: "paid_date must be YYYY-MM-DD" });
        }
        if (payment_method !== undefined && !ALLOWED_PAYMENT_METHODS.has(payment_method)) {
            return res.status(400).json({ success: false, message: "Invalid payment_method" });
        }
        if (status !== undefined && !ALLOWED_STATUSES.has(status)) {
            return res.status(400).json({ success: false, message: "Invalid status" });
        }
        if (
            (amount !== undefined && !isNonNegativeNumber(amount)) ||
            (tax_amount !== undefined && !isNonNegativeNumber(tax_amount)) ||
            (usage_unit !== undefined && !isNonNegativeNumber(usage_unit))
        ) {
            return res.status(400).json({
                success: false,
                message: "amount, tax_amount, and usage_unit must be valid numbers >= 0",
            });
        }

        const updated = await MonthlyBill.update(req.params.id, req.body);
        res.json({
            success: true,
            message: "Monthly bill updated successfully",
            data: updated,
        });
    } catch (err) {
        console.error("updateMonthlyBill error:", err);
        res.status(500).json({
            success: false,
            message: err.message || "Failed to update monthly bill",
        });
    }
};

// DELETE /api/v1/monthly-bills/:id
exports.deleteMonthlyBill = async (req, res) => {
    try {
        const existing = await MonthlyBill.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Monthly bill not found",
            });
        }

        await MonthlyBill.remove(req.params.id);
        res.json({
            success: true,
            message: "Monthly bill deleted successfully",
        });
    } catch (err) {
        console.error("deleteMonthlyBill error:", err);
        res.status(500).json({
            success: false,
            message: err.message || "Failed to delete monthly bill",
        });
    }
};