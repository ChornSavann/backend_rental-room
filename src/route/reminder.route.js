const {
    getReminderLogs,
    getReminderLog,
    addReminderLog,
    removeReminderLog,
    triggerRemindersNow,
} = require("../controller/reminder.Controller");

function ReminderRoute(app) {
    app.get("/api/v1/reminders/logs", getReminderLogs);
    app.get("/api/v1/reminders/logs/:id", getReminderLog);
    app.post("/api/v1/reminders/logs", addReminderLog);
    app.delete("/api/v1/reminders/logs/:id", removeReminderLog);
    app.post("/api/v1/reminders/run-now", triggerRemindersNow);
}

module.exports = ReminderRoute;