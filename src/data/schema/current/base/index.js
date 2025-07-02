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

