const {
    getRoomTypeById,
    getRoomTypes,
    createRoomType,
    updateRoomType,
    deleteRoomType,
} = require('../controller/roomType.Controller');

function RoomTypeRoute(app) {
    app.get('/api/v1/roomtype', getRoomTypes);
    app.get('/api/v1/roomtype/:id', getRoomTypeById);
    app.post('/api/v1/roomtype', createRoomType);
    app.put('/api/v1/roomtype/:id', updateRoomType);
    app.delete('/api/v1/roomtype/:id', deleteRoomType);
}

module.exports = RoomTypeRoute;