#!/usr/bin/env node

/**
 * Script to delete paper_problems and exams tables
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const db = new sqlite3.Database(path.join(__dirname, './knowledge.db'));

async function dropTables() {
  console.log('Starting to delete paper_problems and exams tables...');
  
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      // Drop paper_problems table
      db.run(`DROP TABLE IF EXISTS paper_problems`, (err) => {
        if (err) {
          console.error('Error dropping paper_problems table:', err.message);
          db.run('ROLLBACK');
          return reject(err);
        }
        
        console.log('Successfully dropped paper_problems table');
        
        // Drop exams table
        db.run(`DROP TABLE IF EXISTS exams`, (err) => {
          if (err) {
            console.error('Error dropping exams table:', err.message);
            db.run('ROLLBACK');
            return reject(err);
          }
          
          console.log('Successfully dropped exams table');
          
          // Commit transaction
          db.run('COMMIT', (err) => {
            if (err) {
              console.error('Error committing transaction:', err.message);
              db.run('ROLLBACK');
              return reject(err);
            }
            
            console.log('Tables deleted successfully');
            resolve(true);
          });
        });
      });
    });
  });
}

// Execute
dropTables()
  .then(() => {
    console.log('Cleanup completed successfully');
    db.close();
  })
  .catch(err => {
    console.error('Cleanup failed:', err);
    db.close();
    process.exit(1);
  }); 