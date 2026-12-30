const cron = require("node-cron");
const db = require("../config/db");
const { sendTelegramMessage } = require("./telegramService");

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

async function alreadySent(type, refId, sentDate) {
  const [rows] = await db.promise().query(
    `SELECT log_id FROM reminder_logs
     WHERE reminder_type = ? AND ref_id = ? AND sent_date = ? LIMIT 1`,
    [type, Number(refId), sentDate],
  );
  return rows.length > 0;
}

async function saveLog({ type, refId, tenantId, message, status, errorMsg, sentDate }) {
  await db.promise().query(
    `INSERT IGNORE INTO reminder_logs
     (reminder_type, ref_id, tenant_id, channel, message, status, error_message, sent_date)
     VALUES (?, ?, ?, 'telegram', ?, ?, ?, ?)`,
    [type, Number(refId), Number(tenantId), message, status, errorMsg || null, sentDate],
  );
}

async function runDailyReminders() {
  const sentDate = todayStr();
  let sentCount = 0;
  let failedCount = 0;

  // 1. រំលឹកវិក្កយបត្រជិតផុតកំណត់ (<= 3 ថ្ងៃទៀត)
  const [invoices] = await db.promise().query(`
    SELECT i.invoice_id, i.invoice_no, i.total_amount, i.due_date,
           t.id AS tenant_id, t.full_name, t.telegram_chat_id
    FROM invoices i
    JOIN contracts c ON c.contract_id = i.contract_id
    JOIN tenants t ON t.id = c.tenant_id
    WHERE i.status IN ('unpaid', 'partial', 'overdue')
      AND i.due_date IS NOT NULL
      AND i.due_date <= DATE_ADD(CURDATE(), INTERVAL 3 DAY)
      AND t.telegram_chat_id IS NOT NULL
      AND t.telegram_chat_id <> ''
  `);

  for (const inv of invoices) {
    if (await alreadySent("invoice_due", inv.invoice_id, sentDate)) continue;
    const msg =
      `🔔 <b>រំលឹកការបង់ប្រាក់</b>\n` +
      `ជម្រាបសួរ <b>${inv.full_name || "អ្នកជួល"}</b>,\n` +
      `វិក្កយបត្រ <b>${inv.invoice_no || `#${inv.invoice_id}`}</b>\n` +
      `ចំនួនទឹកប្រាក់៖ <b>$${Number(inv.total_amount || 0).toFixed(2)}</b>\n` +
      `ថ្ងៃផុតកំណត់៖ <b>${String(inv.due_date).slice(0, 10)}</b>`;
    try {
      await sendTelegramMessage(inv.telegram_chat_id, msg);
      await saveLog({
        type: "invoice_due",
        refId: inv.invoice_id,
        tenantId: inv.tenant_id,
        message: msg,
        status: "sent",
        sentDate,
      });
      sentCount++;
    } catch (err) {
      await saveLog({
        type: "invoice_due",
        refId: inv.invoice_id,
        tenantId: inv.tenant_id,
        message: msg,
        status: "failed",
        errorMsg: err.message,
        sentDate,
      });
      failedCount++;
    }
  }

  // 2. រំលឹកឯកសារ/ID ជិតផុតកំណត់ (<= 30 ថ្ងៃទៀត)
  const [docs] = await db.promise().query(`
    SELECT d.document_id, d.doc_type, d.title, d.expiry_date,
           t.id AS tenant_id, t.full_name, t.telegram_chat_id
    FROM tenant_documents d
    JOIN tenants t ON t.id = d.tenant_id
    WHERE d.expiry_date IS NOT NULL
      AND d.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
      AND t.telegram_chat_id IS NOT NULL
      AND t.telegram_chat_id <> ''
  `);

  for (const doc of docs) {
    if (await alreadySent("document_expiry", doc.document_id, sentDate)) continue;
    const msg =
      `📄 <b>រំលឹកឯកសារជិតផុតកំណត់</b>\n` +
      `ជម្រាបសួរ <b>${doc.full_name || "អ្នកជួល"}</b>,\n` +
      `ឯកសារ៖ <b>${doc.title || doc.doc_type}</b>\n` +
      `ថ្ងៃផុតកំណត់៖ <b>${String(doc.expiry_date).slice(0, 10)}</b>`;
    try {
      await sendTelegramMessage(doc.telegram_chat_id, msg);
      await saveLog({
        type: "document_expiry",
        refId: doc.document_id,
        tenantId: doc.tenant_id,
        message: msg,
        status: "sent",
        sentDate,
      });
      sentCount++;
    } catch (err) {
      await saveLog({
        type: "document_expiry",
        refId: doc.document_id,
        tenantId: doc.tenant_id,
        message: msg,
        status: "failed",
        errorMsg: err.message,
        sentDate,
      });
      failedCount++;
    }
  }

  return { sentCount, failedCount, sentDate };
}

function startReminderCron() {
  // រត់រាល់ព្រឹក ម៉ោង 8:00 AM
  cron.schedule("0 8 * * *", () => {
    console.log("Running daily automated reminders...");
    runDailyReminders()
      .then((res) => console.log("Reminders done:", res))
      .catch((err) => console.error("Reminders error:", err));
  });
}

module.exports = { runDailyReminders, startReminderCron };