/**
 * Base Model Class with Schema Validation
 * 
 * This class provides a foundation for all data models with built-in
 * schema validation before any database operations.
 */

const db = require('../data/db');
const { validateData, validateWithFriendlyErrors } = require('../../data/utils/schema-validator');

class BaseModel {
  /**
   * Create a new BaseModel instance
   * 
   * @param {string} tableName - The database table name associated with this model
   * @param {string} schemaName - The name of the schema file (without extension)
   */
  constructor(tableName, schemaName) {
    this.tableName = tableName;
    this.schemaName = schemaName || tableName;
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
      const result = await db.insertWithValidation(this.tableName, data);
      return { ...data, id: result.id };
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
      await db.updateWithValidation(this.tableName, data, 'id = ?', [id]);
      return { id, ...data };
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