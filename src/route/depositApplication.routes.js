const {
    list,
    getById,
    create,
    remove,
} = require("../controller/depositApplication.Controller");

function DepositApplication(app) {
    app.get("/api/v1/deposit-applications", list);
    app.get("/api/v1/deposit-applications/:id", getById);
    app.post("/api/v1/deposit-applications", create);
    app.delete("/api/v1/deposit-applications/:id", remove);
}

module.exports = DepositApplication;