const rawDb = require("../config/db");
const db = typeof rawDb.promise === "function" ? rawDb.promise() : rawDb;

const ALLOWED_SORT = new Set([
  "deposit_id",
  "contract_id",
  "deposit_amount",
  "applied_amount",
  "remaining_amount",
  "currency",
  "fx_rate_snapshot",
  "status",
  "utility_arrears",
  "damage_fee",
  "other_deductions",
  "refund_amount",
  "balance_due",
  "receipt_no",
  "received_at",
  "settled_at",
  "created_at",
  "updated_at",
]);

const DEDUCTION_CATEGORIES = new Set([
  "utility_arrears",
  "damage_fee",
  "cleaning",
  "unpaid_rent",
  "other",
]);

const DEPOSIT_SELECT_FIELDS = `
  d.deposit_id,
  d.contract_id,
  d.deposit_amount,
  d.currency,
  d.fx_rate_snapshot,
  d.status,
  d.utility_arrears,
  d.damage_fee,
  d.other_deductions,
  d.refund_amount,
  d.balance_due,
  d.payment_method,
  d.receipt_no,
  d.notes,
  d.received_at,
  d.settled_at,
  d.settled_by,
  d.created_at,
  d.updated_at,
  COALESCE(da.applied_amount, 0) AS applied_amount,
  GREATEST(
    0,
    d.deposit_amount
    - COALESCE(da.applied_amount, 0)
    - d.utility_arrears
    - d.damage_fee
    - d.other_deductions
    - d.refund_amount
  ) AS remaining_amount
`;

const DEPOSIT_APPS_JOIN = `
  LEFT JOIN (
    SELECT deposit_id, COALESCE(SUM(amount), 0) AS applied_amount
    FROM deposit_applications
    GROUP BY deposit_id
  ) da ON da.deposit_id = d.deposit_id
`;

async function findAllDeposits({
  status,
  contractId,
  search,
  sortBy,
  sortDir,
} = {}) {
  const where = [];
  const params = [];

  if (status && ["held", "settled", "refunded"].includes(status)) {
    where.push("d.status = ?");
    params.push(status);
  }
  if (contractId) {
    where.push("d.contract_id = ?");
    params.push(Number(contractId));
  }
  if (search) {
    const kw = `%${String(search).trim()}%`;
    where.push(
      "(CAST(d.deposit_id AS CHAR) LIKE ? OR CAST(d.contract_id AS CHAR) LIKE ? OR COALESCE(d.receipt_no, '') LIKE ? OR COALESCE(d.payment_method, '') LIKE ?)",
    );
    params.push(kw, kw, kw, kw);
  }

  const col = ALLOWED_SORT.has(sortBy)
    ? sortBy === "applied_amount"
      ? "applied_amount"
      : sortBy === "remaining_amount"
        ? "remaining_amount"
        : `d.${sortBy}`
    : "d.deposit_id";
  const dir = String(sortDir).toLowerCase() === "asc" ? "ASC" : "DESC";

  const [rows] = await db.query(
    `SELECT ${DEPOSIT_SELECT_FIELDS}
     FROM deposits d
     ${DEPOSIT_APPS_JOIN}
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY ${col} ${dir}`,
    params,
  );
  return rows;
}

async function findDepositById(depositId, conn = db) {
  const [rows] = await conn.query(
    `SELECT ${DEPOSIT_SELECT_FIELDS}
     FROM deposits d
     ${DEPOSIT_APPS_JOIN}
     WHERE d.deposit_id = ?
     LIMIT 1`,
    [Number(depositId)],
  );
  return rows[0] || null;
}

async function findDeductionsByDepositId(depositId, conn = db) {
  const [rows] = await conn.query(
    `SELECT
      deduction_id,
      deposit_id,
      category,
      description,
      amount,
      evidence_url,
      created_by,
      created_at
     FROM deposit_deductions
     WHERE deposit_id = ?
     ORDER BY deduction_id ASC`,
    [Number(depositId)],
  );
  return rows;
}

async function createDeposit(payload, userId = null) {
  const currency = payload.currency === "KHR" ? "KHR" : "USD";
  const depositAmount = Math.max(0, Number(payload.deposit_amount || 0));
  const fxRate = Math.max(0.01, Number(payload.fx_rate_snapshot || 4000));

  const [result] = await db.query(
    `INSERT INTO deposits (
      contract_id,
      deposit_amount,
      currency,
      fx_rate_snapshot,
      status,
      payment_method,
      notes,
      received_at,
      settled_by
    ) VALUES (?, ?, ?, ?, 'held', ?, ?, COALESCE(?, NOW()), ?)`,
    [
      Number(payload.contract_id),
      depositAmount.toFixed(2),
      currency,
      fxRate.toFixed(2),
      payload.payment_method || null,
      payload.notes || null,
      payload.received_at || null,
      userId,
    ],
  );

  return findDepositById(result.insertId);
}

