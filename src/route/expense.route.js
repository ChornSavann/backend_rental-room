const {
    getExpenses,
    getExpenseById,
    createExpense,
    updateExpense,
    deleteExpense,
} = require('../controller/expense.Controller');

function ExpenseRoute(app) {
    app.get('/api/v1/expenses', getExpenses);
    app.get('/api/v1/expenses/:id', getExpenseById);
    app.post('/api/v1/expenses', createExpense);
    app.put('/api/v1/expenses/:id', updateExpense);
    app.delete('/api/v1/expenses/:id', deleteExpense);
}

module.exports = ExpenseRoute;