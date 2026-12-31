const NotificationModel = require("../model/notificationModel");

exports.getNotifications = async (req, res) => {
    try {
        const [overdueRows, contractRows, vacantRows] = await Promise.all([
            NotificationModel.getOverdueAlerts(10),
            NotificationModel.getExpiringContractAlerts(30, 10),
            NotificationModel.getVacantRoomAlerts(10),
        ]);

        const notifications = [];

        // 1. Overdue / Unpaid Invoice Alerts
        for (const row of overdueRows) {
            const balance = Number(row.balance || 0).toFixed(2);
            const days = Number(row.days_overdue || 0);
            notifications.push({
                id: `overdue-${row.id}`,
                type: "overdue",
                title: days > 0 ? "ហួសកំណត់បង់ប្រាក់" : "មិនទាន់បង់ប្រាក់",
                message: `បន្ទប់ ${row.room_number || "-"} (${row.name_kh || row.name_en || "-"}) នៅខ្វះ $${balance}`,
                timeAgo: days > 0 ? `ហួស ${days} ថ្ងៃ` : "ខែនេះ",
                to: "/payment-tracker",
                is_read: false,
            });
        }

        // 2. Expiring Contract Alerts
        for (const row of contractRows) {
            const daysLeft = Number(row.days_left || 0);
            notifications.push({
                id: `contract-${row.id}`,
                type: "contract",
                title: "កិច្ចសន្យាជិតផុតកំណត់",
                message: `បន្ទប់ ${row.room_number || "-"} (${row.name_kh || row.name_en || "-"}) នឹងផុតកំណត់ក្នុង ${daysLeft} ថ្ងៃ`,
                timeAgo: `${daysLeft}d left`,
                to: "/contracts",
                is_read: false,
            });
        }

        // 3. Vacant Room Alerts
        for (const row of vacantRows) {
            const daysVacant = Number(row.days_vacant || 0);
            notifications.push({
                id: `vacant-${row.id}`,
                type: "vacant",
                title: "បន្ទប់ទំនេរ",
                message: `បន្ទប់ ${row.room_number || "-"} (ជាន់ ${row.floor || "-"}) កំពុងទំនេរ`,
                timeAgo: daysVacant > 0 ? `${daysVacant} ថ្ងៃ` : "ថ្មីៗ",
                to: "/rooms",
                is_read: false,
            });
        }

        return res.status(200).json({
            success: true,
            count: notifications.length,
            data: notifications,
        });
    } catch (err) {
        console.error("getNotifications error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load notifications",
            error: err.message,
        });
    }
};