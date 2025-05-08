#!/usr/bin/env node
/**
 * Schema Synchronization Script
 * 
 * This script synchronizes JSON Schema files from the server directory to the client.
 * It ensures that the same validation rules are applied on both server and client.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const serverSchemaDir = path.resolve(__dirname, '../../math-project-server/data/schema');
const clientSchemaDir = path.resolve(__dirname, '../../math-project-client/src/schemas');
const schemaExtension = '.json';

// Ensure client schema directory exists
if (!fs.existsSync(clientSchemaDir)) {
  fs.mkdirSync(clientSchemaDir, { recursive: true });
  console.log(`Created client schema directory: ${clientSchemaDir}`);
}

// Get list of schema files in server directory
const serverSchemaFiles = fs.readdirSync(serverSchemaDir)
  .filter(file => file.endsWith(schemaExtension) && !file.startsWith('.'));

console.log(`Found ${serverSchemaFiles.length} schema files in server directory.`);

// Track changes
let addedCount = 0;
let updatedCount = 0;
let unchangedCount = 0;

// Copy each schema file to the client directory
serverSchemaFiles.forEach(filename => {
  const serverFilePath = path.join(serverSchemaDir, filename);
  const clientFilePath = path.join(clientSchemaDir, filename);
  
  const serverSchema = JSON.parse(fs.readFileSync(serverFilePath, 'utf8'));
  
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
      console.log(`Updated schema: ${filename}`);
      updatedCount++;
    } else {
      console.log(`Schema unchanged: ${filename}`);
      unchangedCount++;
    }
  } else {
    // Write new schema to client
    fs.writeFileSync(clientFilePath, JSON.stringify(serverSchema, null, 2));
    console.log(`Added new schema: ${filename}`);
    addedCount++;
  }
});

console.log('\nSchema synchronization complete!');
console.log(`Added: ${addedCount}, Updated: ${updatedCount}, Unchanged: ${unchangedCount}`);

// Generate index file for easy imports
generateSchemaIndex();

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

/**
 * Generate an index file for easy importing of schemas
 */
function generateSchemaIndex() {
  const schemaFiles = fs.readdirSync(clientSchemaDir)
    .filter(file => file.endsWith(schemaExtension) && !file.startsWith('.'));
  
  let indexContent = `/**
 * Schema Index
 * 
 * This file provides centralized imports for all JSON Schema definitions.
 * Generated automatically by the schema-sync script.
 */\n\n`;
  
  // Add imports
  schemaFiles.forEach(file => {
    const schemaName = file.replace(schemaExtension, '');
    indexContent += `import ${schemaName} from './${file}';\n`;
  });
  
  indexContent += '\n// Export individual schemas\n';
  
  // Add individual exports
  schemaFiles.forEach(file => {
    const schemaName = file.replace(schemaExtension, '');
    indexContent += `export { ${schemaName} };\n`;
  });
  
  // Add default export
  indexContent += '\n// Export all schemas as default\n';
  indexContent += 'export default {\n';
  schemaFiles.forEach(file => {
    const schemaName = file.replace(schemaExtension, '');
    indexContent += `  ${schemaName},\n`;
  });
  indexContent += '};\n';
  
  // Write the index file
  fs.writeFileSync(path.join(clientSchemaDir, 'index.js'), indexContent);
  console.log('Generated schema index file');
}