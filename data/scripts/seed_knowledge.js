const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

/**
 * Seeds the knowledge_points table
 * @param {sqlite3.Database} db - Database connection
 * @param {boolean} dropTable - Whether to drop the table before seeding
 * @returns {Promise<number>} - Number of records inserted
 */
async function seedKnowledgePoints(db, dropTable = false) {
  return new Promise((resolve, reject) => {
    console.log('Seeding knowledge_points table...');
    
    db.serialize(() => {
      // Drop table if requested
      if (dropTable) {
        db.run('DROP TABLE IF EXISTS knowledge_points');
      }
      
      // Create table if not exists
      db.run(`CREATE TABLE IF NOT EXISTS knowledge_points (
        id INTEGER PRIMARY KEY,
        category TEXT,
        subcategory TEXT,
        title TEXT,
        description TEXT,
        detailedDescription TEXT,
        examples TEXT
      )`, (err) => {
        if (err) {
          console.error('Error creating knowledge_points table:', err.message);
          return reject(err);
        }
        
        // Read data from JSON file
        try {
          const dataPath = path.join(__dirname, '../data/MathFormulasAndStrategy.json');
          const rawData = fs.readFileSync(dataPath);
          const formulasData = JSON.parse(rawData);

          if (dropTable) {
            db.run('DELETE FROM knowledge_points'); // Clear existing data
          }

          const stmt = db.prepare(
            'INSERT INTO knowledge_points (id, category, subcategory, title, description, detailedDescription, examples) VALUES (?, ?, ?, ?, ?, ?, ?)'
          );

          // Insert all data from JSON
          formulasData.forEach((item, index) => {
            stmt.run(
              index + 1,
              item.category,
              item.subcategory,
              item.title,
              item.description,
              JSON.stringify(item.detailedDescription),
              JSON.stringify(item.examples)
            );
          });

          stmt.finalize();

          // Verify count
          db.get('SELECT COUNT(*) as count FROM knowledge_points', (err, row) => {
            if (err) {
              console.error('Error counting knowledge_points:', err.message);
              return reject(err);
            } else {
              console.log(`Successfully imported ${row.count} knowledge points`);
              resolve(row.count);
            }
          });
        } catch (err) {
          console.error('Error seeding knowledge_points:', err.message);
          reject(err);
        }
      });
    });
  });
}

// Export the function to be used by the main seed file
module.exports = seedKnowledgePoints;

// Allow direct execution of this seed file
if (require.main === module) {
  const db = new sqlite3.Database(path.join(__dirname, '../knowledge.db'));
  seedKnowledgePoints(db, true)
    .then(count => {
      console.log(`Direct execution completed: ${count} records`);
      db.close();
    })
    .catch(err => {
      console.error('Seed failed:', err);
      db.close();
      process.exit(1);
    });
} 