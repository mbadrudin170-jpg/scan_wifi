import * as SQLite from 'expo-sqlite';

// Buka database (auto-create kalau belum ada)
const db = SQLite.openDatabaseSync('app.db');

// Sync API (recommended untuk simplicity)
db.execSync(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE
  );
`);

// Insert
db.runSync('INSERT INTO users (name, email) VALUES (?, ?)', ['Budi', 'budi@email.com']);

// Query semua
const rows = db.getAllSync('SELECT * FROM users');
console.log(rows); // [{id: 1, name: 'Budi', email: 'budi@email.com'}, ...]

// Query satu
const user = db.getFirstSync('SELECT * FROM users WHERE id = ?', [1]);

// Update
db.runSync('UPDATE users SET name = ? WHERE id = ?', ['Budi Updated', 1]);

// Delete
db.runSync('DELETE FROM users WHERE id = ?', [1]);

// Tutup (opsional, Expo handle saat app close)
db.closeSync();
