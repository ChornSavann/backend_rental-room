const {
    getIncomeRows,
    getMonthlyBillExpenseRows,
    getActiveExchangeRate,
} = require("../model/profitLossModel");

function buildMonthlySummary(rows, { year, month }) {
    const targetYear = year ? String(year) : String(new Date().getFullYear());
    const map = new Map();

    for (let m = 1; m <= 12; m += 1) {
        const mm = String(m).padStart(2, "0");
        if (month && String(month).padStart(2, "0") !== mm) continue;
        const ym = `${targetYear}-${mm}`;
        map.set(ym, { month: ym, income: 0, expense: 0, net: 0, margin: 0 });
    }

    for (const r of rows) {
        const ym = r.billing_month || String(r.tx_date || "").slice(0, 7);
        if (!ym) continue;
        if (!map.has(ym)) {
            map.set(ym, { month: ym, income: 0, expense: 0, net: 0, margin: 0 });
        }
        const bucket = map.get(ym);
        if (r.type === "income") bucket.income += r.amount;
        else bucket.expense += r.amount;
    }

    return Array.from(map.values())
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((b) => {
            const income = Number(b.income.toFixed(2));
            const expense = Number(b.expense.toFixed(2));
            const net = Number((income - expense).toFixed(2));
            const margin = income > 0 ? Number(((net / income) * 100).toFixed(1)) : 0;
            return { month: b.month, income, expense, net, margin };
        });
}

async function getProfitLossReport(req, res) {
    try {
        const year = req.query.year ? String(req.query.year).trim() : "";
        const month = req.query.month ? String(req.query.month).trim() : "";
        const search = req.query.search ? String(req.query.search).trim() : "";

        const [incomeRows, expenseRows, exchangeRate] = await Promise.all([
            getIncomeRows({ year, month, search }),
            getMonthlyBillExpenseRows({ year, month, search }),
            getActiveExchangeRate(),
        ]);

        const ledger = [...incomeRows, ...expenseRows].sort((a, b) =>
            String(b.tx_date || "").localeCompare(String(a.tx_date || ""))
        );

        const incomeTotal = incomeRows.reduce((s, r) => s + r.amount, 0);
        const expenseTotal = expenseRows.reduce((s, r) => s + r.amount, 0);
        const netTotal = incomeTotal - expenseTotal;
        const marginTotal = incomeTotal > 0 ? (netTotal / incomeTotal) * 100 : 0;

        const summary = buildMonthlySummary(ledger, { year, month });

        return res.json({
            success: true,
            data: {
                source: "monthly_bills",
                exchange_rate: exchangeRate,
                totals: {
                    income: Number(incomeTotal.toFixed(2)),
                    expense: Number(expenseTotal.toFixed(2)),
                    net: Number(netTotal.toFixed(2)),
                    margin: Number(marginTotal.toFixed(1)),
                },
                summary,
                ledger,
            },
        });
    } catch (err) {
        console.error("getProfitLossReport error:", err);
        return res.status(500).json({
            success: false,
            message: err?.message || "Failed to load profit & loss report",
        });
    }
}

module.exports = {
    getProfitLossReport,
};