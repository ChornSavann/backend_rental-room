const ReportController = require("../controller/report.Controller");
const ProfitLossController = require("../controller/profitLoss.Controller");

function ReportRoute(app) {
    app.get("/api/v1/reports/invoices", ReportController.invoiceReport);
    app.get("/api/v1/reports/payments", ReportController.paymentReport);
    app.get("/api/v1/reports/deposits", ReportController.depositReport);
    app.get(
        "/api/v1/reports/deposit-applications",
        ReportController.depositApplicationsReport
    );
    app.get(
        "/api/v1/reports/reconciliation",
        ReportController.reconciliationReport
    );
    app.get("/api/v1/reports/expenses", ReportController.expenseReport);
    app.get(
        "/api/v1/reports/analytics-charts",
        ReportController.analyticsChartsReport
    );
    app.get("/api/v1/reports/profit-lose", ProfitLossController.getProfitLossReport);
}

module.exports = ReportRoute;