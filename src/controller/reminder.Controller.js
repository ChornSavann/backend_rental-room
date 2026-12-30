const {
    listReminderLogs,
    findReminderLogById,
    createReminderLog,
    deleteReminderLog,
} = require("../model/reminderModel");
const { runDailyReminders } = require("../service/reminderJob");

function parseId(val) {
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
}

async function getReminderLogs(req, res) {
    try {
        const rows = await listReminderLogs(req.query || {});
        return res.json({ success: true, data: rows });
    } catch (err) {
        console.error("GET REMINDER LOGS ERROR:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

async function getReminderLog(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) {
            return res.status(400).json({ success: false, message: "Invalid log id" });
        }
        const row = await findReminderLogById(id);
        if (!row) {
            return res.status(404).json({ success: false, message: "Reminder log not found" });
        }
        return res.json({ success: true, data: row });
    } catch (err) {
        console.error("GET REMINDER LOG ERROR:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

async function addReminderLog(req, res) {
    try {
        const body = req.body || {};
        if (!body.reminder_type || !body.ref_id || !body.tenant_id || !body.message) {
            return res.status(400).json({
                success: false,
                message: "reminder_type, ref_id, tenant_id, and message are required",
            });
        }
        const created = await createReminderLog(body);
        if (!created) {
            return res.status(409).json({
                success: false,
                message: "Reminder already logged for this date",
            });
        }
        return res.status(201).json({ success: true, data: created });
    } catch (err) {
        console.error("ADD REMINDER LOG ERROR:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

async function removeReminderLog(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) {
            return res.status(400).json({ success: false, message: "Invalid log id" });
        }
        const ok = await deleteReminderLog(id);
        if (!ok) {
            return res.status(404).json({ success: false, message: "Reminder log not found" });
        }
        return res.json({ success: true, message: "Reminder log deleted" });
    } catch (err) {
        console.error("DELETE REMINDER LOG ERROR:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

async function triggerRemindersNow(req, res) {
    try {
        const result = await runDailyReminders();
        return res.json({ success: true, data: result });
    } catch (err) {
        console.error("RUN REMINDERS ERROR:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getReminderLogs,
    getReminderLog,
    addReminderLog,
    removeReminderLog,
    triggerRemindersNow,
};