/**
 * Schema Controller
 * Handles schema management and validation operations
 */
const path = require('path');
const fs = require('fs').promises;
const Ajv = require('ajv');
const ajv = new Ajv({ allErrors: true });
const { db } = require('../../data/db');

// Schema storage path
const SCHEMA_DIR = path.join(__dirname, '../../../src/data/schema/current');

// Ensure schema directory exists
async function ensureSchemaDir() {
  try {
    await fs.mkdir(SCHEMA_DIR, { recursive: true });
  } catch (error) {
    console.error('Error creating schema directory:', error);
    throw error;
  }
}

// Get all schemas
exports.getSchemas = async (req, res) => {
  try {
    // Query the database for all schemas
    db.all(
      `SELECT id, name, description, version, created_at, updated_at 
       FROM schemas 
       ORDER BY updated_at DESC`,
      (err, schemas) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ 
            error: 'Failed to fetch schemas',
            details: err.message
          });
        }
        res.json({ schemas });
      }
    );
  } catch (error) {
    console.error('Error fetching schemas:', error);
    res.status(500).json({ 
      error: 'Failed to fetch schemas',
      details: error.message
    });
  }
};

// Get schema by ID
exports.getSchemaById = async (req, res) => {
  try {
    const { id } = req.params;
    
    db.get(
      `SELECT id, name, description, schema_content, version, created_at, updated_at 
       FROM schemas 
       WHERE id = ?`,
      [id],
      (err, schema) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ 
            error: 'Failed to fetch schema',
            details: err.message
          });
        }
        
        if (!schema) {
          return res.status(404).json({ error: 'Schema not found' });
        }
        
        // Parse the schema content
        try {
          schema.schema_content = JSON.parse(schema.schema_content);
        } catch (parseError) {
          console.error('Error parsing schema JSON:', parseError);
          return res.status(500).json({ 
            error: 'Invalid schema format',
            details: parseError.message
          });
        }
        
        res.json({ schema });
      }
    );
  } catch (error) {
    console.error('Error fetching schema:', error);
    res.status(500).json({ 
      error: 'Failed to fetch schema',
      details: error.message
    });
  }
};

// Create new schema
exports.createSchema = async (req, res) => {
  try {
    const { name, description, schema_content } = req.body;
    
    // Validate required fields
    if (!name || !schema_content) {
      return res.status(400).json({ 
        error: 'Missing required fields',
        details: 'Name and schema content are required'
      });
    }
    
    // Validate schema is valid JSON
    let schemaObj;
    try {
      schemaObj = typeof schema_content === 'string' ? 
        JSON.parse(schema_content) : schema_content;
      
      // Validate that it's a valid JSON Schema
      ajv.compile(schemaObj);
    } catch (validationError) {
      console.error('Schema validation error:', validationError);
      return res.status(400).json({ 
        error: 'Invalid JSON schema',
        details: validationError.message
      });
    }
    
    // Convert schema to string for storage if it's an object
    const schemaContentStr = typeof schema_content === 'string' ? 
      schema_content : JSON.stringify(schema_content);
    
    // Save to database
    db.run(
      `INSERT INTO schemas (name, description, schema_content, version)
       VALUES (?, ?, ?, 1)`,
      [name, description || '', schemaContentStr],
      function(err) {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ 
            error: 'Failed to create schema',
            details: err.message
          });
        }
        
        // Also save schema history
        const schemaId = this.lastID;
        db.run(
          `INSERT INTO schema_versions (schema_id, version, schema_content, created_at)
           VALUES (?, ?, ?, datetime('now'))`,
          [schemaId, 1, schemaContentStr],
          (err) => {
            if (err) {
              console.error('Error saving schema version history:', err);
              // Continue anyway since the main schema was saved
            }
          }
        );
        
        res.status(201).json({ 
          message: 'Schema created successfully',
          schemaId: schemaId
        });
      }
    );
  } catch (error) {
    console.error('Error creating schema:', error);
    res.status(500).json({ 
      error: 'Failed to create schema',
      details: error.message
    });
  }
};

// Update existing schema
exports.updateSchema = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, schema_content } = req.body;
    
    // Validate required fields
    if (!name || !schema_content) {
      return res.status(400).json({ 
        error: 'Missing required fields',
        details: 'Name and schema content are required'
      });
    }
    
    // Validate schema is valid JSON
    let schemaObj;
    try {
      schemaObj = typeof schema_content === 'string' ? 
        JSON.parse(schema_content) : schema_content;
      
      // Validate that it's a valid JSON Schema
      ajv.compile(schemaObj);
    } catch (validationError) {
      console.error('Schema validation error:', validationError);
      return res.status(400).json({ 
        error: 'Invalid JSON schema',
        details: validationError.message
      });
    }
    
    // Convert schema to string for storage if it's an object
    const schemaContentStr = typeof schema_content === 'string' ? 
      schema_content : JSON.stringify(schema_content);
    
    // Get current schema to increment version
    db.get(
      `SELECT version FROM schemas WHERE id = ?`,
      [id],
      (err, currentSchema) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ 
            error: 'Failed to update schema',
            details: err.message
          });
        }
        
        if (!currentSchema) {
          return res.status(404).json({ error: 'Schema not found' });
        }
        
        const newVersion = currentSchema.version + 1;
        
        // Update existing schema
        db.run(
          `UPDATE schemas 
           SET name = ?, 
               description = ?, 
               schema_content = ?, 
               version = ?,
               updated_at = datetime('now')
           WHERE id = ?`,
          [name, description || '', schemaContentStr, newVersion, id],
          function(err) {
            if (err) {
              console.error('Database error:', err);
              return res.status(500).json({ 
                error: 'Failed to update schema',
                details: err.message
              });
            }
            
            if (this.changes === 0) {
              return res.status(404).json({ error: 'Schema not found' });
            }
            
            // Also save schema history
            db.run(
              `INSERT INTO schema_versions (schema_id, version, schema_content, created_at)
               VALUES (?, ?, ?, datetime('now'))`,
              [id, newVersion, schemaContentStr],
              (err) => {
                if (err) {
                  console.error('Error saving schema version history:', err);
                  // Continue anyway since the main schema was updated
                }
              }
            );
            
            res.json({ 
              message: 'Schema updated successfully',
              version: newVersion
            });
          }
        );
      }
    );
  } catch (error) {
    console.error('Error updating schema:', error);
    res.status(500).json({ 
      error: 'Failed to update schema',
      details: error.message
    });
  }
};

