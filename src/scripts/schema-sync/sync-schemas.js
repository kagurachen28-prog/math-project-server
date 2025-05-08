#!/usr/bin/env node
/**
 * Schema Synchronization Script
 * 
 * This script synchronizes JSON Schema files from the server directory to the client.
 * It ensures that the same validation rules are applied on both server and client.
 * Updated to work with the new schema organization structure.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const BASE_DIR = path.resolve(__dirname, '../..');
const serverSchemaBaseDir = path.join(BASE_DIR, 'src/data/schema/current');
const clientSchemaDir = path.join(BASE_DIR, '../math-project-client/src/schemas');
const schemaExtension = '.schema.json';

// Schema categories to sync
const schemaCategories = [
  { name: 'base', path: path.join(serverSchemaBaseDir, 'base') },
  { name: 'composite', path: path.join(serverSchemaBaseDir, 'composite') },
  { name: 'request_response', path: path.join(serverSchemaBaseDir, 'request_response') }
];

// Ensure client schema directory exists
if (!fs.existsSync(clientSchemaDir)) {
  fs.mkdirSync(clientSchemaDir, { recursive: true });
  console.log(`Created client schema directory: ${clientSchemaDir}`);
}

// Prepare client category directories
schemaCategories.forEach(category => {
  const clientCategoryDir = path.join(clientSchemaDir, category.name);
  if (!fs.existsSync(clientCategoryDir)) {
    fs.mkdirSync(clientCategoryDir, { recursive: true });
    console.log(`Created client schema category directory: ${category.name}`);
  }
});

// Track changes
let addedCount = 0;
let updatedCount = 0;
let unchangedCount = 0;

// Process each schema category
schemaCategories.forEach(category => {
  console.log(`\nProcessing ${category.name} schemas:`);
  
  // Handle special case for request_response which has subdirectories
  if (category.name === 'request_response') {
    processRequestResponseSchemas(category.path);
  } else {
    // Process regular category directory
    processSchemaDirectory(category.path, path.join(clientSchemaDir, category.name));
  }
});

console.log('\nSchema synchronization complete!');
console.log(`Added: ${addedCount}, Updated: ${updatedCount}, Unchanged: ${unchangedCount}`);

// Generate index files for easy imports
generateCategoryIndexFiles();
generateMainIndexFile();

/**
 * Process schemas in a directory
 * 
 * @param {string} serverDir - Server directory path
 * @param {string} clientDir - Client directory path
 */
function processSchemaDirectory(serverDir, clientDir) {
  // Check if directory exists
  if (!fs.existsSync(serverDir)) {
    console.log(`Directory not found: ${serverDir}`);
    return;
  }
  
  // Ensure client directory exists
  if (!fs.existsSync(clientDir)) {
    fs.mkdirSync(clientDir, { recursive: true });
  }
  
  // Get list of schema files in server directory
  const serverSchemaFiles = fs.readdirSync(serverDir)
    .filter(file => file.endsWith(schemaExtension) && !file.startsWith('.'));

  console.log(`Found ${serverSchemaFiles.length} schema files in ${path.basename(serverDir)} directory.`);

  // Copy each schema file to the client directory
  serverSchemaFiles.forEach(filename => {
    const serverFilePath = path.join(serverDir, filename);
    const clientFilePath = path.join(clientDir, filename);
    
    syncSchemaFile(serverFilePath, clientFilePath);
  });
}

/**
 * Process request_response schemas with subdirectories
 * 
 * @param {string} baseDir - Base directory for request_response schemas
 */
function processRequestResponseSchemas(baseDir) {
  // Get subdirectories
  const subdirs = fs.readdirSync(baseDir, { withFileTypes: true })
    .filter(dirent => dirent.isDirectory())
    .map(dirent => dirent.name);
  
  // Process each subdirectory
  subdirs.forEach(subdir => {
    const serverSubdir = path.join(baseDir, subdir);
    const clientSubdir = path.join(clientSchemaDir, 'request_response', subdir);
    
    console.log(`Processing ${subdir} request/response schemas:`);
    processSchemaDirectory(serverSubdir, clientSubdir);
  });
  
  // Process files in the main directory
  const serverDir = baseDir;
  const clientDir = path.join(clientSchemaDir, 'request_response');
  
  // Get list of schema files in the main request_response directory
  const serverSchemaFiles = fs.readdirSync(serverDir, { withFileTypes: true })
    .filter(dirent => !dirent.isDirectory() && dirent.name.endsWith(schemaExtension) && !dirent.name.startsWith('.'))
    .map(dirent => dirent.name);

  console.log(`Found ${serverSchemaFiles.length} schema files in main request_response directory.`);

  // Copy each schema file to the client directory
  serverSchemaFiles.forEach(filename => {
    const serverFilePath = path.join(serverDir, filename);
    const clientFilePath = path.join(clientDir, filename);
    
    syncSchemaFile(serverFilePath, clientFilePath);
  });
}

