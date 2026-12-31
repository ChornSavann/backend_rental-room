const db = require("../config/db");

const NotificationModel = {
  
    async getOverdueAlerts(limit = 10) {
        const sql = `
      SELECT 
        i.invoice_id AS id,
        i.invoice_no,
        i.total_amount,
        i.paid_amount,
        (i.total_amount - COALESCE(i.paid_amount, 0)) AS balance,
        i.due_date,
        i.billing_month,
        r.room_number,
        t.name_kh,
        t.name_en,
        DATEDIFF(CURDATE(), i.due_date) AS days_overdue
      FROM invoices i
      LEFT JOIN contracts c ON c.contract_id = i.contract_id
      LEFT JOIN rooms r ON r.room_id = c.room_id
      LEFT JOIN tenants t ON t.id = c.tenant_id
      WHERE i.status IN ('unpaid', 'partial', 'overdue')
        AND (i.total_amount - COALESCE(i.paid_amount, 0)) > 0
      ORDER BY i.due_date ASC
      LIMIT ?
    `;
        const [rows] = await db.promise().query(sql, [limit]);
        return rows;
    },

 
    async getExpiringContractAlerts(days = 30, limit = 10) {
        const sql = `
      SELECT 
        c.contract_id AS id,
        c.end_date,
        r.room_number,
        t.name_kh,
        t.name_en,
        DATEDIFF(c.end_date, CURDATE()) AS days_left
      FROM contracts c
      LEFT JOIN rooms r ON r.room_id = c.room_id
      LEFT JOIN tenants t ON t.id = c.tenant_id
      WHERE c.status = 'active'
        AND c.end_date IS NOT NULL
        AND DATEDIFF(c.end_date, CURDATE()) BETWEEN 0 AND ?
      ORDER BY c.end_date ASC
      LIMIT ?
    `;
        const [rows] = await db.promise().query(sql, [days, limit]);
        return rows;
    },


    async getVacantRoomAlerts(limit = 10) {
        const sql = `
      SELECT 
        r.room_id AS id,
        r.room_number,
        r.floor,
        r.monthly_price AS price,
        r.created_at,
        DATEDIFF(CURDATE(), r.created_at) AS days_vacant
      FROM rooms r
      WHERE r.status = 'available'
      ORDER BY r.created_at ASC
      LIMIT ?
    `;
        const [rows] = await db.promise().query(sql, [limit]);
        return rows;
    },
};

module.exports = NotificationModel;