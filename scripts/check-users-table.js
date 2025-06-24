#!/usr/bin/env node

/**
 * Script to check the structure of the users table
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Database path
const dbPath = path.join(__dirname, '..', 'knowledge.db');

console.log('Checking users table structure...\n');

// Connect to database
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
    process.exit(1);
  }

  // Get table info
  db.all("PRAGMA table_info('users')", (err, columns) => {
    if (err) {
      console.error('Error getting table info:', err);
      db.close();
      process.exit(1);
    }

    console.log('Users table columns:');
    console.log('-------------------');
    columns.forEach(col => {
      console.log(`${col.name} (${col.type})${col.notnull ? ' NOT NULL' : ''}${col.pk ? ' PRIMARY KEY' : ''}${col.dflt_value ? ` DEFAULT ${col.dflt_value}` : ''}`);
    });

    // Check if specific columns exist
    const hasIsAdmin = columns.some(col => col.name === 'is_admin');
    const hasRole = columns.some(col => col.name === 'role');

    console.log('\nColumn existence check:');
    console.log(`- is_admin: ${hasIsAdmin ? 'EXISTS' : 'MISSING'}`);
    console.log(`- role: ${hasRole ? 'EXISTS' : 'MISSING'}`);

    // Get sample data
    db.all('SELECT * FROM users LIMIT 5', (err, rows) => {
      if (err) {
        console.error('Error getting sample data:', err);
      } else {
        console.log('\nSample users:');
        console.log('-------------');
        rows.forEach(row => {
          console.log(JSON.stringify(row, null, 2));
        });
      }

      db.close();
    });
  });
});