// Validate document against schema
exports.validateDocument = async (req, res) => {
  try {
    const { schema_id, document } = req.body;
    
    if (!schema_id || !document) {
      return res.status(400).json({ 
        error: 'Missing required fields',
        details: 'Schema ID and document are required'
      });
    }
    
    // Get the schema from the database
    db.get(
      `SELECT schema_content FROM schemas WHERE id = ?`,
      [schema_id],
      (err, result) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ 
            error: 'Failed to retrieve schema',
            details: err.message
          });
        }
        
        if (!result) {
          return res.status(404).json({ error: 'Schema not found' });
        }
        
        try {
          // Parse the schema
          const schema = JSON.parse(result.schema_content);
          
          // Parse the document if it's a string
          const docObj = typeof document === 'string' ? 
            JSON.parse(document) : document;
          
          // Validate the document against the schema
          const validate = ajv.compile(schema);
          const valid = validate(docObj);
          
          if (valid) {
            return res.json({ 
              valid: true,
              message: 'Document is valid'
            });
          } else {
            return res.json({ 
              valid: false,
              errors: validate.errors
            });
          }
        } catch (error) {
          console.error('Validation error:', error);
          res.status(400).json({ 
            error: 'Validation failed',
            details: error.message
          });
        }
      }
    );
  } catch (error) {
    console.error('Error validating document:', error);
    res.status(500).json({ 
      error: 'Failed to validate document',
      details: error.message
    });
  }
};

// Get schema version history
exports.getSchemaVersions = async (req, res) => {
  try {
    const { id } = req.params;
    
    db.all(
      `SELECT id, schema_id, version, created_at
       FROM schema_versions
       WHERE schema_id = ?
       ORDER BY version DESC`,
      [id],
      (err, versions) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ 
            error: 'Failed to fetch schema versions',
            details: err.message
          });
        }
        
        if (versions.length === 0) {
          return res.status(404).json({ error: 'Schema or versions not found' });
        }
        
        res.json({ versions });
      }
    );
  } catch (error) {
    console.error('Error fetching schema versions:', error);
    res.status(500).json({ 
      error: 'Failed to fetch schema versions',
      details: error.message
    });
  }
};

// Rollback schema to previous version
exports.rollbackSchema = async (req, res) => {
  try {
    const { id, versionId } = req.params;
    
    // Get the requested version
    db.get(
      `SELECT schema_content, version 
       FROM schema_versions 
       WHERE schema_id = ? AND id = ?`,
      [id, versionId],
      (err, versionData) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ 
            error: 'Failed to rollback schema',
            details: err.message
          });
        }
        
        if (!versionData) {
          return res.status(404).json({ error: 'Schema version not found' });
        }
        
        // Increment the current version number
        db.get(
          `SELECT version FROM schemas WHERE id = ?`,
          [id],
          (err, currentSchema) => {
            if (err) {
              console.error('Database error:', err);
              return res.status(500).json({ 
                error: 'Failed to rollback schema',
                details: err.message
              });
            }
            
            if (!currentSchema) {
              return res.status(404).json({ error: 'Schema not found' });
            }
            
            const newVersion = currentSchema.version + 1;
            
            // Update the schema with the version content
            db.run(
              `UPDATE schemas 
               SET schema_content = ?, 
                   version = ?,
                   updated_at = datetime('now')
               WHERE id = ?`,
              [versionData.schema_content, newVersion, id],
              function(err) {
                if (err) {
                  console.error('Database error:', err);
                  return res.status(500).json({ 
                    error: 'Failed to rollback schema',
                    details: err.message
                  });
                }
                
                if (this.changes === 0) {
                  return res.status(404).json({ error: 'Schema not found' });
                }
                
                // Also save this as a new version in the history
                db.run(
                  `INSERT INTO schema_versions (schema_id, version, schema_content, created_at)
                   VALUES (?, ?, ?, datetime('now'))`,
                  [id, newVersion, versionData.schema_content],
                  (err) => {
                    if (err) {
                      console.error('Error saving schema version history:', err);
                      // Continue anyway since the main schema was updated
                    }
                  }
                );
                
                res.json({ 
                  message: 'Schema rolled back successfully',
                  version: newVersion,
                  rollbackedFromVersion: versionData.version
                });
              }
            );
          }
        );
      }
    );
  } catch (error) {
    console.error('Error rolling back schema:', error);
    res.status(500).json({ 
      error: 'Failed to rollback schema',
      details: error.message
    });
  }
};