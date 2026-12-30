const db = require("../config/db"); // កែ path ឲ្យត្រូវតាម DB pool/connection របស់អ្នក

function queryAsync(sql, params = []) {
    if (db && typeof db.promise === "function") {
        return db.promise().query(sql, params);
    }
    return new Promise((resolve, reject) => {
        db.query(sql, params, (err, rows, fields) => {
            if (err) return reject(err);
            resolve([rows, fields]);
        });
    });
}

function buildDateRange({ year, month }) {
    const cleanYear = year ? String(year).trim() : "";
    const cleanMonth = month ? String(month).trim().padStart(2, "0") : "";

    if (cleanYear && cleanMonth) {
        const y = cleanYear.padStart(4, "0");
        const ym = `${y}-${cleanMonth}`;
        const lastDay = new Date(Number(y), Number(cleanMonth), 0).getDate();
        return {
            mode: "month",
            year: y,
            month: cleanMonth,
            ym,
            startDate: `${ym}-01`,
            endDate: `${ym}-${String(lastDay).padStart(2, "0")}`,
        };
    }

    if (cleanYear) {
        const y = cleanYear.padStart(4, "0");
        return {
            mode: "year",
            year: y,
            month: null,
            ym: null,
            startDate: `${y}-01-01`,
            endDate: `${y}-12-31`,
        };
    }

    if (cleanMonth) {
        return {
            mode: "month_only",
            year: null,
            month: cleanMonth,
            ym: null,
            startDate: null,
            endDate: null,
        };
    }

    return {
        mode: "all",
        year: null,
        month: null,
        ym: null,
        startDate: null,
        endDate: null,
    };
}

// បង្គត់លុយរៀលទៅខ្ទង់ 100 ៛ (ឧ. 15,006 -> 15,000) កុំឲ្យចេញរាយ 6 ៛
function roundKHR(usd, rate) {
    return Math.round((Number(usd || 0) * Number(rate || 4000)) / 100) * 100;
}

async function getIncomeRows({ year, month, search }) {
    const range = buildDateRange({ year, month });
    const rate = await getActiveExchangeRate();
    const params = [];
    let where = `
        WHERE COALESCE(p.status, 'completed') = 'completed'
          AND COALESCE(p.is_deposit_offset, 0) = 0
    `;

    if (range.mode === "month" || range.mode === "year") {
        where += ` AND DATE(p.payment_date) BETWEEN ? AND ?`;
        params.push(range.startDate, range.endDate);
    } else if (range.mode === "month_only") {
        where += ` AND MONTH(p.payment_date) = ?`;
        params.push(Number(range.month));
    }

    if (search) {
        const like = `%${search}%`;
        where += ` AND (
            COALESCE(p.receipt_no, '') LIKE ?
            OR COALESCE(p.payment_method, '') LIKE ?
        )`;
        params.push(like, like);
    }

    const sql = `
        SELECT
            CONCAT('inc-', p.payment_id) AS id,
            'income' AS type,
            COALESCE(p.receipt_no, CONCAT('#', p.payment_id)) AS ref_no,
            COALESCE(p.payment_method, 'cash') AS category,
            'Payment received' AS description,
            DATE_FORMAT(p.payment_date, '%Y-%m-%d') AS tx_date,
            DATE_FORMAT(p.payment_date, '%Y-%m') AS billing_month,
            COALESCE(p.amount, 0) AS amount
        FROM payments p
        ${where}
    `;

    const [rows] = await queryAsync(sql, params);
    return rows.map((r) => {
        const amount = Number(r.amount || 0);
        return {
            ...r,
            amount,
            amount_khr: roundKHR(amount, rate),
        };
    });
}

async function getMonthlyBillExpenseRows({ year, month, search }) {
    const range = buildDateRange({ year, month });
    const rate = await getActiveExchangeRate();
    const params = [];
    let where = ` WHERE COALESCE(mb.status, 'paid') = 'paid' `;

    // ប្រើ COALESCE តែមួយគត់ (កុំប្រើ OR) ដើម្បីកុំឲ្យទាញលើសខែ
    const billYmExpr = `COALESCE(NULLIF(mb.billing_month, ''), DATE_FORMAT(COALESCE(mb.paid_date, mb.created_at), '%Y-%m'))`;

    if (range.mode === "month") {
        where += ` AND ${billYmExpr} = ?`;
        params.push(range.ym);
    } else if (range.mode === "year") {
        where += ` AND LEFT(${billYmExpr}, 4) = ?`;
        params.push(range.year);
    } else if (range.mode === "month_only") {
        where += ` AND RIGHT(${billYmExpr}, 2) = ?`;
        params.push(range.month);
    }

    if (search) {
        const like = `%${search}%`;
        where += ` AND (
            COALESCE(mb.invoice_no, '') LIKE ?
            OR COALESCE(mb.bill_type, '') LIKE ?
            OR COALESCE(mb.notes, '') LIKE ?
        )`;
        params.push(like, like, like);
    }

    const sql = `
        SELECT
            CONCAT('bill-', mb.id) AS id,
            'expense' AS type,
            COALESCE(NULLIF(mb.invoice_no, ''), CONCAT('BILL-', mb.id)) AS ref_no,
            mb.bill_type AS category,
            COALESCE(
                NULLIF(mb.notes, ''),
                CONCAT('Monthly bill (', COALESCE(mb.billing_month, ''), ')')
            ) AS description,
            COALESCE(
                DATE_FORMAT(mb.paid_date, '%Y-%m-%d'),
                CONCAT(mb.billing_month, '-01'),
                DATE_FORMAT(mb.created_at, '%Y-%m-%d')
            ) AS tx_date,
            ${billYmExpr} AS billing_month,
            COALESCE(mb.total_amount, COALESCE(mb.amount, 0) + COALESCE(mb.tax_amount, 0)) AS amount
        FROM monthly_bills mb
        ${where}
    `;

    const [rows] = await queryAsync(sql, params);
    return rows.map((r) => {
        const amount = Number(r.amount || 0);
        return {
            ...r,
            amount,
            // បើតារាង monthly_bills មាន column លុយរៀលពិត (ឧ. r.amount_khr ឬ r.total_amount_khr)
            // សូមប្តូរមកប្រើ៖ r.amount_khr ?? roundKHR(amount, rate)
            amount_khr: roundKHR(amount, rate),
        };
    });
}

async function getActiveExchangeRate() {
    try {
        const [rows] = await queryAsync(
            `SELECT exchange_rate
             FROM utility_prices
             WHERE is_active = 1
             ORDER BY effective_date DESC, price_id DESC
             LIMIT 1`
        );
        const rate = Number(rows?.[0]?.exchange_rate);
        if (rate > 0) return rate;

        const [fallbackRows] = await queryAsync(
            `SELECT exchange_rate
             FROM utility_prices
             ORDER BY effective_date DESC, price_id DESC
             LIMIT 1`
        );
        const fallbackRate = Number(fallbackRows?.[0]?.exchange_rate);
        return fallbackRate > 0 ? fallbackRate : 4000;
    } catch (err) {
        console.error("getActiveExchangeRate error:", err?.message || err);
        return 4000;
    }
}

module.exports = {
    getIncomeRows,
    getMonthlyBillExpenseRows,
    getActiveExchangeRate,
};