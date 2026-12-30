const mysql = require('mysql2');

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'retail_management',
    dateStrings: true,
});



module.exports = db;