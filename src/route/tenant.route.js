const {
    getTenants,
    getTenantById,
    createTenant,
    updateTenant,
    deleteTenant,
} = require('../controller/tenant.Controller');

function TenantRoute(app) {
    app.get('/api/v1/tenant', getTenants);
    app.get('/api/v1/tenant/:id', getTenantById);
    app.post('/api/v1/tenant', createTenant);
    app.put('/api/v1/tenant/:id', updateTenant);
    app.delete('/api/v1/tenant/:id', deleteTenant);
}

module.exports = TenantRoute;