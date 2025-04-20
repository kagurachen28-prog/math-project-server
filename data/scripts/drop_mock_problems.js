const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Connect to the database
const dbPath = path.join(__dirname, '../../knowledge.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to database:', err.message);
    process.exit(1);
  }
  console.log('Connected to the database.');
});

// Drop the mock_problems table
db.run('DROP TABLE IF EXISTS mock_problems', (err) => {
  if (err) {
    console.error('Error dropping mock_problems table:', err.message);
    process.exit(1);
  }
  console.log('Successfully dropped mock_problems table');
  
  // Close the database connection
  db.close((err) => {
    if (err) {
      console.error('Error closing database connection:', err.message);
    } else {
      console.log('Database connection closed.');
    }
  });
});