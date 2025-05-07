/**
 * Schema Documentation Generator
 * 
 * This script analyzes JSON schema files and generates comprehensive markdown documentation.
 * It extracts property definitions, validation rules, types, and examples to create
 * human-readable documentation for developers.
 */

const fs = require('fs').promises;
const path = require('path');
const glob = require('glob-promise');
const { marked } = require('marked');
const handlebars = require('handlebars');

// Configuration
const CONFIG = {
  // Schema source directories
  schemaDirs: [
    path.join(__dirname, '../src/data/schema/current/base'),
    path.join(__dirname, '../src/data/schema/current/composite'),
    path.join(__dirname, '../src/data/schema/current/request_response'),
    path.join(__dirname, '../data/schema/versions')
  ],
  // Output directory for documentation
  outputDir: path.join(__dirname, '../docs/schema'),
  // Template file for documentation
  templateFile: path.join(__dirname, 'templates/schema-doc-template.md'),
  // Index template file
  indexTemplateFile: path.join(__dirname, 'templates/schema-index-template.md'),
  // Categories for grouping schemas
  categories: {
    'user': 'User Management',
    'exam': 'Exam Management',
    'problem': 'Problem Management',
    'knowledge': 'Knowledge Management'
  }
};

/**
 * Main function to generate schema documentation
 */
async function generateSchemaDocs() {
  try {
    console.log('Starting schema documentation generation...');
    
    // Create output directory if it doesn't exist
    await fs.mkdir(CONFIG.outputDir, { recursive: true });
    
    // Load template
    const templateContent = await fs.readFile(CONFIG.templateFile, 'utf8');
    const template = handlebars.compile(templateContent);
    
    // Load index template
    const indexTemplateContent = await fs.readFile(CONFIG.indexTemplateFile, 'utf8');
    const indexTemplate = handlebars.compile(indexTemplateContent);
    
    // Find all schema files
    let schemaFiles = [];
    for (const dir of CONFIG.schemaDirs) {
      const files = await glob('**/*.json', { cwd: dir });
      schemaFiles = schemaFiles.concat(files.map(file => path.join(dir, file)));
    }
    
    // Filter out non-schema files (those that don't have a "$schema" property)
    const validSchemaFiles = [];
    for (const filePath of schemaFiles) {
      try {
        const content = await fs.readFile(filePath, 'utf8');
        const schema = JSON.parse(content);
        if (schema.$schema || schema.schema || (schema.components && schema.components.schema)) {
          validSchemaFiles.push({
            path: filePath,
            schema,
            name: path.basename(filePath, '.json')
          });
        }
      } catch (error) {
        console.warn(`Warning: Could not parse ${filePath}: ${error.message}`);
      }
    }
    
    // Group schemas by category
    const schemasByCategory = {};
    for (const { path: filePath, schema, name } of validSchemaFiles) {
      let category = 'Other';
      
      // Try to determine category from filename
      for (const [key, categoryName] of Object.entries(CONFIG.categories)) {
        if (name.includes(key)) {
          category = categoryName;
          break;
        }
      }
      
      if (!schemasByCategory[category]) {
        schemasByCategory[category] = [];
      }
      
      schemasByCategory[category].push({ filePath, schema, name });
    }
    
    // Generate documentation for each schema file
    const generatedDocs = [];
    for (const category of Object.keys(schemasByCategory)) {
      for (const { filePath, schema, name } of schemasByCategory[category]) {
        console.log(`Processing schema: ${name}`);
        
        const docData = {
          schemaName: name,
          schemaTitle: schema.title || formatTitle(name),
          schemaDescription: schema.description || 'No description provided.',
          schemaVersion: schema.version || 'Not specified',
          category: category,
          generatedDate: new Date().toISOString().split('T')[0],
          properties: [],
          requiredProperties: schema.required || []
        };
        
        // Extract actual schema object - may be nested differently in different files
        let schemaObj = schema;
        if (schema.schema) {
          schemaObj = schema.schema;
        } else if (schema.components && schema.components.schema) {
          schemaObj = schema.components.schema;
        }
        
        // Process properties
        if (schemaObj.properties) {
          for (const [propName, propDef] of Object.entries(schemaObj.properties)) {
            docData.properties.push(processProperty(propName, propDef, docData.requiredProperties));
          }
        }
        
        // Generate documentation file
        const outputContent = template(docData);
        const outputPath = path.join(CONFIG.outputDir, `${name}.md`);
        await fs.writeFile(outputPath, outputContent);
        
        generatedDocs.push({
          name: docData.schemaTitle,
          description: docData.schemaDescription,
          version: docData.schemaVersion,
          path: `${name}.md`,
          category: category
        });
        
        console.log(`Generated documentation for ${name}`);
      }
    }
    
    // Generate index file
    const indexData = {
      generatedDate: new Date().toISOString().split('T')[0],
      categories: {}
    };
    
    for (const doc of generatedDocs) {
      if (!indexData.categories[doc.category]) {
        indexData.categories[doc.category] = [];
      }
      
      indexData.categories[doc.category].push(doc);
    }
    
    const indexContent = indexTemplate(indexData);
    const indexPath = path.join(CONFIG.outputDir, 'index.md');
    await fs.writeFile(indexPath, indexContent);
    
    console.log(`\nDocumentation generation complete!`);
    console.log(`Generated documentation for ${generatedDocs.length} schemas`);
    console.log(`Index file created at ${indexPath}`);
    
    return generatedDocs;
  } catch (error) {
    console.error('Error generating schema documentation:', error);
    throw error;
  }
}

