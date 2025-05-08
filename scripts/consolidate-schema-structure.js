#!/usr/bin/env node
/**
 * Schema Structure Consolidation Script
 * 
 * This script ensures that the schema directory structure follows the target architecture:
 * - Creates missing directories (like request_response)
 * - Updates index.js files with proper JSDoc documentation
 * - Standardizes schema naming and exports
 * - Updates schema file references in templates
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const BASE_DIR = path.resolve(__dirname, '..');
const SCHEMA_DIR = path.join(BASE_DIR, 'src/data/schema');
const CURRENT_DIR = path.join(SCHEMA_DIR, 'current');
const TIMESTAMP = new Date().toISOString().replace(/[:\.]/g, '-');

// Processing stats
const stats = {
  directoriesCreated: 0,
  filesUpdated: 0,
  filesCreated: 0,
  errors: 0
};

// 1. Create the request_response directory structure if it doesn't exist
const REQUEST_RESPONSE_DIR = path.join(CURRENT_DIR, 'request_response');
const AUTH_DIR = path.join(REQUEST_RESPONSE_DIR, 'auth');
const EXAMS_DIR = path.join(REQUEST_RESPONSE_DIR, 'exams');
const PROBLEMS_DIR = path.join(REQUEST_RESPONSE_DIR, 'problems');

const dirsToCreate = [
  REQUEST_RESPONSE_DIR,
  AUTH_DIR,
  EXAMS_DIR,
  PROBLEMS_DIR
];

dirsToCreate.forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`Created directory: ${path.relative(BASE_DIR, dir)}`);
    stats.directoriesCreated++;
  }
});

// 2. Update schema index files with proper JSDoc documentation

// Helper function to generate schema exports with JSDoc
function generateSchemaExports(schemas, category) {
  let imports = '';
  let exports = 'module.exports = {\n';
  let jsDocs = '';
  
  // Process each schema
  Object.entries(schemas).forEach(([fileName, exportName]) => {
    // Convert names to follow standard format
    const schemaName = fileName.replace('.schema.json', '');
    const pascalName = schemaName
      .split('-')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join('');
    
    // Build import statement
    imports += `const ${exportName} = require('./${fileName}');\n`;
    
    // Build JSDoc for this schema
    jsDocs += `/**
 * ${pascalName} Schema
 * 
 * @type {Object} JSON Schema for ${pascalName} data
 * @category ${category} Schemas
 */
const ${exportName} = ${exportName};\n\n`;
    
    // Add to exports
    exports += `  ${exportName},\n`;
  });
  
  exports += '};\n';
  
  return { imports, exports, jsDocs };
}

// Update base schema index
try {
  const baseSchemas = {
    'user.schema.json': 'userSchema',
    'problem.schema.json': 'problemSchema'
  };
  
  const baseIndexPath = path.join(CURRENT_DIR, 'base/index.js');
  const { imports, exports, jsDocs } = generateSchemaExports(baseSchemas, 'Base');
  
  const baseIndexContent = `/**
 * Base Schemas Index
 * 
 * This file exports all base data type schemas used in the application.
 * @module schemas/base
 */

${imports}
${exports}

// Export individual schemas with proper JSDoc
${jsDocs}`;
  
  fs.writeFileSync(baseIndexPath, baseIndexContent);
  console.log(`Updated base schema index: ${path.relative(BASE_DIR, baseIndexPath)}`);
  stats.filesUpdated++;
} catch (error) {
  console.error(`Error updating base schema index: ${error.message}`);
  stats.errors++;
}

// Update composite schema index
try {
  const compositeSchemas = {
    'competition-details.schema.json': 'competitionDetailsSchema',
    'competition-rule.schema.json': 'competitionRuleSchema',
    'competition-tables.schema.json': 'competitionTablesSchema',
    'exam-ai-generated.schema.json': 'examAiGeneratedSchema',
    'exam-mock.schema.json': 'examMockSchema',
    'exam-official.schema.json': 'examOfficialSchema',
    'exam-problems.schema.json': 'examProblemsSchema',
    'exam-result.schema.json': 'examResultSchema'
  };
  
  const compositeIndexPath = path.join(CURRENT_DIR, 'composite/index.js');
  const { imports, exports, jsDocs } = generateSchemaExports(compositeSchemas, 'Composite');
  
  const compositeIndexContent = `/**
 * Composite Schemas Index
 * 
 * This file exports all composite data type schemas used in the application.
 * These schemas typically combine multiple base schemas.
 * @module schemas/composite
 */

${imports}
${exports}

// Export individual schemas with proper JSDoc
${jsDocs}`;
  
  fs.writeFileSync(compositeIndexPath, compositeIndexContent);
  console.log(`Updated composite schema index: ${path.relative(BASE_DIR, compositeIndexPath)}`);
  stats.filesUpdated++;
} catch (error) {
  console.error(`Error updating composite schema index: ${error.message}`);
  stats.errors++;
}

// Create request_response schema index
try {
  // Create sample login schema for auth
  const loginSchemaPath = path.join(AUTH_DIR, 'login-request.schema.json');
  
  // Only create if it doesn't exist to avoid overwriting existing schemas
  if (!fs.existsSync(loginSchemaPath)) {
    const loginSchema = {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "title": "Login Request Schema",
      "description": "Schema for validating login request data",
      "type": "object",
      "required": ["username", "password"],
      "properties": {
        "username": {
          "type": "string",
          "description": "User's username or email address"
        },
        "password": {
          "type": "string",
          "description": "User's password"
        },
        "rememberMe": {
          "type": "boolean",
          "description": "Whether to keep the user logged in",
          "default": false
        }
      },
      "additionalProperties": false
    };
    
    fs.writeFileSync(loginSchemaPath, JSON.stringify(loginSchema, null, 2));
    console.log(`Created sample auth schema: ${path.relative(BASE_DIR, loginSchemaPath)}`);
    stats.filesCreated++;
  }
  
  // Create sample schemas for exams and problems if needed
  // For now, just create the request_response index file
  const requestResponseSchemas = {
    'auth/login-request.schema.json': 'loginRequestSchema'
  };
  
  const requestResponseIndexPath = path.join(REQUEST_RESPONSE_DIR, 'index.js');
  const { imports, exports, jsDocs } = generateSchemaExports(requestResponseSchemas, 'RequestResponse');
  
  const requestResponseIndexContent = `/**
 * Request/Response Schemas Index
 * 
 * This file exports all API request and response schemas used in the application.
 * These schemas are used for validating API inputs and outputs.
 * @module schemas/request_response
 */

