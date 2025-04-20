#!/usr/bin/env node

/**
 * Script to import past papers from JSON files
 * The import format should match the following structure:
 * {
 *   "title": "Pascal Contest",
 *   "abbreviation": "Pascal",
 *   "year": 1998,
 *   "exam_time": "Not specified",
 *   "questions": [
 *     {
 *       "category": "numbers",
 *       "index": 1,
 *       "difficulty": 1.0,
 *       "question": "...",
 *       "options": {...},
 *       "answer": "c",
 *       "solutions": "..."
 *     },
 *     ...
 *   ]
 * }
 */

const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database(path.join(__dirname, './knowledge.db'));

// Parse command line arguments
const args = process.argv.slice(2);
const filePath = args[0];

if (!filePath) {
  console.error('Please provide a JSON file path to import');
  console.log('Usage: node import_past_papers.js <file_path.json> [--clear]');
  process.exit(1);
}

// Check if file exists
if (!fs.existsSync(filePath)) {
  console.error(`File not found: ${filePath}`);
  process.exit(1);
}

// Check if clear flag is set
const shouldClear = args.includes('--clear');

async function importPastPaper(filePath) {
  console.log(`Importing past paper from ${filePath}...`);
  
  try {
    // Read and parse JSON file
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const paperData = JSON.parse(fileContent);
    
    return new Promise((resolve, reject) => {
      // Find competition ID based on abbreviation
      db.get(
        'SELECT id FROM competitions WHERE abbreviation = ?',
        [paperData.abbreviation],
        (err, competitionRow) => {
          if (err) {
            console.error('Error finding competition:', err.message);
            return reject(err);
          }
          
          const competitionId = competitionRow ? competitionRow.id : null;
          
          if (!competitionId) {
            console.warn(`Warning: No competition found with abbreviation "${paperData.abbreviation}"`);
          }
          
          // Determine if exam_time is a number to update duration
          let duration = null;
          if (paperData.exam_time && !isNaN(parseInt(paperData.exam_time))) {
            duration = parseInt(paperData.exam_time);
          }
          
          // Begin transaction
          db.serialize(() => {
            db.run('BEGIN TRANSACTION');
            
            // Insert into past_papers table
            db.run(
              `INSERT INTO past_papers (abbreviation, year, duration, competition_id)
               VALUES (?, ?, ?, ?)`,
              [paperData.abbreviation, paperData.year, duration, competitionId],
              function(err) {
                if (err) {
                  console.error('Error inserting past paper:', err.message);
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                const paperId = this.lastID;
                console.log(`Inserted past paper with ID ${paperId}`);
                
                // Process questions if present
                if (paperData.questions && Array.isArray(paperData.questions) && paperData.questions.length > 0) {
                  const problems = paperData.questions;
                  let insertedCount = 0;
                  
                  // Prepare statement for inserting problems
                  const stmt = db.prepare(
                    `INSERT INTO past_paper_problems 
                     (paper_id, question_number, question, options, answer, solution, points, category)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
                  );
                  
                  // Insert each problem
                  problems.forEach((problem, i) => {
                    // Convert options to JSON string if needed
                    const optionsJson = typeof problem.options === 'object' 
                      ? JSON.stringify(problem.options) 
                      : problem.options;
                    
                    // Use solutions or create a default one
                    const solution = problem.solutions || problem.solution || '';
                    
                    // Get problem index
                    const questionNumber = problem.index || (i + 1);
                    
                    // Default points
                    const points = problem.points || 1;
                    
                    stmt.run(
                      paperId,
                      questionNumber,
                      problem.question,
                      optionsJson,
                      problem.answer,
                      solution,
                      points,
                      problem.category,
                      function(err) {
                        if (err) {
                          console.error(`Error inserting problem ${questionNumber}:`, err.message);
                          return;
                        }
                        insertedCount++;
                      }
                    );
                  });
                  
                  stmt.finalize(() => {
                    // Commit transaction
                    db.run('COMMIT', (err) => {
                      if (err) {
                        console.error('Error committing transaction:', err.message);
                        db.run('ROLLBACK');
                        return reject(err);
                      }
                      
                      console.log(`Successfully imported past paper with ${insertedCount} problems`);
                      resolve({ paperId, problemCount: insertedCount });
                    });
                  });
                } else {
                  console.log('No questions found in the file');
                  // Commit transaction even if no questions
                  db.run('COMMIT', (err) => {
                    if (err) {
                      console.error('Error committing transaction:', err.message);
                      db.run('ROLLBACK');
                      return reject(err);
                    }
                    
                    resolve({ paperId, problemCount: 0 });
                  });
                }
              }
            );
          });
        }
      );
    });
  } catch (err) {
    console.error('Error parsing file:', err.message);
    throw err;
  }
}

// Function to clear tables (updated to remove paper_problems references)
async function clearPastPapersTables() {
  console.log('Clearing past_papers and past_paper_problems tables...');
  
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      // Clear user_paper_attempts
      db.run(`DELETE FROM user_paper_attempts WHERE paper_id IN (SELECT id FROM past_papers)`, (err) => {
        if (err) {
          console.error('Error clearing user_paper_attempts table:', err.message);
          db.run('ROLLBACK');
          return reject(err);
        }
        
        // Clear past_paper_problems
        db.run(`DELETE FROM past_paper_problems`, (err) => {
          if (err) {
            console.error('Error clearing past_paper_problems table:', err.message);
            db.run('ROLLBACK');
            return reject(err);
          }
          
          // Clear past_papers
          db.run(`DELETE FROM past_papers`, (err) => {
            if (err) {
              console.error('Error clearing past_papers table:', err.message);
              db.run('ROLLBACK');
              return reject(err);
            }
            
            db.run('COMMIT', (err) => {
              if (err) {
                console.error('Error committing clear tables transaction:', err.message);
                db.run('ROLLBACK');
                return reject(err);
              }
              
              console.log('Past papers tables cleared successfully');
              resolve(true);
            });
          });
        });
      });
    });
  });
}

// Main execution
(async () => {
  try {
    // Clear tables if requested
    if (shouldClear) {
      await clearPastPapersTables();
      console.log('Tables cleared successfully');
    }
    
    // Import the file
    const result = await importPastPaper(filePath);
    console.log(`Import completed: Paper ID ${result.paperId} with ${result.problemCount} problems`);
    
    // Close database connection
    db.close();
  } catch (err) {
    console.error('Import failed:', err);
    db.close();
    process.exit(1);
  }
})(); 