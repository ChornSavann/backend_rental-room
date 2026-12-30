const db = require("../config/db");

async function listDocuments({ tenant_id, doc_type, expiring_days, search } = {}) {
  const where = [];
  const params = [];

  if (tenant_id) {
    where.push("d.tenant_id = ?");
    params.push(Number(tenant_id));
  }
  if (doc_type) {
    where.push("d.doc_type = ?");
    params.push(doc_type);
  }
  if (expiring_days !== undefined && expiring_days !== "") {
    where.push("d.expiry_date IS NOT NULL AND d.expiry_date <= DATE_ADD(CURDATE(), INTERVAL ? DAY)");
    params.push(Number(expiring_days));
  }
  if (search) {
    const kw = `%${String(search).trim()}%`;
    where.push("(d.doc_number LIKE ? OR d.title LIKE ? OR d.file_name LIKE ?)");
    params.push(kw, kw, kw);
  }

  const sql = `
    SELECT d.*
    FROM tenant_documents d
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY d.document_id DESC
  `;
  const [rows] = await db.promise().query(sql, params);
  return rows;
}

async function findDocumentById(documentId) {
  const [rows] = await db.promise().query(
    `SELECT * FROM tenant_documents WHERE document_id = ? LIMIT 1`,
    [Number(documentId)],
  );
  return rows[0] || null;
}

async function createDocument(data) {
  const [result] = await db.promise().query(
    `INSERT INTO tenant_documents (
      tenant_id, contract_id, doc_type, doc_number, title,
      file_url, file_name, expiry_date, notes, uploaded_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      Number(data.tenant_id),
      data.contract_id ? Number(data.contract_id) : null,
      data.doc_type || "id_card",
      data.doc_number || null,
      data.title || null,
      data.file_url,
      data.file_name || null,
      data.expiry_date || null,
      data.notes || null,
      data.uploaded_by ? Number(data.uploaded_by) : null,
    ],
  );
  return findDocumentById(result.insertId);
}

async function updateDocument(documentId, data) {
  await db.promise().query(
    `UPDATE tenant_documents
     SET
       tenant_id = ?,
       contract_id = ?,
       doc_type = ?,
       doc_number = ?,
       title = ?,
       file_url = COALESCE(?, file_url),
       file_name = COALESCE(?, file_name),
       expiry_date = ?,
       notes = ?
     WHERE document_id = ?`,
    [
      Number(data.tenant_id),
      data.contract_id ? Number(data.contract_id) : null,
      data.doc_type || "id_card",
      data.doc_number || null,
      data.title || null,
      data.file_url || null,
      data.file_name || null,
      data.expiry_date || null,
      data.notes || null,
      Number(documentId),
    ],
  );
  return findDocumentById(documentId);
}

async function deleteDocument(documentId) {
  const [result] = await db.promise().query(
    `DELETE FROM tenant_documents WHERE document_id = ?`,
    [Number(documentId)],
  );
  return result.affectedRows > 0;
}

module.exports = {
  listDocuments,
  findDocumentById,
  createDocument,
  updateDocument,
  deleteDocument,
};