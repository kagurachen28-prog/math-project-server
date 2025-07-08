/**
 * 数据库配置文件
 */
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Use absolute path for better reliability
const dbPath = path.join(__dirname, '..', '..', 'data', 'knowledge.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  }
  console.log('Connected to the SQLite database at:', dbPath);
});

// Graceful shutdown
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err.message);
    } else {
      console.log('Database connection closed.');
    }
    process.exit(0);
  });
});

module.exports = db;