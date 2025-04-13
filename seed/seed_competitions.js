const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

/**
 * Seeds the competitions table
 * @param {sqlite3.Database} db - Database connection
 * @param {boolean} dropTable - Whether to drop the table before seeding
 * @returns {Promise<number>} - Number of records inserted
 */
async function seedCompetitions(db, dropTable = false) {
  return new Promise((resolve, reject) => {
    console.log('Seeding competitions table...');
    
    try {
      // Read competitions data
      const dataPath = path.join(__dirname, '../data/Competitions.json');
      const competitions = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

      // Create competitions table
      db.serialize(() => {
        // Drop table if requested
        if (dropTable) {
          db.run(`DROP TABLE IF EXISTS competitions`);
        }
        
        db.run(`CREATE TABLE IF NOT EXISTS competitions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          country TEXT,
          title_en TEXT,
          title_cn TEXT,
          description_en TEXT,
          description_cn TEXT,
          abbreviation TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
          if (err) {
            console.error('Error creating competitions table:', err.message);
            return reject(err);
          }

          // Prepare insert statement
          const stmt = db.prepare(`INSERT OR IGNORE INTO competitions (
            country, title_en, title_cn, description_en, description_cn, abbreviation
          ) VALUES (?, ?, ?, ?, ?, ?)`);

          // Insert each competition
          competitions.forEach(comp => {
            stmt.run(
              comp.country,
              comp.title.en,
              comp.title.cn,
              comp.description.en,
              comp.description.cn,
              comp.abbreviation
            );
          });

          stmt.finalize();

          db.get("SELECT COUNT(*) as count FROM competitions", (err, row) => {
            if (err) {
              console.error('Error counting competitions:', err.message);
              return reject(err);
            }
            console.log(`Imported ${row.count} competitions`);
            resolve(row.count);
          });
        });
      });
    } catch (err) {
      console.error('Error seeding competitions:', err.message);
      reject(err);
    }
  });
}

// Export the function to be used by the main seed file
module.exports = seedCompetitions;

// Allow direct execution of this seed file
if (require.main === module) {
  const db = new sqlite3.Database(path.join(__dirname, '../knowledge.db'));
  seedCompetitions(db, true)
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