/**
 * Synchronize a single schema file from server to client
 * 
 * @param {string} serverFilePath - Path to server schema file
 * @param {string} clientFilePath - Path to client schema file
 */
function syncSchemaFile(serverFilePath, clientFilePath) {
  try {
    const serverSchema = JSON.parse(fs.readFileSync(serverFilePath, 'utf8'));
    const filename = path.basename(serverFilePath);
    
    // Add UI extensions if they don't exist
    enhanceSchemaWithUIExtensions(serverSchema);
    
    // Check if client file exists
    const clientFileExists = fs.existsSync(clientFilePath);
    
    if (clientFileExists) {
      // Compare contents to see if update is needed
      const clientSchema = JSON.parse(fs.readFileSync(clientFilePath, 'utf8'));
      
      // Preserve any existing UI extensions in the client schema
      preserveUIExtensions(serverSchema, clientSchema);
      
      // Compare the schemas (after stringifying for deep comparison)
      if (JSON.stringify(clientSchema) !== JSON.stringify(serverSchema)) {
        // Write updated schema to client
        fs.writeFileSync(clientFilePath, JSON.stringify(serverSchema, null, 2));
        console.log(`  Updated schema: ${filename}`);
        updatedCount++;
      } else {
        console.log(`  Schema unchanged: ${filename}`);
        unchangedCount++;
      }
    } else {
      // Write new schema to client
      fs.writeFileSync(clientFilePath, JSON.stringify(serverSchema, null, 2));
      console.log(`  Added new schema: ${filename}`);
      addedCount++;
    }
  } catch (error) {
    console.error(`Error processing schema file ${serverFilePath}: ${error.message}`);
  }
}

/**
 * Generate index files for each category
 */
function generateCategoryIndexFiles() {
  schemaCategories.forEach(category => {
    const clientCategoryDir = path.join(clientSchemaDir, category.name);
    
    // Handle request_response category special case
    if (category.name === 'request_response') {
      // Generate index files for each subdirectory
      const subdirs = fs.readdirSync(clientCategoryDir, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name);
      
      subdirs.forEach(subdir => {
        const clientSubdir = path.join(clientCategoryDir, subdir);
        generateIndexFile(clientSubdir, `${category.name}/${subdir}`);
      });
    }
    
    // Generate main category index
    generateIndexFile(clientCategoryDir, category.name);
  });
}

/**
 * Generate an index file for a specific directory
 * 
 * @param {string} directory - Directory to generate index for
 * @param {string} categoryPath - Category path for display in comments
 */
function generateIndexFile(directory, categoryPath) {
  const schemaFiles = fs.readdirSync(directory)
    .filter(file => file.endsWith(schemaExtension) && !file.startsWith('.'));
  
  if (schemaFiles.length === 0) {
    return;
  }
  
  let indexContent = `/**
 * ${categoryPath} Schema Index
 * 
 * This file provides centralized imports for ${categoryPath} schema definitions.
 * Generated automatically by the schema-sync script.
 */\n\n`;
  
  // Add imports
  schemaFiles.forEach(file => {
    // Convert kebab-case filenames to camelCase variable names
    const baseName = file.replace(schemaExtension, '');
    const schemaName = baseName.replace(/-([a-z])/g, (match, letter) => letter.toUpperCase());
    
    indexContent += `import ${schemaName}Schema from './${file}';\n`;
  });
  
  indexContent += '\n// Export individual schemas\n';
  
  // Add individual exports
  schemaFiles.forEach(file => {
    const baseName = file.replace(schemaExtension, '');
    const schemaName = baseName.replace(/-([a-z])/g, (match, letter) => letter.toUpperCase());
    
    indexContent += `export { ${schemaName}Schema };\n`;
  });
  
  // Add default export
  indexContent += '\n// Export all schemas as default\n';
  indexContent += 'export default {\n';
  schemaFiles.forEach(file => {
    const baseName = file.replace(schemaExtension, '');
    const schemaName = baseName.replace(/-([a-z])/g, (match, letter) => letter.toUpperCase());
    
    indexContent += `  ${schemaName}Schema,\n`;
  });
  indexContent += '};\n';
  
  // Write the index file
  fs.writeFileSync(path.join(directory, 'index.js'), indexContent);
  console.log(`Generated index file for ${categoryPath}`);
}

