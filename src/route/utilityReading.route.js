const {
    getUtilityReadings,
    getUtilityReadingById,
    getLatestReadingByRoom,
    createUtilityReading,
    updateUtilityReading,
    deleteUtilityReading,
} = require('../controller/utilityReading.Controller');

function UtilityReadingRoute(app) {
    app.get('/api/v1/utility-readings', getUtilityReadings);
    app.get('/api/v1/utility-readings/latest/:roomId', getLatestReadingByRoom);
    app.get('/api/v1/utility-readings/:id', getUtilityReadingById);
    app.post('/api/v1/utility-readings', createUtilityReading);
    app.put('/api/v1/utility-readings/:id', updateUtilityReading);
    app.delete('/api/v1/utility-readings/:id', deleteUtilityReading);
}

module.exports = UtilityReadingRoute;