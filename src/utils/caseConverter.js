/**
 * Utility functions for converting between snake_case and camelCase
 * This helps maintain consistency between database (snake_case) and API (camelCase) layers
 */

/**
 * Convert snake_case to camelCase
 * @param {string} str - The snake_case string
 * @returns {string} The camelCase string
 */
function snakeToCamel(str) {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

/**
 * Convert camelCase to snake_case
 * @param {string} str - The camelCase string
 * @returns {string} The snake_case string
 */
function camelToSnake(str) {
  return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
}

/**
 * Recursively convert object keys from snake_case to camelCase
 * @param {any} obj - The object to convert
 * @returns {any} The converted object
 */
function convertKeysToCamelCase(obj) {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(convertKeysToCamelCase);
  }

  if (typeof obj !== 'object' || obj instanceof Date) {
    return obj;
  }

  const converted = {};
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const camelKey = snakeToCamel(key);
      converted[camelKey] = convertKeysToCamelCase(obj[key]);
    }
  }
  return converted;
}

/**
 * Recursively convert object keys from camelCase to snake_case
 * @param {any} obj - The object to convert
 * @returns {any} The converted object
 */
function convertKeysToSnakeCase(obj) {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(convertKeysToSnakeCase);
  }

  if (typeof obj !== 'object' || obj instanceof Date) {
    return obj;
  }

  const converted = {};
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const snakeKey = camelToSnake(key);
      converted[snakeKey] = convertKeysToSnakeCase(obj[key]);
    }
  }
  return converted;
}

module.exports = {
  snakeToCamel,
  camelToSnake,
  convertKeysToCamelCase,
  convertKeysToSnakeCase
};