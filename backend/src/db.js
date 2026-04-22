// backend/src/db.js
const Database = require("better-sqlite3");
const path = require("path");

const dbPath = process.env.DB_PATH || path.join(__dirname, "..", "voting.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    wallet_address TEXT UNIQUE NOT NULL,
    is_admin INTEGER DEFAULT 0,
    approved_onchain INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Bootstrap an admin account if env vars are set and no admin exists.
const adminUsername = process.env.BOOTSTRAP_ADMIN_USERNAME;
const adminPasswordHash = process.env.BOOTSTRAP_ADMIN_PASSWORD_HASH;
const adminWallet = process.env.BOOTSTRAP_ADMIN_WALLET;

if (adminUsername && adminPasswordHash && adminWallet) {
  const existing = db.prepare("SELECT 1 FROM users WHERE is_admin = 1").get();
  if (!existing) {
    db.prepare(
      "INSERT OR IGNORE INTO users (username, password_hash, wallet_address, is_admin, approved_onchain) VALUES (?, ?, ?, 1, 1)"
    ).run(adminUsername, adminPasswordHash, adminWallet.toLowerCase());
    console.log("Bootstrapped admin user:", adminUsername);
  }
}

module.exports = {
  insertUser: db.prepare(
    "INSERT INTO users (username, password_hash, wallet_address, is_admin, approved_onchain) VALUES (?, ?, ?, ?, ?)"
  ),
  getUserByUsername: db.prepare("SELECT * FROM users WHERE username = ?"),
  getUserByWallet: db.prepare("SELECT * FROM users WHERE wallet_address = ?"),
  markApproved: db.prepare("UPDATE users SET approved_onchain = 1 WHERE id = ?"),
  listPending: db.prepare(
    "SELECT id, username, wallet_address, created_at FROM users WHERE approved_onchain = 0 AND is_admin = 0 ORDER BY created_at ASC"
  ),
};
