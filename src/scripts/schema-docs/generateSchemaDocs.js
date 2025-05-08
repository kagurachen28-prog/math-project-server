/**
 * JSON Schema Documentation Generator
 * 
 * This script reads JSON schema files and generates comprehensive documentation
 * with markdown format for easier understanding of validation rules.
 * Updated to work with the new schema organization structure.
 */

const fs = require('fs');
const path = require('path');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');

// Schema directory paths
const BASE_DIR = path.resolve(__dirname, '../..');
const SERVER_SCHEMA_DIR = path.join(BASE_DIR, 'src/data/schema/current');
const DOCS_OUTPUT_DIR = path.join(BASE_DIR, 'docs/schema-docs');

// Schema categories
const SCHEMA_CATEGORIES = [
  { name: 'base', path: path.join(SERVER_SCHEMA_DIR, 'base') },
  { name: 'composite', path: path.join(SERVER_SCHEMA_DIR, 'composite') },
  { name: 'request_response', path: path.join(SERVER_SCHEMA_DIR, 'request_response') }
];

// Output file paths
const SCHEMA_INDEX_PATH = path.join(DOCS_OUTPUT_DIR, 'schema-index.md');
const SCHEMA_DETAILS_DIR = path.join(DOCS_OUTPUT_DIR, 'details');

// Initialize AJV for schema validation and additional information
const ajv = new Ajv({
  allErrors: true,
  verbose: true,
  strict: false,
  strictSchema: false,
  $data: true
});
addFormats(ajv);

/**
 * Main function to generate schema documentation
 */
async function generateSchemaDocs() {
  console.log('Starting schema documentation generation...');
  
  // Ensure output directories exist
  ensureDirectoriesExist();
  
  // Get all schema files from all categories
  const schemaFiles = getAllSchemaFiles();
  console.log(`Found ${schemaFiles.length} schema files in server directory`);
  
  // Process each schema file
  const schemaDetails = await processSchemaFiles(schemaFiles);
  
  // Generate documentation
  generateSchemaIndex(schemaDetails);
  generateDetailedDocs(schemaDetails);
  
  console.log(`Documentation generation complete! See ${DOCS_OUTPUT_DIR} for output.`);
}

/**
 * Ensure all required directories exist
 */
function ensureDirectoriesExist() {
  if (!fs.existsSync(DOCS_OUTPUT_DIR)) {
    fs.mkdirSync(DOCS_OUTPUT_DIR, { recursive: true });
    console.log(`Created output directory: ${DOCS_OUTPUT_DIR}`);
  }
  
  if (!fs.existsSync(SCHEMA_DETAILS_DIR)) {
    fs.mkdirSync(SCHEMA_DETAILS_DIR, { recursive: true });
    console.log(`Created detailed docs directory: ${SCHEMA_DETAILS_DIR}`);
  }
}

/**
 * Get all schema files from all categories
 * @returns {Array} Array of file paths
 */
function getAllSchemaFiles() {
  const schemaFiles = [];
  
  // Process each category
  for (const category of SCHEMA_CATEGORIES) {
    const files = getSchemaFilesFromCategory(category);
    schemaFiles.push(...files);
  }
  
  return schemaFiles;
}

/**
 * Get schema files from a specific category
 * @param {Object} category - Category object with name and path
 * @returns {Array} Array of schema file objects
 */
function getSchemaFilesFromCategory(category) {
  const schemaFiles = [];
  
  // Check if the category directory exists
  if (!fs.existsSync(category.path)) {
    console.warn(`Warning: Category directory not found: ${category.path}`);
    return schemaFiles;
  }
  
  // Handle request_response category which has subdirectories
  if (category.name === 'request_response') {
    // Get subdirectories
    const subdirs = fs.readdirSync(category.path, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);
    
    // Process each subdirectory
    for (const subdir of subdirs) {
      const subdirPath = path.join(category.path, subdir);
      const files = getSchemaFilesFromDirectory(subdirPath, `${category.name}/${subdir}`);
      schemaFiles.push(...files);
    }
    
    // Also process files directly in the request_response directory
    const mainDirFiles = getSchemaFilesFromDirectory(category.path, category.name);
    schemaFiles.push(...mainDirFiles);
  } else {
    // For base and composite categories, process the directory directly
    const files = getSchemaFilesFromDirectory(category.path, category.name);
    schemaFiles.push(...files);
  }
  
  return schemaFiles;
}

/**
 * Get schema files from a specific directory
 * @param {string} directory - Directory path
 * @param {string} category - Category name
 * @returns {Array} Array of schema file objects
 */
