#!/usr/bin/env node

/**
 * Script to set or unset admin status for a user
 * Usage: node set-user-admin.js <email> [true|false]
 * Example: node set-user-admin.js admin@example.com true
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Get command line arguments
const email = process.argv[2];
const isAdmin = process.argv[3] !== 'false'; // Default to true if not specified

if (!email) {
  console.error('Usage: node set-user-admin.js <email> [true|false]');
  console.error('Example: node set-user-admin.js admin@example.com true');
  process.exit(1);
}

// Database path
const dbPath = path.join(__dirname, '..', 'knowledge.db');

console.log(`Setting admin status for ${email} to: ${isAdmin}`);

// Connect to database
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
    process.exit(1);
  }

  // First check if user exists
  db.get(
    'SELECT id, email, name, is_admin FROM users WHERE email = ?',
    [email],
    (err, user) => {
      if (err) {
        console.error('Error finding user:', err);
        db.close();
        process.exit(1);
      }

      if (!user) {
        console.error(`User with email ${email} not found`);
        db.close();
        process.exit(1);
      }

      console.log(`Found user: ${user.name || 'No name'} (${user.email})`);
      console.log(`Current admin status: ${user.is_admin ? 'Admin' : 'Not Admin'}`);

      // Update admin status
      db.run(
        'UPDATE users SET is_admin = ? WHERE email = ?',
        [isAdmin ? 1 : 0, email],
        function(err) {
          if (err) {
            console.error('Error updating user:', err);
            db.close();
            process.exit(1);
          }

          if (this.changes === 0) {
            console.log('No changes made');
          } else {
            console.log(`✓ Successfully ${isAdmin ? 'granted' : 'revoked'} admin privileges`);
          }

          // Verify the change
          db.get(
            'SELECT id, email, name, is_admin FROM users WHERE email = ?',
            [email],
            (err, updatedUser) => {
              if (err) {
                console.error('Error verifying update:', err);
              } else {
                console.log('\nUpdated user info:');
                console.log(`- Email: ${updatedUser.email}`);
                console.log(`- Name: ${updatedUser.name || 'No name'}`);
                console.log(`- Admin: ${updatedUser.is_admin ? 'Yes' : 'No'}`);
              }

              db.close();
            }
          );
        }
      );
    }
  );
});