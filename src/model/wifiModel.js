const wifi = require("node-wifi");

wifi.init({
    iface: null,
});

const WifiModel = {
    scan: async () => {
        return await wifi.scan();
    },
    connect: async (ssid, password) => {
        return await wifi.connect({ ssid, password });
    },

    getCurrent: async () => {
        return await wifi.getCurrentConnections();
    },
};

module.exports = WifiModel;