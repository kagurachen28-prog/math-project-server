/**
 * Validation Logger
 * 
 * This module provides logging functionality for schema validation errors.
 * It captures detailed information about validation failures to help
 * identify patterns, troubleshoot issues, and improve schemas.
 */

const fs = require('fs');
const path = require('path');
const winston = require('winston');
const { format } = winston;

// Ensure logs directory exists
const LOGS_DIR = path.join(__dirname, '../../data/logs/validation');
if (!fs.existsSync(LOGS_DIR)) {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
}

// Configure validation logger
const validationLogger = winston.createLogger({
  level: 'info',
  format: format.combine(
    format.timestamp({
      format: 'YYYY-MM-DD HH:mm:ss'
    }),
    format.errors({ stack: true }),
    format.json()
  ),
  defaultMeta: { service: 'schema-validation' },
  transports: [
    // Write all logs to dedicated files
    new winston.transports.File({ 
      filename: path.join(LOGS_DIR, 'validation-error.log'),
      level: 'error'
    }),
    new winston.transports.File({ 
      filename: path.join(LOGS_DIR, 'validation-combined.log') 
    }),
  ]
});

// Add console logging in development mode
if (process.env.NODE_ENV !== 'production') {
  validationLogger.add(new winston.transports.Console({
    format: format.combine(
      format.colorize(),
      format.simple()
    )
  }));
}

/**
 * Log a validation error
 * 
 * @param {Object} options - Error logging options
 * @param {string} options.schemaName - Name of the schema that failed validation
 * @param {string} options.schemaVersion - Version of the schema
 * @param {string} options.endpoint - API endpoint where validation occurred (if applicable)
 * @param {string} options.operation - Operation being performed (create, update, etc.)
 * @param {Object} options.data - The data that failed validation (sanitized if necessary)
 * @param {Array} options.errors - Validation error details from Ajv
 * @param {string} options.requestId - Unique request ID for correlation (if available)
 * @param {string} options.userId - ID of the user who submitted the data (if available)
 */
function logValidationError({
  schemaName,
  schemaVersion = 'unknown',
  endpoint = null,
  operation,
  data,
  errors,
  requestId = null,
  userId = null
}) {
  // Organize errors by property path for easier analysis
  const errorsByPath = {};
  
  errors.forEach(err => {
    const path = err.dataPath || '(root)';
    if (!errorsByPath[path]) {
      errorsByPath[path] = [];
    }
    errorsByPath[path].push({
      keyword: err.keyword,
      message: err.message,
      params: err.params
    });
  });
  
  // Log the validation error
  validationLogger.error('Schema validation failed', {
    schemaName,
    schemaVersion,
    endpoint,
    operation,
    requestId,
    userId,
    timestamp: new Date().toISOString(),
    errorCount: errors.length,
    errorsByPath,
    // Include the data that failed, but consider sanitizing sensitive information
    // in a production environment
    data: process.env.NODE_ENV === 'production' 
      ? sanitizeData(data, schemaName) 
      : data
  });
}

/**
 * Sanitize sensitive data based on schema type
 * Prevents logging of sensitive information like passwords
 * 
 * @param {Object} data - The data to sanitize
 * @param {string} schemaName - Name of the schema
 * @returns {Object} - Sanitized data
 */
function sanitizeData(data, schemaName) {
  // Create a deep copy to avoid modifying the original data
  const sanitized = JSON.parse(JSON.stringify(data));
  
  // Generic sensitive fields to redact
  const sensitiveFields = ['password', 'token', 'secret', 'apiKey', 'creditCard'];
  
  // Schema-specific sensitive fields
  const schemaSpecificFields = {
    'user_schema': ['password', 'resetToken', 'verificationCode'],
    'payment_schema': ['cardNumber', 'cvv', 'accountNumber'],
    // Add more schemas and their sensitive fields as needed
  };
  
  // Combine generic and schema-specific sensitive fields
  const fieldsToRedact = [
    ...sensitiveFields,
    ...(schemaSpecificFields[schemaName] || [])
  ];
  
  // Recursive function to redact sensitive fields
  function redact(obj) {
    if (!obj || typeof obj !== 'object') return;
    
    Object.keys(obj).forEach(key => {
      if (fieldsToRedact.includes(key)) {
        obj[key] = '[REDACTED]';
      } else if (typeof obj[key] === 'object') {
        redact(obj[key]);
      }
    });
  }
  
  redact(sanitized);
  return sanitized;
}

/**
 * Log successful validation
 * Used for tracking validation patterns and performance
 * 
 * @param {Object} options - Logging options 
 * @param {string} options.schemaName - Name of the schema
 * @param {string} options.schemaVersion - Version of the schema
 * @param {string} options.endpoint - API endpoint
 * @param {string} options.operation - Operation type
 * @param {number} options.validationTimeMs - Time taken for validation in milliseconds
 */
function logSuccessfulValidation({
  schemaName,
  schemaVersion = 'unknown',
  endpoint = null,
  operation,
  validationTimeMs
}) {
  validationLogger.info('Validation successful', {
    schemaName,
    schemaVersion,
    endpoint,
    operation,
    validationTimeMs,
    timestamp: new Date().toISOString()
  });
}

module.exports = {
  logValidationError,
  logSuccessfulValidation
};