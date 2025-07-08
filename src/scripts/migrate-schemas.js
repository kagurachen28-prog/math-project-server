#!/usr/bin/env node
/**
 * Schema Migration Runner
 * 
 * This tool allows you to check and run schema migrations from the command line.
 * Usage:
 *   node migrate-schemas.js --help
 *   node migrate-schemas.js --check
 *   node migrate-schemas.js --schema=user_schema
 *   node migrate-schemas.js --all
 *   node migrate-schemas.js --rollback --schema=user_schema
 *   node migrate-schemas.js --list-rollbacks
 */

const path = require('path');
const yargs = require('yargs');
const { 
  SCHEMA_TYPES, 
  initSchemaVersionControl, 
  checkSchemaMigrationNeeded, 
  migrateSchemaToLatest,
  getCurrentSchemaVersion,
  getAvailableSchemaVersions
} = require('../data/schema-version-control');
const {
  rollbackMigration,
  listAvailableRollbacks
} = require('../data/schema-rollback');

// Parse command line arguments
const argv = yargs
  .option('check', {
    alias: 'c',
    description: 'Check if migrations are needed without applying them',
    type: 'boolean',
  })
  .option('schema', {
    alias: 's',
    description: 'Schema type to migrate',
    type: 'string',
  })
  .option('all', {
    alias: 'a',
    description: 'Migrate all schemas',
    type: 'boolean',
  })
  .option('verbose', {
    alias: 'v',
    description: 'Run with verbose logging',
    type: 'boolean',
  })
  .option('backup', {
    alias: 'b',
    description: 'Create database backup before migration',
    type: 'boolean',
    default: true
  })
  .option('force', {
    alias: 'f',
    description: 'Force migration even if validation fails',
    type: 'boolean',
    default: false
  })
  .option('rollback', {
    alias: 'r',
    description: 'Roll back to previous version',
    type: 'boolean',
  })
  .option('list-rollbacks', {
    description: 'List available rollback backups',
    type: 'boolean',
  })
  .option('backup-file', {
    description: 'Specific backup file to use for rollback',
    type: 'string',
  })
  .help()
  .alias('help', 'h')
  .argv;

// Get all available schema types
function getAllSchemaTypes() {
  return Object.values(SCHEMA_TYPES);
}

// Create a database backup
async function createBackup() {
  const fs = require('fs');
  const { db } = require('../data/db');
  
  console.log('Creating database backup...');
  
  try {
    // Get database file path
    const dbPath = path.resolve(__dirname, '../data/knowledge.db');
    
    // Create backup directory if it doesn't exist
    const backupDir = path.resolve(__dirname, '../data/backup');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    
    // Create timestamp-based backup filename
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `knowledge_${timestamp}.db`);
    
    // Copy database file
    fs.copyFileSync(dbPath, backupPath);
    
    console.log(`Backup created at: ${backupPath}`);
    return backupPath;
  } catch (error) {
    console.error('Failed to create backup:', error);
    throw error;
  }
}

// Check if migrations are needed for a schema type
async function checkMigration(schemaType) {
  try {
    const { needsMigration, currentVersion, latestVersion } = 
      await checkSchemaMigrationNeeded(schemaType);
    
    if (needsMigration) {
      console.log(`Migration needed for ${schemaType}: ${currentVersion || 'none'} -> ${latestVersion}`);
      return { needsMigration, schemaType, currentVersion, latestVersion };
    } else {
      console.log(`No migration needed for ${schemaType}. Current version: ${currentVersion || 'none'}`);
      return { needsMigration: false, schemaType, currentVersion };
    }
  } catch (error) {
    console.error(`Error checking migration for ${schemaType}:`, error);
    throw error;
  }
}

// Run migration for a schema type
async function runMigration(schemaType) {
  try {
    console.log(`\nStarting migration for ${schemaType}...`);
    
    // Get current version before migration
    const currentVersion = await getCurrentSchemaVersion(schemaType);
    
    // Run the migration
    const result = await migrateSchemaToLatest(schemaType);
    
    if (result.success) {
      console.log(`\n✅ Migration successful for ${schemaType}!`);
      console.log(`   From: ${result.fromVersion || 'none'}`);
      console.log(`   To:   ${result.toVersion}`);
    } else {
      console.error(`\n❌ Migration failed for ${schemaType}`);
      console.error(`   Error: ${result.error}`);
      if (currentVersion) {
        console.log(`   Schema remains at version ${currentVersion}`);
      }
    }
    
    return result;
  } catch (error) {
    console.error(`Error during migration for ${schemaType}:`, error);
    throw error;
  }
}

// Display schema information
async function displaySchemaInfo(schemaType) {
  try {
    const currentVersion = await getCurrentSchemaVersion(schemaType);
    const availableVersions = await getAvailableSchemaVersions(schemaType);
    
    console.log(`\nSchema: ${schemaType}`);
    console.log(`Current Version: ${currentVersion || 'none'}`);
    console.log(`Available Versions: ${availableVersions.join(', ') || 'none'}`);
    
    if (availableVersions.length > 0) {
      const latestVersion = availableVersions[availableVersions.length - 1];
      if (!currentVersion || latestVersion !== currentVersion) {
        console.log(`Latest Version: ${latestVersion} (update available)`);
      } else {
        console.log(`Latest Version: ${latestVersion} (up to date)`);
      }
    }
  } catch (error) {
    console.error(`Error getting schema info for ${schemaType}:`, error);
  }
}

