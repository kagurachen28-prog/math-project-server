/**
 * Schema Rollback Helper
 * 
 * This module provides functionality to roll back schema migrations if they fail.
 */

const path = require('path');
const fs = require('fs').promises;
const { db } = require('./db');
const { getCurrentSchemaVersion, updateSchemaVersion, getSchemaDefinition } = require('./schema-version-control');

/**
 * Creates a backup of the current database state before migration
 * @param {string} schemaType - The schema type being migrated
 * @param {string} fromVersion - The starting version
 * @param {string} toVersion - The target version
 * @returns {Promise<string>} - Path to the backup file
 */
async function createMigrationBackup(schemaType, fromVersion, toVersion) {
  try {
    // Create backup directory if it doesn't exist
    const backupDir = path.join(__dirname, 'backup', 'migrations');
    await fs.mkdir(backupDir, { recursive: true });
    
    // Generate backup filename
    const timestamp = new Date().toISOString().replace(/[:\.]/g, '-');
    const backupFile = path.join(
      backupDir,
      `${schemaType}_${fromVersion || 'init'}_to_${toVersion}_${timestamp}.json`
    );
    
    // Get table name for this schema
    const tableName = getTableNameForSchemaType(schemaType);
    
    // Export table data to JSON
    const data = await exportTableData(tableName);
    
    // Write backup to file
    await fs.writeFile(backupFile, JSON.stringify({
      schemaType,
      fromVersion,
      toVersion,
      timestamp: new Date().toISOString(),
      tableName,
      data
    }, null, 2));
    
    console.log(`Created migration backup: ${backupFile}`);
    return backupFile;
  } catch (error) {
    console.error('Error creating migration backup:', error);
    throw error;
  }
}

/**
 * Export all data from a table to a JSON array
 * @param {string} tableName - The table to export
 * @returns {Promise<Array>} - The table data
 */
async function exportTableData(tableName) {
  try {
    const tableExists = await db.get(
      `SELECT name FROM sqlite_master WHERE type='table' AND name=?`, 
      [tableName]
    );
    
    if (!tableExists) {
      console.log(`Table ${tableName} doesn't exist yet, no data to backup`);
      return [];
    }
    
    const rows = await db.all(`SELECT * FROM ${tableName}`);
    return rows;
  } catch (error) {
    console.error(`Error exporting data from ${tableName}:`, error);
    throw error;
  }
}

/**
 * Get the appropriate table name for a schema type
 * @param {string} schemaType - The schema type
 * @returns {string} - The table name
 */
function getTableNameForSchemaType(schemaType) {
  const mapping = {
    'user_schema': 'users',
    'exam_result_schema': 'exam_results',
    'problems_schema': 'problems',
    'exam_official_schema': 'exams',
    // Add more mappings as needed
  };
  
  return mapping[schemaType] || schemaType.replace('_schema', 's');
}

/**
 * Roll back a migration to the previous version
 * @param {string} schemaType - The schema type to roll back
 * @param {string} backupFile - Optional path to a specific backup file
 * @returns {Promise<boolean>} - Success status
 */
async function rollbackMigration(schemaType, backupFile = null) {
  try {
    console.log(`Rolling back ${schemaType} migration...`);
    
    // Get current version
    const currentVersion = await getCurrentSchemaVersion(schemaType);
    if (!currentVersion) {
      console.error(`Cannot roll back ${schemaType}: no current version found`);
      return false;
    }
    
    // Get available versions
    const versionsDir = path.join(__dirname, 'schema', 'versions', schemaType);
    const files = await fs.readdir(versionsDir);
    
    // Sort versions
    const versions = files
      .filter(file => file.endsWith('.json') && file.startsWith('v'))
      .map(file => file.replace(/^v(.*?)\.json$/, '$1'))
      .sort((a, b) => {
        const [aMajor, aMinor, aPatch] = a.split('.').map(Number);
        const [bMajor, bMinor, bPatch] = b.split('.').map(Number);
        
        if (aMajor !== bMajor) return aMajor - bMajor;
        if (aMinor !== bMinor) return aMinor - bMinor;
        return aPatch - bPatch;
      });
    
    // Find the previous version
    const currentIndex = versions.indexOf(currentVersion);
    if (currentIndex <= 0) {
      console.error(`Cannot roll back ${schemaType}: already at earliest version or version not found`);
      return false;
    }
    
    const previousVersion = versions[currentIndex - 1];
    console.log(`Rolling back from ${currentVersion} to ${previousVersion}...`);
    
    // Load backup data
    let backupData;
    if (backupFile) {
      // Use specified backup file
      const backupContent = await fs.readFile(backupFile, 'utf8');
      backupData = JSON.parse(backupContent);
    } else {
      // Find the most recent backup for this migration
      const backupDir = path.join(__dirname, 'backup', 'migrations');
      const backupFiles = await fs.readdir(backupDir);
      
      const relevantBackups = backupFiles
        .filter(file => file.startsWith(`${schemaType}_`) && file.includes(`_to_${currentVersion}_`))
        .sort()
        .reverse();
      
      if (relevantBackups.length === 0) {
        console.error(`No backup found for ${schemaType} migration to ${currentVersion}`);
        return false;
      }
      
      const latestBackup = path.join(backupDir, relevantBackups[0]);
      const backupContent = await fs.readFile(latestBackup, 'utf8');
      backupData = JSON.parse(backupContent);
    }
    
    // Get table name
    const tableName = getTableNameForSchemaType(schemaType);
    
    // Begin transaction
    await db.run('BEGIN TRANSACTION');
    
    try {
      // Apply the previous schema version
      const previousSchema = await getSchemaDefinition(schemaType, previousVersion);
      
      // Recreate the table with the previous schema
      await recreateTableWithSchema(tableName, previousSchema);
      
      // Restore compatible data
      if (backupData.data && backupData.data.length > 0) {
        await restoreTableData(tableName, backupData.data, previousSchema);
      }
      
      // Update schema version
      await updateSchemaVersion(schemaType, previousVersion);
      
      // Commit transaction
      await db.run('COMMIT');
      
      console.log(`Successfully rolled back ${schemaType} from ${currentVersion} to ${previousVersion}`);
      return true;
    } catch (error) {
      // Rollback transaction on error
      await db.run('ROLLBACK');
      console.error(`Error during rollback of ${schemaType}:`, error);
      return false;
    }
  } catch (error) {
    console.error(`Failed to roll back ${schemaType}:`, error);
    return false;
  }
}