async function settleDepositTx(depositId, payload, userId = null) {
  const isPool = typeof db.getConnection === "function";
  const conn = isPool ? await db.getConnection() : db;
  const hasTx = typeof conn.beginTransaction === "function";

  try {
    if (hasTx) await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT * FROM deposits WHERE deposit_id = ?${hasTx ? " FOR UPDATE" : ""}`,
      [Number(depositId)],
    );
    const deposit = rows[0];
    if (!deposit) {
      const err = new Error("Deposit not found");
      err.statusCode = 404;
      throw err;
    }

    if (deposit.status !== "held") {
      const err = new Error(`Deposit is already ${deposit.status}`);
      err.statusCode = 409;
      throw err;
    }

    const [appliedRows] = await conn.query(
      `SELECT COALESCE(SUM(amount), 0) AS applied_amount
       FROM deposit_applications
       WHERE deposit_id = ?`,
      [Number(depositId)],
    );
    const appliedAmount = Number(appliedRows[0]?.applied_amount || 0);

    const deductions = Array.isArray(payload.deductions)
      ? payload.deductions
      : [];

    await conn.query(`DELETE FROM deposit_deductions WHERE deposit_id = ?`, [
      Number(depositId),
    ]);

    let utilityArrears = 0;
    let damageFee = 0;
    let otherDeductions = 0;

    for (const item of deductions) {
      const amt = Math.max(0, Number(item.amount || 0));
      const category = DEDUCTION_CATEGORIES.has(item.category)
        ? item.category
        : "other";

      if (category === "utility_arrears") utilityArrears += amt;
      else if (category === "damage_fee") damageFee += amt;
      else otherDeductions += amt;

      await conn.query(
        `INSERT INTO deposit_deductions (
          deposit_id,
          category,
          description,
          amount,
          evidence_url,
          created_by
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          Number(depositId),
          category,
          String(item.description || category).slice(0, 255),
          amt.toFixed(2),
          item.evidence_url || null,
          userId,
        ],
      );
    }

    const depositAmount = Number(deposit.deposit_amount || 0);
    const totalDeduction =
      appliedAmount + utilityArrears + damageFee + otherDeductions;
    const diff = depositAmount - totalDeduction;

    const refundAmount = diff >= 0 ? Number(diff.toFixed(2)) : 0;
    const balanceDue = diff < 0 ? Number(Math.abs(diff).toFixed(2)) : 0;

    const nextStatus =
      refundAmount > 0 && payload.mark_refunded !== false
        ? "refunded"
        : "settled";

    const receiptNo =
      deposit.receipt_no ||
      `DEP-${new Date().getFullYear()}-${String(depositId).padStart(5, "0")}`;

    await conn.query(
      `UPDATE deposits
       SET
         status = ?,
         utility_arrears = ?,
         damage_fee = ?,
         other_deductions = ?,
         refund_amount = ?,
         balance_due = ?,
         payment_method = ?,
         receipt_no = ?,
         notes = ?,
         settled_at = COALESCE(settled_at, NOW()),
         settled_by = ?
       WHERE deposit_id = ?`,
      [
        nextStatus,
        utilityArrears.toFixed(2),
        damageFee.toFixed(2),
        otherDeductions.toFixed(2),
        refundAmount.toFixed(2),
        balanceDue.toFixed(2),
        payload.payment_method || deposit.payment_method || null,
        receiptNo,
        payload.notes ?? deposit.notes,
        userId,
        Number(depositId),
      ],
    );

    const updated = await findDepositById(depositId, conn);
    const savedDeductions = await findDeductionsByDepositId(depositId, conn);

    if (hasTx) await conn.commit();
    return { ...updated, deductions: savedDeductions };
  } catch (err) {
    if (hasTx) {
      try {
        await conn.rollback();
      } catch (_) {}
    }
    throw err;
  } finally {
    if (isPool && typeof conn.release === "function") {
      conn.release();
    }
  }
}

async function deleteDeposit(depositId) {
  const [result] = await db.query(
    `DELETE FROM deposits WHERE deposit_id = ?`,
    [Number(depositId)],
  );
  return result.affectedRows > 0;
}

module.exports = {
  findAllDeposits,
  findDepositById,
  findDeductionsByDepositId,
  createDeposit,
  settleDepositTx,
  deleteDeposit,
};