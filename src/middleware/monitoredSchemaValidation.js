/**
 * Enhanced Schema Validation Middleware
 * 
 * This module extends the standard schema validation middleware by adding
 * monitoring, metrics collection, and performance analysis capabilities.
 */

const Ajv = require('ajv');
const addFormats = require('ajv-formats');
const { getSchema } = require('../data/utils/schema-loader');
const validationMonitoring = require('../monitoring/validation');

// Initialize AJV with configuration
const ajv = new Ajv({
  allErrors: true,      // Return all errors, not just the first one
  verbose: true,        // Provide detailed error information
  strict: false,        // Don't be too strict with schema extensions
  strictSchema: false   // Allow non-standard schema features
});

// Add format validators (email, date-time, uri, etc.)
addFormats(ajv);

/**
 * Create a validation middleware for a specific schema with monitoring
 * 
 * @param {string} schemaName - The name of the schema file without .json extension
 * @param {Object} options - Validation options
 * @param {boolean} options.enableMonitoring - Whether to enable validation monitoring
 * @returns {Function} Express middleware that validates requests
 */
function validateSchemaWithMonitoring(schemaName, options = {}) {
  const { enableMonitoring = true } = options;
  
  return (req, res, next) => {
    // Get the schema
    const schema = getSchema(schemaName);
    
    if (!schema || !schema.jsonSchema) {
      console.error(`Schema '${schemaName}' not found or missing jsonSchema`);
      return res.status(500).json({
        status: 'error',
        code: 'SCHEMA_NOT_FOUND',
        message: 'Internal server error: Schema not found'
      });
    }
    
    // Compile the validator
    const validate = ajv.compile(schema.jsonSchema);
    
    // Start timing validation if monitoring is enabled
    const startTime = enableMonitoring ? validationMonitoring.metrics.startValidationTimer() : null;
    
    // Validate the request body
    const valid = validate(req.body);
    
    // Extract endpoint info from the request
    const endpoint = `${req.method} ${req.baseUrl}${req.path}`;
    const requestId = req.headers['x-request-id'] || req.id; // Assuming request ID middleware is used
    const userId = req.user ? req.user.id : null; // Assuming authentication middleware is used
    
    // Track validation result if monitoring is enabled
    if (enableMonitoring) {
      validationMonitoring.trackValidation({
        schemaName,
        schemaVersion: schema.version || 'unknown',
        endpoint,
        operation: req.method,
        data: req.body,
        success: valid,
        errors: valid ? [] : validate.errors,
        requestId,
        userId
      });
    }
    
    if (!valid) {
      // Format validation errors
      const errors = formatValidationErrors(validate.errors);
      
      return res.status(400).json({
        status: 'error',
        code: 'VALIDATION_ERROR',
        message: 'Data validation failed',
        details: errors,
        path: req.path
      });
    }
    
    // Validation passed, continue to the route handler
    next();
  };
}

/**
 * Format AJV errors into a user-friendly structure
 * 
 * @param {Array} errors - AJV error objects
 * @returns {Array} Formatted error objects
 */
function formatValidationErrors(errors) {
  if (!errors) return [];
  
  return errors.map(err => {
    const path = err.instancePath || '';
    const fieldName = path.replace(/^\//, '') || (err.params && err.params.missingProperty ? err.params.missingProperty : '');
    
    let message = '';
    let code = err.keyword ? err.keyword.toUpperCase() : 'UNKNOWN';
    
    switch (err.keyword) {
      case 'required':
        message = `Missing required field: ${err.params.missingProperty}`;
        break;
        
      case 'type':
        message = `Invalid type for field '${fieldName}'. Expected ${err.params.type}`;
        break;
        
      case 'format':
        message = `Invalid format for field '${fieldName}'. Expected ${err.params.format} format`;
        break;
        
      case 'enum':
        message = `Invalid value for field '${fieldName}'. Allowed values: ${err.params.allowedValues.join(', ')}`;
        break;
        
      case 'minimum':
        message = `Value too small for field '${fieldName}'. Minimum: ${err.params.limit}`;
        break;
        
      case 'maximum':
        message = `Value too large for field '${fieldName}'. Maximum: ${err.params.limit}`;
        break;
        
      case 'minLength':
        message = `String too short for field '${fieldName}'. Minimum length: ${err.params.limit}`;
        break;
        
      case 'maxLength':
        message = `String too long for field '${fieldName}'. Maximum length: ${err.params.limit}`;
        break;
        
      case 'pattern':
        message = `Invalid pattern for field '${fieldName}'`;
        break;
        
      default:
        message = err.message || 'Unknown validation error';
    }
    
    return {
      field: fieldName,
      message,
      code
    };
  });
}

module.exports = {
  validateSchemaWithMonitoring
};