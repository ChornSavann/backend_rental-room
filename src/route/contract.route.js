const {
    getContracts,
    getContractById,
    createContract,
    updateContract,
    deleteContract,
} = require('../controller/contract.Controller');

function ContractRoute(app) {
    app.get('/api/v1/contract', getContracts);
    app.get('/api/v1/contract/:id', getContractById);
    app.post('/api/v1/contract', createContract);
    app.put('/api/v1/contract/:id', updateContract);
    app.delete('/api/v1/contract/:id', deleteContract);
}

module.exports = ContractRoute;