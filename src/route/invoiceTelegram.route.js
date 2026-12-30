const { sendInvoiceToTelegram } = require("../controller/invoiceTelegram.Controller");

function TelegramInvoiceRoute(app) {
    app.post("/api/v1/invoices/:id/send-telegram", sendInvoiceToTelegram);
}

module.exports = TelegramInvoiceRoute;