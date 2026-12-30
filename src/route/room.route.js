const {
    getRooms,
    getRoomById,
    createRoom,
    updateRoom,
    deleteRoom,
} = require('../controller/room.Controller');

function RoomRoute(app) {
    app.get('/api/v1/room', getRooms);
    app.get('/api/v1/room/:id', getRoomById);
    app.post('/api/v1/room', createRoom);
    app.put('/api/v1/room/:id', updateRoom);
    app.delete('/api/v1/room/:id', deleteRoom);
}

module.exports = RoomRoute;