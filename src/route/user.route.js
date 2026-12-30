const path = require("path");
const fs = require("fs");
const multer = require("multer");
const { USER_IMAGE_DIR } = require("../model/userModel");
const {
    getUsers,
    createUser,
    updateUser,
    deleteUser,
    loginUser,
} = require("../controller/user.controller");

// ធានាថា folder assets/users មានស្រាប់
if (!fs.existsSync(USER_IMAGE_DIR)) {
    fs.mkdirSync(USER_IMAGE_DIR, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, USER_IMAGE_DIR);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const uniqueName = `user-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
        cb(null, uniqueName);
    },
});

const fileFilter = (req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp|gif/;
    const extOk = allowed.test(path.extname(file.originalname).toLowerCase());
    const mimeOk = allowed.test(file.mimetype);
    if (extOk && mimeOk) {
        cb(null, true);
    } else {
        cb(new Error("Only image files (jpg, png, webp, gif) are allowed"));
    }
};

const uploadUserImage = multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 }, // កំណត់ទំហំអតិបរមា 5MB
});

function handleUpload(req, res, next) {
    uploadUserImage.single("image")(req, res, (err) => {
        if (err) {
            return res.status(400).json({
                message: err.message || "Image upload failed",
            });
        }
        next();
    });
}

function UserRoute(app) {
    app.get("/api/v1/users", getUsers);
    app.post("/api/v1/users/login", loginUser);
    app.post("/api/v1/users", handleUpload, createUser);
    app.put("/api/v1/users/:id", handleUpload, updateUser);
    app.delete("/api/v1/users/:id", deleteUser);
}

module.exports = UserRoute;