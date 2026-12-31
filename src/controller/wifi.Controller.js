const WifiModel = require("../model/wifiModel");

const WifiController = {
    
    scanNetworks: async (req, res) => {
        try {
            const networks = await WifiModel.scan();
            res.status(200).json({
                success: true,
                data: networks,
            });
        } catch (err) {
            res.status(500).json({
                success: false,
                error: err.message,
            });
        }
    },


    connectNetwork: async (req, res) => {
        try {
            const { ssid, password } = req.body;

            if (!ssid) {
                return res.status(400).json({
                    success: false,
                    error: "សូមបញ្ចូលឈ្មោះ Wi-Fi (SSID)",
                });
            }

            await WifiModel.connect(ssid, password);
            res.status(200).json({
                success: true,
                message: `បានភ្ជាប់ទៅកាន់ ${ssid} ដោយជោគជ័យ`,
            });
        } catch (err) {
            res.status(500).json({
                success: false,
                error: err.message,
            });
        }
    },


    getCurrentConnection: async (req, res) => {
        try {
            const current = await WifiModel.getCurrent();
            res.status(200).json({
                success: true,
                data: current,
            });
        } catch (err) {
            res.status(500).json({
                success: false,
                error: err.message,
            });
        }
    },
};

module.exports = WifiController;