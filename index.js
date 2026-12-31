require('dotenv').config();
const express = require('express');
const path = require("path");
const db = require('./src/config/db');

const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use('/assets', express.static(path.join(__dirname, 'src', 'assets')));
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
const { startReminderCron } = require("./src/service/reminderJob");
const UserRoute = require("./src/route/user.route");
const RoomTypeRoute = require("./src/route/roomType.route");
const RoomRoute = require("./src/route/room.route");
const TenantRoute = require('./src/route/tenant.route');
const Contract = require('./src/route/contract.route');
const UntiliPriceroute = require("./src/route/utilityprice.route");
const UtilityReadingRoute = require('./src/route/utilityReading.route');
const InvoiceRoute = require('./src/route/invoice.route');
const PaymentRoute = require('./src/route/payment.route');
const VoucherRoute = require('./src/route/voucher.route');
const MaintenanceRequestRoute = require('./src/route/maintenanceRequest.route');
const ExpenseRoute = require('./src/route/expense.route');
const TenantRoomDetailRoute = require('./src/route/tenantRoomDetail.route');
const DepositRoute = require('./src/route/deposit.route');
const DocumentRoutes = require("./src/route/document.Route");
const ReminderRoute = require("./src/route/reminder.route");
const DepositApplication = require("./src/route/depositApplication.routes");
const TelegramInvoiceroute = require('./src/route/invoiceTelegram.route');
const PaymentCompareRoute = require("./src/route/paymentCompare.route");
const ReportRoute = require("./src/route/report.route");
const MonthlybillRoute = require("./src/route/monthlyBill.routes");
const AuthRoute = require('./src/route/authReset.route');
const Wifiroute = require("./src/route/wifi.route");
const notificationRoute = require("./src/route/notification.route");


notificationRoute(app);




AuthRoute(app);
Wifiroute(app);
MonthlybillRoute(app);
ReportRoute(app);
PaymentCompareRoute(app);
ReminderRoute(app);
startReminderCron();

UserRoute(app);
RoomTypeRoute(app);
RoomRoute(app);
TenantRoute(app);
Contract(app);
UntiliPriceroute(app);
UtilityReadingRoute(app);
InvoiceRoute(app);
PaymentRoute(app);
VoucherRoute(app);
MaintenanceRequestRoute(app);
ExpenseRoute(app);
TenantRoomDetailRoute(app);
DepositRoute(app);
DocumentRoutes(app);
DepositApplication(app);
TelegramInvoiceroute(app);

db.connect((err) => {
    if (err) {
        console.error('Database connection failed:', err.message);
        return;
    }
    console.log('Connected to MySQL database: retail_management');
});

app.listen(PORT, () => {
    console.log(`Server is running: http://localhost:${PORT}/api`);
});