/**
 * Recreate a table with a new schema
 * @param {string} tableName - The table to recreate
 * @param {Object} schema - The schema definition
 */
async function recreateTableWithSchema(tableName, schema) {
  try {
    // Drop existing table
    await db.run(`DROP TABLE IF EXISTS ${tableName}`);
    
    // Create new table using schema SQL
    const createSQL = schema.components.sql;
    await db.run(createSQL);
    
    console.log(`Recreated table ${tableName} with schema v${schema.version}`);
  } catch (error) {
    console.error(`Error recreating table ${tableName}:`, error);
    throw error;
  }
}

/**
 * Restore data to a table, matching columns with schema
 * @param {string} tableName - The table to restore data to
 * @param {Array} data - The data to restore
 * @param {Object} schema - The schema definition
 */
async function restoreTableData(tableName, data, schema) {
  try {
    if (data.length === 0) {
      console.log(`No data to restore for ${tableName}`);
      return;
    }
    
    // Extract column names from schema
    const columnNames = extractColumnsFromSchema(schema);
    
    // Filter data to only include columns that exist in the schema
    const filteredData = data.map(row => {
      const filtered = {};
      for (const col of columnNames) {
        if (row.hasOwnProperty(col)) {
          filtered[col] = row[col];
        }
      }
      return filtered;
    });
    
    // Insert data
    for (const row of filteredData) {
      const cols = Object.keys(row);
      const placeholders = cols.map(() => '?').join(', ');
      const values = cols.map(col => row[col]);
      
      const sql = `INSERT INTO ${tableName} (${cols.join(', ')}) VALUES (${placeholders})`;
      await db.run(sql, values);
    }
    
    console.log(`Restored ${filteredData.length} rows to ${tableName}`);
  } catch (error) {
    console.error(`Error restoring data to ${tableName}:`, error);
    throw error;
  }
}

/**
 * Extract column names from a schema definition
 * @param {Object} schema - The schema definition
 * @returns {Array} - Column names
 */
function extractColumnsFromSchema(schema) {
  try {
    // Parse the SQL to extract column names
    const sqlMatch = schema.components.sql.match(/CREATE TABLE [^(]*\(([^)]*)\)/i);
    if (!sqlMatch) {
      throw new Error(`Could not parse SQL: ${schema.components.sql}`);
    }
    
    const columnsSQL = sqlMatch[1];
    const columnDefs = columnsSQL.split(',').map(col => col.trim());
    
    const columnNames = [];
    for (const colDef of columnDefs) {
      // Skip constraints and non-column definitions
      if (colDef.startsWith('PRIMARY KEY') || 
          colDef.startsWith('FOREIGN KEY') || 
          colDef.startsWith('UNIQUE') || 
          colDef.startsWith('CHECK')) {
        continue;
      }
      
      // Extract column name (everything before the first space)
      const colName = colDef.split(' ')[0];
      if (colName) {
        columnNames.push(colName);
      }
    }
    
    return columnNames;
  } catch (error) {
    console.error('Error extracting columns from schema:', error);
    throw error;
  }
}

/**
 * Lists available backup files for rollback
 * @param {string} schemaType - Optional filter by schema type
 * @returns {Promise<Array>} - List of backup files
 */
async function listAvailableRollbacks(schemaType = null) {
  try {
    const backupDir = path.join(__dirname, 'backup', 'migrations');
    
    try {
      await fs.access(backupDir);
    } catch (e) {
      // Directory doesn't exist
      return [];
    }
    
    let files = await fs.readdir(backupDir);
    
    // Filter by schema type if specified
    if (schemaType) {
      files = files.filter(file => file.startsWith(`${schemaType}_`));
    }
    
    // Parse backup file names to extract metadata
    const backups = [];
    for (const file of files) {
      try {
        const match = file.match(/^(.+)_(.+)_to_(.+)_(.+)\.json$/);
        if (match) {
          const [, type, fromVersion, toVersion, timestamp] = match;
          backups.push({
            file,
            path: path.join(backupDir, file),
            schemaType: type,
            fromVersion: fromVersion === 'init' ? null : fromVersion,
            toVersion,
            timestamp
          });
        }
      } catch (e) {
        // Skip files that don't match the pattern
      }
    }
    
    // Sort by timestamp, newest first
    return backups.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  } catch (error) {
    console.error('Error listing available rollbacks:', error);
    return [];
  }
}

module.exports = {
  createMigrationBackup,
  rollbackMigration,
  listAvailableRollbacks
};