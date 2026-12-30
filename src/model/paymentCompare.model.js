const db = require("../config/db");

/**
 * ទាញទិន្នន័យប្រៀបធៀបការបង់ប្រាក់ ខែមុន (prevYm) vs ខែនេះ (currYm)
 * ទាញផ្ទាល់ពីតារាង invoices ដើម្បីឱ្យរើសខែណាក៏បាន និង update real-time
 */
exports.findPaymentCompare = async (prevYm, currYm) => {
    const [rows] = await db.promise().query(
        `SELECT
            c.contract_id,
            r.room_id,
            r.room_number,
            r.floor,
            t.id AS tenant_id,
            t.name_kh,
            t.name_en,
            t.phone,
            t.telegram,
            ? AS prev_month,
            prev_inv.invoice_id AS prev_invoice_id,
            prev_inv.invoice_no AS prev_invoice_no,
            COALESCE(prev_inv.status, 'no_invoice') AS prev_status,
            COALESCE(prev_inv.total_amount, 0) AS prev_total_amount,
            COALESCE(prev_inv.paid_amount, 0) AS prev_paid_amount,
            COALESCE(prev_inv.total_amount - prev_inv.paid_amount, 0) AS prev_balance,
            ? AS curr_month,
            curr_inv.invoice_id AS curr_invoice_id,
            curr_inv.invoice_no AS curr_invoice_no,
            COALESCE(curr_inv.status, 'no_invoice') AS curr_status,
            COALESCE(curr_inv.total_amount, 0) AS curr_total_amount,
            COALESCE(curr_inv.paid_amount, 0) AS curr_paid_amount,
            COALESCE(curr_inv.total_amount - curr_inv.paid_amount, 0) AS curr_balance,
            (
                COALESCE(prev_inv.total_amount - prev_inv.paid_amount, 0) +
                COALESCE(curr_inv.total_amount - curr_inv.paid_amount, 0)
            ) AS total_balance_2m
        FROM contracts c
        JOIN rooms r ON c.room_id = r.room_id
        JOIN tenants t ON c.tenant_id = t.id
        LEFT JOIN invoices prev_inv
            ON prev_inv.contract_id = c.contract_id
           AND DATE_FORMAT(prev_inv.billing_month, '%Y-%m') = ?
        LEFT JOIN invoices curr_inv
            ON curr_inv.contract_id = c.contract_id
           AND DATE_FORMAT(curr_inv.billing_month, '%Y-%m') = ?
        WHERE c.status = 'active'
        ORDER BY total_balance_2m DESC, r.room_number ASC`,
        [prevYm, currYm, prevYm, currYm]
    );

    return rows;
};