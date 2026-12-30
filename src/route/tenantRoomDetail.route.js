const {
    getTenantRoomDetails,
    getDetailsByRoom,
    getDetailsByTenant,
    getDetailByInvoice,
} = require('../controller/tenantRoomDetail.Controller');

function TenantRoomDetailRoute(app) {
    app.get('/api/v1/tenant-room-details', getTenantRoomDetails);
    app.get('/api/v1/tenant-room-details/room/:roomId', getDetailsByRoom);
    app.get('/api/v1/tenant-room-details/tenant/:tenantId', getDetailsByTenant);
    app.get('/api/v1/tenant-room-details/invoice/:invoiceId', getDetailByInvoice);
}

module.exports = TenantRoomDetailRoute;