function getSchemaFilesFromDirectory(directory, category) {
  if (!fs.existsSync(directory)) {
    console.warn(`Warning: Directory not found: ${directory}`);
    return [];
  }
  
  return fs.readdirSync(directory)
    .filter(file => file.endsWith('.schema.json') && !file.startsWith('.'))
    .map(file => ({
      path: path.join(directory, file),
      name: file.replace('.schema.json', ''),
      category: category
    }));
}

/**
 * Process all schema files to extract details
 * @param {Array} schemaFiles - Array of schema file objects
 * @returns {Array} Array of schema details
 */
async function processSchemaFiles(schemaFiles) {
  const schemaDetails = [];
  
  for (const file of schemaFiles) {
    try {
      const schemaContent = fs.readFileSync(file.path, 'utf8');
      const schema = JSON.parse(schemaContent);
      
      // Compile schema to validate and get additional information
      try {
        ajv.compile(schema);
      } catch (compileErr) {
        console.warn(`Warning: Could not compile schema ${file.name}: ${compileErr.message}`);
      }
      
      // Extract schema details
      const details = {
        name: file.name,
        title: schema.title || formatTitle(file.name),
        description: schema.description || 'No description provided',
        path: file.path,
        category: file.category,
        properties: extractProperties(schema),
        requiredFields: schema.required || [],
        version: extractVersion(schema),
        examples: schema.examples || []
      };
      
      schemaDetails.push(details);
      console.log(`Processed schema: ${file.name}`);
    } catch (err) {
      console.error(`Error processing schema file ${file.path}: ${err.message}`);
    }
  }
  
  return schemaDetails;
}

/**
 * Extract version information from schema
 * @param {Object} schema - Schema object
 * @returns {string} Version string
 */
function extractVersion(schema) {
  if (schema.$id && schema.$id.includes('version=')) {
    const versionMatch = schema.$id.match(/version=([\\d.]+)/);
    if (versionMatch) return versionMatch[1];
  }
  
  return schema.version || '1.0.0';
}

/**
 * Format a title from a schema name
 * @param {string} name - Schema name
 * @returns {string} Formatted title
 */
