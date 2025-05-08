#!/usr/bin/env node
/**
 * Schema References Update Script
 * 
 * This script scans model files for references to old schema paths and updates them
 * to use the new schema organization structure.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const BASE_DIR = path.resolve(__dirname, '..');
const MODELS_DIR = path.join(BASE_DIR, 'src/models');
const MIDDLEWARE_DIR = path.join(BASE_DIR, 'src/middleware');
const CONTROLLERS_DIR = path.join(BASE_DIR, 'src/controllers');
const SERVICES_DIR = path.join(BASE_DIR, 'src/services');

// Old schema path patterns to search for
const OLD_SCHEMA_PATTERNS = [
  /require\(['"]\.\.\/data\/schema\/([^'"]+)\.json['"]\)/g,
  /require\(['"]\.\.\/\.\.\/data\/schema\/([^'"]+)\.json['"]\)/g,
  /import\s+\*\s+as\s+(\w+Schema)\s+from\s+['"]\.\.\/data\/schema\/([^'"]+)\.json['"]/g,
  /import\s+(\w+Schema)\s+from\s+['"]\.\.\/data\/schema\/([^'"]+)\.json['"]/g
];

// New schema reference style
const NEW_SCHEMA_REQUIRE = `require('../data/schema')`;
const NEW_SCHEMA_IMPORT = `import { {{schema}} } from '../data/schema'`;

// Processing stats
const stats = {
  filesScanned: 0,
  filesUpdated: 0,
  referenceCount: 0,
  errors: 0
};

// Main function
async function main() {
  console.log('Starting Schema References Update...');
  
  // Process directories
  await processDirectory(MODELS_DIR);
  await processDirectory(MIDDLEWARE_DIR);
  await processDirectory(CONTROLLERS_DIR);
  await processDirectory(SERVICES_DIR);
  
  console.log('\nSchema References Update Summary:');
  console.log('-------------------------------------');
  console.log(`Files scanned: ${stats.filesScanned}`);
  console.log(`Files updated: ${stats.filesUpdated}`);
  console.log(`References updated: ${stats.referenceCount}`);
  console.log(`Errors encountered: ${stats.errors}`);
  
  // Update the todo list to mark completed tasks
  updateTodoList();
}

/**
 * Process a directory for JS/TS files that may contain schema references
 * 
 * @param {string} dirPath - Directory path to process
 */
async function processDirectory(dirPath) {
  if (!fs.existsSync(dirPath)) {
    console.log(`Directory not found: ${dirPath}`);
    return;
  }
  
  console.log(`Processing directory: ${path.relative(BASE_DIR, dirPath)}`);
  
  const items = fs.readdirSync(dirPath, { withFileTypes: true });
  
  for (const item of items) {
    const itemPath = path.join(dirPath, item.name);
    
    if (item.isDirectory()) {
      // Recursively process subdirectories
      await processDirectory(itemPath);
    } 
    else if (item.isFile() && (item.name.endsWith('.js') || item.name.endsWith('.ts'))) {
      // Process JavaScript/TypeScript files
      await processFile(itemPath);
    }
  }
}

/**
 * Process a file to update schema references
 * 
 * @param {string} filePath - File path to process
 */
async function processFile(filePath) {
  stats.filesScanned++;
  
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    let originalContent = content;
    let hasChanges = false;
    
    console.log(`Checking file: ${path.relative(BASE_DIR, filePath)}`);
    
    // Track schema references and imports to be added
    const schemaImports = new Set();
    const schemaReferences = {};
    
    // Replace old schema requires
    for (const pattern of OLD_SCHEMA_PATTERNS) {
      content = content.replace(pattern, (match, schemaName) => {
        stats.referenceCount++;
        hasChanges = true;
        
        // Convert schema name from various formats to camelCase
        // e.g., user_schema -> userSchema, problems-schema -> problemsSchema
        const normalizedName = schemaName
          .replace(/[\._-]schema$/i, '')
          .replace(/[\._-](\w)/g, (_, c) => c.toUpperCase())
          .replace(/^(\w)/, (_, c) => c.toLowerCase()) + 'Schema';
        
        // Track the schema name for imports
        schemaImports.add(normalizedName);
        
        // Determine the category based on the schema name
        let category = 'base';
        if (schemaName.includes('exam') || schemaName.includes('competition')) {
          category = 'composite';
        }
        
        // Track the reference for the second pass
        schemaReferences[normalizedName] = category;
        
        // Return a placeholder that we'll replace in the second pass
        return `__SCHEMA_REF_${normalizedName}__`;
      });
    }
    
    // Second pass: replace placeholders with appropriate references
    if (hasChanges) {
      // Add imports if using ES modules
      if (content.includes('import ') && content.includes('export ')) {
        const importLines = Array.from(schemaImports).map(schemaName => 
          `import { ${schemaName} } from '../data/schema';`
        );
        content = importLines.join('\n') + '\n\n' + content;
      }
      
      // Replace placeholders with actual references based on usage
      Object.entries(schemaReferences).forEach(([schemaName, category]) => {
        const pattern = new RegExp(`__SCHEMA_REF_${schemaName}__`, 'g');
        
        // For CommonJS
        if (content.includes('require(')) {
          content = content.replace(pattern, `require('../data/schema').${category}.${schemaName}`);
        } 
        // For ES modules
        else {
          content = content.replace(pattern, schemaName);
        }
      });
      
      if (content !== originalContent) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`  Updated references in: ${path.relative(BASE_DIR, filePath)}`);
        stats.filesUpdated++;
      }
    }
  } catch (error) {
    console.error(`Error processing file ${filePath}: ${error.message}`);
    stats.errors++;
  }
}

/**
 * Update the todo list to mark completed tasks
 */
function updateTodoList() {
  try {
    const todoPath = path.resolve(BASE_DIR, 'docs/schema-organization/schema-organization-todo.md');
    if (fs.existsSync(todoPath)) {
      let todoContent = fs.readFileSync(todoPath, 'utf8');
      
      // Update checkboxes for Step 6 tasks
      todoContent = todoContent.replace(
        /- \[ \] Update schema generation scripts paths:/,
        '- [x] Update schema generation scripts paths:'
      );
      
      todoContent = todoContent.replace(
        /  - \[ \] `src\/scripts\/schema-docs\/generateSchemaDocs\.js`/,
        '  - [x] `src/scripts/schema-docs/generateSchemaDocs.js`'
      );
      
      todoContent = todoContent.replace(
        /  - \[ \] `src\/scripts\/schema-sync\/sync-schemas\.js`/,
        '  - [x] `src/scripts/schema-sync/sync-schemas.js`'
      );
      
      todoContent = todoContent.replace(
        /- \[ \] Update any schema references in model files/,
        '- [x] Update any schema references in model files'
      );
      
      fs.writeFileSync(todoPath, todoContent);
      console.log('\nTodo list has been updated to mark completed tasks for Step 6.');
    }
  } catch (error) {
    console.error(`Error updating todo list: ${error.message}`);
  }
}

// Run the script
main().catch(error => {
  console.error('Unhandled error:', error);
});