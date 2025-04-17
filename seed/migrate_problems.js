#!/usr/bin/env node

/**
 * Migration script to move data from the problems table to mock_problems.
 * Run this script after updating schema but before dropping the old problems table.
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const db = new sqlite3.Database(path.join(__dirname, './knowledge.db'));

async function migrateProblems() {
  console.log('Starting migration from problems to mock_problems...');
  
  return new Promise((resolve, reject) => {
    // First check if problems table exists
    db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='problems'", (err, row) => {
      if (err) {
        console.error('Error checking for problems table:', err.message);
        return reject(err);
      }
      
      if (!row) {
        console.log('No problems table found. Migration not needed.');
        return resolve(0);
      }
      
      // Check if mock_problems table exists
      db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='mock_problems'", (err, row) => {
        if (err) {
          console.error('Error checking for mock_problems table:', err.message);
          return reject(err);
        }
        
        if (!row) {
          console.error('mock_problems table not found. Please create it before migrating.');
          return reject(new Error('mock_problems table not found'));
        }
        
        // Count records in problems table
        db.get('SELECT COUNT(*) as count FROM problems', (err, row) => {
          if (err) {
            console.error('Error counting problems:', err.message);
            return reject(err);
          }
          
          const problemCount = row.count;
          console.log(`Found ${problemCount} problems to migrate.`);
          
          if (problemCount === 0) {
            console.log('No problems to migrate.');
            return resolve(0);
          }
          
          // Begin transaction
          db.serialize(() => {
            db.run('BEGIN TRANSACTION');
            
            // Get all problems
            db.all('SELECT * FROM problems', (err, problems) => {
              if (err) {
                console.error('Error fetching problems:', err.message);
                db.run('ROLLBACK');
                return reject(err);
              }
              
              // Insert into mock_problems
              const stmt = db.prepare(`
                INSERT INTO mock_problems 
                (id, category, problem_index, difficulty, question, options, answer, solution, image_1, image_2, image_3, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `);
              
              let migrated = 0;
              
              problems.forEach(problem => {
                try {
                  stmt.run(
                    problem.id,
                    problem.category,
                    problem.problem_index,
                    problem.difficulty,
                    problem.question,
                    problem.options,
                    problem.answer,
                    problem.solution,
                    problem.image_1 || null,
                    problem.image_2 || null,
                    problem.image_3 || null,
                    problem.created_at
                  );
                  migrated++;
                } catch (e) {
                  console.error(`Error migrating problem ${problem.id}:`, e);
                }
              });
              
              stmt.finalize();
              
              // Update auto-increment
              db.run(`UPDATE sqlite_sequence SET seq = (SELECT MAX(id) FROM mock_problems) WHERE name = 'mock_problems'`, (err) => {
                if (err) {
                  console.error('Error updating auto-increment:', err.message);
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                // Check if problem_type column exists in paper_problems
                db.get("PRAGMA table_info(paper_problems)", (err, rows) => {
                  if (err) {
                    console.error('Error checking paper_problems schema:', err.message);
                    db.run('ROLLBACK');
                    return reject(err);
                  }
                  
                  const hasColumn = rows && Array.isArray(rows) && 
                                    rows.some(row => row.name === 'problem_type');
                  
                  // If the column doesn't exist, add it
                  if (!hasColumn) {
                    console.log('Adding problem_type column to paper_problems table...');
                    db.run('ALTER TABLE paper_problems ADD COLUMN problem_type TEXT DEFAULT "mock"', (err) => {
                      if (err) {
                        console.error('Error adding problem_type column:', err.message);
                        db.run('ROLLBACK');
                        return reject(err);
                      }
                      
                      console.log('Column added successfully, continuing migration...');
                      updatePaperProblems();
                    });
                  } else {
                    updatePaperProblems();
                  }
                });
                
                function updatePaperProblems() {
                  // Update paper_problems references
                  db.run(`
                    UPDATE paper_problems 
                    SET problem_type = 'mock'
                    WHERE problem_id IN (SELECT id FROM mock_problems)
                  `, (err) => {
                    if (err) {
                      console.error('Error updating paper_problems:', err.message);
                      db.run('ROLLBACK');
                      return reject(err);
                    }
                    
                    // Commit transaction
                    db.run('COMMIT', (err) => {
                      if (err) {
                        console.error('Error committing transaction:', err.message);
                        db.run('ROLLBACK');
                        return reject(err);
                      }
                      
                      console.log(`Successfully migrated ${migrated} problems.`);
                      resolve(migrated);
                    });
                  });
                }
              });
            });
          });
        });
      });
    });
  });
}

migrateProblems()
  .then(count => {
    console.log(`Migration completed: ${count} records processed.`);
    db.close();
  })
  .catch(err => {
    console.error('Migration failed:', err);
    db.close();
    process.exit(1);
  }); 