function formatTitle(name) {
  return name
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Extract property details from a schema
 * @param {Object} schema - Schema object
 * @param {string} parentPath - Path to parent property (for nested properties)
 * @returns {Array} Array of property details
 */
function extractProperties(schema, parentPath = '') {
  const properties = [];
  
  if (!schema.properties) return properties;
  
  for (const [name, property] of Object.entries(schema.properties)) {
    const propertyPath = parentPath ? `${parentPath}.${name}` : name;
    
    // Basic property details
    const propertyDetail = {
      name,
      path: propertyPath,
      type: property.type || 'any',
      description: property.description || 'No description provided',
      required: schema.required?.includes(name) || false,
      constraints: extractConstraints(property),
      example: property.example || null
    };
    
    properties.push(propertyDetail);
    
    // Handle nested objects
    if (property.type === 'object' && property.properties) {
      const nestedProperties = extractProperties(property, propertyPath);
      properties.push(...nestedProperties);
    }
    
    // Handle arrays with item definitions
    if (property.type === 'array' && property.items) {
      if (property.items.type === 'object' && property.items.properties) {
        const arrayItemPath = `${propertyPath}[]`;
        const nestedProperties = extractProperties(property.items, arrayItemPath);
        properties.push(...nestedProperties);
      }
    }
  }
  
  return properties;
}

/**
 * Extract constraints from a property
 * @param {Object} property - Property object
 * @returns {Object} Constraints object
 */
function extractConstraints(property) {
  const constraints = {};
  
  // String constraints
  if (property.minLength !== undefined) constraints.minLength = property.minLength;
  if (property.maxLength !== undefined) constraints.maxLength = property.maxLength;
  if (property.pattern) constraints.pattern = property.pattern;
  if (property.format) constraints.format = property.format;
  
  // Number constraints
  if (property.minimum !== undefined) constraints.minimum = property.minimum;
  if (property.maximum !== undefined) constraints.maximum = property.maximum;
  if (property.exclusiveMinimum !== undefined) constraints.exclusiveMinimum = property.exclusiveMinimum;
  if (property.exclusiveMaximum !== undefined) constraints.exclusiveMaximum = property.exclusiveMaximum;
  if (property.multipleOf !== undefined) constraints.multipleOf = property.multipleOf;
  
  // Array constraints
  if (property.minItems !== undefined) constraints.minItems = property.minItems;
  if (property.maxItems !== undefined) constraints.maxItems = property.maxItems;
  if (property.uniqueItems !== undefined) constraints.uniqueItems = property.uniqueItems;
  
  // Enum constraints
  if (property.enum) constraints.enum = property.enum;
  
  return constraints;
}

/**
 * Generate schema index markdown file
 * @param {Array} schemaDetails - Array of schema details
 */
function generateSchemaIndex(schemaDetails) {
  let content = `# Schema Documentation Index\n\n`;
  content += `*Generated on: ${new Date().toISOString().split('T')[0]}*\n\n`;
  
  // Group schemas by category
  const schemasByCategory = {};
  for (const schema of schemaDetails) {
    const category = schema.category.split('/')[0]; // Get top-level category
    if (!schemasByCategory[category]) {
      schemasByCategory[category] = [];
    }
    schemasByCategory[category].push(schema);
  }
  
  // Generate TOC
  content += `## Table of Contents\n\n`;
  for (const category in schemasByCategory) {
    const displayCategory = category.charAt(0).toUpperCase() + category.slice(1);
    content += `- [${displayCategory} Schemas](#${category}-schemas)\n`;
  }
  content += `- [Using Schemas for Validation](#using-schemas-for-validation)\n\n`;
  
  // Generate schema tables by category
  for (const category in schemasByCategory) {
    const displayCategory = category.charAt(0).toUpperCase() + category.slice(1);
    content += `## ${displayCategory} Schemas\n\n`;
    
    content += `| Schema Name | Description | Required Fields | Details |\n`;
    content += `|-------------|-------------|-----------------|--------|\n`;
    
    // Sort schemas alphabetically within each category
    const sortedSchemas = schemasByCategory[category].sort((a, b) => a.name.localeCompare(b.name));
    
    for (const schema of sortedSchemas) {
      const requiredFields = schema.requiredFields.length > 0 
        ? schema.requiredFields.join(', ')
        : 'None';
        
      const detailsLink = `[View Details](./details/${schema.name}.md)`;
      
      content += `| ${schema.title} | ${schema.description} | ${requiredFields} | ${detailsLink} |\n`;
    }
    
    content += `\n`;
  }
  
  content += `## Using Schemas for Validation\n\n`;
  
  // Add server-side validation example
  content += `### Server-side Validation\n\n`;
  content += '```javascript\n';
  content += `const Ajv = require('ajv');\n`;
  content += `const ajv = new Ajv({ allErrors: true });\n\n`;
  content += `// Load the schema\n`;
  content += `const { userSchema } = require('../data/schema').base;\n`;
  content += `const validate = ajv.compile(userSchema);\n\n`;
  content += `// Validate data\n`;
  content += `function validateData(data) {\n`;
  content += `  const isValid = validate(data);\n`;
  content += `  if (!isValid) {\n`;
  content += `    return {\n`;
  content += `      valid: false,\n`;
  content += `      errors: validate.errors\n`;
  content += `    };\n`;
  content += `  }\n`;
  content += `  return { valid: true };\n`;
  content += `}\n`;
  content += '```\n\n';
  
  // Add client-side validation example
  content += `### Client-side Validation\n\n`;
  content += '```javascript\n';
  content += `import Ajv from 'ajv';\n`;
  content += `import { userSchema } from '../schemas';\n\n`;
  content += `const ajv = new Ajv({ allErrors: true });\n`;
  content += `const validate = ajv.compile(userSchema);\n\n`;
  content += `// In a React component\n`;
  content += `function validateForm(formData) {\n`;
  content += `  const isValid = validate(formData);\n`;
  content += `  if (!isValid) {\n`;
  content += `    return {\n`;
  content += `      valid: false,\n`;
  content += `      errors: validate.errors.map(err => ({\n`;
  content += `        field: err.instancePath.replace(/^\\\//, ''),\n`;
  content += `        message: err.message\n`;
  content += `      }))\n`;
  content += `    };\n`;
  content += `  }\n`;
  content += `  return { valid: true };\n`;
  content += `}\n`;
  content += '```\n\n';
  
  // Using with React Hook Form
  content += `### Using with React Hook Form\n\n`;
  content += '```javascript\n';
  content += `import { useForm } from 'react-hook-form';\n`;
  content += `import * as SchemaValidation from '../utils/schemaValidation';\n`;
  content += `import { userSchema } from '../schemas/base';\n\n`;
  content += `function UserForm() {\n`;
  content += `  const resolver = SchemaValidation.createSchemaResolver(userSchema);\n`;
  content += `  const { register, handleSubmit, formState: { errors } } = useForm({ resolver });\n\n`;
  content += `  const onSubmit = (data) => {\n`;
  content += `    // Form data is validated against the schema\n`;
  content += `    console.log('Valid data:', data);\n`;
  content += `  };\n\n`;
  content += `  return (\n`;
  content += `    <form onSubmit={handleSubmit(onSubmit)}>\n`;
  content += `      {/* Form fields */}\n`;
  content += `    </form>\n`;
  content += `  );\n`;
  content += `}\n`;
  content += '```\n';
  
  fs.writeFileSync(SCHEMA_INDEX_PATH, content);
  console.log(`Generated schema index: ${SCHEMA_INDEX_PATH}`);
}

/**
 * Generate detailed schema documentation
 * @param {Array} schemaDetails - Array of schema details
 */
function generateDetailedDocs(schemaDetails) {
  for (const schema of schemaDetails) {
    let content = `# ${schema.title}\n\n`;
    
    content += `*Schema Name: \`${schema.name}\`*\n\n`;
    content += `*Version: ${schema.version}*\n\n`;
    content += `## Description\n\n${schema.description}\n\n`;
    
    // Required Fields
    if (schema.requiredFields.length > 0) {
      content += `## Required Fields\n\n`;
      for (const field of schema.requiredFields) {
        content += `- \`${field}\`\n`;
      }
      content += '\n';
    }
    
    // Properties
    content += `## Properties\n\n`;
    
    // Group top-level properties
    const topLevelProperties = schema.properties.filter(p => !p.path.includes('.'));
    
    for (const property of topLevelProperties) {
      content += generatePropertyDoc(property, schema);
      
      // Add nested properties
      const nestedProperties = schema.properties.filter(
        p => p.path.startsWith(`${property.name}.`) || p.path.startsWith(`${property.name}[]`)
      );
      
      if (nestedProperties.length > 0) {
        content += `\n### Nested Properties of \`${property.name}\`\n\n`;
        
        // Group by immediate parent
        const nestedByParent = {};
        for (const nested of nestedProperties) {
          const parentPath = nested.path.split('.').slice(0, -1).join('.');
          if (!nestedByParent[parentPath]) {
            nestedByParent[parentPath] = [];
          }
          nestedByParent[parentPath].push(nested);
        }
        
        // Document each group
        for (const [parent, props] of Object.entries(nestedByParent)) {
          const displayParent = parent.replace(`${property.name}.`, '').replace(`${property.name}[]`, 'items');
          if (displayParent !== property.name) {
            content += `#### ${displayParent}\n\n`;
          }
          
          for (const prop of props) {
            // Get just the last part of the path for display
            const displayName = prop.path.split('.').pop();
            const docProp = {...prop, name: displayName};
            content += generatePropertyDoc(docProp, schema);
          }
        }
      }
    }
    
    // Examples if available
    if (schema.examples && schema.examples.length > 0) {
      content += `## Examples\n\n`;
      
      for (let i = 0; i < schema.examples.length; i++) {
        content += `### Example ${i + 1}\n\n`;
        content += '```json\n';
        content += JSON.stringify(schema.examples[i], null, 2);
        content += '\n```\n\n';
      }
    }
    
    const outputPath = path.join(SCHEMA_DETAILS_DIR, `${schema.name}.md`);
    fs.writeFileSync(outputPath, content);
    console.log(`Generated detailed doc: ${outputPath}`);
  }
}

/**
 * Generate documentation for a property
 * @param {Object} property - Property details
 * @param {Object} schema - Parent schema details
 * @returns {string} Property documentation markdown
 */
function generatePropertyDoc(property, schema) {
  let content = `### \`${property.name}\`\n\n`;
  
  content += `**Type:** \`${property.type}\`  \n`;
  content += `**Required:** ${property.required ? 'Yes' : 'No'}  \n`;
  
  if (property.description) {
    content += `**Description:** ${property.description}  \n`;
  }
  
  // Add constraints
  if (Object.keys(property.constraints).length > 0) {
    content += `**Constraints:**  \n`;
    
    for (const [constraint, value] of Object.entries(property.constraints)) {
      if (constraint === 'enum') {
        content += `- \`${constraint}\`: ${JSON.stringify(value)}  \n`;
      } else {
        content += `- \`${constraint}\`: ${value}  \n`;
      }
    }
  }
  
  // Add example if available
  if (property.example) {
    content += `**Example:** \`${JSON.stringify(property.example)}\`  \n`;
  }
  
  content += '\n';
  return content;
}

// Run the documentation generator
generateSchemaDocs().catch(err => {
  console.error('Error generating schema documentation:', err);
  process.exit(1);
});