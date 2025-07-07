/**
 * Base Model Class with Schema Validation
 * 
 * This class provides a foundation for all data models with built-in
 * schema validation before any database operations.
 */

const db = require('../data/db');
const { validateData, validateWithFriendlyErrors } = require('../../data/utils/schema-validator');
const { getSchema } = require('../../data/utils/schema-loader');
const schemas = require('../data/schema');

class BaseModel {
  /**
   * Create a new BaseModel instance
   * 
   * @param {string} tableName - The database table name associated with this model
   * @param {string|Object} schema - Either the schema name (string) or the actual schema object
   */
  constructor(tableName, schema) {
    this.tableName = tableName;
    
    // Schema can be either a string name or an actual schema object
    if (typeof schema === 'string') {
      this.schemaName = schema;
      this.schema = null; // Will be loaded on demand
    } else if (schema && typeof schema === 'object') {
      this.schema = schema;
      this.schemaName = null; // Not using schema by name
    } else {
      this.schemaName = tableName; // Default to tableName if no schema provided
      this.schema = null;
    }
  }

  /**
   * Get the schema for this model
   * 
   * @returns {Object} The schema object
   * @private
   */
  _getSchema() {
    // If we already have a schema object, use it
    if (this.schema) {
      return this.schema;
    }
    
    // Otherwise try to get it from the schemas module
    if (this.schemaName) {
      // Try to get from the new organized schemas first
      if (schemas[this.schemaName]) {
        return schemas[this.schemaName];
      }
      
      // Try from each schema category
      const categories = ['base', 'composite', 'requestResponse'];
      for (const category of categories) {
        if (schemas[category] && schemas[category][this.schemaName]) {
          return schemas[category][this.schemaName];
        }
      }
      
      // Fall back to the schema loader (legacy)
      return getSchema(this.schemaName);
    }
    
    return null;
  }

  /**
   * Validate data against the model's schema
   * 
   * @param {Object} data - The data to validate
   * @param {Object} options - Validation options
   * @param {boolean} options.partial - If true, allow partial validation (for updates)
   * @returns {Object} Validation result with {valid, errors} properties
   */
  validate(data, options = {}) {
    const schema = this._getSchema();
    
    if (schema) {
      // If we have a direct schema object, use it for validation
      if (typeof schema.validate === 'function') {
        return schema.validate(data, options);
      }
    }
    
    // Fall back to using the string-based validation
    return validateWithFriendlyErrors(this.schemaName, data, options);
  }

  /**
   * Create a new record with validation
   * 
   * @param {Object} data - The data to insert
   * @returns {Promise<Object>} The created record with ID
   */
  async create(data) {
    try {
      // If we have a schema object, validate with it directly
      const schema = this._getSchema();
      if (schema && schema.jsonSchema) {
        // Direct schema validation using AJV
        const Ajv = require('ajv');
        const addFormats = require('ajv-formats');
        const ajv = new Ajv({ allErrors: true, strict: false });
        addFormats(ajv);
        
        const validate = ajv.compile(schema.jsonSchema);
        const valid = validate(data);
        
        if (!valid) {
          throw {
            code: 'SCHEMA_VALIDATION_ERROR',
            errors: validate.errors,
            message: `Schema validation failed for ${this.tableName}: 数据验证失败`
          };
        }
      }
      
      // If validation passes or no schema, proceed with insert
      // Direct database insert without additional validation
      return new Promise((resolve, reject) => {
        const columns = Object.keys(data);
        const placeholders = columns.map(() => '?').join(', ');
        const values = columns.map(col => data[col]);
        
        const sql = `INSERT INTO ${this.tableName} (${columns.join(', ')}) VALUES (${placeholders})`;
        
        db.run(sql, values, function(err) {
          if (err) {
            reject({
              code: 'DATABASE_ERROR',
              message: err.message,
              originalError: err
            });
          } else {
            // If the data already has an id (e.g., UUID), use it; otherwise use lastID
            const resultId = data.id || this.lastID;
            resolve({ ...data, id: resultId });
          }
        });
      });
    } catch (error) {
      this._handleValidationError(error);
      throw error;
    }
  }

