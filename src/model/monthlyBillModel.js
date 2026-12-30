const db = require("../config/db");
const pool = typeof db.promise === "function" ? db.promise() : db;

const ALLOWED_BILL_TYPES = new Set([
  "electricity",
  "water",
  "tax",
  "trash",
  "internet",
  "other",
]);

const ALLOWED_PAYMENT_METHODS = new Set([
  "cash",
  "bank_transfer",
  "aba",
  "wing",
  "acleda",
  "other",
]);

const ALLOWED_STATUSES = new Set(["paid", "pending"]);

function round2(v) {
  return Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;
}

function buildWhereClause(filters = {}) {
  const where = [];
  const params = [];

  if (filters.building_id) {
    where.push("mb.building_id = ?");
    params.push(Number(filters.building_id));
  }

  if (filters.bill_type && ALLOWED_BILL_TYPES.has(filters.bill_type)) {
    where.push("mb.bill_type = ?");
    params.push(filters.bill_type);
  }

  if (filters.status && ALLOWED_STATUSES.has(filters.status)) {
    where.push("mb.status = ?");
    params.push(filters.status);
  }

  if (filters.billing_month) {
    where.push("mb.billing_month = ?");
    params.push(String(filters.billing_month).slice(0, 7));
  } else if (filters.year && filters.month) {
    const ym = `${filters.year}-${String(filters.month).padStart(2, "0")}`;
    where.push("mb.billing_month = ?");
    params.push(ym);
  } else if (filters.year) {
    where.push("mb.billing_month LIKE ?");
    params.push(`${filters.year}-%`);
  }

  if (filters.search && String(filters.search).trim()) {
    const kw = `%${String(filters.search).trim()}%`;
    where.push("(mb.invoice_no LIKE ? OR mb.notes LIKE ?)");
    params.push(kw, kw);
  }

  return {
    sql: where.length ? `WHERE ${where.join(" AND ")}` : "",
    params,
  };
}

const MonthlyBill = {
  async findAll(filters = {}) {
    const { sql, params } = buildWhereClause(filters);
    const query = `
      SELECT
        mb.id,
        mb.building_id,
        mb.bill_type,
        mb.billing_month,
        mb.invoice_no,
        mb.usage_unit,
        mb.amount,
        mb.tax_amount,
        mb.total_amount,
        mb.payment_method,
        mb.paid_date,
        mb.status,
        mb.notes,
        mb.created_at,
        mb.updated_at
      FROM monthly_bills mb
      ${sql}
      ORDER BY mb.billing_month DESC, mb.paid_date DESC, mb.id DESC
    `;
    const [rows] = await pool.query(query, params);
    return rows;
  },

  async findById(id) {
    const [rows] = await pool.query(
      "SELECT * FROM monthly_bills WHERE id = ? LIMIT 1",
      [Number(id)]
    );
    return rows[0] || null;
  },

  async getSummary(filters = {}) {
    const { sql, params } = buildWhereClause(filters);
    const query = `
      SELECT
        COUNT(*) AS total_records,
        COALESCE(SUM(mb.amount), 0) AS total_amount,
        COALESCE(SUM(mb.tax_amount), 0) AS total_tax,
        COALESCE(SUM(mb.total_amount), 0) AS grand_total,
        COALESCE(SUM(CASE WHEN mb.bill_type = 'electricity' THEN mb.total_amount ELSE 0 END), 0) AS electricity_total,
        COALESCE(SUM(CASE WHEN mb.bill_type = 'water' THEN mb.total_amount ELSE 0 END), 0) AS water_total,
        COALESCE(SUM(CASE WHEN mb.bill_type = 'tax' THEN mb.total_amount ELSE 0 END), 0) AS tax_bill_total,
        COALESCE(SUM(CASE WHEN mb.bill_type NOT IN ('electricity', 'water', 'tax') THEN mb.total_amount ELSE 0 END), 0) AS other_total
      FROM monthly_bills mb
      ${sql}
    `;
    const [rows] = await pool.query(query, params);
    return rows[0];
  },

  async create(data) {
    const query = `
      INSERT INTO monthly_bills (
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
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const values = [
      data.building_id ? Number(data.building_id) : null,
      data.bill_type,
      data.billing_month,
      data.invoice_no || null,
      round2(data.usage_unit),
      round2(data.amount),
      round2(data.tax_amount),
      data.payment_method || "bank_transfer",
      data.paid_date,
      data.status || "paid",
      data.notes || null,
    ];
    const [result] = await pool.query(query, values);
    return this.findById(result.insertId);
  },

  async update(id, data) {
    const fields = [];
    const values = [];

    if (data.building_id !== undefined) {
      fields.push("building_id = ?");
      values.push(data.building_id ? Number(data.building_id) : null);
    }
    if (data.bill_type !== undefined) {
      fields.push("bill_type = ?");
      values.push(data.bill_type);
    }
    if (data.billing_month !== undefined) {
      fields.push("billing_month = ?");
      values.push(data.billing_month);
    }
    if (data.invoice_no !== undefined) {
      fields.push("invoice_no = ?");
      values.push(data.invoice_no || null);
    }
    if (data.usage_unit !== undefined) {
      fields.push("usage_unit = ?");
      values.push(round2(data.usage_unit));
    }
    if (data.amount !== undefined) {
      fields.push("amount = ?");
      values.push(round2(data.amount));
    }
    if (data.tax_amount !== undefined) {
      fields.push("tax_amount = ?");
      values.push(round2(data.tax_amount));
    }
    if (data.payment_method !== undefined) {
      fields.push("payment_method = ?");
      values.push(data.payment_method);
    }
    if (data.paid_date !== undefined) {
      fields.push("paid_date = ?");
      values.push(data.paid_date);
    }
    if (data.status !== undefined) {
      fields.push("status = ?");
      values.push(data.status);
    }
    if (data.notes !== undefined) {
      fields.push("notes = ?");
      values.push(data.notes || null);
    }

    if (fields.length === 0) return this.findById(id);

    values.push(Number(id));
    await pool.query(
      `UPDATE monthly_bills SET ${fields.join(", ")} WHERE id = ?`,
      values
    );
    return this.findById(id);
  },

  async remove(id) {
    const [result] = await pool.query(
      "DELETE FROM monthly_bills WHERE id = ?",
      [Number(id)]
    );
    return result.affectedRows > 0;
  },
};

module.exports = {
  MonthlyBill,
  ALLOWED_BILL_TYPES,
  ALLOWED_PAYMENT_METHODS,
  ALLOWED_STATUSES,
};