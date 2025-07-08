/**
 * Request Transformer Middleware
 * Automatically converts camelCase request bodies to snake_case for database operations
 * This ensures consistency between frontend (camelCase) and backend database (snake_case)
 */

const { convertKeysToSnakeCase } = require('../utils/caseConverter');

/**
 * Middleware to transform request data from camelCase to snake_case
 * This is useful when the frontend sends camelCase but the database expects snake_case
 */
function requestTransformer(req, res, next) {
  // Only transform for JSON content-type requests with a body
  if (req.is('application/json') && req.body && typeof req.body === 'object') {
    // Skip transformation if explicitly disabled
    if (req.skipTransform) {
      return next();
    }

    // Store the original body
    req.originalBody = req.body;

    // Transform the body
    if (Array.isArray(req.body)) {
      req.body = req.body.map(item => convertKeysToSnakeCase(item));
    } else {
      req.body = convertKeysToSnakeCase(req.body);
    }
  }

  next();
}

/**
 * Middleware to skip transformation for specific routes
 * Usage: router.use('/raw-endpoint', skipRequestTransform, handler)
 */
function skipRequestTransform(req, res, next) {
  req.skipTransform = true;
  next();
}

module.exports = {
  requestTransformer,
  skipRequestTransform
};