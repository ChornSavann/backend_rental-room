const notificationController = require("../controller/notification.Controller");

// Optional: add your auth middleware if required
// const { verifyToken } = require("../middlewares/authMiddleware");

function notificationRoute(app) {
    app.get("/api/v1/notifications", notificationController.getNotifications);
    // ឬបើប្រើ verifyToken៖
    // app.get("/api/v1/notifications", verifyToken, notificationController.getNotifications);
}

module.exports = notificationRoute;