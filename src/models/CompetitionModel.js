/**
 * CompetitionModel.js - Competition domain model implementing our standardized BaseModel
 * 
 * This model handles all competition-related data operations and validation using
 * the corresponding schema files from our schema organization structure.
 */

const BaseModel = require('./BaseModel');
const { ValidationError } = require('../middleware/errors/errorClasses');
const schemas = require('../data/schema');

/**
 * Competition Model - Manages competition data with schema validation
 */
class CompetitionModel extends BaseModel {
  /**
   * Create a new CompetitionModel instance
   */
  constructor() {
    super('competitions', 'competition-details');
    
    // Additional schemas used by this model
    this.ruleSchema = 'competition-rule';
    this.tableSchema = 'competition-tables';
  }

  /**
   * Validate competition rule data against the competition rule schema
   * 
   * @param {Object} ruleData - Competition rule data to validate
   * @param {Object} options - Validation options
   * @returns {Object} Validation result with {valid, errors} properties
   */
  validateRules(ruleData, options = {}) {
    return this._validateAgainstSchema(this.ruleSchema, ruleData, options);
  }

  /**
   * Validate competition table data against the competition table schema
   * 
   * @param {Object} tableData - Competition table data to validate
   * @param {Object} options - Validation options
   * @returns {Object} Validation result with {valid, errors} properties
   */
  validateTables(tableData, options = {}) {
    return this._validateAgainstSchema(this.tableSchema, tableData, options);
  }

  /**
   * Create competition with rules and tables
   * 
   * @param {Object} competitionData - Complete competition data
   * @param {Object} competitionData.details - Competition details
   * @param {Object} competitionData.rules - Competition rules
   * @param {Object} competitionData.tables - Competition tables
   * @returns {Promise<Object>} Created competition with IDs
   */
  async createCompetitionWithRelated(competitionData) {
    const { details, rules, tables } = competitionData;
    
    // Validate all parts
    const detailsValidation = this.validate(details);
    if (!detailsValidation.valid) {
      throw new ValidationError('Competition details validation failed', detailsValidation.errors);
    }
    
    if (rules) {
      const rulesValidation = this.validateRules(rules);
      if (!rulesValidation.valid) {
        throw new ValidationError('Competition rules validation failed', rulesValidation.errors);
      }
    }
    
    if (tables) {
      const tablesValidation = this.validateTables(tables);
      if (!tablesValidation.valid) {
        throw new ValidationError('Competition tables validation failed', tablesValidation.errors);
      }
    }
    
    // Create competition details first
    const createdCompetition = await this.create(details);
    const competitionId = createdCompetition.id;
    
    // Create related data with the competition ID
    const result = {
      details: createdCompetition
    };
    
    if (rules) {
      const ruleModel = new BaseModel('competition_rules', this.ruleSchema);
      const rulesWithId = { ...rules, competition_id: competitionId };
      result.rules = await ruleModel.create(rulesWithId);
    }
    
    if (tables) {
      const tableModel = new BaseModel('competition_tables', this.tableSchema);
      const tablesWithId = { ...tables, competition_id: competitionId };
      result.tables = await tableModel.create(tablesWithId);
    }
    
    return result;
  }

  /**
   * Get competition with all related data
   * 
   * @param {number} id - Competition ID
   * @returns {Promise<Object>} Competition with all related data
   */
  async getCompetitionWithRelated(id) {
    // Get competition details
    const details = await this.findById(id);
    if (!details) {
      return null;
    }
    
    // Get related data
    const ruleModel = new BaseModel('competition_rules', this.ruleSchema);
    const tableModel = new BaseModel('competition_tables', this.tableSchema);
    
    const rules = await ruleModel.findAll('competition_id = ?', [id]);
    const tables = await tableModel.findAll('competition_id = ?', [id]);
    
    return {
      details,
      rules: rules.length > 0 ? rules[0] : null,
      tables: tables.length > 0 ? tables[0] : null
    };
  }
  
  /**
   * Update competition with all related data
   * 
   * @param {number} id - Competition ID
   * @param {Object} competitionData - Complete competition data to update
   * @returns {Promise<Object>} Updated competition with all related data
   */
  async updateCompetitionWithRelated(id, competitionData) {
    const { details, rules, tables } = competitionData;
    
    // Validate all parts that are provided
    if (details) {
      const detailsValidation = this.validate(details, { partial: true });
      if (!detailsValidation.valid) {
        throw new ValidationError('Competition details validation failed', detailsValidation.errors);
      }
    }
    
    if (rules) {
      const rulesValidation = this.validateRules(rules, { partial: true });
      if (!rulesValidation.valid) {
        throw new ValidationError('Competition rules validation failed', rulesValidation.errors);
      }
    }
    
    if (tables) {
      const tablesValidation = this.validateTables(tables, { partial: true });
      if (!tablesValidation.valid) {
        throw new ValidationError('Competition tables validation failed', tablesValidation.errors);
      }
    }
    
    // Update competition details
    const result = {};
    if (details) {
      result.details = await this.update(id, details);
    } else {
      result.details = await this.findById(id);
    }
    
    // Update related data
    const ruleModel = new BaseModel('competition_rules', this.ruleSchema);
    const tableModel = new BaseModel('competition_tables', this.tableSchema);
    
    if (rules) {
      // Find existing rule or create new one
      const existingRules = await ruleModel.findAll('competition_id = ?', [id]);
      if (existingRules.length > 0) {
        const rulesWithId = { ...rules, competition_id: id };
        result.rules = await ruleModel.update(existingRules[0].id, rulesWithId);
      } else {
        const rulesWithId = { ...rules, competition_id: id };
        result.rules = await ruleModel.create(rulesWithId);
      }
    }
    
    if (tables) {
      // Find existing tables or create new ones
      const existingTables = await tableModel.findAll('competition_id = ?', [id]);
      if (existingTables.length > 0) {
        const tablesWithId = { ...tables, competition_id: id };
        result.tables = await tableModel.update(existingTables[0].id, tablesWithId);
      } else {
        const tablesWithId = { ...tables, competition_id: id };
        result.tables = await tableModel.create(tablesWithId);
      }
    }
    
    return result;
  }
  
  /**
   * Delete competition with all related data
   * 
   * @param {number} id - Competition ID
   * @returns {Promise<boolean>} Success status
   */
  async deleteCompetitionWithRelated(id) {
    // Delete related data first
    const ruleModel = new BaseModel('competition_rules', this.ruleSchema);
    const tableModel = new BaseModel('competition_tables', this.tableSchema);
    
    // Find related records
    const rules = await ruleModel.findAll('competition_id = ?', [id]);
    const tables = await tableModel.findAll('competition_id = ?', [id]);
    
    // Delete related records
    for (const rule of rules) {
      await ruleModel.delete(rule.id);
    }
    
    for (const table of tables) {
      await tableModel.delete(table.id);
    }
    
    // Delete competition details
    return await this.delete(id);
  }

  /**
   * Validate data against a specific schema
   * 
   * @private
   * @param {string} schemaName - Name of the schema to validate against
   * @param {Object} data - Data to validate
   * @param {Object} options - Validation options
   * @returns {Object} Validation result
   */
  _validateAgainstSchema(schemaName, data, options = {}) {
    return this.validate(data, options);
  }
}

module.exports = CompetitionModel;