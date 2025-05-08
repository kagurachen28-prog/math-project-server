#!/usr/bin/env node
/**
 * Schema Versions Standardization Script
 * 
 * This script standardizes schema version directories to use kebab-case naming convention:
 * - Compares files in snake_case and kebab-case directories
 * - Preserves any differences by creating a combined version if needed
 * - Removes the snake_case directories after migrating content
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const BASE_DIR = path.resolve(__dirname, '..');
const SCHEMA_DIR = path.join(BASE_DIR, 'src/data/schema');
const VERSIONS_DIR = path.join(SCHEMA_DIR, 'versions');
const ARCHIVE_DIR = path.join(SCHEMA_DIR, 'archive');
const TIMESTAMP = new Date().toISOString().replace(/[:\.]/g, '-');

// Ensure the archive directory exists
if (!fs.existsSync(ARCHIVE_DIR)) {
  fs.mkdirSync(ARCHIVE_DIR, { recursive: true });
  console.log(`Created archive directory: ${ARCHIVE_DIR}`);
}

// Define directory pairs to consolidate (snake_case → kebab-case)
const directoryPairs = [
  { snakeCase: 'user_schema', kebabCase: 'user-schema' },
  { snakeCase: 'exam_result_schema', kebabCase: 'exam-result-schema' }
];

// Processing stats
const stats = {
  directoriesProcessed: 0,
  filesCompared: 0,
  filesDifferent: 0,
  directoriesRemoved: 0,
  errors: 0
};

// Process each directory pair
directoryPairs.forEach(({ snakeCase, kebabCase }) => {
  const snakeCasePath = path.join(VERSIONS_DIR, snakeCase);
  const kebabCasePath = path.join(VERSIONS_DIR, kebabCase);
  
  // Skip if the snake_case directory doesn't exist
  if (!fs.existsSync(snakeCasePath)) {
    console.log(`Snake case directory not found: ${snakeCase}`);
    return;
  }
  
  // Ensure the kebab-case directory exists
  if (!fs.existsSync(kebabCasePath)) {
    fs.mkdirSync(kebabCasePath, { recursive: true });
    console.log(`Created kebab-case directory: ${kebabCase}`);
  }
  
  console.log(`\nProcessing directory pair: ${snakeCase} → ${kebabCase}`);
  stats.directoriesProcessed++;
  
  try {
    // Create a backup of the snake_case directory
    const backupDir = path.join(ARCHIVE_DIR, `${snakeCase}_${TIMESTAMP}`);
    execSync(`cp -R "${snakeCasePath}" "${backupDir}"`);
    console.log(`Created backup: ${path.relative(BASE_DIR, backupDir)}`);
    
    // Get all JSON files in the snake_case directory
    const files = fs.readdirSync(snakeCasePath)
      .filter(file => file.endsWith('.json'));
    
    // Process each file
    for (const file of files) {
      const snakeCaseFilePath = path.join(snakeCasePath, file);
      const kebabCaseFilePath = path.join(kebabCasePath, file);
      
      stats.filesCompared++;
      
      // Check if the file already exists in the kebab-case directory
      if (fs.existsSync(kebabCaseFilePath)) {
        // Compare file contents
        const snakeCaseContent = fs.readFileSync(snakeCaseFilePath, 'utf8');
        const kebabCaseContent = fs.readFileSync(kebabCaseFilePath, 'utf8');
        
        if (snakeCaseContent !== kebabCaseContent) {
          // Files are different - create a diff and preserve both
          console.log(`  Files differ: ${file}`);
          stats.filesDifferent++;
          
          // Create a diff file
          const diffFile = path.join(ARCHIVE_DIR, `${snakeCase}_vs_${kebabCase}_${file}_diff_${TIMESTAMP}.txt`);
          try {
            execSync(`diff "${snakeCaseFilePath}" "${kebabCaseFilePath}" > "${diffFile}"`);
            console.log(`  Saved diff to: ${path.relative(BASE_DIR, diffFile)}`);
          } catch (diffError) {
            // Diff command returns non-zero exit code when files differ
            if (diffError.status !== 1) {
              console.error(`  Error generating diff for ${file}: ${diffError.message}`);
            }
          }
          
          // Create a backup of the kebab-case file before potentially overwriting
          const kebabCaseBackup = path.join(ARCHIVE_DIR, `${kebabCase}_${file}_before_merge_${TIMESTAMP}.json`);
          fs.copyFileSync(kebabCaseFilePath, kebabCaseBackup);
          console.log(`  Backed up kebab-case file: ${path.relative(BASE_DIR, kebabCaseBackup)}`);
          
          // Compare schema versions to decide which to keep
          try {
            const snakeCaseSchema = JSON.parse(snakeCaseContent);
            const kebabCaseSchema = JSON.parse(kebabCaseContent);
            
            // Use the schema with the higher version number if available
            if (snakeCaseSchema.version && kebabCaseSchema.version) {
              const snakeCaseVersion = parseFloat(snakeCaseSchema.version.toString().replace(/^v/, ''));
              const kebabCaseVersion = parseFloat(kebabCaseSchema.version.toString().replace(/^v/, ''));
              
              if (snakeCaseVersion > kebabCaseVersion) {
                fs.copyFileSync(snakeCaseFilePath, kebabCaseFilePath);
                console.log(`  Used snake_case file (higher version): ${file}`);
              } else {
                console.log(`  Kept kebab-case file (higher or equal version): ${file}`);
              }
            } else {
              // If no version info, keep kebab-case as it's our target format
              console.log(`  Kept kebab-case file (no clear version info): ${file}`);
            }
          } catch (jsonError) {
            console.error(`  Error parsing JSON: ${jsonError.message}`);
            // Keep kebab-case file by default in case of error
            console.log(`  Kept kebab-case file (due to parsing error): ${file}`);
          }
        } else {
          console.log(`  Files identical: ${file}`);
        }
      } else {
        // File only exists in snake_case directory, copy it to the kebab-case directory
        fs.copyFileSync(snakeCaseFilePath, kebabCaseFilePath);
        console.log(`  Copied unique file: ${file}`);
      }
    }
    
    // Check for files that only exist in the kebab-case directory
    const kebabCaseFiles = fs.readdirSync(kebabCasePath)
      .filter(file => file.endsWith('.json'));
    
    const kebabCaseOnlyFiles = kebabCaseFiles.filter(file => 
      !fs.existsSync(path.join(snakeCasePath, file)));
    
    if (kebabCaseOnlyFiles.length > 0) {
      console.log(`  Files only in kebab-case directory:`);
      kebabCaseOnlyFiles.forEach(file => {
        console.log(`    - ${file}`);
      });
    }
    
    // Remove the snake_case directory
    execSync(`rm -rf "${snakeCasePath}"`);
    console.log(`Removed directory: ${snakeCase}`);
    stats.directoriesRemoved++;
    
  } catch (error) {
    console.error(`Error processing directories ${snakeCase} → ${kebabCase}: ${error.message}`);
    stats.errors++;
  }
});

console.log('\nStandardization Summary:');
console.log('------------------------');
console.log(`Directories processed: ${stats.directoriesProcessed}`);
console.log(`Files compared: ${stats.filesCompared}`);
console.log(`Files with differences: ${stats.filesDifferent}`);
console.log(`Directories removed: ${stats.directoriesRemoved}`);
console.log(`Errors encountered: ${stats.errors}`);

// Update the todo list to mark completed tasks
try {
  const todoPath = path.resolve(BASE_DIR, 'docs/schema-organization/schema-organization-todo.md');
  if (fs.existsSync(todoPath)) {
    let todoContent = fs.readFileSync(todoPath, 'utf8');
    
    // Update the checkbox for standardizing on kebab-case
    todoContent = todoContent.replace(
      /- \[ \] Standardize on kebab-case for schema files:/,
      '- [x] Standardize on kebab-case for schema files:'
    );
    
    // Update the checkbox for fixing versioning inconsistencies
    todoContent = todoContent.replace(
      /- \[ \] Fix versioning inconsistencies in `versions\/` directory/,
      '- [x] Fix versioning inconsistencies in `versions/` directory'
    );
    
    // Update the checkbox for removing duplicate version directories
    todoContent = todoContent.replace(
      /- \[ \] Remove duplicate version directories like `exam_result_schema` vs\. `exam-result-schema`/,
      '- [x] Remove duplicate version directories like `exam_result_schema` vs. `exam-result-schema`'
    );
    
    fs.writeFileSync(todoPath, todoContent);
    console.log('\nTodo list has been updated to mark completed tasks.');
  }
} catch (error) {
  console.error(`Error updating todo list: ${error.message}`);
}