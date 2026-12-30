const { getPaymentCompare } = require("../controller/paymentCompare.controller");

function PaymentCompareRoute(app) {
  app.get("/api/v1/invoices/payment-compare", getPaymentCompare);
}

module.exports = PaymentCompareRoute;