const {
    listMonthlyBills,
    getMonthlyBillSummary,
    getMonthlyBillById,
    createMonthlyBill,
    updateMonthlyBill,
    deleteMonthlyBill,
} = require("../controller/monthlyBill.Controller");

function MonthlybillRoute(app) {
    app.get("/api/v1/monthly-bills/summary", getMonthlyBillSummary);
    app.get("/api/v1/monthly-bills", listMonthlyBills);
    app.get("/api/v1/monthly-bills/:id", getMonthlyBillById);
    app.post("/api/v1/monthly-bills", createMonthlyBill);
    app.put("/api/v1/monthly-bills/:id", updateMonthlyBill);
    app.delete("/api/v1/monthly-bills/:id", deleteMonthlyBill);
}

module.exports = MonthlybillRoute;