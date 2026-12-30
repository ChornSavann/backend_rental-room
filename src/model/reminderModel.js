const db = require("../config/db");

async function listReminderLogs({
  reminder_type,
  tenant_id,
  status,
  channel,
  sent_date,
  search,
  limit = 100,
} = {}) {
  const where = [];
  const params = [];

  if (reminder_type) {
    where.push("r.reminder_type = ?");
    params.push(reminder_type);
  }
  if (tenant_id) {
    where.push("r.tenant_id = ?");
    params.push(Number(tenant_id));
  }
  if (status) {
    where.push("r.status = ?");
    params.push(status);
  }
  if (channel) {
    where.push("r.channel = ?");
    params.push(channel);
  }
  if (sent_date) {
    where.push("r.sent_date = ?");
    params.push(sent_date);
  }
  if (search) {
    const kw = `%${String(search).trim()}%`;
    where.push("(r.message LIKE ? OR r.error_message LIKE ? OR t.full_name LIKE ?)");
    params.push(kw, kw, kw);
  }

  const sql = `
    SELECT
      r.*,
      t.full_name AS tenant_name,
      t.phone AS tenant_phone,
      t.telegram AS tenant_telegram,
      t.telegram_chat_id
    FROM reminder_logs r
    LEFT JOIN tenants t ON t.id = r.tenant_id
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY r.log_id DESC
    LIMIT ?
  `;
  params.push(Number(limit) || 100);

  const [rows] = await db.promise().query(sql, params);
  return rows;
}

async function findReminderLogById(logId) {
  const [rows] = await db.promise().query(
    `SELECT
       r.*,
       t.full_name AS tenant_name,
       t.phone AS tenant_phone,
       t.telegram AS tenant_telegram,
       t.telegram_chat_id
     FROM reminder_logs r
     LEFT JOIN tenants t ON t.id = r.tenant_id
     WHERE r.log_id = ?
     LIMIT 1`,
    [Number(logId)],
  );
  return rows[0] || null;
}

async function createReminderLog(data) {
  const sentDate = data.sent_date || new Date().toISOString().slice(0, 10);
  const [result] = await db.promise().query(
    `INSERT IGNORE INTO reminder_logs (
       reminder_type, ref_id, tenant_id, channel, message, status, error_message, sent_date
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.reminder_type,
      Number(data.ref_id),
      Number(data.tenant_id),
      data.channel || "telegram",
      data.message,
      data.status || "sent",
      data.error_message || null,
      sentDate,
    ],
  );
  if (!result.insertId) return null; // ធ្លាប់បានផ្ញើរួចហើយក្នុងថ្ងៃតែមួយ
  return findReminderLogById(result.insertId);
}

async function deleteReminderLog(logId) {
  const [result] = await db.promise().query(
    `DELETE FROM reminder_logs WHERE log_id = ?`,
    [Number(logId)],
  );
  return result.affectedRows > 0;
}

module.exports = {
  listReminderLogs,
  findReminderLogById,
  createReminderLog,
  deleteReminderLog,
};