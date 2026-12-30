const {
    getUtilityPrices,
    getCurrentUtilityPrice,
    getUtilityPriceById,
    createUtilityPrice,
    updateUtilityPrice,
    activateUtilityPrice,
    deleteUtilityPrice,
} = require("../controller/utilityPrice.controller");

function UtilityPriceRoute(app) {
    app.get('/api/v1/utility-prices', getUtilityPrices);
    app.get('/api/v1/utility-prices/current', getCurrentUtilityPrice);
    app.get('/api/v1/utility-prices/:id', getUtilityPriceById);
    app.post('/api/v1/utility-prices', createUtilityPrice);
    app.put('/api/v1/utility-prices/:id', updateUtilityPrice);
    app.patch('/api/v1/utility-prices/:id/activate', activateUtilityPrice);
    app.delete('/api/v1/utility-prices/:id', deleteUtilityPrice);
}

module.exports = UtilityPriceRoute;