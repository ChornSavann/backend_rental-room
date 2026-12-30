const {
    findAllDeposits,
    findDepositById,
    findDeductionsByDepositId,
    createDeposit,
    settleDepositTx,
    deleteDeposit,
} = require("../model/depositModel");

function parseId(raw) {
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
}

async function listDeposits(req, res, next) {
    try {
        const { status, contract_id, search, sortBy, sortDir } = req.query;
        const rows = await findAllDeposits({
            status,
            contractId: contract_id,
            search,
            sortBy,
            sortDir,
        });
        return res.json({ success: true, data: rows });
    } catch (err) {
        return next(err);
    }
}

async function getDeposit(req, res, next) {
    try {
        const depositId = parseId(req.params.id);
        if (!depositId) {
            return res
                .status(400)
                .json({ success: false, message: "Invalid deposit id" });
        }
        const deposit = await findDepositById(depositId);
        if (!deposit) {
            return res
                .status(404)
                .json({ success: false, message: "Deposit not found" });
        }
        const deductions = await findDeductionsByDepositId(depositId);
        return res.json({ success: true, data: { ...deposit, deductions } });
    } catch (err) {
        return next(err);
    }
}

async function storeDeposit(req, res, next) {
    try {
        const { contract_id, deposit_amount } = req.body || {};
        const amt = Number(deposit_amount);
        if (!parseId(contract_id) || !Number.isFinite(amt) || amt <= 0) {
            return res.status(400).json({
                success: false,
                message: "contract_id and valid positive deposit_amount are required",
            });
        }
        const userId = req.user?.user_id ?? req.user?.id ?? null;
        const created = await createDeposit(req.body, userId);
        return res.status(201).json({ success: true, data: created });
    } catch (err) {
        return next(err);
    }
}

async function settleDeposit(req, res, next) {
    try {
        const depositId = parseId(req.params.id);
        if (!depositId) {
            return res
                .status(400)
                .json({ success: false, message: "Invalid deposit id" });
        }
        const userId = req.user?.user_id ?? req.user?.id ?? null;
        const settled = await settleDepositTx(depositId, req.body || {}, userId);
        return res.json({ success: true, data: settled });
    } catch (err) {
        console.error("SETTLE DEPOSIT ERROR:", err);
        if (err.statusCode) {
            return res
                .status(err.statusCode)
                .json({ success: false, message: err.message });
        }
        return res.status(500).json({
            success: false,
            message: err.message || "Internal Server Error",
        });
    }
}

async function getDepositReceipt(req, res, next) {
    try {
        const depositId = parseId(req.params.id);
        if (!depositId) {
            return res
                .status(400)
                .json({ success: false, message: "Invalid deposit id" });
        }
        const deposit = await findDepositById(depositId);
        if (!deposit) {
            return res
                .status(404)
                .json({ success: false, message: "Deposit not found" });
        }
        const deductions = await findDeductionsByDepositId(depositId);
        const appliedAmount = Number(deposit.applied_amount || 0);
        const totalDeductions =
            appliedAmount +
            Number(deposit.utility_arrears || 0) +
            Number(deposit.damage_fee || 0) +
            Number(deposit.other_deductions || 0);

        return res.json({
            success: true,
            data: {
                ...deposit,
                deductions,
                total_deductions: Number(totalDeductions.toFixed(2)),
                issued_at: new Date().toISOString(),
            },
        });
    } catch (err) {
        return next(err);
    }
}

async function destroyDeposit(req, res, next) {
    try {
        const depositId = parseId(req.params.id);
        if (!depositId) {
            return res
                .status(400)
                .json({ success: false, message: "Invalid deposit id" });
        }
        const deleted = await deleteDeposit(depositId);
        if (!deleted) {
            return res
                .status(404)
                .json({ success: false, message: "Deposit not found" });
        }
        return res.json({ success: true, message: "Deposit deleted" });
    } catch (err) {
        if (err?.errno === 1451 || err?.code === "ER_ROW_IS_REFERENCED_2") {
            return res.status(409).json({
                success: false,
                message: "Cannot delete deposit that has applications or deductions",
            });
        }
        return next(err);
    }
}

module.exports = {
    listDeposits,
    getDeposit,
    storeDeposit,
    settleDeposit,
    getDepositReceipt,
    destroyDeposit,
};