/**
 * Base Schemas Index
 * 
 * This file exports all base data type schemas used in the application.
 * @module schemas/base
 */

const userSchema = require('./user.schema.json');
const problemSchema = require('./problem.schema.json');

module.exports = {
  userSchema,
  problemSchema,
};


// Export individual schemas with proper JSDoc
/**
 * User Schema
 * 
 * @type {Object} JSON Schema for User data
 * @category Base Schemas
 */
const userSchema = userSchema;

/**
 * Problem Schema
 * 
 * @type {Object} JSON Schema for Problem data
 * @category Base Schemas
 */
const problemSchema = problemSchema;

