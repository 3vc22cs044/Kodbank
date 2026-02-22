const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.resolve(__dirname, 'kodbank.db');
const db = new sqlite3.Database(dbPath);

console.log('--- Database Check ---');

db.serialize(() => {
    console.log('\n- Bank_Users:');
    db.all('SELECT customer_id, customer_name, email_id, balance FROM Bank_Users', [], (err, rows) => {
        if (err) console.error(err);
        else console.table(rows);
    });

    console.log('\n- Transfers:');
    db.all('SELECT * FROM Transfers', [], (err, rows) => {
        if (err) console.error(err);
        else if (rows.length === 0) console.log('No transfers found.');
        else console.table(rows);
    });

    console.log('\n- Bank_User_JWT:');
    db.all('SELECT customer_id, token_id, expiry FROM Bank_User_JWT', [], (err, rows) => {
        if (err) console.error(err);
        else console.table(rows);
        db.close();
    });
});
