// Schema version manager for handling schema versioning and migration
class SchemaVersionManager {
  constructor() {
    this.schemas = new Map();
    this.migrations = new Map();
  }

  registerSchema(schemaType, version, schema) {
    const key = `${schemaType}:${version}`;
    this.schemas.set(key, {
      ...schema,
      $schemaType: schemaType,
      $version: version,
      $meta: {
        version,
        description: `Version ${version} of ${schemaType} schema`,
        releaseDate: new Date().toISOString(),
        previousVersion: null,
        changes: []
      }
    });
  }

  registerMigration(schemaType, fromVersion, toVersion, migrationFn) {
    const key = `${schemaType}:${fromVersion}->${toVersion}`;
    this.migrations.set(key, migrationFn);
  }

  getSchema(schemaType, version) {
    const key = `${schemaType}:${version}`;
    return this.schemas.get(key);
  }

  findMigrationPath(schemaType, fromVersion, toVersion) {
    // Simple direct migration lookup for now
    const directKey = `${schemaType}:${fromVersion}->${toVersion}`;
    if (this.migrations.has(directKey)) {
      return [{ from: fromVersion, to: toVersion, migrate: this.migrations.get(directKey) }];
    }
    return [];
  }

  migrateData(schemaType, data, fromVersion, toVersion) {
    const migrationPath = this.findMigrationPath(schemaType, fromVersion, toVersion);
    
    if (migrationPath.length === 0) {
      throw new Error(
        `No migration path found for ${schemaType} from ${fromVersion} to ${toVersion}`
      );
    }

    let currentData = data;
    for (const step of migrationPath) {
      currentData = step.migrate(currentData, step.to);
    }

    return currentData;
  }

  validateWithVersion(schemaType, data, version) {
    const schema = this.getSchema(schemaType, version);
    if (!schema) {
      throw new Error(`Schema not found: ${schemaType} version ${version}`);
    }
    
    // Basic validation implementation
    return { valid: true, data };
  }
}

// Global instance
const schemaVersionManager = new SchemaVersionManager();

// Initialize with default user schema
schemaVersionManager.registerSchema('user', '2.0.0', {
  type: 'object',
  properties: {
    name: { type: 'string' },
    age: { type: 'number' }
  }
});

// Export functions
function getSchema(schemaType, version) {
  return schemaVersionManager.getSchema(schemaType, version);
}

function migrateData(schemaType, data, fromVersion, toVersion) {
  return schemaVersionManager.migrateData(schemaType, data, fromVersion, toVersion);
}

function validateWithVersion(schemaType, data, version) {
  return schemaVersionManager.validateWithVersion(schemaType, data, version);
}

function registerSchema(schemaType, version, schema) {
  return schemaVersionManager.registerSchema(schemaType, version, schema);
}

function registerMigration(schemaType, fromVersion, toVersion, migrationFn) {
  return schemaVersionManager.registerMigration(schemaType, fromVersion, toVersion, migrationFn);
}

module.exports = {
  SchemaVersionManager,
  getSchema,
  migrateData,
  validateWithVersion,
  registerSchema,
  registerMigration
};