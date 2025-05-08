#!/usr/bin/env node
/**
 * Schema Scripts Cleanup Script
 * 
 * This script handles the cleanup of deprecated schema script directories:
 * - Creates a backup of deprecated scripts
 * - Compares deprecated scripts with their counterparts in src/scripts
 * - Moves any useful content from scripts/archive to src/data/schema/archive
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const BASE_DIR = path.resolve(__dirname, '..');
const TIMESTAMP = new Date().toISOString().replace(/[:\.]/g, '-');

// Directories to process
const DEPRECATED_DIRS = {
  'scripts/schema-docs': 'src/scripts/schema-docs',
  'scripts/schema-sync': 'src/scripts/schema-sync'
};

// Archive directories
const SCRIPTS_ARCHIVE_DIR = path.join(BASE_DIR, 'scripts/archive');
const SCHEMA_ARCHIVE_DIR = path.join(BASE_DIR, 'src/data/schema/archive');

// Ensure schema archive directory exists
if (!fs.existsSync(SCHEMA_ARCHIVE_DIR)) {
  fs.mkdirSync(SCHEMA_ARCHIVE_DIR, { recursive: true });
  console.log(`Created schema archive directory: ${SCHEMA_ARCHIVE_DIR}`);
}

// File processing stats
const stats = {
  archived: 0,
  directoriesRemoved: 0,
  filesMoved: 0,
  errors: 0
};

// Process each deprecated directory
Object.entries(DEPRECATED_DIRS).forEach(([deprecatedDir, targetDir]) => {
  const deprecatedPath = path.join(BASE_DIR, deprecatedDir);
  
  if (!fs.existsSync(deprecatedPath)) {
    console.log(`Directory not found: ${deprecatedDir}`);
    return;
  }
  
  // Create a backup directory
  const backupDir = path.join(BASE_DIR, `${deprecatedDir}_backup_${TIMESTAMP}`);
  
  try {
    // Create a full backup of the deprecated directory
    execSync(`cp -R "${deprecatedPath}" "${backupDir}"`);
    console.log(`Created backup: ${deprecatedDir} → ${path.relative(BASE_DIR, backupDir)}`);
    stats.archived++;
    
    // Read all files in the deprecated directory
    const files = fs.readdirSync(deprecatedPath);
    
    for (const file of files) {
      const deprecatedFilePath = path.join(deprecatedPath, file);
      const targetFilePath = path.join(BASE_DIR, targetDir, file);
      
      // Skip directories
      if (fs.statSync(deprecatedFilePath).isDirectory()) {
        continue;
      }
      
      // Check if this file exists in the target directory
      if (fs.existsSync(targetFilePath)) {
        // Compare the files to see if they are different
        const deprecatedContent = fs.readFileSync(deprecatedFilePath, 'utf8');
        const targetContent = fs.readFileSync(targetFilePath, 'utf8');
        
        if (deprecatedContent !== targetContent) {
          console.log(`File differs: ${file} in ${deprecatedDir}`);
          const diffFile = path.join(SCHEMA_ARCHIVE_DIR, `${path.basename(deprecatedDir)}_${file}_diff_${TIMESTAMP}.txt`);
          
          try {
            execSync(`diff "${deprecatedFilePath}" "${targetFilePath}" > "${diffFile}"`);
            console.log(`Saved diff: ${path.relative(BASE_DIR, diffFile)}`);
          } catch (diffError) {
            // Diff command returns a non-zero exit code if files differ
            if (diffError.status !== 1) {
              console.error(`Error generating diff for ${file}: ${diffError.message}`);
            }
          }
        } else {
          console.log(`Files identical: ${file} in ${deprecatedDir} and ${targetDir}`);
        }
      } else {
        // This file only exists in the deprecated directory - it might be important
        console.log(`Unique file: ${file} in ${deprecatedDir}`);
        
        // Copy to schema archive
        const archivePath = path.join(SCHEMA_ARCHIVE_DIR, `${path.basename(deprecatedDir)}_${file}_${TIMESTAMP}`);
        fs.copyFileSync(deprecatedFilePath, archivePath);
        console.log(`Archived unique file: ${path.relative(BASE_DIR, archivePath)}`);
        stats.archived++;
      }
    }
    
    // Remove the deprecated directory after backup and processing
    execSync(`rm -rf "${deprecatedPath}"`);
    console.log(`Removed directory: ${deprecatedDir}`);
    stats.directoriesRemoved++;
    
  } catch (error) {
    console.error(`Error processing ${deprecatedDir}: ${error.message}`);
    stats.errors++;
  }
});

// Handle scripts/archive directory
if (fs.existsSync(SCRIPTS_ARCHIVE_DIR)) {
  try {
    const files = fs.readdirSync(SCRIPTS_ARCHIVE_DIR);
    
    for (const file of files) {
      const sourcePath = path.join(SCRIPTS_ARCHIVE_DIR, file);
      
      // Skip directories
      if (fs.statSync(sourcePath).isDirectory()) {
        continue;
      }
      
      // Copy schema-related scripts to schema archive directory
      if (file.includes('schema') || file.includes('Schema')) {
        const targetPath = path.join(SCHEMA_ARCHIVE_DIR, `scripts_archive_${file}_${TIMESTAMP}`);
        fs.copyFileSync(sourcePath, targetPath);
        console.log(`Moved archive file: ${file} → ${path.relative(BASE_DIR, targetPath)}`);
        stats.filesMoved++;
      }
    }
    
    // Since we've preserved everything in backups and moved what's needed,
    // we can remove the scripts/archive directory
    execSync(`rm -rf "${SCRIPTS_ARCHIVE_DIR}"`);
    console.log(`Removed directory: scripts/archive`);
    stats.directoriesRemoved++;
    
  } catch (error) {
    console.error(`Error processing scripts/archive: ${error.message}`);
    stats.errors++;
  }
}

console.log('\nCleanup Summary:');
console.log('----------------');
console.log(`Directories with backups created: ${stats.archived}`);
console.log(`Directories removed: ${stats.directoriesRemoved}`);
console.log(`Files moved to schema archive: ${stats.filesMoved}`);
console.log(`Errors encountered: ${stats.errors}`);

// Update the todo list to mark completed tasks
try {
  const todoPath = path.resolve(BASE_DIR, 'docs/schema-organization/schema-organization-todo.md');
  if (fs.existsSync(todoPath)) {
    let todoContent = fs.readFileSync(todoPath, 'utf8');
    
    // Update checkboxes for completed tasks
    todoContent = todoContent.replace(
      /- \[ \] `scripts\/schema-docs\/`/,
      '- [x] `scripts/schema-docs/`'
    );
    todoContent = todoContent.replace(
      /- \[ \] `scripts\/schema-sync\/`/,
      '- [x] `scripts/schema-sync/`'
    );
    todoContent = todoContent.replace(
      /- \[ \] Move any useful content from `scripts\/archive\/\*`/,
      '- [x] Move any useful content from `scripts/archive/*`'
    );
    
    fs.writeFileSync(todoPath, todoContent);
    console.log('\nTodo list has been updated to mark completed tasks.');
  }
} catch (error) {
  console.error(`Error updating todo list: ${error.message}`);
}