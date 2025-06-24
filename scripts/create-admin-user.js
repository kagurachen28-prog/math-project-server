#!/usr/bin/env node

/**
 * Script to create an admin user
 * Usage: node create-admin-user.js [email] [password]
 * Default: admin@example.com / admin123
 */

const bcrypt = require('bcrypt');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Get command line arguments
const email = process.argv[2] || 'admin@example.com';
const password = process.argv[3] || 'admin123';
const username = email.split('@')[0];

// Database path
const dbPath = path.join(__dirname, '..', 'knowledge.db');

console.log('Creating admin user...');
console.log(`Email: ${email}`);
console.log(`Username: ${username}`);

// Hash the password
bcrypt.hash(password, 10, (err, hash) => {
  if (err) {
    console.error('Error hashing password:', err);
    process.exit(1);
  }

  // Connect to database
  const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
      console.error('Error opening database:', err);
      process.exit(1);
    }

    // Create user_roles table if it doesn't exist
    db.run(`
      CREATE TABLE IF NOT EXISTS user_roles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        role_name TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES user_profile(id),
        UNIQUE(user_id, role_name)
      )
    `, (err) => {
      if (err) {
        console.error('Error creating user_roles table:', err);
      }

      // Insert or update user
      db.run(
        `INSERT INTO user_profile (username, email, password, created_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(email) DO UPDATE SET
         password = excluded.password,
         username = excluded.username`,
        [username, email, hash],
        function(err) {
          if (err) {
            console.error('Error creating user:', err);
            db.close();
            process.exit(1);
          }

          const userId = this.lastID || this.changes;
          
          // Get user ID if it was an update
          if (this.changes > 0 && !this.lastID) {
            db.get('SELECT id FROM user_profile WHERE email = ?', [email], (err, row) => {
              if (err || !row) {
                console.error('Error getting user ID:', err);
                db.close();
                process.exit(1);
              }
              
              addRoles(db, row.id, email);
            });
          } else {
            addRoles(db, userId, email);
          }
        }
      );
    });
  });
});

function addRoles(db, userId, email) {
  // Add admin role
  db.run(
    'INSERT OR IGNORE INTO user_roles (user_id, role_name) VALUES (?, ?)',
    [userId, 'admin'],
    (err) => {
      if (err) {
        console.error('Error adding admin role:', err);
      }

      // Add teacher role
      db.run(
        'INSERT OR IGNORE INTO user_roles (user_id, role_name) VALUES (?, ?)',
        [userId, 'teacher'],
        (err) => {
          if (err) {
            console.error('Error adding teacher role:', err);
          }

          // Verify the user was created
          db.get(
            `SELECT u.id, u.username, u.email, GROUP_CONCAT(r.role_name) as roles
             FROM user_profile u
             LEFT JOIN user_roles r ON u.id = r.user_id
             WHERE u.email = ?
             GROUP BY u.id`,
            [email],
            (err, row) => {
              if (err) {
                console.error('Error verifying user:', err);
              } else if (row) {
                console.log('\nAdmin user created successfully!');
                console.log('User ID:', row.id);
                console.log('Username:', row.username);
                console.log('Email:', row.email);
                console.log('Roles:', row.roles);
                console.log('\nYou can now login with:');
                console.log(`Email: ${email}`);
                console.log(`Password: ${password}`);
              } else {
                console.error('User was not created');
              }

              db.close();
            }
          );
        }
      );
    }
  );
}