  /**
   * Update an existing record with validation
   * 
   * @param {string|number} id - The ID of the record to update
   * @param {Object} data - The data to update
   * @returns {Promise<Object>} The updated record
   */
  async update(id, data) {
    try {
      // Check if record exists
      const existing = await this.findById(id);
      if (!existing) {
        throw new Error('未找到要更新的记录');
      }
      
      // If we have a schema object, validate with it directly (partial validation)
      const schema = this._getSchema();
      if (schema && schema.jsonSchema) {
        // For updates, we need to merge with existing data for validation
        const fullData = { ...existing, ...data };
        
        const Ajv = require('ajv');
        const addFormats = require('ajv-formats');
        const ajv = new Ajv({ allErrors: true, strict: false });
        addFormats(ajv);
        
        const validate = ajv.compile(schema.jsonSchema);
        const valid = validate(fullData);
        
        if (!valid) {
          throw {
            code: 'SCHEMA_VALIDATION_ERROR',
            errors: validate.errors,
            message: `Schema validation failed for ${this.tableName}: 数据验证失败`
          };
        }
      }
      
      // Direct database update
      return new Promise((resolve, reject) => {
        const columns = Object.keys(data);
        const setClause = columns.map(col => `${col} = ?`).join(', ');
        const values = [...columns.map(col => data[col]), id];
        
        const sql = `UPDATE ${this.tableName} SET ${setClause} WHERE id = ?`;
        
        db.run(sql, values, function(err) {
          if (err) {
            reject({
              code: 'DATABASE_ERROR',
              message: err.message,
              originalError: err
            });
          } else {
            resolve({ id, ...existing, ...data });
          }
        });
      });
    } catch (error) {
      this._handleValidationError(error);
      throw error;
    }
  }

  /**
   * Find record by ID
   * 
   * @param {string|number} id - The ID to find
   * @returns {Promise<Object>} The found record or null
   */
  async findById(id) {
    return new Promise((resolve, reject) => {
      db.get(`SELECT * FROM ${this.tableName} WHERE id = ?`, [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row || null);
        }
      });
    });
  }

  /**
   * Find all records matching a condition
   * 
   * @param {string} whereClause - SQL WHERE clause (without 'WHERE')
   * @param {Array} params - Parameters for the WHERE clause
   * @returns {Promise<Array>} Array of found records
   */
  async findAll(whereClause = '1=1', params = []) {
    return new Promise((resolve, reject) => {
      const sql = `SELECT * FROM ${this.tableName} WHERE ${whereClause}`;
      db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  /**
   * Delete a record by ID
   * 
   * @param {string|number} id - The ID of the record to delete
   * @returns {Promise<boolean>} Success status
   */
  async delete(id) {
    return new Promise((resolve, reject) => {
      db.run(`DELETE FROM ${this.tableName} WHERE id = ?`, [id], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.changes > 0);
        }
      });
    });
  }

  /**
   * Create multiple records with validation
   * 
   * @param {Array<Object>} records - Array of records to create
   * @param {Object} options - Options for bulk insertion
   * @returns {Promise<Object>} Result with success status and created records
   */
  async bulkCreate(records, options = { transaction: true }) {
    try {
      return await db.bulkInsertWithValidation(this.tableName, records, options);
    } catch (error) {
      this._handleValidationError(error);
      throw error;
    }
  }

  /**
   * Safely archive a record instead of deleting it
   * 
   * @param {string|number} id - The ID of the record to archive
   * @returns {Promise<boolean>} Success status
   */
  async archive(id) {
    // Check if the table has is_archived column
    try {
      const tableInfo = await this._getTableInfo();
      const hasArchivedColumn = tableInfo.some(col => col.name === 'is_archived');
      
      if (!hasArchivedColumn) {
        throw new Error(`Table ${this.tableName} does not have an is_archived column for archiving`);
      }
      
      // Get the current record for validation
      const record = await this.findById(id);
      if (!record) {
        throw new Error(`Record with ID ${id} not found`);
      }
      
      // Update the is_archived flag
      return await this.update(id, { 
        ...record,
        is_archived: true 
      });
    } catch (error) {
      this._handleValidationError(error);
      throw error;
    }
  }

  /**
   * Get information about the table columns
   * 
   * @private
   * @returns {Promise<Array>} Table column information
   */
  async _getTableInfo() {
    return new Promise((resolve, reject) => {
      db.all(`PRAGMA table_info(${this.tableName})`, [], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  /**
   * Handle validation errors with consistent formatting
   * 
   * @private
   * @param {Error} error - The error to handle
   */
  _handleValidationError(error) {
    if (error.code === 'SCHEMA_VALIDATION_ERROR') {
      console.error(`Validation error in ${this.schemaName}:`, error.errors);
      
      // Enhanced error with more context
      error.message = `Schema validation failed for ${this.schemaName}: ${error.message}`;
      error.tableName = this.tableName;
      error.schemaName = this.schemaName;
    }
  }
}

module.exports = BaseModel;