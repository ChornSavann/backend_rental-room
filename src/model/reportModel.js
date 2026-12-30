const db = require("../config/db"); // កែតាម path db pool របស់អ្នក

const ReportModel = {
    // 1. Invoice Reports (Summary, Aging, Utility)
    async getInvoiceReport({ year, month, search } = {}) {
        const conditions = [];
        const params = [];

        if (year) {
            conditions.push("YEAR(i.billing_month) = ?");
            params.push(Number(year));
        }
        if (month) {
            conditions.push("MONTH(i.billing_month) = ?");
            params.push(Number(month));
        }
        if (search && search.trim()) {
            const kw = `%${search.trim()}%`;
            conditions.push(
                "(i.invoice_no LIKE ? OR r.room_number LIKE ? OR t.name_kh LIKE ? OR t.name_en LIKE ?)"
            );
            params.push(kw, kw, kw, kw);
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const sql = `
      SELECT
        i.*,
        r.room_number,
        t.name_kh AS tenant_name_kh,
        t.name_en AS tenant_name_en,
        ur.electric_old,
        ur.electric_new,
        ur.electric_used,
        ur.water_old,
        ur.water_new,
        ur.water_used
      FROM invoices i
      LEFT JOIN contracts c ON c.contract_id = i.contract_id
      LEFT JOIN rooms r ON r.room_id = c.room_id
      LEFT JOIN tenants t ON t.id = c.tenant_id
      LEFT JOIN utility_readings ur ON ur.reading_id = i.reading_id
      ${whereClause}
      ORDER BY r.room_number ASC, i.billing_month DESC
    `;

        const [rows] = await db.promise().query(sql, params);
        return rows;
    },

    // 2. Payment Reports (Collection Summary, By Method, Cancelled)
    async getPaymentReport({ year, month, search, status } = {}) {
        const conditions = [];
        const params = [];

        if (year) {
            conditions.push("YEAR(p.payment_date) = ?");
            params.push(Number(year));
        }
        if (month) {
            conditions.push("MONTH(p.payment_date) = ?");
            params.push(Number(month));
        }
        if (status) {
            conditions.push("p.status = ?");
            params.push(status);
        }
        if (search && search.trim()) {
            const kw = `%${search.trim()}%`;
            conditions.push(
                "(p.receipt_no LIKE ? OR i.invoice_no LIKE ? OR r.room_number LIKE ? OR p.reference_no LIKE ? OR t.name_kh LIKE ? OR t.name_en LIKE ?)"
            );
            params.push(kw, kw, kw, kw, kw, kw);
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const sql = `
      SELECT
        p.*,
        i.invoice_no,
        r.room_number,
        t.name_kh AS tenant_name_kh,
        t.name_en AS tenant_name_en
      FROM payments p
      LEFT JOIN invoices i ON i.invoice_id = p.invoice_id
      LEFT JOIN contracts c ON c.contract_id = i.contract_id
      LEFT JOIN rooms r ON r.room_id = c.room_id
      LEFT JOIN tenants t ON t.id = c.tenant_id
      ${whereClause}
      ORDER BY p.payment_date DESC, p.payment_id DESC
    `;

        const [rows] = await db.promise().query(sql, params);
        return rows;
    },

    // 3. Deposit Reports (Ledger + Remaining Balance)
    async getDepositReport({ year, month, search, status } = {}) {
        const conditions = [];
        const params = [];

        if (year) {
            conditions.push("YEAR(COALESCE(d.received_at, d.created_at)) = ?");
            params.push(Number(year));
        }
        if (month) {
            conditions.push("MONTH(COALESCE(d.received_at, d.created_at)) = ?");
            params.push(Number(month));
        }
        if (status) {
            conditions.push("d.status = ?");
            params.push(status);
        }
        if (search && search.trim()) {
            const kw = `%${search.trim()}%`;
            conditions.push(
                "(CAST(d.deposit_id AS CHAR) LIKE ? OR r.room_number LIKE ? OR t.name_kh LIKE ? OR t.name_en LIKE ?)"
            );
            params.push(kw, kw, kw, kw);
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const sql = `
      SELECT
        d.*,
        d.deposit_amount AS amount,
        r.room_number,
        t.name_kh AS tenant_name_kh,
        t.name_en AS tenant_name_en,
        COALESCE(da.applied_amount, 0) AS applied_amount,
        COALESCE(d.refund_amount, 0) AS refunded_amount,
        GREATEST(
          0,
          COALESCE(d.deposit_amount, 0) - COALESCE(da.applied_amount, 0) - COALESCE(d.refund_amount, 0)
        ) AS remaining_amount
      FROM deposits d
      LEFT JOIN contracts c ON c.contract_id = d.contract_id
      LEFT JOIN rooms r ON r.room_id = c.room_id
      LEFT JOIN tenants t ON t.id = c.tenant_id
      LEFT JOIN (
        SELECT deposit_id, SUM(amount) AS applied_amount
        FROM deposit_applications
        GROUP BY deposit_id
      ) da ON da.deposit_id = d.deposit_id
      ${whereClause}
      ORDER BY r.room_number ASC, d.deposit_id DESC
    `;

        const [rows] = await db.promise().query(sql, params);
        return rows;
    },

    // 4. Deposit Offset / Applications Report
    async getDepositApplicationsReport({ year, month, search } = {}) {
        const conditions = [];
        const params = [];

        if (year) {
            conditions.push("YEAR(da.applied_at) = ?");
            params.push(Number(year));
        }
        if (month) {
            conditions.push("MONTH(da.applied_at) = ?");
            params.push(Number(month));
        }
        if (search && search.trim()) {
            const kw = `%${search.trim()}%`;
            conditions.push(
                "(CAST(da.deposit_id AS CHAR) LIKE ? OR i.invoice_no LIKE ? OR r.room_number LIKE ? OR t.name_kh LIKE ? OR t.name_en LIKE ?)"
            );
            params.push(kw, kw, kw, kw, kw);
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const sql = `
      SELECT
        da.*,
        i.invoice_no,
        r.room_number,
        t.name_kh AS tenant_name_kh,
        t.name_en AS tenant_name_en
      FROM deposit_applications da
      LEFT JOIN deposits d ON d.deposit_id = da.deposit_id
      LEFT JOIN invoices i ON i.invoice_id = da.invoice_id
      LEFT JOIN contracts c ON c.contract_id = COALESCE(i.contract_id, d.contract_id)
      LEFT JOIN rooms r ON r.room_id = c.room_id
      LEFT JOIN tenants t ON t.id = c.tenant_id
      ${whereClause}
      ORDER BY da.applied_at DESC, da.application_id DESC
    `;

        const [rows] = await db.promise().query(sql, params);
        return rows;
    },

    // 5. Reconciliation Report (Invoice vs Payment + Deposit Applications vs Vouchers)
    async getReconciliationReport({
        year,
        month,
        search,
        onlyMismatch = false,
    } = {}) {
        const conditions = [];
        const params = [];

        if (year) {
            conditions.push("YEAR(i.billing_month) = ?");
            params.push(Number(year));
        }
        if (month) {
            conditions.push("MONTH(i.billing_month) = ?");
            params.push(Number(month));
        }
        if (search && search.trim()) {
            const kw = `%${search.trim()}%`;
            conditions.push(
                "(i.invoice_no LIKE ? OR r.room_number LIKE ? OR t.name_kh LIKE ? OR t.name_en LIKE ?)"
            );
            params.push(kw, kw, kw, kw);
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const sql = `
      SELECT
        i.invoice_id,
        i.invoice_no,
        i.contract_id,
        i.billing_month,
        i.status AS invoice_status,
        r.room_number,
        t.name_kh AS tenant_name_kh,
        t.name_en AS tenant_name_en,
        COALESCE(i.total_amount, 0) AS invoice_total,
        COALESCE(pay.payment_paid, 0) AS payment_paid,
        COALESCE(dep.deposit_applied, 0) AS deposit_applied,
        COALESCE(pay.payment_paid, 0) + COALESCE(dep.deposit_applied, 0) AS total_paid_and_deposit,
        COALESCE(vou.voucher_amount, 0) AS voucher_amount,
        (COALESCE(pay.payment_paid, 0) + COALESCE(dep.deposit_applied, 0))
          - COALESCE(i.total_amount, 0) AS diff_payment,
        COALESCE(vou.voucher_amount, 0)
          - (COALESCE(pay.payment_paid, 0) + COALESCE(dep.deposit_applied, 0)) AS diff_voucher
      FROM invoices i
      LEFT JOIN contracts c ON c.contract_id = i.contract_id
      LEFT JOIN rooms r ON r.room_id = c.room_id
      LEFT JOIN tenants t ON t.id = c.tenant_id
      LEFT JOIN (
        SELECT
          invoice_id,
          SUM(COALESCE(amount, 0)) AS payment_paid
        FROM payments
        WHERE COALESCE(status, 'completed') <> 'cancelled'
        GROUP BY invoice_id
      ) pay ON pay.invoice_id = i.invoice_id
      LEFT JOIN (
        SELECT
          invoice_id,
          SUM(COALESCE(amount, 0)) AS deposit_applied
        FROM deposit_applications
        GROUP BY invoice_id
      ) dep ON dep.invoice_id = i.invoice_id
      LEFT JOIN (
        SELECT
          invoice_id,
          SUM(COALESCE(amount, 0)) AS voucher_amount
        FROM vouchers
        WHERE COALESCE(status, 'issued') <> 'void'
        GROUP BY invoice_id
      ) vou ON vou.invoice_id = i.invoice_id
      ${whereClause}
      ${onlyMismatch
                ? "HAVING ABS(diff_payment) > 0.01 OR (voucher_amount > 0 AND ABS(diff_voucher) > 0.01)"
                : ""
            }
      ORDER BY r.room_number ASC, i.invoice_id DESC
    `;

        const [rows] = await db.promise().query(sql, params);
        return rows;
    },

    // 6. Expense Report (General Operating Expenses)
    async getExpenseReport({ year, month, category, search } = {}) {
        const conditions = [];
        const params = [];

        if (year) {
            conditions.push("YEAR(e.expense_date) = ?");
            params.push(Number(year));
        }
        if (month) {
            conditions.push("MONTH(e.expense_date) = ?");
            params.push(Number(month));
        }
        if (category && category.trim()) {
            conditions.push("e.category = ?");
            params.push(category.trim());
        }
        if (search && search.trim()) {
            const kw = `%${search.trim()}%`;
            conditions.push("(e.title LIKE ? OR e.notes LIKE ? OR e.category LIKE ?)");
            params.push(kw, kw, kw);
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const sql = `
      SELECT
        e.*
      FROM expenses e
      ${whereClause}
      ORDER BY e.expense_date DESC, e.id DESC
    `;

        const [rows] = await db.promise().query(sql, params);
        return rows;
    },

    // 7. Analytics Charts (Invoices + Payments + Deposits + Vouchers + Expenses)
    async getAnalyticsCharts({ year, month, search } = {}) {
        const targetYear = year ? Number(year) : new Date().getFullYear();
        const invConditions = [];
        const invParams = [];

        if (year) {
            invConditions.push("YEAR(i.billing_month) = ?");
            invParams.push(targetYear);
        }
        if (month) {
            invConditions.push("MONTH(i.billing_month) = ?");
            invParams.push(Number(month));
        }
        if (search && search.trim()) {
            const kw = `%${search.trim()}%`;
            invConditions.push(
                "(i.invoice_no LIKE ? OR r.room_number LIKE ? OR t.name_kh LIKE ? OR t.name_en LIKE ?)"
            );
            invParams.push(kw, kw, kw, kw);
        }
        const invWhere = invConditions.length
            ? `WHERE ${invConditions.join(" AND ")}`
            : "";

        // A. Filtered Invoices + Payments + Deposits + Utility Breakdown
        const invoiceSql = `
      SELECT
        i.invoice_id,
        i.invoice_no,
        i.contract_id,
        i.billing_month,
        i.status,
        COALESCE(i.total_amount, 0) AS total_amount,
        COALESCE(i.paid_amount, 0) AS invoice_paid_amount,
        COALESCE(i.room_fee, 0) AS room_rent,
        COALESCE(i.electric_fee, 0) AS electric_amount,
        COALESCE(i.water_fee, 0) AS water_amount,
        COALESCE(i.trash_fee, 0) AS trash_fee,
        COALESCE(i.wifi_fee, 0) AS wifi_fee,
        COALESCE(i.other_fee, 0) AS other_fee,
        COALESCE(i.discount, 0) AS discount,
        r.room_number,
        t.name_kh AS tenant_name_kh,
        t.name_en AS tenant_name_en,
        COALESCE(ur.electric_used, 0) AS electric_used,
        COALESCE(ur.water_used, 0) AS water_used,
        COALESCE(pay.payment_paid, 0) AS payment_paid,
        COALESCE(dep.deposit_applied, 0) AS deposit_applied
      FROM invoices i
      LEFT JOIN contracts c ON c.contract_id = i.contract_id
      LEFT JOIN rooms r ON r.room_id = c.room_id
      LEFT JOIN tenants t ON t.id = c.tenant_id
      LEFT JOIN utility_readings ur ON ur.reading_id = i.reading_id
      LEFT JOIN (
        SELECT invoice_id, SUM(COALESCE(amount, 0)) AS payment_paid
        FROM payments
        WHERE COALESCE(status, 'completed') <> 'cancelled'
        GROUP BY invoice_id
      ) pay ON pay.invoice_id = i.invoice_id
      LEFT JOIN (
        SELECT invoice_id, SUM(COALESCE(amount, 0)) AS deposit_applied
        FROM deposit_applications
        GROUP BY invoice_id
      ) dep ON dep.invoice_id = i.invoice_id
      ${invWhere}
      ORDER BY r.room_number ASC, i.billing_month DESC
    `;

        // B. Monthly series for the selected year (1..12)
        const monthlyInvSql = `
      SELECT
        MONTH(i.billing_month) AS month_num,
        SUM(COALESCE(i.total_amount, 0)) AS billed,
        SUM(
          COALESCE(pay.payment_paid, 0) + COALESCE(dep.deposit_applied, 0)
        ) AS paid,
        SUM(COALESCE(i.electric_fee, 0)) AS electric,
        SUM(COALESCE(i.water_fee, 0)) AS water,
        SUM(COALESCE(ur.electric_used, 0)) AS electric_used,
        SUM(COALESCE(ur.water_used, 0)) AS water_used
      FROM invoices i
      LEFT JOIN utility_readings ur ON ur.reading_id = i.reading_id
      LEFT JOIN (
        SELECT invoice_id, SUM(COALESCE(amount, 0)) AS payment_paid
        FROM payments
        WHERE COALESCE(status, 'completed') <> 'cancelled'
        GROUP BY invoice_id
      ) pay ON pay.invoice_id = i.invoice_id
      LEFT JOIN (
        SELECT invoice_id, SUM(COALESCE(amount, 0)) AS deposit_applied
        FROM deposit_applications
        GROUP BY invoice_id
      ) dep ON dep.invoice_id = i.invoice_id
      WHERE YEAR(i.billing_month) = ?
      GROUP BY MONTH(i.billing_month)
      ORDER BY month_num ASC
    `;

        // C. Vouchers (filtered & monthly)
        const vouConditions = ["COALESCE(v.status, 'issued') <> 'void'"];
        const vouParams = [];
        if (year) {
            vouConditions.push("YEAR(COALESCE(v.issue_date, v.created_at)) = ?");
            vouParams.push(targetYear);
        }
        if (month) {
            vouConditions.push("MONTH(COALESCE(v.issue_date, v.created_at)) = ?");
            vouParams.push(Number(month));
        }

        const voucherSummarySql = `
      SELECT COALESCE(SUM(COALESCE(v.amount, 0)), 0) AS voucher_total
      FROM vouchers v
      WHERE ${vouConditions.join(" AND ")}
    `;

        const monthlyVoucherSql = `
      SELECT
        MONTH(COALESCE(v.issue_date, v.created_at)) AS month_num,
        SUM(COALESCE(v.amount, 0)) AS voucher
      FROM vouchers v
      WHERE COALESCE(v.status, 'issued') <> 'void'
        AND YEAR(COALESCE(v.issue_date, v.created_at)) = ?
      GROUP BY MONTH(COALESCE(v.issue_date, v.created_at))
    `;

        // D. General Expenses (filtered & monthly)
        const expConditions = [];
        const expParams = [];
        if (year) {
            expConditions.push("YEAR(e.expense_date) = ?");
            expParams.push(targetYear);
        }
        if (month) {
            expConditions.push("MONTH(e.expense_date) = ?");
            expParams.push(Number(month));
        }
        const expWhere = expConditions.length
            ? `WHERE ${expConditions.join(" AND ")}`
            : "";

        const expenseSummarySql = `
      SELECT COALESCE(SUM(COALESCE(e.amount, 0)), 0) AS expense_total
      FROM expenses e
      ${expWhere}
    `;

        const monthlyExpenseSql = `
      SELECT
        MONTH(e.expense_date) AS month_num,
        SUM(COALESCE(e.amount, 0)) AS expense
      FROM expenses e
      WHERE YEAR(e.expense_date) = ?
      GROUP BY MONTH(e.expense_date)
      ORDER BY month_num ASC
    `;

        // E. Active exchange rate & utility price fallback
        const rateSql = `
      SELECT exchange_rate, electric_price, water_price, trash_fee, wifi_fee
      FROM utility_prices
      WHERE is_active = 1
      ORDER BY effective_date DESC, price_id DESC
      LIMIT 1
    `;

        const [
            [invoiceRows],
            [monthlyInvRows],
            [voucherSumRows],
            [monthlyVouRows],
            [expenseSumRows],
            [monthlyExpRows],
            [rateRows],
        ] = await Promise.all([
            db.promise().query(invoiceSql, invParams),
            db.promise().query(monthlyInvSql, [targetYear]),
            db.promise().query(voucherSummarySql, vouParams),
            db.promise().query(monthlyVoucherSql, [targetYear]),
            db.promise().query(expenseSummarySql, expParams),
            db.promise().query(monthlyExpenseSql, [targetYear]),
            db.promise().query(rateSql),
        ]);

        return {
            year: targetYear,
            month: month ? String(month).padStart(2, "0") : "",
            exchangeRate: Number(rateRows?.[0]?.exchange_rate) || 4000,
            utilityPrice: rateRows?.[0] || null,
            invoices: invoiceRows,
            monthlyInvoices: monthlyInvRows,
            monthlyVouchers: monthlyVouRows,
            voucherTotal: Number(voucherSumRows?.[0]?.voucher_total || 0),
            monthlyExpenses: monthlyExpRows,
            expenseTotal: Number(expenseSumRows?.[0]?.expense_total || 0),
        };
    },
};

module.exports = ReportModel;