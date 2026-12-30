const ExpenseModel = require('../model/expenseModel');

const ALLOWED_CATEGORIES = ['maintenance', 'utilities', 'salary', 'other'];

function parseId(rawId) {
    const id = Number(rawId);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function parseAmount(raw) {
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : null;
}

async function getExpenses(req, res) {
    try {
        const { building_id, category, year, month, search } = req.query;
        const rows = await ExpenseModel.getAllExpenses({
            building_id,
            category,
            year,
            month,
            search,
        });
        return res.status(200).json({ message: 'List of expenses', data: rows });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function getExpenseById(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid expense id' });

        const row = await ExpenseModel.getExpenseById(id);
        if (!row) return res.status(404).json({ message: 'Expense not found' });

        return res.status(200).json({ message: 'Expense details', data: row });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function createExpense(req, res) {
    try {
        const body = req.body || {};
        if (!body.title || !String(body.title).trim() || !body.expense_date) {
            return res.status(400).json({ message: 'title and expense_date are required' });
        }

        const category = body.category || 'maintenance';
        if (!ALLOWED_CATEGORIES.includes(category)) {
            return res.status(400).json({ message: 'Invalid category' });
        }

        const amount = parseAmount(body.amount);
        if (amount === null) {
            return res.status(400).json({ message: 'Invalid amount' });
        }

        const created = await ExpenseModel.createExpense({ ...body, category, amount });
        return res.status(201).json({ message: 'Expense created successfully', data: created });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ message: 'Invalid building_id' });
        }
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function updateExpense(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid expense id' });

        const current = await ExpenseModel.getExpenseById(id);
        if (!current) return res.status(404).json({ message: 'Expense not found' });

        const body = req.body || {};
        if (body.category !== undefined && !ALLOWED_CATEGORIES.includes(body.category)) {
            return res.status(400).json({ message: 'Invalid category' });
        }

        if (body.amount !== undefined && parseAmount(body.amount) === null) {
            return res.status(400).json({ message: 'Invalid amount' });
        }

        const updated = await ExpenseModel.updateExpense(id, current, body);
        return res.status(200).json({ message: 'Expense updated successfully', data: updated });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ message: 'Invalid building_id' });
        }
        return res.status(500).json({ message: 'Server Error' });
    }
}

async function deleteExpense(req, res) {
    try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ message: 'Invalid expense id' });

        const deleted = await ExpenseModel.deleteExpense(id);
        if (!deleted) return res.status(404).json({ message: 'Expense not found' });

        return res.status(200).json({ message: 'Expense deleted successfully', id });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
}

module.exports = {
    getExpenses,
    getExpenseById,
    createExpense,
    updateExpense,
    deleteExpense,
};