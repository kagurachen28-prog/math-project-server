/**
 * ValidationError Class
 * 
 * Standard error class for handling validation errors across the application
 */
class ValidationError extends Error {
  /**
   * Create a new ValidationError
   * 
   * @param {Array|Object} errors - Validation errors
   * @param {string} message - Error message
   * @param {string} code - Error code
   */
  constructor(errors, message = 'Validation failed', code = 'VALIDATION_ERROR') {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
    this.errors = errors;
    this.timestamp = new Date().toISOString();
  }
}

/**
 * DatabaseError Class
 * 
 * Standard error class for database operation errors
 */
class DatabaseError extends Error {
  /**
   * Create a new DatabaseError
   * 
   * @param {Error} originalError - Original database error
   * @param {string} message - Error message
   * @param {string} code - Error code
   */
  constructor(originalError, message = 'Database operation failed', code = 'DATABASE_ERROR') {
    super(message);
    this.name = 'DatabaseError';
    this.code = code;
    this.originalError = originalError;
    this.timestamp = new Date().toISOString();
  }
}

/**
 * NotFoundError Class
 * 
 * Standard error class for resource not found errors
 */
class NotFoundError extends Error {
  /**
   * Create a new NotFoundError
   * 
   * @param {string} resource - Resource type
   * @param {string|number} id - Resource ID
   * @param {string} message - Error message
   */
  constructor(resource, id, message = null) {
    super(message || `${resource} with ID ${id} not found`);
    this.name = 'NotFoundError';
    this.code = 'NOT_FOUND';
    this.resource = resource;
    this.resourceId = id;
    this.timestamp = new Date().toISOString();
  }
}

/**
 * AuthorizationError Class
 * 
 * Standard error class for authorization and permission errors
 */
class AuthorizationError extends Error {
  /**
   * Create a new AuthorizationError
   * 
   * @param {string} message - Error message
   * @param {string} code - Error code
   */
  constructor(message = 'Not authorized to perform this action', code = 'AUTHORIZATION_ERROR') {
    super(message);
    this.name = 'AuthorizationError';
    this.code = code;
    this.timestamp = new Date().toISOString();
  }
}

module.exports = {
  ValidationError,
  DatabaseError,
  NotFoundError,
  AuthorizationError
};