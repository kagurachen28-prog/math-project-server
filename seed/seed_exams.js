const sqlite3 = require('sqlite3').verbose();
const path = require('path');

/**
 * Seeds the exams table
 * @param {sqlite3.Database} db - Database connection
 * @param {boolean} dropTable - Whether to drop the table before seeding
 * @returns {Promise<number>} - Number of records inserted
 */
async function seedExams(db, dropTable = false) {
  return new Promise((resolve, reject) => {
    console.log('Seeding exams table...');
    
    db.serialize(() => {
      // Drop table if requested
      if (dropTable) {
        db.run('DROP TABLE IF EXISTS exams');
      }
      
      // Create table if not exists
      db.run(`CREATE TABLE IF NOT EXISTS exams (
        exam_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        questions TEXT NOT NULL,       -- JSON array of problem indexes
        answers TEXT NOT NULL,        -- JSON array of answers
        score INTEGER NOT NULL,
        total_questions INTEGER NOT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
      )`, (err) => {
        if (err) {
          console.error('Error creating exams table:', err.message);
          return reject(err);
        }
        
        console.log('Exams table created successfully (no sample data inserted)');
        resolve(0); // No records inserted, just table creation
      });
    });
  });
}

// Export the function to be used by the main seed file
module.exports = seedExams;

// Allow direct execution of this seed file
if (require.main === module) {
  const db = new sqlite3.Database(path.join(__dirname, '../knowledge.db'));
  seedExams(db, true)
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