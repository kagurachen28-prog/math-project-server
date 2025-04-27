/**
 * Error Handler Middleware
 * 
 * Centralized error handling with environment-specific error detail levels
 * and standardized error response format.
 */

const { 
  ValidationError, 
  DatabaseError, 
  NotFoundError, 
  AuthorizationError 
} = require('./errors/errorClasses');

// Import validation error tracker for monitoring
let validationErrorTracker;
try {
  validationErrorTracker = require('../monitoring/validation/validationErrorTracker');
} catch (e) {
  // If monitoring is not available, use a no-op implementation
  validationErrorTracker = { logError: () => {} };
}

// Standard error codes
const ERROR_CODES = {
  VALIDATION_ERROR: 400,
  SCHEMA_VALIDATION_ERROR: 400,
  AUTHORIZATION_ERROR: 403,
  NOT_FOUND: 404,
  DATABASE_ERROR: 500,
  INTERNAL_SERVER_ERROR: 500
};

/**
 * Format validation errors into a standardized structure
 * 
 * @param {Array} errors - Validation errors
 * @returns {Array} Formatted error objects
 */
function formatValidationErrors(errors) {
  if (!errors) return [];
  
  // Handle AJV errors with standard structure 
  if (Array.isArray(errors) && errors.length > 0 && errors[0].keyword) {
    return errors.map(err => {
      const path = err.instancePath || '';
      const fieldName = path.replace(/^\//, '') || 
        (err.params && err.params.missingProperty ? err.params.missingProperty : '');
      
      return {
        field: fieldName,
        message: err.message || 'Unknown validation error',
        code: err.keyword ? err.keyword.toUpperCase() : 'VALIDATION_ERROR',
        params: err.params || {}
      };
    });
  }
  
  // Already formatted errors or custom format
  return errors;
}

/**
 * Sanitize error details for production environment
 * 
 * @param {Object} error - Error object
 * @returns {Object} Sanitized error object
 */
function sanitizeErrorForProduction(error) {
  // Clone the error to avoid modifying the original
  const sanitized = { ...error };
  
  // Remove sensitive information in production
  delete sanitized.stack;
  
  if (sanitized.originalError) {
    delete sanitized.originalError;
  }
  
  // For database errors, don't expose internal details
  if (sanitized.code === 'DATABASE_ERROR') {
    sanitized.message = 'A database error occurred';
    delete sanitized.details;
  }
  
  return sanitized;
}

/**
 * Main error handler middleware
 */
function errorHandler(err, req, res, next) {
  console.error('Error encountered:', err);
  
  // Default error response
  let statusCode = 500;
  let errorResponse = {
    status: 'error',
    message: err.message || 'An unexpected error occurred',
    timestamp: new Date().toISOString(),
    requestId: req.id, // Assuming request ID middleware is used
    path: req.originalUrl
  };
  
  // Track schema validation errors for monitoring
  if ((err instanceof ValidationError) || 
      (err.code === 'SCHEMA_VALIDATION_ERROR') || 
      (err.validationErrors)) {
    
    const schemaName = err.schemaName || 'unknown';
    const errors = err.errors || err.validationErrors || [];
    
    // Log each validation error to the monitoring system
    errors.forEach(error => {
      validationErrorTracker.logError({
        endpoint: req.originalUrl,
        method: req.method,
        schemaName: schemaName,
        errorType: error.keyword || error.code || 'validation_error',
        errorPath: error.instancePath || error.field || '',
        errorMessage: error.message || 'Invalid data',
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        requestBody: req.body
      });
    });
  }
  
  // Handle specific error types
  if (err instanceof ValidationError) {
    statusCode = ERROR_CODES.VALIDATION_ERROR;
    errorResponse.code = err.code;
    errorResponse.errors = formatValidationErrors(err.errors);
  } 
  else if (err instanceof DatabaseError) {
    statusCode = ERROR_CODES.DATABASE_ERROR;
    errorResponse.code = err.code;
    
    // In development, include more database error details
    if (process.env.NODE_ENV !== 'production') {
      errorResponse.details = err.originalError?.message;
    }
  } 
  else if (err instanceof NotFoundError) {
    statusCode = ERROR_CODES.NOT_FOUND;
    errorResponse.code = err.code;
    errorResponse.resource = err.resource;
    errorResponse.resourceId = err.resourceId;
  } 
  else if (err instanceof AuthorizationError) {
    statusCode = ERROR_CODES.AUTHORIZATION_ERROR;
    errorResponse.code = err.code;
  }
  // Handle common error codes from other sources
  else if (err.code && ERROR_CODES[err.code]) {
    statusCode = ERROR_CODES[err.code];
    errorResponse.code = err.code;
    
    // Handle schema validation errors from middleware
    if (err.code === 'SCHEMA_VALIDATION_ERROR' && err.errors) {
      errorResponse.errors = formatValidationErrors(err.errors);
    }
  }
  
  // In development, include the full stack trace
  if (process.env.NODE_ENV !== 'production') {
    errorResponse.stack = err.stack;
  } else {
    // Sanitize error response for production
    errorResponse = sanitizeErrorForProduction(errorResponse);
  }
  
  // Send the error response
  res.status(statusCode).json(errorResponse);
}

module.exports = errorHandler;