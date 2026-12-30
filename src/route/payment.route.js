const {
    getPayments,
    getPaymentById,
    createPayment,
    updatePayment,
    deletePayment,
} = require('../controller/payment.Controller');

function PaymentRoute(app) {
    app.get('/api/v1/payments', getPayments);
    app.get('/api/v1/payments/:id', getPaymentById);
    app.post('/api/v1/payments', createPayment);
    app.put('/api/v1/payments/:id', updatePayment);
    app.delete('/api/v1/payments/:id', deletePayment);
}

module.exports = PaymentRoute;