#!/usr/bin/env node

/**
 * Script to add is_admin field to users table
 * Usage: node add-is-admin-field.js
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Database path
const dbPath = path.join(__dirname, '..', 'knowledge.db');

console.log('Adding is_admin field to users table...');

// Connect to database
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
    process.exit(1);
  }

  console.log('Connected to database');

  // Check if column already exists
  db.get(
    "SELECT COUNT(*) as count FROM pragma_table_info('users') WHERE name='is_admin'",
    (err, row) => {
      if (err) {
        console.error('Error checking column existence:', err);
        db.close();
        process.exit(1);
      }

      if (row.count > 0) {
        console.log('is_admin column already exists');
        db.close();
        return;
      }

      // Add is_admin column
      db.run(
        'ALTER TABLE users ADD COLUMN is_admin BOOLEAN DEFAULT FALSE',
        (err) => {
          if (err) {
            console.error('Error adding is_admin column:', err);
            db.close();
            process.exit(1);
          }

          console.log('✓ Added is_admin column');

          // Update existing admin users based on role
          db.run(
            "UPDATE users SET is_admin = 1 WHERE role = 'admin'",
            function(err) {
              if (err) {
                console.error('Error updating admin users:', err);
              } else {
                console.log(`✓ Updated ${this.changes} existing admin users`);
              }

              // Create index
              db.run(
                'CREATE INDEX IF NOT EXISTS idx_users_is_admin ON users(is_admin)',
                (err) => {
                  if (err) {
                    console.error('Error creating index:', err);
                  } else {
                    console.log('✓ Created index on is_admin column');
                  }

                  // Verify the migration
                  db.all(
                    'SELECT id, email, name, role, is_admin FROM users WHERE is_admin = 1',
                    (err, rows) => {
                      if (err) {
                        console.error('Error verifying migration:', err);
                      } else {
                        console.log('\nAdmin users:');
                        if (rows.length === 0) {
                          console.log('No admin users found');
                        } else {
                          rows.forEach(row => {
                            console.log(`- ${row.email} (${row.name || 'No name'}) [role: ${row.role}]`);
                          });
                        }
                      }

                      console.log('\nMigration completed successfully!');
                      db.close();
                    }
                  );
                }
              );
            }
          );
        }
      );
    }
  );
});

// Handle errors
db.on('error', (err) => {
  console.error('Database error:', err);
});