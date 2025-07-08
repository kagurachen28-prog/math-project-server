/**
 * Response Transformer Middleware
 * Automatically converts snake_case database fields to camelCase for API responses
 * This ensures consistency between backend (snake_case) and frontend (camelCase) conventions
 */

const { convertKeysToCamelCase } = require('../utils/caseConverter');

/**
 * Middleware to transform response data from snake_case to camelCase
 * This intercepts res.json() to automatically convert the response
 */
function responseTransformer(req, res, next) {
  // Store the original json method
  const originalJson = res.json.bind(res);

  // Override the json method
  res.json = function(data) {
    // Skip transformation for certain endpoints or if explicitly disabled
    if (req.skipTransform || res.skipTransform) {
      return originalJson(data);
    }

    // Transform the data
    let transformedData = data;

    // Check if the response follows the standard API response format
    if (data && typeof data === 'object') {
      // If it has a 'data' property (standard API response), transform the data content
      if ('data' in data && data.data !== null && data.data !== undefined) {
        transformedData = {
          ...data,
          data: convertKeysToCamelCase(data.data)
        };
      } 
      // If it's an array response, transform each item
      else if (Array.isArray(data)) {
        transformedData = data.map(item => convertKeysToCamelCase(item));
      }
      // Otherwise, transform the entire object
      else {
        transformedData = convertKeysToCamelCase(data);
      }
    }

    // Call the original json method with transformed data
    return originalJson(transformedData);
  };

  next();
}

/**
 * Middleware to skip transformation for specific routes
 * Usage: router.use('/raw-endpoint', skipResponseTransform, handler)
 */
function skipResponseTransform(req, res, next) {
  res.skipTransform = true;
  next();
}

module.exports = {
  responseTransformer,
  skipResponseTransform
};