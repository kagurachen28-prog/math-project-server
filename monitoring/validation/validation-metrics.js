/**
 * Validation Metrics
 * 
 * This module collects and exposes metrics about schema validation performance
 * and error patterns to help identify bottlenecks and improvement opportunities.
 */

const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const { performance } = require('perf_hooks');

// Create metrics directory if it doesn't exist
const METRICS_DIR = path.join(__dirname, '../../data/logs/metrics');
if (!fs.existsSync(METRICS_DIR)) {
  fs.mkdirSync(METRICS_DIR, { recursive: true });
}

// Create an event emitter for metrics events
const metricsEmitter = new EventEmitter();

// In-memory metrics storage
let metricsData = {
  totalValidations: 0,
  totalFailures: 0,
  totalSuccesses: 0,
  validationTimeTotal: 0, // in milliseconds
  validationTimeAvg: 0,
  validationTimeMax: 0,
  validationTimeMin: Number.MAX_SAFE_INTEGER,
  mostCommonErrors: {}, // Tracks error types by schema
  schemaStats: {}, // Stats by schema
  endpointStats: {}, // Stats by endpoint
  hourlyStats: initHourlyStats(), // Hourly validation stats
  startTime: Date.now()
};

// Initialize hourly stats array (24 hours)
function initHourlyStats() {
  const hourlyStats = [];
  for (let i = 0; i < 24; i++) {
    hourlyStats.push({
      hour: i,
      validations: 0,
      failures: 0,
      avgTime: 0
    });
  }
  return hourlyStats;
}

/**
 * Start timing a validation operation
 * @returns {number} - Start time marker
 */
function startValidationTimer() {
  return performance.now();
}

/**
 * End timing a validation operation and track the metrics
 * 
 * @param {Object} options - Metrics options
 * @param {number} options.startTime - The start time from startValidationTimer()
 * @param {string} options.schemaName - The name of the schema being validated
 * @param {string} options.endpoint - The API endpoint (if applicable)
 * @param {boolean} options.success - Whether validation succeeded
 * @param {Array} [options.errors] - Validation errors (if validation failed)
 */
function endValidationTimer({
  startTime,
  schemaName,
  endpoint = null,
  success,
  errors = []
}) {
  const endTime = performance.now();
  const duration = endTime - startTime;
  const currentHour = new Date().getHours();
  
  // Update general stats
  metricsData.totalValidations++;
  metricsData.validationTimeTotal += duration;
  metricsData.validationTimeAvg = metricsData.validationTimeTotal / metricsData.totalValidations;
  metricsData.validationTimeMax = Math.max(metricsData.validationTimeMax, duration);
  metricsData.validationTimeMin = Math.min(metricsData.validationTimeMin, duration);
  
  if (success) {
    metricsData.totalSuccesses++;
  } else {
    metricsData.totalFailures++;
    
    // Track error types
    if (errors && errors.length > 0) {
      errors.forEach(err => {
        const errorKey = `${schemaName}:${err.keyword}`;
        if (!metricsData.mostCommonErrors[errorKey]) {
          metricsData.mostCommonErrors[errorKey] = {
            schema: schemaName,
            keyword: err.keyword,
            count: 0,
            examples: []
          };
        }
        
        const errorData = metricsData.mostCommonErrors[errorKey];
        errorData.count++;
        
        // Keep a few examples of each error type (max 5)
        if (errorData.examples.length < 5) {
          errorData.examples.push({
            path: err.dataPath || '(root)',
            message: err.message,
            params: err.params
          });
        }
      });
    }
  }
  
  // Update schema stats
  if (!metricsData.schemaStats[schemaName]) {
    metricsData.schemaStats[schemaName] = {
      validations: 0,
      failures: 0,
      successes: 0,
      timeTotal: 0,
      timeAvg: 0
    };
  }
  
  const schemaStats = metricsData.schemaStats[schemaName];
  schemaStats.validations++;
  schemaStats.timeTotal += duration;
  schemaStats.timeAvg = schemaStats.timeTotal / schemaStats.validations;
  
  if (success) {
    schemaStats.successes++;
  } else {
    schemaStats.failures++;
  }
  
  // Update endpoint stats if applicable
  if (endpoint) {
    if (!metricsData.endpointStats[endpoint]) {
      metricsData.endpointStats[endpoint] = {
        validations: 0,
        failures: 0,
        successes: 0,
        timeTotal: 0,
        timeAvg: 0
      };
    }
    
    const endpointStats = metricsData.endpointStats[endpoint];
    endpointStats.validations++;
    endpointStats.timeTotal += duration;
    endpointStats.timeAvg = endpointStats.timeTotal / endpointStats.validations;
    
    if (success) {
      endpointStats.successes++;
    } else {
      endpointStats.failures++;
    }
  }
  
  // Update hourly stats
  const hourStats = metricsData.hourlyStats[currentHour];
  hourStats.validations++;
  if (!success) {
    hourStats.failures++;
  }
  
  // Update hourly avg time using a weighted average
  hourStats.avgTime = (hourStats.avgTime * (hourStats.validations - 1) + duration) / hourStats.validations;
  
  // Emit metric update event
  metricsEmitter.emit('metric', {
    type: success ? 'validation-success' : 'validation-failure',
    schemaName,
    endpoint,
    duration,
    timestamp: Date.now()
  });
  
  return duration;
}

