/**
 * Simplified Migration Script for Knowledge Points i18n
 */

const sqlite3 = require('sqlite3').verbose();

// Use absolute path to database
const DB_PATH = '/Users/touchskyer/Code/Jingxia/math-project/math-project-server/knowledge.db';
const db = new sqlite3.Database(DB_PATH);

// Helper function to create valid keys
function generateKey(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '') // Remove special characters
    .replace(/\s+/g, '_')        // Replace spaces with underscores
    .slice(0, 50)                // Limit length
    .trim();
}

// Start migration process
console.log('Starting simplified knowledge points migration...');

// Begin transaction
db.serialize(() => {
  db.run('BEGIN TRANSACTION');
  
  // 1. Get all categories from knowledge_points
  db.all('SELECT DISTINCT category FROM knowledge_points', [], (err, categories) => {
    if (err) {
      console.error('Error getting categories:', err.message);
      db.run('ROLLBACK');
      db.close();
      return;
    }
    
    console.log(`Found ${categories.length} categories to migrate`);
    
    // 2. Insert categories
    categories.forEach(cat => {
      const categoryKey = generateKey(cat.category);
      db.run('INSERT OR IGNORE INTO categories (key) VALUES (?)', [categoryKey], function(err) {
        if (err) {
          console.error(`Error inserting category ${categoryKey}:`, err.message);
        } else if (this.changes > 0) {
          console.log(`Inserted category: ${categoryKey}`);
        }
      });
    });
    
    // 3. Get all subcategories
    db.all('SELECT DISTINCT category, subcategory FROM knowledge_points', [], (err, subcategories) => {
      if (err) {
        console.error('Error getting subcategories:', err.message);
        db.run('ROLLBACK');
        db.close();
        return;
      }
      
      console.log(`Found ${subcategories.length} subcategories to migrate`);
      
      // 4. Insert subcategories
      subcategories.forEach(sub => {
        const categoryKey = generateKey(sub.category);
        const subcategoryKey = generateKey(sub.subcategory);
        
        db.run(
          'INSERT OR IGNORE INTO subcategories (key, category_key) VALUES (?, ?)',
          [subcategoryKey, categoryKey],
          function(err) {
            if (err) {
              console.error(`Error inserting subcategory ${subcategoryKey}:`, err.message);
            } else if (this.changes > 0) {
              console.log(`Inserted subcategory: ${subcategoryKey} under ${categoryKey}`);
            }
          }
        );
      });
      
      // 5. Get all knowledge points
      db.all('SELECT * FROM knowledge_points', [], (err, knowledgePoints) => {
        if (err) {
          console.error('Error getting knowledge points:', err.message);
          db.run('ROLLBACK');
          db.close();
          return;
        }
        
        console.log(`Found ${knowledgePoints.length} knowledge points to migrate`);
        
        // 6. Insert knowledge points
        let inserted = 0;
        
        knowledgePoints.forEach(kp => {
          const categoryKey = generateKey(kp.category);
          const subcategoryKey = generateKey(kp.subcategory);
          const contentKey = `${categoryKey}_${subcategoryKey}_${kp.id}`;
          
          db.run(
            'INSERT OR IGNORE INTO knowledge_points_i18n (category_key, subcategory_key, content_key, original_id) VALUES (?, ?, ?, ?)',
            [categoryKey, subcategoryKey, contentKey, kp.id],
            function(err) {
              if (err) {
                console.error(`Error inserting knowledge point ${contentKey}:`, err.message);
              } else if (this.changes > 0) {
                inserted++;
                if (inserted % 10 === 0 || inserted === knowledgePoints.length) {
                  console.log(`Inserted ${inserted}/${knowledgePoints.length} knowledge points`);
                }
              }
              
              // If this is the last one, commit transaction
              if (kp.id === knowledgePoints[knowledgePoints.length - 1].id) {
                db.run('COMMIT', err => {
                  if (err) {
                    console.error('Error committing transaction:', err.message);
                    db.run('ROLLBACK');
                  } else {
                    console.log('Migration completed successfully!');
                  }
                  db.close();
                });
              }
            }
          );
        });
      });
    });
  });
});