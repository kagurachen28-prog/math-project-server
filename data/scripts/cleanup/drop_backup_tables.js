/**
 * Cleanup script to drop backup tables after validating migration is complete
 * IMPORTANT: Only run this after validate_migration.js confirms successful migration
 */

const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

/**
 * Drop all backup tables
 */
function dropBackupTables() {
  console.log('Starting backup tables cleanup...');
  
  // Start a transaction
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // Drop categories_backup
    db.run('DROP TABLE IF EXISTS categories_backup', function(err) {
      if (err) {
        console.error('Error dropping categories_backup table:', err.message);
        db.run('ROLLBACK');
        return;
      }
      console.log('✅ Dropped categories_backup table');
    });
    
    // Drop subcategories_backup
    db.run('DROP TABLE IF EXISTS subcategories_backup', function(err) {
      if (err) {
        console.error('Error dropping subcategories_backup table:', err.message);
        db.run('ROLLBACK');
        return;
      }
      console.log('✅ Dropped subcategories_backup table');
    });
    
    // Drop knowledge_points_backup
    db.run('DROP TABLE IF EXISTS knowledge_points_backup', function(err) {
      if (err) {
        console.error('Error dropping knowledge_points_backup table:', err.message);
        db.run('ROLLBACK');
        return;
      }
      console.log('✅ Dropped knowledge_points_backup table');
    });
    
    // Drop knowledge_points_i18n_backup
    db.run('DROP TABLE IF EXISTS knowledge_points_i18n_backup', function(err) {
      if (err) {
        console.error('Error dropping knowledge_points_i18n_backup table:', err.message);
        db.run('ROLLBACK');
        return;
      }
      console.log('✅ Dropped knowledge_points_i18n_backup table');
    });
    
    // Commit the transaction
    db.run('COMMIT', function(err) {
      if (err) {
        console.error('Error committing transaction:', err.message);
        db.run('ROLLBACK');
        return;
      }
      console.log('\n✅ All backup tables successfully dropped');
      console.log('Database cleanup complete');
    });
  });
}

// Confirmation prompt to ensure this isn't run accidentally
console.log('⚠️ WARNING: This script will permanently delete all backup tables.');
console.log('⚠️ ONLY run this after validate_migration.js confirms successful migration.');
console.log('');
console.log('To proceed, uncomment the function call at the bottom of this file.');
console.log('To cancel, do nothing (no changes will be made).');

// Uncomment the following line when ready to drop tables
// dropBackupTables();

// Close database connection
setTimeout(() => {
  db.close();
}, 1000);