/**
 * Get current validation metrics
 * @returns {Object} - Current metrics data
 */
function getMetrics() {
  // Calculate derived metrics
  const failureRate = metricsData.totalValidations > 0 
    ? (metricsData.totalFailures / metricsData.totalValidations) * 100 
    : 0;
  
  // Calculate top error types
  const topErrors = Object.values(metricsData.mostCommonErrors)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10); // Top 10 errors
  
  // Calculate most problematic schemas
  const schemaErrorRates = Object.entries(metricsData.schemaStats)
    .map(([schema, stats]) => ({
      schema,
      validations: stats.validations,
      failureRate: stats.validations > 0 ? (stats.failures / stats.validations) * 100 : 0,
      avgTime: stats.timeAvg
    }))
    .sort((a, b) => b.failureRate - a.failureRate);
  
  // Return a snapshot of current metrics
  return {
    summary: {
      totalValidations: metricsData.totalValidations,
      successRate: 100 - failureRate,
      failureRate,
      avgValidationTime: metricsData.validationTimeAvg,
      maxValidationTime: metricsData.validationTimeMax,
      minValidationTime: metricsData.validationTimeMin === Number.MAX_SAFE_INTEGER ? 0 : metricsData.validationTimeMin,
      uptime: Date.now() - metricsData.startTime
    },
    topErrors,
    schemaErrorRates,
    hourlyStats: metricsData.hourlyStats,
    rawData: metricsData
  };
}

/**
 * Reset all metrics data
 */
function resetMetrics() {
  metricsData = {
    totalValidations: 0,
    totalFailures: 0,
    totalSuccesses: 0,
    validationTimeTotal: 0,
    validationTimeAvg: 0,
    validationTimeMax: 0,
    validationTimeMin: Number.MAX_SAFE_INTEGER,
    mostCommonErrors: {},
    schemaStats: {},
    endpointStats: {},
    hourlyStats: initHourlyStats(),
    startTime: Date.now()
  };
  
  metricsEmitter.emit('metrics-reset');
}

/**
 * Export metrics to a JSON file
 * @returns {Promise<string>} - Path to the exported file
 */
async function exportMetrics() {
  const timestamp = new Date().toISOString().replace(/[:\.]/g, '-');
  const filePath = path.join(METRICS_DIR, `validation-metrics-${timestamp}.json`);
  
  const metrics = getMetrics();
  await fs.promises.writeFile(filePath, JSON.stringify(metrics, null, 2));
  
  return filePath;
}

// Auto-export metrics periodically (every hour by default)
const EXPORT_INTERVAL = process.env.METRICS_EXPORT_INTERVAL || 60 * 60 * 1000; // 1 hour in ms
let exportInterval;

/**
 * Start automatic metrics export
 * @param {number} interval - Export interval in milliseconds
 */
function startAutoExport(interval = EXPORT_INTERVAL) {
  stopAutoExport(); // Clear any existing interval
  
  exportInterval = setInterval(async () => {
    try {
      const filePath = await exportMetrics();
      console.log(`Metrics exported to ${filePath}`);
    } catch (err) {
      console.error('Error exporting metrics:', err);
    }
  }, interval);
}

/**
 * Stop automatic metrics export
 */
function stopAutoExport() {
  if (exportInterval) {
    clearInterval(exportInterval);
    exportInterval = null;
  }
}

// Subscribe to validation metrics events
function subscribe(callback) {
  metricsEmitter.on('metric', callback);
  return () => metricsEmitter.off('metric', callback);
}

// Start auto-export in production
if (process.env.NODE_ENV === 'production') {
  startAutoExport();
}

module.exports = {
  startValidationTimer,
  endValidationTimer,
  getMetrics,
  resetMetrics,
  exportMetrics,
  startAutoExport,
  stopAutoExport,
  subscribe
};