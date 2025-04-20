/**
 * Migration Script - Knowledge Points Internationalization
 * 
 * This script creates the new tables needed for i18n support:
 * - categories: Language-neutral category keys
 * - subcategories: Language-neutral subcategory keys
 * - knowledge_points_i18n: Language-neutral knowledge points
 * 
 * Note: This script does NOT modify any existing tables,
 * allowing both old and new systems to run in parallel.
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

/**
 * Creates the new i18n tables for knowledge points
 * @param {sqlite3.Database} db - Database connection
 * @returns {Promise<void>}
 */
async function createI18nTables(db) {
  return new Promise((resolve, reject) => {
    console.log('Creating i18n tables for knowledge points...');
    
    db.serialize(() => {
      // Create categories table (language neutral with keys)
      db.run(`CREATE TABLE IF NOT EXISTS categories (
        key VARCHAR(50) PRIMARY KEY,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`, (err) => {
        if (err) {
          console.error('Error creating categories table:', err.message);
          return reject(err);
        }
        console.log('Categories table created successfully');
      });
      
      // Create subcategories table (language neutral with keys)
      db.run(`CREATE TABLE IF NOT EXISTS subcategories (
        key VARCHAR(50) PRIMARY KEY,
        category_key VARCHAR(50) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(category_key) REFERENCES categories(key) ON DELETE CASCADE,
        UNIQUE(key, category_key)
      )`, (err) => {
        if (err) {
          console.error('Error creating subcategories table:', err.message);
          return reject(err);
        }
        console.log('Subcategories table created successfully');
      });
      
      // Create knowledge_points_i18n table (language neutral)
      db.run(`CREATE TABLE IF NOT EXISTS knowledge_points_i18n (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_key VARCHAR(50) NOT NULL,
        subcategory_key VARCHAR(50) NOT NULL,
        content_key VARCHAR(100) NOT NULL,
        original_id INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(category_key) REFERENCES categories(key) ON DELETE CASCADE,
        FOREIGN KEY(subcategory_key) REFERENCES subcategories(key) ON DELETE CASCADE,
        FOREIGN KEY(original_id) REFERENCES knowledge_points(id),
        UNIQUE(content_key)
      )`, (err) => {
        if (err) {
          console.error('Error creating knowledge_points_i18n table:', err.message);
          return reject(err);
        }
        console.log('Knowledge points i18n table created successfully');
      });

      // Create indexes for performance
      db.run(`CREATE INDEX IF NOT EXISTS idx_kp_i18n_category ON knowledge_points_i18n(category_key)`, (err) => {
        if (err) console.error('Error creating index on category_key:', err.message);
      });
      
      db.run(`CREATE INDEX IF NOT EXISTS idx_kp_i18n_subcategory ON knowledge_points_i18n(subcategory_key)`, (err) => {
        if (err) console.error('Error creating index on subcategory_key:', err.message);
      });
      
      db.run(`CREATE INDEX IF NOT EXISTS idx_subcat_category ON subcategories(category_key)`, (err) => {
        if (err) console.error('Error creating index on subcategories.category_key:', err.message);
      });

      console.log('All i18n tables and indexes created successfully');
      resolve();
    });
  });
}

/**
 * Rollback function to drop the newly created tables
 * @param {sqlite3.Database} db - Database connection
 * @returns {Promise<void>}
 */
async function rollbackI18nTables(db) {
  return new Promise((resolve, reject) => {
    console.log('Rolling back i18n tables...');
    
    db.serialize(() => {
      // Drop tables in reverse order of dependencies
      db.run('DROP TABLE IF EXISTS knowledge_points_i18n', (err) => {
        if (err) console.error('Error dropping knowledge_points_i18n:', err.message);
      });
      
      db.run('DROP TABLE IF EXISTS subcategories', (err) => {
        if (err) console.error('Error dropping subcategories:', err.message);
      });
      
      db.run('DROP TABLE IF EXISTS categories', (err) => {
        if (err) console.error('Error dropping categories:', err.message);
      });
      
      console.log('Rollback completed');
      resolve();
    });
  });
}

// Export the functions to be used by other scripts
module.exports = {
  createI18nTables,
  rollbackI18nTables
};

// Allow direct execution of this migration file
if (require.main === module) {
  const db = new sqlite3.Database(path.join(__dirname, '../../knowledge.db'));
  
  // Check for --rollback flag
  const shouldRollback = process.argv.includes('--rollback');
  
  if (shouldRollback) {
    rollbackI18nTables(db)
      .then(() => {
        console.log('Rollback completed successfully');
        db.close();
      })
      .catch(err => {
        console.error('Rollback failed:', err);
        db.close();
        process.exit(1);
      });
  } else {
    createI18nTables(db)
      .then(() => {
        console.log('Migration completed successfully');
        db.close();
      })
      .catch(err => {
        console.error('Migration failed:', err);
        db.close();
        process.exit(1);
      });
  }
}