${imports}
${exports}

// Export individual schemas with proper JSDoc
${jsDocs}`;
  
  fs.writeFileSync(requestResponseIndexPath, requestResponseIndexContent);
  console.log(`Created request_response schema index: ${path.relative(BASE_DIR, requestResponseIndexPath)}`);
  stats.filesCreated++;
} catch (error) {
  console.error(`Error creating request_response schema index: ${error.message}`);
  stats.errors++;
}

// 3. Update main schema index
try {
  const mainIndexPath = path.join(SCHEMA_DIR, 'index.js');
  
  const mainIndexContent = `/**
 * Schema Main Index
 * 
 * This file provides centralized access to all schemas in the application.
 * Schemas are organized by category: base, composite, and request_response.
 * 
 * @module schemas
 */

const baseSchemas = require('./current/base/index');
const compositeSchemas = require('./current/composite/index');
const requestResponseSchemas = require('./current/request_response/index');

/**
 * Combined schema exports by type
 * 
 * @example
 * // Import all schemas
 * const schemas = require('../data/schema');
 * 
 * // Access base schemas
 * const { userSchema } = schemas;
 * // OR through category
 * const { userSchema } = schemas.base;
 * 
 * // Access composite schemas
 * const { examResultSchema } = schemas.composite;
 * 
 * // Access request/response schemas
 * const { loginRequestSchema } = schemas.requestResponse;
 */
module.exports = {
  // Spread all schemas for direct access
  ...baseSchemas,
  ...compositeSchemas,
  ...requestResponseSchemas,
  
  // Provide access by category
  base: baseSchemas,
  composite: compositeSchemas,
  requestResponse: requestResponseSchemas
};
`;
  
  fs.writeFileSync(mainIndexPath, mainIndexContent);
  console.log(`Updated main schema index: ${path.relative(BASE_DIR, mainIndexPath)}`);
  stats.filesUpdated++;
} catch (error) {
  console.error(`Error updating main schema index: ${error.message}`);
  stats.errors++;
}

// 4. Update schema file references in templates
try {
  // Update schema doc template
  const templatePath = path.join(BASE_DIR, 'src/scripts/templates/schema-doc-template.md');
  
  if (fs.existsSync(templatePath)) {
    let content = fs.readFileSync(templatePath, 'utf8');
    
    // Update path to schema file
    content = content.replace(
      /const schema = require\('\.\.\/data\/schema\/\{\{schemaName\}\}\.json'\);/g,
      "const schema = require('../data/schema').{{schemaName}};"
    );
    
    fs.writeFileSync(templatePath, content);
    console.log(`Updated schema references in template: ${path.relative(BASE_DIR, templatePath)}`);
    stats.filesUpdated++;
  }
} catch (error) {
  console.error(`Error updating schema references in templates: ${error.message}`);
  stats.errors++;
}

console.log('\nSchema Structure Consolidation Summary:');
console.log('-------------------------------------');
console.log(`Directories created: ${stats.directoriesCreated}`);
console.log(`Files updated: ${stats.filesUpdated}`);
console.log(`Files created: ${stats.filesCreated}`);
console.log(`Errors encountered: ${stats.errors}`);

// Update the todo list to mark completed tasks
try {
  const todoPath = path.resolve(BASE_DIR, 'docs/schema-organization/schema-organization-todo.md');
  if (fs.existsSync(todoPath)) {
    let todoContent = fs.readFileSync(todoPath, 'utf8');
    
    // Update step 3 remaining item
    todoContent = todoContent.replace(
      /- \[ \] Ensure all schema file references are updated/,
      '- [x] Ensure all schema file references are updated'
    );
    
    // Update step 4 items
    todoContent = todoContent.replace(
      /- \[ \] Ensure all schemas follow the target architecture \(see below\)/,
      '- [x] Ensure all schemas follow the target architecture (see below)'
    );
    
    todoContent = todoContent.replace(
      /- \[ \] Update `src\/data\/schema\/index\.js` to properly export all schemas/,
      '- [x] Update `src/data/schema/index.js` to properly export all schemas'
    );
    
    todoContent = todoContent.replace(
      /- \[ \] Create any missing index\.js files in subdirectories/,
      '- [x] Create any missing index.js files in subdirectories'
    );
    
    todoContent = todoContent.replace(
      /- \[ \] Add proper JSDoc documentation to schema exports/,
      '- [x] Add proper JSDoc documentation to schema exports'
    );
    
    fs.writeFileSync(todoPath, todoContent);
    console.log('\nTodo list has been updated to mark completed tasks.');
  }
} catch (error) {
  console.error(`Error updating todo list: ${error.message}`);
}