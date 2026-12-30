const {
  listDeposits,
  getDeposit,
  storeDeposit,
  settleDeposit,
  getDepositReceipt,
  destroyDeposit,
} = require("../controller/deposit.Controller");

// Optional: ដាក់ middleware ប្រសិនបើ app របស់អ្នកមាន auth
// const { verifyToken } = require("../middleware/authMiddleware");

function DepositRoute(app) {
  app.get("/api/v1/deposits", listDeposits);
  app.get("/api/v1/deposits/:id/receipt", getDepositReceipt);
  app.get("/api/v1/deposits/:id", getDeposit);
  app.post("/api/v1/deposits", storeDeposit);
  app.post("/api/v1/deposits/:id/settle", settleDeposit);
  app.delete("/api/v1/deposits/:id", destroyDeposit);
}

module.exports = DepositRoute;