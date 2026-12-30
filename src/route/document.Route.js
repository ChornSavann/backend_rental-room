const path = require("path");
const fs = require("fs");
const multer = require("multer");
const {
    getDocuments,
    getDocument,
    addDocument,
    editDocument,
    removeDocument,
} = require("../controller/document.Controller");

const uploadDir = path.join(process.cwd(), "uploads", "documents");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (_, __, cb) => cb(null, uploadDir),
    filename: (_, file, cb) => {
        const ext = path.extname(file.originalname || "").toLowerCase();
        const safeName = `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
        cb(null, safeName);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

function DocumentRoute(app) {
    app.get("/api/v1/documents", getDocuments);
    app.get("/api/v1/documents/:id", getDocument);
    app.post("/api/v1/documents", upload.single("file"), addDocument);
    app.put("/api/v1/documents/:id", upload.single("file"), editDocument);
    app.delete("/api/v1/documents/:id", removeDocument);
}

module.exports = DocumentRoute;