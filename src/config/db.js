const mysql = require('mysql2');

const db = mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3307,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'Admin123',
    database: process.env.DB_NAME || 'retail_management',
    dateStrings: true,
    allowPublicKeyRetrieval: true, // <-- បន្ថែមបន្ទាត់នេះ
    ssl: false,                    // <-- បន្ថែមបន្ទាត់នេះ
});

module.exports = db;