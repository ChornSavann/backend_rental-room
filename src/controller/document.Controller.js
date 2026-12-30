const {
  listDocuments,
  findDocumentById,
  createDocument,
  updateDocument,
  deleteDocument,
} = require("../model/documentModel");

function parseId(val) {
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
}

async function getDocuments(req, res) {
  try {
    const rows = await listDocuments(req.query || {});
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error("GET DOCUMENTS ERROR:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
}

async function getDocument(req, res) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Invalid document id" });
    const row = await findDocumentById(id);
    if (!row) return res.status(404).json({ success: false, message: "Document not found" });
    return res.json({ success: true, data: row });
  } catch (err) {
    console.error("GET DOCUMENT ERROR:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
}

async function addDocument(req, res) {
  try {
    const body = req.body || {};
    if (!body.tenant_id) {
      return res.status(400).json({ success: false, message: "tenant_id is required" });
    }

    const uploadedFile = req.file;
    const fileUrl = uploadedFile
      ? `/uploads/documents/${uploadedFile.filename}`
      : body.file_url;

    if (!fileUrl) {
      return res.status(400).json({ success: false, message: "File or file_url is required" });
    }

    const userId = req.user?.user_id ?? req.user?.id ?? null;
    const created = await createDocument({
      ...body,
      file_url: fileUrl,
      file_name: uploadedFile ? uploadedFile.originalname : body.file_name || null,
      uploaded_by: userId,
    });
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    console.error("ADD DOCUMENT ERROR:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
}

async function editDocument(req, res) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Invalid document id" });

    const existing = await findDocumentById(id);
    if (!existing) return res.status(404).json({ success: false, message: "Document not found" });

    const body = req.body || {};
    const uploadedFile = req.file;
    const fileUrl = uploadedFile
      ? `/uploads/documents/${uploadedFile.filename}`
      : body.file_url || null;

    const updated = await updateDocument(id, {
      tenant_id: body.tenant_id ?? existing.tenant_id,
      contract_id: body.contract_id !== undefined ? body.contract_id : existing.contract_id,
      doc_type: body.doc_type ?? existing.doc_type,
      doc_number: body.doc_number !== undefined ? body.doc_number : existing.doc_number,
      title: body.title !== undefined ? body.title : existing.title,
      file_url: fileUrl,
      file_name: uploadedFile ? uploadedFile.originalname : body.file_name || null,
      expiry_date: body.expiry_date !== undefined ? body.expiry_date : existing.expiry_date,
      notes: body.notes !== undefined ? body.notes : existing.notes,
    });
    return res.json({ success: true, data: updated });
  } catch (err) {
    console.error("EDIT DOCUMENT ERROR:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
}

async function removeDocument(req, res) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Invalid document id" });
    const ok = await deleteDocument(id);
    if (!ok) return res.status(404).json({ success: false, message: "Document not found" });
    return res.json({ success: true, message: "Document deleted" });
  } catch (err) {
    console.error("DELETE DOCUMENT ERROR:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
  getDocuments,
  getDocument,
  addDocument,
  editDocument,
  removeDocument,
};