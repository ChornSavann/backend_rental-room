const {
  getInvoices,
  getInvoiceById,
  createInvoice,
  updateInvoice,
  deleteInvoice,
} = require('../controller/invoice.Controller');

function InvoiceRoute(app) {
  app.get('/api/v1/invoices', getInvoices);
  app.get('/api/v1/invoices/:id', getInvoiceById);
  app.post('/api/v1/invoices', createInvoice);
  app.put('/api/v1/invoices/:id', updateInvoice);
  app.delete('/api/v1/invoices/:id', deleteInvoice);
}

module.exports = InvoiceRoute;