/**
 * Process a schema property and extract relevant documentation
 */
function processProperty(name, definition, requiredProps = []) {
  const property = {
    name,
    type: getPropertyType(definition),
    description: definition.description || 'No description provided',
    required: requiredProps.includes(name),
    constraints: [],
    example: definition.examples?.[0] || definition.example || getDefaultExample(definition)
  };
  
  // Extract constraints and validation rules
  if (definition.minimum !== undefined) {
    property.constraints.push(`Minimum: ${definition.minimum}`);
  }
  if (definition.maximum !== undefined) {
    property.constraints.push(`Maximum: ${definition.maximum}`);
  }
  if (definition.minLength !== undefined) {
    property.constraints.push(`Minimum length: ${definition.minLength}`);
  }
  if (definition.maxLength !== undefined) {
    property.constraints.push(`Maximum length: ${definition.maxLength}`);
  }
  if (definition.pattern) {
    property.constraints.push(`Pattern: \`${definition.pattern}\``);
  }
  if (definition.format) {
    property.constraints.push(`Format: ${definition.format}`);
  }
  if (definition.enum) {
    property.constraints.push(`Allowed values: ${definition.enum.map(v => `\`${v}\``).join(', ')}`);
  }
  
  // Handle nested objects
  if (definition.type === 'object' && definition.properties) {
    property.nested = [];
    
    for (const [nestedName, nestedDef] of Object.entries(definition.properties)) {
      const requiredNestedProps = definition.required || [];
      property.nested.push(processProperty(nestedName, nestedDef, requiredNestedProps));
    }
  }
  
  // Handle arrays
  if (definition.type === 'array' && definition.items) {
    property.arrayItems = getPropertyType(definition.items);
    
    if (definition.items.type === 'object' && definition.items.properties) {
      property.arrayItemsNested = [];
      
      for (const [nestedName, nestedDef] of Object.entries(definition.items.properties)) {
        const requiredNestedProps = definition.items.required || [];
        property.arrayItemsNested.push(processProperty(nestedName, nestedDef, requiredNestedProps));
      }
    }
  }
  
  return property;
}

/**
 * Get the type of a property, handling complex types
 */
function getPropertyType(definition) {
  if (!definition) return 'any';
  
  if (Array.isArray(definition.type)) {
    return definition.type.join(' | ');
  }
  
  if (definition.enum) {
    return `enum (${definition.type || 'string'})`;
  }
  
  if (definition.oneOf) {
    return 'oneOf: ' + definition.oneOf.map(item => getPropertyType(item)).join(' | ');
  }
  
  if (definition.anyOf) {
    return 'anyOf: ' + definition.anyOf.map(item => getPropertyType(item)).join(' | ');
  }
  
  if (definition.allOf) {
    return 'allOf (combined schema)';
  }
  
  if (definition.$ref) {
    return `reference: ${definition.$ref.split('/').pop()}`;
  }
  
  return definition.type || 'any';
}

/**
 * Generate a default example based on property type
 */
function getDefaultExample(definition) {
  if (!definition || !definition.type) return 'N/A';
  
  switch (definition.type) {
    case 'string':
      if (definition.format === 'date-time') return '2025-01-01T00:00:00Z';
      if (definition.format === 'date') return '2025-01-01';
      if (definition.format === 'email') return 'user@example.com';
      if (definition.format === 'uri') return 'https://example.com';
      if (definition.enum) return definition.enum[0];
      return 'example_string';
      
    case 'integer':
    case 'number':
      return definition.default !== undefined ? definition.default : 42;
      
    case 'boolean':
      return definition.default !== undefined ? definition.default : true;
      
    case 'array':
      if (definition.items) {
        return `[${getDefaultExample(definition.items)}]`;
      }
      return '[]';
      
    case 'object':
      return '{ ... }';
      
    default:
      return 'N/A';
  }
}

/**
 * Format title from filename (e.g., user_schema.json -> User Schema)
 */
function formatTitle(filename) {
  return filename
    .replace(/_/g, ' ')
    .replace(/\.json$/, '')
    .replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Run the generator if called directly
 */
if (require.main === module) {
  generateSchemaDocs()
    .then(() => process.exit(0))
    .catch(error => {
      console.error('Documentation generation failed:', error);
      process.exit(1);
    });
}

module.exports = { generateSchemaDocs };