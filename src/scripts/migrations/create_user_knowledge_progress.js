/**
 * Migration script to create user_knowledge_progress table
 * 
 * Run with: node scripts/migrations/create_user_knowledge_progress.js
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.resolve(__dirname, '../../data/knowledge.db');

// Connect to database
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to database:', err.message);
    process.exit(1);
  }
  console.log('Connected to the database');
});

// Run migration in a transaction
db.serialize(() => {
  console.log('Starting migration: create_user_knowledge_progress');
  
  db.run('BEGIN TRANSACTION');

  // Create user_knowledge_progress table
  db.run(`
    CREATE TABLE IF NOT EXISTS user_knowledge_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      knowledge_point_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'not_started',
      proficiency_level INTEGER,
      last_reviewed_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (knowledge_point_id) REFERENCES knowledge_points(id) ON DELETE CASCADE,
      UNIQUE(user_id, knowledge_point_id)
    )
  `, (err) => {
    if (err) {
      console.error('Error creating user_knowledge_progress table:', err.message);
      db.run('ROLLBACK');
      process.exit(1);
    }
    console.log('Created user_knowledge_progress table');
  });

  // Create index for faster queries
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_user_knowledge_progress_user_id
    ON user_knowledge_progress(user_id)
  `, (err) => {
    if (err) {
      console.error('Error creating index on user_id:', err.message);
      db.run('ROLLBACK');
      process.exit(1);
    }
    console.log('Created index on user_id');
  });

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_user_knowledge_progress_knowledge_point_id
    ON user_knowledge_progress(knowledge_point_id)
  `, (err) => {
    if (err) {
      console.error('Error creating index on knowledge_point_id:', err.message);
      db.run('ROLLBACK');
      process.exit(1);
    }
    console.log('Created index on knowledge_point_id');
  });

  // Create a trigger to update the updated_at timestamp
  db.run(`
    CREATE TRIGGER IF NOT EXISTS update_user_knowledge_progress_timestamp
    AFTER UPDATE ON user_knowledge_progress
    BEGIN
      UPDATE user_knowledge_progress SET updated_at = CURRENT_TIMESTAMP
      WHERE id = NEW.id;
    END
  `, (err) => {
    if (err) {
      console.error('Error creating timestamp trigger:', err.message);
      db.run('ROLLBACK');
      process.exit(1);
    }
    console.log('Created timestamp update trigger');
  });

  // Commit transaction
  db.run('COMMIT', (err) => {
    if (err) {
      console.error('Error committing transaction:', err.message);
      db.run('ROLLBACK');
      process.exit(1);
    }
    console.log('Migration completed successfully');
    
    // Close database connection
    db.close((err) => {
      if (err) {
        console.error('Error closing database:', err.message);
        process.exit(1);
      }
      console.log('Database connection closed');
    });
  });
}); 