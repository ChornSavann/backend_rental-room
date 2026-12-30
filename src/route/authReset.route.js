const {
    forgotPassword,
    verifyOtp,
    resetPassword,
} = require('../controller/authReset.Controller');

function AuthRoute(app) {
    app.post('/api/v1/forgot-password', forgotPassword);
    app.post('/api/v1/verify-otp', verifyOtp);
    app.post('/api/v1/reset-password', resetPassword);
}

module.exports = AuthRoute;