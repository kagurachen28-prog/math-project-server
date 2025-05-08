#!/usr/bin/env node
/**
 * Schema Files Cleanup Script
 * 
 * This script identifies and archives duplicate schema files from the root schema directory,
 * moving them to the archive directory with a timestamp.
 */

const fs = require('fs');
const path = require('path');

// Configuration
const ROOT_SCHEMA_DIR = path.resolve(__dirname, '../src/data/schema');
const ARCHIVE_DIR = path.join(ROOT_SCHEMA_DIR, 'archive');
const TIMESTAMP = new Date().toISOString().replace(/[:\.]/g, '-');

// Ensure archive directory exists
if (!fs.existsSync(ARCHIVE_DIR)) {
  fs.mkdirSync(ARCHIVE_DIR, { recursive: true });
  console.log(`Created archive directory: ${ARCHIVE_DIR}`);
}

// List of duplicate schema files to archive
const duplicateFiles = [
  // Base schemas
  'user_schema.json',
  'problems_schema.json',
  
  // Exam schemas
  'exam_ai_generated_schema.json',
  'exam_mock_schema.json',
  'exam_official_schema.json',
  'exam_problems_schema.json',
  'exam_result_schema.json',
  
  // Competition schemas
  'competition_details_schema.json',
  'competition_rule_schema.json',
  'competition_tables_schema.json'
];

// File processing stats
const stats = {
  archived: 0,
  notFound: 0,
  errors: 0
};

// Process each file
duplicateFiles.forEach(filename => {
  const sourcePath = path.join(ROOT_SCHEMA_DIR, filename);
  
  // Check if file exists
  if (!fs.existsSync(sourcePath)) {
    console.log(`File not found: ${filename}`);
    stats.notFound++;
    return;
  }
  
  try {
    // Create timestamped archive filename
    const archiveFilename = `${filename.replace('.json', '')}_${TIMESTAMP}.json`;
    const archivePath = path.join(ARCHIVE_DIR, archiveFilename);
    
    // Copy file to archive
    fs.copyFileSync(sourcePath, archivePath);
    console.log(`Archived: ${filename} → ${archiveFilename}`);
    
    // Remove the original file
    fs.unlinkSync(sourcePath);
    console.log(`Removed: ${filename}`);
    
    stats.archived++;
  } catch (error) {
    console.error(`Error processing ${filename}: ${error.message}`);
    stats.errors++;
  }
});

console.log('\nCleanup Summary:');
console.log('----------------');
console.log(`Files archived: ${stats.archived}`);
console.log(`Files not found: ${stats.notFound}`);
console.log(`Errors encountered: ${stats.errors}`);
console.log(`Archive location: ${ARCHIVE_DIR}`);

if (stats.archived > 0) {
  console.log('\nDuplicate schema files have been successfully archived and removed.');
}

// Update the todo list to mark completed tasks
try {
  const todoPath = path.resolve(__dirname, '../docs/schema-organization/schema-organization-todo.md');
  if (fs.existsSync(todoPath)) {
    let todoContent = fs.readFileSync(todoPath, 'utf8');
    
    // Update checkboxes for completed tasks
    todoContent = todoContent.replace(
      /- \[ \] `user_schema\.json`/,
      '- [x] `user_schema.json`'
    );
    todoContent = todoContent.replace(
      /- \[ \] `problems_schema\.json`/,
      '- [x] `problems_schema.json`'
    );
    todoContent = todoContent.replace(
      /- \[ \] `exam_\*_schema\.json` files/,
      '- [x] `exam_*_schema.json` files'
    );
    todoContent = todoContent.replace(
      /- \[ \] `competition_\*_schema\.json` files/,
      '- [x] `competition_*_schema.json` files'
    );
    
    fs.writeFileSync(todoPath, todoContent);
    console.log('\nTodo list has been updated to mark completed tasks.');
  }
} catch (error) {
  console.error(`Error updating todo list: ${error.message}`);
}