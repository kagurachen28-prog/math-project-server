#!/usr/bin/env node

/**
 * Cleanup script to drop the old problems table after migration.
 * Run this script only after running migrate_problems.js successfully.
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const db = new sqlite3.Database(path.join(__dirname, './knowledge.db'));

async function dropProblemsTable() {
  console.log('Starting cleanup of old problems table...');
  
  return new Promise((resolve, reject) => {
    // First check if problems table exists
    db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='problems'", (err, row) => {
      if (err) {
        console.error('Error checking for problems table:', err.message);
        return reject(err);
      }
      
      if (!row) {
        console.log('No problems table found. Cleanup not needed.');
        return resolve(false);
      }
      
      // Check for mock_problems to ensure migration has happened
      db.get("SELECT COUNT(*) as count FROM mock_problems", (err, row) => {
        if (err) {
          console.error('Error checking mock_problems:', err.message);
          return reject(err);
        }
        
        const mockCount = row.count;
        
        // Check count in original problems table
        db.get("SELECT COUNT(*) as count FROM problems", (err, row) => {
          if (err) {
            console.error('Error checking problems count:', err.message);
            return reject(err);
          }
          
          const problemsCount = row.count;
          
          if (mockCount < problemsCount) {
            console.warn(`WARNING: mock_problems has fewer records (${mockCount}) than problems (${problemsCount})`);
            console.warn('Some data may not have been migrated. Proceed with caution.');
            
            const readline = require('readline').createInterface({
              input: process.stdin,
              output: process.stdout
            });
            
            readline.question('Do you want to proceed with dropping the problems table? (yes/no): ', (answer) => {
              readline.close();
              
              if (answer.toLowerCase() !== 'yes') {
                console.log('Cleanup aborted by user.');
                return resolve(false);
              }
              
              performDrop();
            });
          } else {
            performDrop();
          }
        });
      });
    });
    
    function performDrop() {
      db.run('DROP TABLE IF EXISTS problems', (err) => {
        if (err) {
          console.error('Error dropping problems table:', err.message);
          return reject(err);
        }
        
        console.log('Successfully dropped problems table.');
        resolve(true);
      });
    }
  });
}

dropProblemsTable()
  .then(dropped => {
    console.log(`Cleanup ${dropped ? 'completed' : 'skipped'}.`);
    db.close();
  })
  .catch(err => {
    console.error('Cleanup failed:', err);
    db.close();
    process.exit(1);
  }); 