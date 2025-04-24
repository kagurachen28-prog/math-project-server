/**
 * Migrate Knowledge Points i18n Examples from JSON to Text
 * 
 * This script converts the examples field in knowledge_points_i18n 
 * from JSON format to plain text based on lang_code:
 * - If lang_code is 'en', use the 'en' text from the JSON
 * - If lang_code is 'cn', use the 'cn' text from the JSON
 * - If JSON parsing fails, keep the original text
 * - If the corresponding field is empty, use an empty string
 */

const db = require('../data/db');
const fs = require('fs');
const path = require('path');

// Function to run the migration
async function migrateExamplesToText() {
  // Make sure we have a clean connection
  db.serialize(() => {
    // First, let's backup the database
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(__dirname, '..', 'data', 'backup', `knowledge_${timestamp}.db`);
    
    console.log(`Creating backup at ${backupPath}...`);
    fs.copyFileSync(
      path.join(__dirname, '..', 'knowledge.db'), 
      backupPath
    );
    console.log('Backup created successfully.');

    // Now proceed with the migration
    console.log('Starting migration: Converting examples from JSON to Text...');
    
    // Get all rows from knowledge_points_i18n
    db.all('SELECT id, lang_code, examples FROM knowledge_points_i18n', [], (err, rows) => {
      if (err) {
        console.error('Error fetching knowledge points:', err.message);
        process.exit(1);
      }
      
      console.log(`Found ${rows.length} rows to process...`);
      
      // Start a transaction
      db.run('BEGIN TRANSACTION');
      
      let successCount = 0;
      let skippedCount = 0;
      let errorCount = 0;
      
      // Process each row synchronously to avoid locking issues
      processRows(rows, 0);
      
      function processRows(rows, index) {
        if (index >= rows.length) {
          // All rows processed, commit the transaction
          db.run('COMMIT', (commitErr) => {
            if (commitErr) {
              console.error('Error committing transaction:', commitErr.message);
              db.run('ROLLBACK');
              process.exit(1);
            }
            
            console.log(`Migration completed: ${successCount} rows updated, ${skippedCount} skipped, ${errorCount} errors`);
            process.exit(0);
          });
          return;
        }
        
        const row = rows[index];
        
        // Skip rows with null or empty examples
        if (!row.examples) {
          skippedCount++;
          processRows(rows, index + 1);
          return;
        }
        
        let plainText = '';
        let shouldUpdate = false;
        
        try {
          // Try to parse the JSON
          const examplesJson = JSON.parse(row.examples);
          
          // Extract the text based on lang_code
          if (row.lang_code === 'en' && examplesJson.en) {
            plainText = examplesJson.en;
            shouldUpdate = true;
          } else if (row.lang_code === 'cn' && examplesJson.cn) {
            plainText = examplesJson.cn;
            shouldUpdate = true;
          } else {
            // If no matching language found in the JSON, keep the original JSON
            console.log(`No matching language found for row ${row.id}, keeping original`);
            skippedCount++;
            processRows(rows, index + 1);
            return;
          }
        } catch (parseErr) {
          // If JSON parsing fails, assume the content is already text
          console.log(`JSON parsing failed for row ${row.id}, assuming content is already text`);
          
          // For non-JSON content, we'll keep it as is if it matches the language
          // If it's in Chinese and lang_code is 'cn', or if it's not Chinese and lang_code is 'en'
          const containsChinese = /[\u4e00-\u9fa5]/.test(row.examples);
          if ((containsChinese && row.lang_code === 'cn') || 
              (!containsChinese && row.lang_code === 'en')) {
            plainText = row.examples;
            shouldUpdate = true;
          } else {
            // Language mismatch, skip this row
            console.log(`Language mismatch for row ${row.id}, skipping`);
            skippedCount++;
            processRows(rows, index + 1);
            return;
          }
        }
        
        // If we should update, do so
        if (shouldUpdate) {
          db.run(
            'UPDATE knowledge_points_i18n SET examples = ? WHERE id = ?',
            [plainText, row.id],
            function(updateErr) {
              if (updateErr) {
                console.error(`Error updating row with id ${row.id}:`, updateErr.message);
                errorCount++;
              } else {
                console.log(`Updated row with id ${row.id}`);
                successCount++;
              }
              
              // Process the next row
              processRows(rows, index + 1);
            }
          );
        } else {
          // Skip this row
          skippedCount++;
          processRows(rows, index + 1);
        }
      }
    });
  });
}

// Run the migration
migrateExamplesToText();