/**
 * Request/Response Schemas Index
 * 
 * This file exports all API request and response schemas used in the application.
 * These schemas are used for validating API inputs and outputs.
 * @module schemas/request_response
 */

const loginRequestSchema = require('./auth/login-request.schema.json');

module.exports = {
  loginRequestSchema,
};


// Export individual schemas with proper JSDoc
/**
 * Auth/loginRequest Schema
 * 
 * @type {Object} JSON Schema for Auth/loginRequest data
 * @category RequestResponse Schemas
 */
const loginRequestSchema = loginRequestSchema;

