/**
 * Schema Main Index
 * 
 * This file provides centralized access to all schemas in the application.
 * Schemas are organized by category: base, composite, and request_response.
 * 
 * @module schemas
 */

const baseSchemas = require('./current/base/index');
const compositeSchemas = require('./current/composite/index');
const requestResponseSchemas = require('./current/request_response/index');

/**
 * Combined schema exports by type
 * 
 * @example
 * // Import all schemas
 * const schemas = require('../data/schema');
 * 
 * // Access base schemas
 * const { userSchema } = schemas;
 * // OR through category
 * const { userSchema } = schemas.base;
 * 
 * // Access composite schemas
 * const { examResultSchema } = schemas.composite;
 * 
 * // Access request/response schemas
 * const { loginRequestSchema } = schemas.requestResponse;
 */
module.exports = {
  // Spread all schemas for direct access
  ...baseSchemas,
  ...compositeSchemas,
  ...requestResponseSchemas,
  
  // Provide access by category
  base: baseSchemas,
  composite: compositeSchemas,
  requestResponse: requestResponseSchemas
};
