/**
 * Migrate Knowledge Points i18n Detailed Descriptions from JSON to Text
 * 
 * This script converts the detailed_description field in knowledge_points_i18n 
 * from JSON format to plain text based on lang_code:
 * - If lang_code is 'en', use the content with language='en' or the 'en' key from the JSON
 * - If lang_code is 'cn', use the content with language='cn' or the 'cn' key from the JSON
 * - If the corresponding field is empty, use an empty string
 */

const db = require('../data/db');
const fs = require('fs');
const path = require('path');

// Function to extract text from JSON based on language code
function extractTextFromJSON(jsonStr, langCode) {
  if (!jsonStr) {
    return "";
  }
  
  try {
    // Try to parse the JSON
    const data = JSON.parse(jsonStr);
    
    // Handle array format with language key
    if (Array.isArray(data)) {
      for (const item of data) {
        if (item && item.language === langCode && item.content) {
          return item.content;
        }
      }
    }
    
    // Handle direct object with language keys
    if (typeof data === 'object' && data !== null) {
      if (data[langCode]) {
        return data[langCode];
      }
    }
    
    // Return the original text if not found or format doesn't match
    return jsonStr;
  } catch (parseErr) {
    // If it's not valid JSON, return the original text
    return jsonStr;
  }
}

// Function to run the migration
async function migrateDetailedDescriptionsToText() {
  // Make sure we have a clean connection
  db.serialize(() => {
    // First, let's backup the database
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(__dirname, '..', 'data', 'backup', `knowledge_detailed_description_${timestamp}.db`);
    
    // Make sure backup directory exists
    const backupDir = path.dirname(backupPath);
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    
    console.log(`Creating backup at ${backupPath}...`);
    fs.copyFileSync(
      path.join(__dirname, '..', 'knowledge.db'), 
      backupPath
    );
    console.log('Backup created successfully.');

    // Now proceed with the migration
    console.log('Starting migration: Converting detailed_description from JSON to Text...');
    
    // Get all rows from knowledge_points_i18n
    db.all('SELECT id, lang_code, detailed_description FROM knowledge_points_i18n', [], (err, rows) => {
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
        
        // Skip rows with null or empty detailed_description
        if (!row.detailed_description) {
          skippedCount++;
          processRows(rows, index + 1);
          return;
        }
        
        // Extract plain text based on language code
        const plainText = extractTextFromJSON(row.detailed_description, row.lang_code);
        
        // Only update if the extraction worked (not the same as original)
        if (plainText !== row.detailed_description) {
          db.run(
            'UPDATE knowledge_points_i18n SET detailed_description = ? WHERE id = ?',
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
          // Skip this row (already in text format or couldn't extract)
          console.log(`No change needed for row ${row.id}`);
          skippedCount++;
          processRows(rows, index + 1);
        }
      }
    });
  });
}

// Run the migration
migrateDetailedDescriptionsToText();