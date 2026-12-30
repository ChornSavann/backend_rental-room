const db = require('../config/db');
const pool = db.promise();

function toDecimal(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? Number(n.toFixed(2)) : fallback;
}

const ExpenseModel = {
  async getAllExpenses({ building_id, category, year, month, search } = {}) {
    let sql = `
      SELECT
        id,
        building_id,
        title,
        category,
        amount,
        DATE_FORMAT(expense_date, '%Y-%m-%d') AS expense_date,
        notes,
        created_at,
        updated_at
      FROM expenses
      WHERE 1=1
    `;
    const params = [];

    if (building_id) {
      sql += ' AND building_id = ?';
      params.push(Number(building_id));
    }
    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (year) {
      sql += ' AND YEAR(expense_date) = ?';
      params.push(Number(year));
    }
    if (month) {
      sql += ' AND MONTH(expense_date) = ?';
      params.push(Number(month));
    }
    if (search && String(search).trim()) {
      const kw = `%${String(search).trim()}%`;
      sql += ' AND (title LIKE ? OR notes LIKE ? OR category LIKE ?)';
      params.push(kw, kw, kw);
    }

    sql += ' ORDER BY expense_date DESC, id DESC';
    const [rows] = await pool.query(sql, params);
    return rows;
  },

  async getExpenseById(id) {
    const [rows] = await pool.query(
      `SELECT
        id,
        building_id,
        title,
        category,
        amount,
        DATE_FORMAT(expense_date, '%Y-%m-%d') AS expense_date,
        notes,
        created_at,
        updated_at
       FROM expenses
       WHERE id = ?`,
      [id]
    );
    return rows[0] || null;
  },

  async createExpense(payload) {
    const [result] = await pool.query(
      `INSERT INTO expenses (building_id, title, category, amount, expense_date, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        payload.building_id ? Number(payload.building_id) : null,
        String(payload.title).trim(),
        payload.category || 'maintenance',
        toDecimal(payload.amount, 0),
        payload.expense_date,
        payload.notes || null,
      ]
    );
    return this.getExpenseById(result.insertId);
  },

  async updateExpense(id, current, payload) {
    await pool.query(
      `UPDATE expenses
       SET building_id = ?, title = ?, category = ?, amount = ?, expense_date = ?, notes = ?
       WHERE id = ?`,
      [
        payload.building_id !== undefined
          ? (payload.building_id ? Number(payload.building_id) : null)
          : current.building_id,
        payload.title !== undefined ? String(payload.title).trim() : current.title,
        payload.category ?? current.category,
        payload.amount !== undefined ? toDecimal(payload.amount, 0) : toDecimal(current.amount, 0),
        payload.expense_date ?? current.expense_date,
        payload.notes !== undefined ? (payload.notes || null) : current.notes,
        id,
      ]
    );
    return this.getExpenseById(id);
  },

  async deleteExpense(id) {
    const [result] = await pool.query('DELETE FROM expenses WHERE id = ?', [id]);
    return result.affectedRows > 0;
  },
};

module.exports = ExpenseModel;