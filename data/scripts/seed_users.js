const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcrypt');

/**
 * Seeds the users table
 * @param {sqlite3.Database} db - Database connection
 * @param {boolean} dropTable - Whether to drop the table before seeding
 * @param {boolean} sampleData - Whether to insert sample users
 * @returns {Promise<number>} - Number of records inserted
 */
async function seedUsers(db, dropTable = false, sampleData = false) {
  return new Promise((resolve, reject) => {
    console.log('Seeding users table...');
    
    db.serialize(() => {
      // Drop table if requested
      if (dropTable) {
        db.run('DROP TABLE IF EXISTS users');
      }
      
      // Create table if not exists
      db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        provider TEXT NOT NULL,
        provider_id TEXT NOT NULL,
        email TEXT NOT NULL,
        name TEXT,
        password TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(provider, provider_id)
      )`, async (err) => {
        if (err) {
          console.error('Error creating users table:', err.message);
          return reject(err);
        }
        
        // Add sample data if requested
        if (sampleData) {
          try {
            // Create password for admin user
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash('admin123', salt);
            
            // Insert sample users
            const stmt = db.prepare(
              'INSERT OR IGNORE INTO users (provider, provider_id, email, name, password) VALUES (?, ?, ?, ?, ?)'
            );
            
            stmt.run('local', 'admin', 'admin@example.com', 'Administrator', hashedPassword);
            stmt.run('google', 'sample-google-id', 'google-user@example.com', 'Google User', null);
            
            stmt.finalize();
            
            // Verify count
            db.get('SELECT COUNT(*) as count FROM users', (err, row) => {
              if (err) {
                console.error('Error counting users:', err.message);
                return reject(err);
              }
              console.log(`Inserted ${row.count} sample users`);
              resolve(row.count);
            });
          } catch (err) {
            console.error('Error creating sample users:', err.message);
            reject(err);
          }
        } else {
          console.log('Users table created successfully (no sample data inserted)');
          resolve(0);
        }
      });
    });
  });
}

// Export the function to be used by the main seed file
module.exports = seedUsers;

// Allow direct execution of this seed file
if (require.main === module) {
  try {
    // Check if bcrypt is installed
    require.resolve('bcrypt');
    
    const db = new sqlite3.Database(path.join(__dirname, '../knowledge.db'));
    // Pass true for sampleData when running directly
    seedUsers(db, true, true)
      .then(count => {
        console.log(`Direct execution completed: ${count} records`);
        db.close();
      })
      .catch(err => {
        console.error('Seed failed:', err);
        db.close();
        process.exit(1);
      });
  } catch (err) {
    console.error('Error: bcrypt package is required for seeding users with passwords.');
    console.error('Please install it using: npm install bcrypt');
    process.exit(1);
  }
} 