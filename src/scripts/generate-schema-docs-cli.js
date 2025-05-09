#!/usr/bin/env node
/**
 * Schema Documentation Generator CLI
 * 
 * Command-line interface for generating schema documentation.
 * 
 * Usage:
 *   node generate-schema-docs-cli.js --help
 *   node generate-schema-docs-cli.js
 *   node generate-schema-docs-cli.js --watch
 *   node generate-schema-docs-cli.js --output=./custom-output-dir
 */

const path = require('path');
const fs = require('fs');
const yargs = require('yargs');
const chokidar = require('chokidar');
const { generateSchemaDocs } = require('./generate-schema-docs');

// Define command line options
const argv = yargs
  .option('output', {
    alias: 'o',
    description: 'Output directory for documentation',
    type: 'string',
  })
  .option('watch', {
    alias: 'w',
    description: 'Watch for changes in schema files and regenerate docs',
    type: 'boolean',
  })
  .option('category', {
    alias: 'c',
    description: 'Generate docs only for schemas in this category (e.g., user, exam)',
    type: 'string',
  })
  .option('verbose', {
    alias: 'v',
    description: 'Show verbose output',
    type: 'boolean',
  })
  .help()
  .alias('help', 'h')
  .argv;

// Main function
async function main() {
  try {
    // Create a configuration object for the generator
    const config = {};
    
    // Set custom output directory if provided
    if (argv.output) {
      config.outputDir = path.resolve(argv.output);
      
      // Create output directory if it doesn't exist
      if (!fs.existsSync(config.outputDir)) {
        fs.mkdirSync(config.outputDir, { recursive: true });
      }
      
      console.log(`Output directory set to: ${config.outputDir}`);
    }
    
    // Filter by category if provided
    if (argv.category) {
      config.categoryFilter = argv.category;
      console.log(`Filtering schemas by category: ${argv.category}`);
    }
    
    // Generate docs for the first time
    await generateDocs(config);
    
    // If watch mode is enabled, set up file watchers
    if (argv.watch) {
      console.log('Watch mode enabled. Monitoring schema files for changes...');
      
      // Schema directories to watch
      const schemaDirectories = [
        path.resolve(__dirname, '../src/data/schema'),
        path.resolve(__dirname, '../src/data/schema/versions')
      ];
      
      // Set up file watcher
      const watcher = chokidar.watch(
        schemaDirectories.map(dir => `${dir}/**/*.json`),
        {
          persistent: true,
          ignoreInitial: true,
          awaitWriteFinish: {
            stabilityThreshold: 500,
            pollInterval: 100
          }
        }
      );
      
      // Watch for file changes
      watcher
        .on('add', path => {
          console.log(`New schema file detected: ${path}`);
          regenerateDocs(config);
        })
        .on('change', path => {
          console.log(`Schema file changed: ${path}`);
          regenerateDocs(config);
        })
        .on('unlink', path => {
          console.log(`Schema file removed: ${path}`);
          regenerateDocs(config);
        });
    }
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

// Function to generate documentation
async function generateDocs(config = {}) {
  try {
    console.log('Generating schema documentation...');
    const startTime = Date.now();
    
    // Call the generator function
    const docs = await generateSchemaDocs(config);
    
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`✅ Documentation generated successfully in ${duration}s!`);
    console.log(`Generated ${docs.length} documentation files.`);
    
    return docs;
  } catch (error) {
    console.error('Error generating documentation:', error);
    throw error;
  }
}

// Function to regenerate docs with debouncing
let regenerateTimer = null;
function regenerateDocs(config = {}) {
  // Clear existing timer
  if (regenerateTimer) {
    clearTimeout(regenerateTimer);
  }
  
  // Set new timer to regenerate docs after a short delay
  regenerateTimer = setTimeout(async () => {
    try {
      await generateDocs(config);
    } catch (error) {
      console.error('Failed to regenerate documentation:', error);
    }
  }, 500);
}

// Run the main function
main().catch(error => {
  console.error('Unhandled error:', error);
  process.exit(1);
});