/**
 * Generate main index file that imports from all categories
 */
function generateMainIndexFile() {
  let indexContent = `/**
 * Schema Index
 * 
 * This file provides centralized imports for all JSON Schema definitions.
 * Generated automatically by the schema-sync script.
 */\n\n`;
  
  // Add imports for each category
  schemaCategories.forEach(category => {
    indexContent += `import ${category.name}Schemas from './${category.name}';\n`;
  });
  
  indexContent += '\n// Re-export all schemas from each category\n';
  schemaCategories.forEach(category => {
    indexContent += `export * from './${category.name}';\n`;
  });
  
  indexContent += '\n// Export categorized schemas\n';
  indexContent += 'export default {\n';
  schemaCategories.forEach(category => {
    indexContent += `  ${category.name}: ${category.name}Schemas,\n`;
  });
  
  // Also add a flattened version of all schemas
  indexContent += '\n  // Flattened access to all schemas\n';
  indexContent += '  ...Object.assign({},\n';
  schemaCategories.forEach((category, index) => {
    indexContent += `    ${category.name}Schemas${index < schemaCategories.length - 1 ? ',' : ''}\n`;
  });
  indexContent += '  )\n';
  indexContent += '};\n';
  
  // Write the index file
  fs.writeFileSync(path.join(clientSchemaDir, 'index.js'), indexContent);
  console.log('Generated main schema index file');
}

/**
 * Add UI extensions to schema properties if they don't already exist
 * 
 * @param {Object} schema - Schema object to enhance
 */
function enhanceSchemaWithUIExtensions(schema) {
  if (!schema.properties) return;
  
  Object.entries(schema.properties).forEach(([name, property]) => {
    // Initialize UI property if it doesn't exist
    if (!property.ui) {
      property.ui = {};
    }
    
    // Set appropriate UI widget based on property type
    if (property.type === 'string') {
      // For text fields with length > 100, default to multiline
      if (property.maxLength && property.maxLength > 100 && !property.ui.widget) {
        property.ui.multiline = true;
      }
      
      // For enum fields, default to select unless specified
      if (property.enum && !property.ui.presentation) {
        property.ui.presentation = 'select';
      }
    }
    
    // For boolean fields, default to checkbox
    if (property.type === 'boolean' && !property.ui.presentation) {
      property.ui.presentation = 'checkbox';
    }
    
    // For number fields with min/max, consider slider
    if ((property.type === 'number' || property.type === 'integer') && 
        property.minimum !== undefined && 
        property.maximum !== undefined && 
        !property.ui.presentation) {
      // Only suggest slider if the range is reasonable
      if (property.maximum - property.minimum <= 100) {
        property.ui.presentation = 'slider';
      }
    }
    
    // Handle nested objects
    if (property.type === 'object' && property.properties) {
      enhanceSchemaWithUIExtensions(property);
    }
    
    // Handle array items
    if (property.type === 'array' && property.items && 
        property.items.type === 'object' && property.items.properties) {
      enhanceSchemaWithUIExtensions(property.items);
    }
  });
}

/**
 * Preserve existing UI extensions from client schema
 * 
 * @param {Object} serverSchema - Schema from server
 * @param {Object} clientSchema - Existing schema in client
 */
function preserveUIExtensions(serverSchema, clientSchema) {
  if (!serverSchema.properties || !clientSchema.properties) return;
  
  Object.keys(serverSchema.properties).forEach(name => {
    const serverProperty = serverSchema.properties[name];
    const clientProperty = clientSchema.properties[name];
    
    // If property exists in both and client has UI extensions
    if (clientProperty && clientProperty.ui) {
      // Initialize UI property if it doesn't exist in server schema
      if (!serverProperty.ui) {
        serverProperty.ui = {};
      }
      
      // Copy UI extensions from client to server
      Object.assign(serverProperty.ui, clientProperty.ui);
    }
    
    // Handle nested objects
    if (serverProperty.type === 'object' && serverProperty.properties &&
        clientProperty && clientProperty.type === 'object' && clientProperty.properties) {
      preserveUIExtensions(serverProperty, clientProperty);
    }
    
    // Handle array items
    if (serverProperty.type === 'array' && serverProperty.items && 
        serverProperty.items.type === 'object' && serverProperty.items.properties &&
        clientProperty && clientProperty.type === 'array' && clientProperty.items &&
        clientProperty.items.type === 'object' && clientProperty.items.properties) {
      preserveUIExtensions(serverProperty.items, clientProperty.items);
    }
  });
}