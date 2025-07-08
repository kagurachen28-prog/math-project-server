const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Database connection
const db = new sqlite3.Database(path.join(__dirname, '..', 'data', 'knowledge.db'), (err) => {
  if (err) {
    console.error('Error opening database', err.message);
    process.exit(1);
  } else {
    console.log('Connected to SQLite database for migration');
  }
});

// Run migration
db.serialize(() => {
  // Create knowledge_read_status table
  db.run(`
    CREATE TABLE IF NOT EXISTS knowledge_read_status (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      knowledge_point_id INTEGER NOT NULL,
      is_read INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      
      -- Ensure each user can only have one status per knowledge point
      UNIQUE(user_id, knowledge_point_id),
      
      -- Foreign key constraints
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (knowledge_point_id) REFERENCES knowledge_points(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('Error creating knowledge_read_status table:', err.message);
    } else {
      console.log('✓ Created knowledge_read_status table');
    }
  });

  // Create indexes for better query performance
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_knowledge_read_status_user_id 
    ON knowledge_read_status(user_id)
  `, (err) => {
    if (err) {
      console.error('Error creating user_id index:', err.message);
    } else {
      console.log('✓ Created user_id index');
    }
  });

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_knowledge_read_status_knowledge_point_id 
    ON knowledge_read_status(knowledge_point_id)
  `, (err) => {
    if (err) {
      console.error('Error creating knowledge_point_id index:', err.message);
    } else {
      console.log('✓ Created knowledge_point_id index');
    }
  });

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_knowledge_read_status_user_knowledge 
    ON knowledge_read_status(user_id, knowledge_point_id)
  `, (err) => {
    if (err) {
      console.error('Error creating composite index:', err.message);
    } else {
      console.log('✓ Created composite index');
    }
  });

  // Create trigger to update updated_at timestamp
  db.run(`
    CREATE TRIGGER IF NOT EXISTS update_knowledge_read_status_updated_at 
    AFTER UPDATE ON knowledge_read_status
    FOR EACH ROW
    BEGIN
      UPDATE knowledge_read_status 
      SET updated_at = CURRENT_TIMESTAMP 
      WHERE id = NEW.id;
    END
  `, (err) => {
    if (err) {
      console.error('Error creating trigger:', err.message);
    } else {
      console.log('✓ Created updated_at trigger');
    }
  });
});

// Close database connection
db.close((err) => {
  if (err) {
    console.error('Error closing database:', err.message);
  } else {
    console.log('\nMigration completed successfully!');
  }
});