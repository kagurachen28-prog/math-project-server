/**
 * Validation Middleware
 * 
 * This module provides middleware for validating request data against schemas.
 * It allows both named schema validation and inline schema validation.
 */

const Ajv = require('ajv');
const addFormats = require('ajv-formats');

// Initialize AJV with configuration
const ajv = new Ajv({
  allErrors: true,
  verbose: true,
  strict: false,
  strictSchema: false
});

// Add format validators
addFormats(ajv);

/**
 * Create a validation middleware for an inline schema object
 * 
 * @param {Object} schema - The JSON schema object to validate against
 * @returns {Function} Express middleware that validates requests
 */
function validateSchema(schema) {
  // Return middleware function
  return (req, res, next) => {
    if (!schema) {
      console.error('No schema provided for validation');
      return res.status(500).json({
        status: 'error',
        code: 'SCHEMA_NOT_FOUND',
        message: 'Internal server error: Schema not found'
      });
    }
    
    // Compile the validator
    const validate = ajv.compile(schema);
    
    // Validate the request body
    const valid = validate(req.body);
    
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
  validateSchema
};