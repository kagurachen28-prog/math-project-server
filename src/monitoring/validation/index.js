/**
 * Validation Monitoring System
 * 
 * This module serves as the main entry point for the validation monitoring system,
 * providing unified access to logging, metrics, alerts, and performance analysis.
 */

const validationLogger = require('./validation-logger');
const validationMetrics = require('./validation-metrics');
const validationAlerts = require('./alerts/validation-alert-system');
const performanceAnalyzer = require('./performance/validation-performance-analyzer');

// Initialize monitoring system with defaults
let isInitialized = false;

/**
 * Initialize the validation monitoring system
 * @param {Object} options - Configuration options
 * @param {boolean} options.enableMetrics - Whether to enable metrics collection
 * @param {boolean} options.enableAlerts - Whether to enable alert system
 * @param {Object} options.alertConfig - Alert system configuration
 * @param {Object} options.metricsConfig - Metrics system configuration
 * @param {boolean} options.autoExportMetrics - Whether to automatically export metrics
 */
function initialize(options = {}) {
  const {
    enableMetrics = true,
    enableAlerts = process.env.NODE_ENV === 'production',
    alertConfig = {},
    metricsConfig = {},
    autoExportMetrics = process.env.NODE_ENV === 'production'
  } = options;
  
  if (enableMetrics) {
    // Start metrics collection
    if (autoExportMetrics) {
      const exportInterval = metricsConfig.exportInterval || 60 * 60 * 1000; // 1 hour
      validationMetrics.startAutoExport(exportInterval);
    }
  }
  
  if (enableAlerts) {
    // Configure and start alert system
    if (alertConfig.thresholds) {
      validationAlerts.updateAlertThresholds(alertConfig.thresholds);
    }
    
    if (alertConfig.notifications) {
      validationAlerts.updateNotificationConfig(alertConfig.notifications);
    }
    
    validationAlerts.startAlertMonitoring();
  }
  
  isInitialized = true;
  console.log('Validation monitoring system initialized');
}

/**
 * Shut down the validation monitoring system
 */
function shutdown() {
  // Stop alert monitoring
  validationAlerts.stopAlertMonitoring();
  
  // Stop metrics auto-export
  validationMetrics.stopAutoExport();
  
  // Export final metrics
  try {
    validationMetrics.exportMetrics();
  } catch (err) {
    console.error('Error exporting final metrics:', err);
  }
  
  isInitialized = false;
  console.log('Validation monitoring system shut down');
}

/**
 * Track a validation operation for monitoring
 * 
 * @param {Object} options - Tracking options
 * @param {string} options.schemaName - Name of the schema
 * @param {string} options.schemaVersion - Version of the schema
 * @param {string} options.endpoint - API endpoint where validation occurred
 * @param {string} options.operation - Operation type (create, update, etc.)
 * @param {Object} options.data - Data being validated
 * @param {boolean} options.success - Whether validation succeeded
 * @param {Array} options.errors - Validation errors (if any)
 * @param {string} options.requestId - Request ID for correlation
 * @param {string} options.userId - User ID associated with the request
 */
function trackValidation({
  schemaName,
  schemaVersion,
  endpoint,
  operation,
  data,
  success,
  errors = [],
  requestId,
  userId
}) {
  // Ensure monitoring is initialized
  if (!isInitialized) {
    initialize();
  }
  
  // Start timing for performance metrics
  const startTime = validationMetrics.startValidationTimer();
  
  // Log the appropriate outcome
  if (success) {
    validationLogger.logSuccessfulValidation({
      schemaName,
      schemaVersion,
      endpoint,
      operation,
      validationTimeMs: 0 // Will be updated after timing ends
    });
  } else {
    validationLogger.logValidationError({
      schemaName,
      schemaVersion,
      endpoint,
      operation,
      data,
      errors,
      requestId,
      userId
    });
  }
  
  // Record performance metrics
  const duration = validationMetrics.endValidationTimer({
    startTime,
    schemaName,
    endpoint,
    success,
    errors: success ? [] : errors
  });
  
  // If successful, update the validation time in the log
  if (success) {
    validationLogger.logSuccessfulValidation({
      schemaName,
      schemaVersion,
      endpoint,
      operation,
      validationTimeMs: duration
    });
  }
  
  return { success, duration };
}

/**
 * Generate a performance analysis report
 * @returns {Promise<Object>} - Performance analysis report
 */
async function generatePerformanceReport() {
  return performanceAnalyzer.generateOptimizationReport();
}

/**
 * Get current validation metrics
 * @returns {Object} - Current metrics
 */
function getValidationMetrics() {
  return validationMetrics.getMetrics();
}

/**
 * Generate recommendations for schema optimization
 * @param {string} schemaName - Name of the schema to analyze
 * @returns {Object} - Optimization recommendations
 */
function getSchemaOptimizationRecommendations(schemaName) {
  return performanceAnalyzer.getSchemaOptimizationDetails(schemaName);
}

module.exports = {
  initialize,
  shutdown,
  trackValidation,
  generatePerformanceReport,
  getValidationMetrics,
  getSchemaOptimizationRecommendations,
  
  // Export individual components for direct access
  logger: validationLogger,
  metrics: validationMetrics,
  alerts: validationAlerts,
  performance: performanceAnalyzer
};