// Display available rollbacks
async function displayRollbacks(schemaType = null) {
  try {
    const rollbacks = await listAvailableRollbacks(schemaType);
    
    if (rollbacks.length === 0) {
      console.log(`No rollback backups found${schemaType ? ` for ${schemaType}` : ''}.`);
      return;
    }
    
    console.log(`\nAvailable Rollback Backups${schemaType ? ` for ${schemaType}` : ''}:`);
    console.log('═══════════════════════════════════════════════════════════════════');
    
    for (const [index, backup] of rollbacks.entries()) {
      console.log(`[${index + 1}] ${backup.schemaType}`);
      console.log(`    From: ${backup.fromVersion || 'initial'} → To: ${backup.toVersion}`);
      console.log(`    Date: ${new Date(backup.timestamp).toLocaleString()}`);
      console.log(`    File: ${backup.file}`);
      console.log('───────────────────────────────────────────────────────────────────');
    }
    
    console.log(`Total: ${rollbacks.length} backup${rollbacks.length !== 1 ? 's' : ''}`);
    console.log('\nUse --rollback --schema=<schema_type> to roll back to previous version');
    console.log('Use --rollback --backup-file=<file> to roll back using a specific backup');
  } catch (error) {
    console.error('Error listing rollbacks:', error);
  }
}

// Execute a rollback
async function executeRollback(schemaType, backupFile = null) {
  try {
    console.log(`\nPreparing to roll back ${schemaType}...`);
    
    // Create a backup of current state before rolling back
    if (argv.backup) {
      await createBackup();
    }
    
    // Get current version
    const currentVersion = await getCurrentSchemaVersion(schemaType);
    if (!currentVersion) {
      console.error(`Cannot roll back: No current version found for ${schemaType}`);
      return false;
    }
    
    console.log(`Current version: ${currentVersion}`);
    console.log(`Rolling back to previous version...`);
    
    // Execute the rollback
    const success = await rollbackMigration(schemaType, backupFile);
    
    if (success) {
      const newVersion = await getCurrentSchemaVersion(schemaType);
      console.log(`\n✅ Successfully rolled back ${schemaType}`);
      console.log(`   From: ${currentVersion}`);
      console.log(`   To:   ${newVersion}`);
    } else {
      console.error(`\n❌ Rollback failed for ${schemaType}`);
    }
    
    return success;
  } catch (error) {
    console.error(`Error during rollback:`, error);
    return false;
  }
}

// Main function
async function main() {
  try {
    // Initialize schema version control
    await initSchemaVersionControl();
    
    // Handle list-rollbacks command
    if (argv.listRollbacks) {
      await displayRollbacks(argv.schema);
      return;
    }
    
    // Handle rollback command
    if (argv.rollback) {
      if (!argv.schema && !argv.backupFile) {
        console.error('Error: You must specify either --schema or --backup-file for rollback');
        process.exit(1);
      }
      
      if (argv.schema) {
        await executeRollback(argv.schema, argv.backupFile);
      } else if (argv.backupFile) {
        // Extract schema type from backup file
        const parts = path.basename(argv.backupFile).split('_');
        if (parts.length < 2) {
          console.error('Error: Invalid backup file name format');
          process.exit(1);
        }
        
        const schemaType = parts[0];
        await executeRollback(schemaType, argv.backupFile);
      }
      
      return;
    }
    
    // Display schema information if no specific action is requested
    if (!argv.check && !argv.schema && !argv.all) {
      console.log('Schema Migration Status:');
      
      for (const schemaType of getAllSchemaTypes()) {
        await displaySchemaInfo(schemaType);
      }
      
      console.log('\nUse --help for usage information');
      return;
    }
    
    // Handle --check option
    if (argv.check) {
      console.log('Checking for needed migrations...');
      
      const schemaTypes = argv.schema ? 
        [argv.schema] : 
        (argv.all ? getAllSchemaTypes() : []);
      
      for (const schemaType of schemaTypes) {
        await checkMigration(schemaType);
      }
      
      return;
    }
    
    // Handle migration requests
    if (argv.schema || argv.all) {
      // Create backup if requested
      if (argv.backup) {
        await createBackup();
      }
      
      const schemaTypes = argv.schema ? 
        [argv.schema] : 
        (argv.all ? getAllSchemaTypes() : []);
      
      // Check migrations first
      const migrationsNeeded = [];
      for (const schemaType of schemaTypes) {
        const check = await checkMigration(schemaType);
        if (check.needsMigration) {
          migrationsNeeded.push(schemaType);
        }
      }
      
      if (migrationsNeeded.length === 0) {
        console.log('\nAll schemas are up to date. No migrations needed.');
        return;
      }
      
      // Run needed migrations
      console.log(`\nWill run migrations for: ${migrationsNeeded.join(', ')}`);
      
      const results = [];
      for (const schemaType of migrationsNeeded) {
        const result = await runMigration(schemaType);
        results.push({ schemaType, result });
      }
      
      // Summarize results
      console.log('\n--- Migration Summary ---');
      let allSuccessful = true;
      
      for (const { schemaType, result } of results) {
        if (result.success) {
          console.log(`✅ ${schemaType}: ${result.fromVersion || 'none'} -> ${result.toVersion}`);
        } else {
          console.log(`❌ ${schemaType}: Failed - ${result.error}`);
          allSuccessful = false;
        }
      }
      
      console.log(allSuccessful ? 
        '\nAll migrations completed successfully!' : 
        '\nSome migrations failed. See above for details.');
    }
  } catch (error) {
    console.error('Error in migration script:', error);
    process.exit(1);
  }
}

// Run the script
main().catch(error => {
  console.error('Unhandled error:', error);
  process.exit(1);
});