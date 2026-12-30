const {
    getVouchers,
    getVoucherById,
    createVoucher,
    updateVoucher,
    deleteVoucher,
} = require('../controller/voucher.Controller');

function VoucherRoute(app) {
    app.get('/api/v1/vouchers', getVouchers);
    app.get('/api/v1/vouchers/:id', getVoucherById);
    app.post('/api/v1/vouchers', createVoucher);
    app.put('/api/v1/vouchers/:id', updateVoucher);
    app.delete('/api/v1/vouchers/:id', deleteVoucher);
}

module.exports = VoucherRoute;