/**
 * Database connection module
 * 
 * This module provides a centralized database connection for the application.
 * It creates and exports a single SQLite database connection instance.
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Create the database connection
const db = new sqlite3.Database(path.join(__dirname, '../knowledge.db'), (err) => {
  if (err) {
    console.error('Error connecting to database:', err.message);
  } else {
    console.log('Connected to the SQLite database.');
  }
});

// Export the database connection
module.exports = db;