/**
 * Data Migration Script - Knowledge Points to i18n Structure
 *
 * This script:
 * 1. Extracts data from the existing knowledge_points table
 * 2. Creates language-neutral keys for categories and subcategories
 * 3. Populates the new i18n tables with these keys
 * 4. Creates a mapping between old and new structures for future reference
 *
 * The script is idempotent - it can be run multiple times without creating duplicates.
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { createI18nTables } = require('./01_create_i18n_tables');

/**
 * Converts a string to a valid key format
 * - Convert to lowercase
 * - Replace spaces with underscores
 * - Remove special characters
 * - Limit length to 50 characters
 * 
 * @param {string} str - Input string to convert to a key
 * @returns {string} - Formatted key string
 */
function generateKey(str) {
  if (!str) return '';
  
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '') // Remove special characters
    .replace(/\s+/g, '_')        // Replace spaces with underscores
    .slice(0, 50)                // Limit length
    .trim();
}

/**
 * Migrates data from the existing knowledge_points table to the new i18n structure
 * @param {sqlite3.Database} db - Database connection
 * @returns {Promise<Object>} - Object containing counts of migrated records
 */
async function migrateKnowledgePointsData(db) {
  return new Promise((resolve, reject) => {
    console.log('Migrating knowledge points data to i18n structure...');
    
    // First ensure the target tables exist
    createI18nTables(db)
      .then(() => {
        // Get all unique categories and subcategories
        db.all('SELECT DISTINCT category_key, subcategory_key FROM knowledge_points', [], (err, rows) => {
          if (err) {
            console.error('Error retrieving categories and subcategories:', err.message);
            return reject(err);
          }
          
          // Extract unique categories
          const categories = [...new Set(rows.map(row => row.category_key))];
          console.log(`Found ${categories.length} unique categories`);
          
          // Create category key mappings
          const categoryKeyMap = {};
          categories.forEach(category => {
            categoryKeyMap[category] = generateKey(category);
          });
          
          db.serialize(() => {
            // Begin transaction
            db.run('BEGIN TRANSACTION');
            
            // Prepare statements
            const insertCategory = db.prepare('INSERT OR IGNORE INTO categories (key) VALUES (?)');
            const insertSubcategory = db.prepare('INSERT OR IGNORE INTO subcategories (key, category_key) VALUES (?, ?)');
            const insertKnowledgePoint = db.prepare(
              'INSERT OR IGNORE INTO knowledge_points_i18n (category_key, subcategory_key, content_key, original_id) VALUES (?, ?, ?, ?)'
            );
            
            // Insert categories
            for (const category of categories) {
              const categoryKey = categoryKeyMap[category];
              insertCategory.run(categoryKey);
            }
            
            // Insert subcategories and prepare knowledge point migration
            let subcategoryCount = 0;
            let kpPromises = [];
            
            // For each category-subcategory pair
            rows.forEach(row => {
              const categoryKey = categoryKeyMap[row.category_key];
              const subcategoryKey = generateKey(row.subcategory_key);
              
              // Insert subcategory
              insertSubcategory.run(subcategoryKey, categoryKey);
              subcategoryCount++;
              
              // Queue knowledge points migration for this category/subcategory pair
              kpPromises.push(
                new Promise((resolve, reject) => {
                  db.all(
                    'SELECT id, title FROM knowledge_points WHERE category_key = ? AND subcategory_key = ?',
                    [row.category_key, row.subcategory_key],
                    (err, kpRows) => {
                      if (err) {
                        return reject(err);
                      }
                      
                      // Insert each knowledge point
                      kpRows.forEach(kp => {
                        const contentKey = `${categoryKey}_${subcategoryKey}_${kp.id}`;
                        insertKnowledgePoint.run(categoryKey, subcategoryKey, contentKey, kp.id);
                      });
                      
                      resolve(kpRows.length);
                    }
                  );
                })
              );
            });
            
            // Finalize prepared statements
            insertCategory.finalize();
            insertSubcategory.finalize();
            insertKnowledgePoint.finalize();
            
            // Resolve all knowledge point migrations
            Promise.all(kpPromises)
              .then(kpCounts => {
                const totalKPs = kpCounts.reduce((acc, count) => acc + count, 0);
                
                // Commit transaction
                db.run('COMMIT', err => {
                  if (err) {
                    console.error('Error committing transaction:', err.message);
                    db.run('ROLLBACK');
                    return reject(err);
                  }
                  
                  // Log and return results
                  console.log(`Successfully migrated ${categories.length} categories, ${subcategoryCount} subcategories, and ${totalKPs} knowledge points`);
                  resolve({
                    categories: categories.length,
                    subcategories: subcategoryCount,
                    knowledgePoints: totalKPs
                  });
                });
              })
              .catch(err => {
                console.error('Error migrating knowledge points:', err.message);
                db.run('ROLLBACK');
                reject(err);
              });
          });
        });
      })
      .catch(err => {
        console.error('Error ensuring i18n tables exist:', err.message);
        reject(err);
      });
  });
}

// Export the function to be used by other scripts
module.exports = {
  migrateKnowledgePointsData
};

// Allow direct execution of this migration file
if (require.main === module) {
  const db = new sqlite3.Database(path.join(__dirname, '../../knowledge.db'));
  
  migrateKnowledgePointsData(db)
    .then(results => {
      console.log('Migration completed successfully:', results);
      db.close();
    })
    .catch(err => {
      console.error('Migration failed:', err);
      db.close();
      process.exit(1);
    });
}