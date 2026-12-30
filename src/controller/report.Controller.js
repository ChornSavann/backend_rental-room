const ReportModel = require("../model/reportModel");

const ReportController = {
    async invoiceReport(req, res) {
        try {
            const { year, month, search } = req.query;
            const data = await ReportModel.getInvoiceReport({ year, month, search });
            return res.json({ success: true, count: data.length, data });
        } catch (err) {
            console.error("invoiceReport error:", err);
            return res.status(500).json({
                success: false,
                message: err.message || "Failed to load invoice report",
            });
        }
    },

    async paymentReport(req, res) {
        try {
            const { year, month, search, status } = req.query;
            const data = await ReportModel.getPaymentReport({
                year,
                month,
                search,
                status,
            });
            return res.json({ success: true, count: data.length, data });
        } catch (err) {
            console.error("paymentReport error:", err);
            return res.status(500).json({
                success: false,
                message: err.message || "Failed to load payment report",
            });
        }
    },

    async depositReport(req, res) {
        try {
            const { year, month, search, status } = req.query;
            const [deposits, applications] = await Promise.all([
                ReportModel.getDepositReport({ year, month, search, status }),
                ReportModel.getDepositApplicationsReport({ year, month, search }),
            ]);
            return res.json({
                success: true,
                data: { deposits, applications },
            });
        } catch (err) {
            console.error("depositReport error:", err);
            return res.status(500).json({
                success: false,
                message: err.message || "Failed to load deposit report",
            });
        }
    },

    async depositApplicationsReport(req, res) {
        try {
            const { year, month, search } = req.query;
            const data = await ReportModel.getDepositApplicationsReport({
                year,
                month,
                search,
            });
            return res.json({ success: true, count: data.length, data });
        } catch (err) {
            console.error("depositApplicationsReport error:", err);
            return res.status(500).json({
                success: false,
                message: err.message || "Failed to load deposit applications report",
            });
        }
    },

    async reconciliationReport(req, res) {
        try {
            const { year, month, search, onlyMismatch } = req.query;
            const parsedOnlyMismatch =
                onlyMismatch === true ||
                onlyMismatch === "true" ||
                onlyMismatch === "1";

            const data = await ReportModel.getReconciliationReport({
                year,
                month,
                search,
                onlyMismatch: parsedOnlyMismatch,
            });
            return res.json({ success: true, count: data.length, data });
        } catch (err) {
            console.error("reconciliationReport error:", err);
            return res.status(500).json({
                success: false,
                message: err.message || "Failed to load reconciliation report",
            });
        }
    },

    // 6. Expense Report (General Operating Expenses)
    async expenseReport(req, res) {
        try {
            const { year, month, category, search } = req.query;
            const data = await ReportModel.getExpenseReport({
                year,
                month,
                category,
                search,
            });
            const totalAmount = data.reduce(
                (sum, row) => sum + Number(row.amount || 0),
                0
            );
            return res.json({
                success: true,
                count: data.length,
                totalAmount,
                data,
            });
        } catch (err) {
            console.error("expenseReport error:", err);
            return res.status(500).json({
                success: false,
                message: err.message || "Failed to load expense report",
            });
        }
    },

    // 7. Analytics Charts Report (including Expenses & Net Profit)
    async analyticsChartsReport(req, res) {
        try {
            const { year, month, search } = req.query;
            const raw = await ReportModel.getAnalyticsCharts({ year, month, search });

            const invoices = Array.isArray(raw?.invoices) ? raw.invoices : [];
            const monthlyInvoices = Array.isArray(raw?.monthlyInvoices)
                ? raw.monthlyInvoices
                : [];
            const monthlyVouchers = Array.isArray(raw?.monthlyVouchers)
                ? raw.monthlyVouchers
                : [];
            const monthlyExpenses = Array.isArray(raw?.monthlyExpenses)
                ? raw.monthlyExpenses
                : [];

            const roomMap = new Map();
            let billed = 0;
            let paid = 0;
            let rent = 0;
            let electric = 0;
            let water = 0;
            let trash = 0;
            let wifi = 0;
            let electricUsed = 0;
            let waterUsed = 0;
            let paidCount = 0;
            let partialCount = 0;
            let unpaidCount = 0;

            for (const inv of invoices) {
                const tot = Number(inv.total_amount || 0);
                const appliedPaid =
                    Number(inv.payment_paid || 0) + Number(inv.deposit_applied || 0);
                const pd =
                    appliedPaid > 0
                        ? appliedPaid
                        : Number(inv.invoice_paid_amount || 0);
                const bal = Math.max(0, tot - pd);

                const rRent = Number(inv.room_rent || 0);
                const rElec = Number(inv.electric_amount || 0);
                const rWater = Number(inv.water_amount || 0);
                const rTrash = Number(inv.trash_fee || 0);
                const rWifi = Number(inv.wifi_fee || 0);
                const rElecUsed = Number(inv.electric_used || 0);
                const rWaterUsed = Number(inv.water_used || 0);

                billed += tot;
                paid += pd;
                rent += rRent;
                electric += rElec;
                water += rWater;
                trash += rTrash;
                wifi += rWifi;
                electricUsed += rElecUsed;
                waterUsed += rWaterUsed;

                if (tot > 0 && pd >= tot - 0.01) paidCount += 1;
                else if (pd > 0) partialCount += 1;
                else unpaidCount += 1;

                const roomKey = String(inv.room_number || inv.contract_id || "-").trim();
                const tenant = inv.tenant_name_kh || inv.tenant_name_en || "-";
                const cur = roomMap.get(roomKey) || {
                    room: roomKey,
                    tenant,
                    invoices: 0,
                    rent: 0,
                    electric: 0,
                    water: 0,
                    otherFee: 0,
                    billed: 0,
                    paid: 0,
                    balance: 0,
                };
                cur.invoices += 1;
                cur.rent += rRent;
                cur.electric += rElec;
                cur.water += rWater;
                cur.otherFee += rTrash + rWifi;
                cur.billed += tot;
                cur.paid += pd;
                cur.balance += bal;
                roomMap.set(roomKey, cur);
            }

            const invByMonth = new Map(
                monthlyInvoices.map((m) => [Number(m.month_num), m])
            );
            const vouByMonth = new Map(
                monthlyVouchers.map((m) => [
                    Number(m.month_num),
                    Number(m.voucher || 0),
                ])
            );
            const expByMonth = new Map(
                monthlyExpenses.map((m) => [
                    Number(m.month_num),
                    Number(m.expense || 0),
                ])
            );

            const targetYear = Number(raw?.year || year || new Date().getFullYear());
            const monthlySeries = Array.from({ length: 12 }, (_, idx) => {
                const mNum = idx + 1;
                const mCode = String(mNum).padStart(2, "0");
                const invM = invByMonth.get(mNum) || {};
                const mPaid = Number(invM.paid || 0);
                const mExpense = expByMonth.get(mNum) || 0;
                return {
                    month: mCode,
                    label: `${mCode}/${targetYear}`,
                    billed: Number(invM.billed || 0),
                    paid: mPaid,
                    voucher: vouByMonth.get(mNum) || 0,
                    expense: mExpense,
                    netProfit: mPaid - mExpense,
                    electric: Number(invM.electric || 0),
                    water: Number(invM.water || 0),
                    elecUsage: Number(invM.electric_used || 0),
                    waterUsage: Number(invM.water_used || 0),
                };
            });

            const balance = Math.max(0, billed - paid);
            const expenseTotal = Number(raw?.expenseTotal || 0);
            const netProfit = paid - expenseTotal;
            const collectionRate =
                billed > 0
                    ? Number(Math.min(100, (paid / billed) * 100).toFixed(1))
                    : 0;

            return res.json({
                success: true,
                data: {
                    year: targetYear,
                    month: raw?.month || (month ? String(month).padStart(2, "0") : ""),
                    exchangeRate: Number(raw?.exchangeRate || 4000),
                    summary: {
                        roomsCount: roomMap.size,
                        invoicesCount: invoices.length,
                        billed,
                        paid,
                        voucherTotal: Number(raw?.voucherTotal || 0),
                        expenseTotal,
                        netProfit,
                        balance,
                        collectionRate,
                        rent,
                        electric,
                        water,
                        trash,
                        wifi,
                        electricUsed,
                        waterUsed,
                    },
                    statusRatio: [
                        { key: "paid", value: paidCount },
                        { key: "partial", value: partialCount },
                        { key: "unpaid", value: unpaidCount },
                    ],
                    composition: [
                        { key: "rent", value: rent },
                        { key: "electric", value: electric },
                        { key: "water", value: water },
                        { key: "other", value: trash + wifi },
                    ],
                    monthlySeries,
                    rooms: Array.from(roomMap.values()).sort(
                        (a, b) => b.billed - a.billed
                    ),
                },
            });
        } catch (err) {
            console.error("analyticsChartsReport error:", err);
            return res.status(500).json({
                success: false,
                message: err.message || "Failed to load analytics charts report",
            });
        }
    },
};

module.exports = ReportController;