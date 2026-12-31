const { scanNetworks, connectNetwork, getCurrentConnection } = require("../controller/wifi.Controller");

function WifiRoute(app) {
    app.get("/api/v1/wifi/scan", scanNetworks);
    app.post("/api/v1/wifi/connect", connectNetwork);
    app.get("/api/v1/wifi/current", getCurrentConnection);

}

module.exports = WifiRoute;