const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'kodbank.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    // Create Bank_Users table
    db.run(`CREATE TABLE IF NOT EXISTS Bank_Users (
        customer_id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_name TEXT NOT NULL,
        customer_password TEXT NOT NULL,
        balance REAL DEFAULT 0.0,
        email_id TEXT UNIQUE NOT NULL
    )`);

    // Create Bank_User_JWT table
    db.run(`CREATE TABLE IF NOT EXISTS Bank_User_JWT (
        token_id INTEGER PRIMARY KEY AUTOINCREMENT,
        token_value TEXT NOT NULL,
        customer_id INTEGER,
        expiry TEXT NOT NULL,
        FOREIGN KEY (customer_id) REFERENCES Bank_Users(customer_id)
    )`);

    // Create Transfers table
    db.run(`CREATE TABLE IF NOT EXISTS Transfers (
        transfer_id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender_id INTEGER,
        recipient_email TEXT NOT NULL,
        amount REAL NOT NULL,
        timestamp TEXT NOT NULL,
        FOREIGN KEY (sender_id) REFERENCES Bank_Users(customer_id)
    )`);

    console.log('Database initialized successfully.');
});

module.exports = db;
