const {
  getMaintenanceRequests,
  getMaintenanceRequestById,
  createMaintenanceRequest,
  updateMaintenanceRequest,
  deleteMaintenanceRequest,
} = require('../controller/maintenanceRequest.Controller');

function MaintenanceRequestRoute(app) {
  app.get('/api/v1/maintenance-requests', getMaintenanceRequests);
  app.get('/api/v1/maintenance-requests/:id', getMaintenanceRequestById);
  app.post('/api/v1/maintenance-requests', createMaintenanceRequest);
  app.put('/api/v1/maintenance-requests/:id', updateMaintenanceRequest);
  app.delete('/api/v1/maintenance-requests/:id', deleteMaintenanceRequest);
}

module.exports = MaintenanceRequestRoute;