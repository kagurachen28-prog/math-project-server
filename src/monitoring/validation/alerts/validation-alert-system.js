/**
 * Validation Alert System
 * 
 * This module monitors for patterns in validation errors and triggers
 * alerts when thresholds are exceeded, helping to identify recurring
 * validation issues that may need attention.
 */

const EventEmitter = require('events');
const nodemailer = require('nodemailer');
const { subscribe } = require('../validation-metrics');

// Create alert emitter
const alertEmitter = new EventEmitter();

// Default alert thresholds
const defaultThresholds = {
  // Alert when error rate exceeds 5% over 100 validations 
  errorRate: {
    rate: 5, // percentage
    minSamples: 100,
    timeWindow: 60 * 60 * 1000, // 1 hour in ms
  },
  
  // Alert when the same schema+field fails validation 10+ times
  repeatedFieldErrors: {
    count: 10,
    timeWindow: 30 * 60 * 1000, // 30 minutes in ms
  },
  
  // Alert on slow validations (> 500ms)
  slowValidation: {
    duration: 500, // ms
    count: 5,
    timeWindow: 15 * 60 * 1000, // 15 minutes in ms
  },
  
  // Alert when specific endpoint has high failure rate (> 10% over 50 requests)
  endpointFailures: {
    rate: 10, // percentage
    minSamples: 50,
    timeWindow: 30 * 60 * 1000, // 30 minutes in ms
  }
};

// Alert data storage
let alertState = {
  // Recent validations for error rate calculation
  recentValidations: [],
  
  // Field error tracking
  fieldErrors: {},
  
  // Slow validation tracking
  slowValidations: {},
  
  // Endpoint failure tracking
  endpointFailures: {},
  
  // Track already sent alerts to prevent duplicates
  sentAlerts: {},
  
  // Alert configuration
  thresholds: { ...defaultThresholds },
  
  // Notification configuration
  notificationConfig: {
    enabled: process.env.VALIDATION_ALERTS_ENABLED === 'true',
    channels: {
      email: {
        enabled: process.env.EMAIL_ALERTS_ENABLED === 'true',
        recipients: (process.env.ALERT_EMAIL_RECIPIENTS || '').split(','),
        from: process.env.ALERT_EMAIL_FROM || 'alerts@mathproject.example.com'
      },
      slack: {
        enabled: process.env.SLACK_ALERTS_ENABLED === 'true',
        webhook: process.env.SLACK_WEBHOOK_URL
      }
    }
  }
};

/**
 * Start the alert monitoring system
 */
function startAlertMonitoring() {
  // Clean up any existing subscription
  stopAlertMonitoring();
  
  // Subscribe to validation metrics events
  const unsubscribe = subscribe(handleMetricEvent);
  
  // Start cleanup interval (every 15 minutes by default)
  const cleanupInterval = setInterval(cleanupOldData, 15 * 60 * 1000);
  
  // Store cleanup functions
  alertState.cleanup = () => {
    unsubscribe();
    clearInterval(cleanupInterval);
  };
  
  console.log('Validation alert monitoring started');
}

/**
 * Stop the alert monitoring system
 */
function stopAlertMonitoring() {
  if (alertState.cleanup) {
    alertState.cleanup();
    alertState.cleanup = null;
  }
}

/**
 * Handle a validation metric event
 * @param {Object} event - Validation metric event
 */
function handleMetricEvent(event) {
  const { type, schemaName, endpoint, duration, timestamp } = event;
  
  // Add to recent validations list
  alertState.recentValidations.push({
    type,
    schemaName,
    endpoint,
    duration,
    timestamp
  });
  
  // Process based on event type
  if (type === 'validation-failure') {
    handleValidationFailure(event);
  }
  
  // Check for slow validations regardless of success/failure
  checkSlowValidation(event);
  
  // Run alert checks
  checkErrorRateAlert();
  checkEndpointFailureAlert();
}

/**
 * Handle validation failure event
 * @param {Object} event - Validation failure event
 */
function handleValidationFailure(event) {
  const { schemaName, endpoint, errors = [] } = event;
  
  // Track field errors
  errors.forEach(err => {
    const path = err.dataPath || '(root)';
    const fieldKey = `${schemaName}:${path}:${err.keyword}`;
    
    if (!alertState.fieldErrors[fieldKey]) {
      alertState.fieldErrors[fieldKey] = {
        schema: schemaName,
        path,
        keyword: err.keyword,
        occurrences: [],
        lastAlerted: 0
      };
    }
    
    alertState.fieldErrors[fieldKey].occurrences.push({
      timestamp: Date.now(),
      message: err.message,
      endpoint
    });
    
    // Check for repeated field errors
    checkRepeatedFieldErrors(fieldKey);
  });
  
  // Track endpoint failures
  if (endpoint) {
    if (!alertState.endpointFailures[endpoint]) {
      alertState.endpointFailures[endpoint] = {
        validations: [],
        failures: [],
        lastAlerted: 0
      };
    }
    
    alertState.endpointFailures[endpoint].failures.push({
      timestamp: Date.now(),
      schema: schemaName
    });
  }
}

/**
 * Check for slow validations
 * @param {Object} event - Validation event
 */
function checkSlowValidation(event) {
  const { schemaName, duration, timestamp } = event;
  const threshold = alertState.thresholds.slowValidation.duration;
  
  if (duration > threshold) {
    if (!alertState.slowValidations[schemaName]) {
      alertState.slowValidations[schemaName] = {
        occurrences: [],
        lastAlerted: 0
      };
    }
    
    alertState.slowValidations[schemaName].occurrences.push({
      timestamp,
      duration
    });
    
    const occurrences = alertState.slowValidations[schemaName].occurrences;
    const timeWindow = alertState.thresholds.slowValidation.timeWindow;
    const minCount = alertState.thresholds.slowValidation.count;
    const lastAlerted = alertState.slowValidations[schemaName].lastAlerted;
    
    // Get recent occurrences within time window
    const recentOccurrences = occurrences.filter(o => 
      o.timestamp > Date.now() - timeWindow
    );
    
    // Check if we should alert
    if (recentOccurrences.length >= minCount && 
        lastAlerted < Date.now() - timeWindow) {
      const avgDuration = recentOccurrences.reduce((sum, o) => sum + o.duration, 0) / 
                         recentOccurrences.length;
      
      alertState.slowValidations[schemaName].lastAlerted = Date.now();
      
      triggerAlert({
        type: 'slow-validation',
        level: 'warning',
        message: `Slow validation performance detected for schema ${schemaName}`,
        details: {
          schema: schemaName,
          occurrences: recentOccurrences.length,
          avgDuration,
          maxDuration: Math.max(...recentOccurrences.map(o => o.duration)),
          timeWindowMinutes: timeWindow / 60000
        }
      });
    }
  }
}

/**
 * Check for repeated field errors
 * @param {string} fieldKey - The field key to check
 */
function checkRepeatedFieldErrors(fieldKey) {
  const fieldError = alertState.fieldErrors[fieldKey];
  const timeWindow = alertState.thresholds.repeatedFieldErrors.timeWindow;
  const minCount = alertState.thresholds.repeatedFieldErrors.count;
  
  // Get recent occurrences within time window
  const recentOccurrences = fieldError.occurrences.filter(o => 
    o.timestamp > Date.now() - timeWindow
  );
  
  // Check if we should alert
  if (recentOccurrences.length >= minCount && 
      fieldError.lastAlerted < Date.now() - timeWindow) {
    
    fieldError.lastAlerted = Date.now();
    
    // Get the endpoints affected
    const endpoints = [...new Set(recentOccurrences.map(o => o.endpoint))].filter(Boolean);
    
    triggerAlert({
      type: 'repeated-field-error',
      level: 'warning',
      message: `Repeated validation failures for field ${fieldError.path} in schema ${fieldError.schema}`,
      details: {
        schema: fieldError.schema,
        field: fieldError.path,
        validationType: fieldError.keyword,
        occurrences: recentOccurrences.length,
        timeWindowMinutes: timeWindow / 60000,
        affectedEndpoints: endpoints
      }
    });
  }
}

/**
 * Check overall error rate for alert conditions
 */
function checkErrorRateAlert() {
  const timeWindow = alertState.thresholds.errorRate.timeWindow;
  const minSamples = alertState.thresholds.errorRate.minSamples;
  const thresholdRate = alertState.thresholds.errorRate.rate;
  
  // Get recent validations within time window
  const recentValidations = alertState.recentValidations.filter(v => 
    v.timestamp > Date.now() - timeWindow
  );
  
  // Check if we have enough samples
  if (recentValidations.length >= minSamples) {
    const failures = recentValidations.filter(v => v.type === 'validation-failure');
    const failureRate = (failures.length / recentValidations.length) * 100;
    
    // Alert if error rate exceeds threshold
    if (failureRate >= thresholdRate) {
      // Check if we've already alerted recently
      const alertKey = `error-rate-${Math.floor(Date.now() / timeWindow)}`;
      
      if (!alertState.sentAlerts[alertKey]) {
        alertState.sentAlerts[alertKey] = Date.now();
        
        // Group failures by schema
        const schemaFailures = failures.reduce((acc, f) => {
          acc[f.schemaName] = (acc[f.schemaName] || 0) + 1;
          return acc;
        }, {});
        
        triggerAlert({
          type: 'high-error-rate',
          level: 'error',
          message: `High validation error rate detected: ${failureRate.toFixed(1)}%`,
          details: {
            errorRate: failureRate,
            totalValidations: recentValidations.length,
            totalFailures: failures.length,
            timeWindowMinutes: timeWindow / 60000,
            schemaBreakdown: Object.entries(schemaFailures).map(([schema, count]) => ({
              schema,
              count,
              percentage: (count / failures.length * 100).toFixed(1)
            }))
          }
        });
      }
    }
  }
}

/**
 * Check endpoint failure rates for alert conditions
 */
function checkEndpointFailureAlert() {
  const timeWindow = alertState.thresholds.endpointFailures.timeWindow;
  const minSamples = alertState.thresholds.endpointFailures.minSamples;
  const thresholdRate = alertState.thresholds.endpointFailures.rate;
  
  // Check each endpoint
  Object.entries(alertState.endpointFailures).forEach(([endpoint, data]) => {
    // Get recent data within time window
    const recentValidations = alertState.recentValidations.filter(v => 
      v.timestamp > Date.now() - timeWindow && v.endpoint === endpoint
    );
    
    // Check if we have enough samples
    if (recentValidations.length >= minSamples) {
      const failures = recentValidations.filter(v => v.type === 'validation-failure');
      const failureRate = (failures.length / recentValidations.length) * 100;
      
      // Alert if error rate exceeds threshold
      if (failureRate >= thresholdRate && 
          data.lastAlerted < Date.now() - timeWindow) {
        
        data.lastAlerted = Date.now();
        
        // Group failures by schema
        const schemaFailures = failures.reduce((acc, f) => {
          acc[f.schemaName] = (acc[f.schemaName] || 0) + 1;
          return acc;
        }, {});
        
        triggerAlert({
          type: 'endpoint-high-error-rate',
          level: 'error',
          message: `High validation error rate detected for endpoint ${endpoint}: ${failureRate.toFixed(1)}%`,
          details: {
            endpoint,
            errorRate: failureRate,
            totalValidations: recentValidations.length,
            totalFailures: failures.length,
            timeWindowMinutes: timeWindow / 60000,
            schemaBreakdown: Object.entries(schemaFailures).map(([schema, count]) => ({
              schema,
              count,
              percentage: (count / failures.length * 100).toFixed(1)
            }))
          }
        });
      }
    }
  });
}

/**
 * Trigger an alert
 * @param {Object} alert - Alert information
 */
function triggerAlert(alert) {
  const timestamp = new Date().toISOString();
  const alertWithTimestamp = { ...alert, timestamp };
  
  // Emit alert event
  alertEmitter.emit('alert', alertWithTimestamp);
  
  // Log the alert
  console.log(`[VALIDATION ALERT] ${alert.level.toUpperCase()} - ${alert.message}`);
  
  // Send notifications if enabled
  if (alertState.notificationConfig.enabled) {
    sendAlertNotifications(alertWithTimestamp);
  }
}

/**
 * Send alert notifications to configured channels
 * @param {Object} alert - Alert data
 */
async function sendAlertNotifications(alert) {
  const { email, slack } = alertState.notificationConfig.channels;
  
  // Send email notification
  if (email.enabled && email.recipients.length > 0) {
    try {
      await sendEmailAlert(alert, email);
    } catch (err) {
      console.error('Failed to send email alert:', err);
    }
  }
  
  // Send Slack notification
  if (slack.enabled && slack.webhook) {
    try {
      await sendSlackAlert(alert, slack);
    } catch (err) {
      console.error('Failed to send Slack alert:', err);
    }
  }
}

/**
 * Send email alert
 * @param {Object} alert - Alert data
 * @param {Object} config - Email configuration
 */
async function sendEmailAlert(alert, config) {
  // Simple direct SMTP transport for development
  const transport = nodemailer.createTransport({
    sendmail: true,
    newline: 'unix',
    path: '/usr/sbin/sendmail'
  });
  
  // Format the alert details
  const details = Object.entries(alert.details || {})
    .map(([key, value]) => {
      if (typeof value === 'object') {
        return `${key}: ${JSON.stringify(value, null, 2)}`;
      }
      return `${key}: ${value}`;
    })
    .join('\n');
  
  // Send the email
  await transport.sendMail({
    from: config.from,
    to: config.recipients.join(','),
    subject: `[VALIDATION ALERT] ${alert.level.toUpperCase()} - ${alert.message}`,
    text: `
Validation Alert: ${alert.message}
Type: ${alert.type}
Level: ${alert.level}
Time: ${alert.timestamp}

Details:
${details}

---
This is an automated alert from the Math Project validation monitoring system.
    `
  });
}

/**
 * Send Slack alert
 * @param {Object} alert - Alert data
 * @param {Object} config - Slack configuration
 */
async function sendSlackAlert(alert, config) {
  // Colors for different alert levels
  const colors = {
    info: '#36a64f',
    warning: '#ffcc00',
    error: '#ff0000'
  };
  
  // Create the Slack message
  const message = {
    attachments: [
      {
        color: colors[alert.level] || colors.info,
        title: `Validation Alert: ${alert.message}`,
        text: `Type: ${alert.type}\nLevel: ${alert.level}\nTime: ${alert.timestamp}`,
        fields: Object.entries(alert.details || {}).map(([key, value]) => ({
          title: key,
          value: typeof value === 'object' ? JSON.stringify(value) : String(value),
          short: false
        })),
        footer: 'Math Project Validation Monitoring'
      }
    ]
  };
  
  // Send the message to Slack
  const response = await fetch(config.webhook, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(message)
  });
  
  if (!response.ok) {
    throw new Error(`Slack API error: ${response.statusText}`);
  }
}

/**
 * Clean up old data to prevent memory leaks
 */
function cleanupOldData() {
  const now = Date.now();
  const maxWindow = Math.max(
    alertState.thresholds.errorRate.timeWindow,
    alertState.thresholds.repeatedFieldErrors.timeWindow,
    alertState.thresholds.slowValidation.timeWindow,
    alertState.thresholds.endpointFailures.timeWindow
  );
  
  // Additional buffer time to keep data (1 hour)
  const bufferTime = 60 * 60 * 1000;
  const cutoff = now - maxWindow - bufferTime;
  
  // Clean up recent validations
  alertState.recentValidations = alertState.recentValidations.filter(
    v => v.timestamp > cutoff
  );
  
  // Clean up field errors
  Object.keys(alertState.fieldErrors).forEach(key => {
    alertState.fieldErrors[key].occurrences = 
      alertState.fieldErrors[key].occurrences.filter(o => o.timestamp > cutoff);
      
    // Remove entry if no occurrences left
    if (alertState.fieldErrors[key].occurrences.length === 0) {
      delete alertState.fieldErrors[key];
    }
  });
  
  // Clean up slow validations
  Object.keys(alertState.slowValidations).forEach(key => {
    alertState.slowValidations[key].occurrences = 
      alertState.slowValidations[key].occurrences.filter(o => o.timestamp > cutoff);
      
    // Remove entry if no occurrences left
    if (alertState.slowValidations[key].occurrences.length === 0) {
      delete alertState.slowValidations[key];
    }
  });
  
  // Clean up endpoint failures
  Object.keys(alertState.endpointFailures).forEach(key => {
    const endpoint = alertState.endpointFailures[key];
    
    endpoint.validations = endpoint.validations.filter(v => v.timestamp > cutoff);
    endpoint.failures = endpoint.failures.filter(f => f.timestamp > cutoff);
    
    // Remove entry if no data left
    if (endpoint.validations.length === 0 && endpoint.failures.length === 0) {
      delete alertState.endpointFailures[key];
    }
  });
  
  // Clean up sent alerts (keep for 24 hours)
  const alertCutoff = now - 24 * 60 * 60 * 1000;
  Object.keys(alertState.sentAlerts).forEach(key => {
    if (alertState.sentAlerts[key] < alertCutoff) {
      delete alertState.sentAlerts[key];
    }
  });
}

/**
 * Update alert thresholds
 * @param {Object} newThresholds - New threshold values
 */
function updateAlertThresholds(newThresholds) {
  alertState.thresholds = {
    ...alertState.thresholds,
    ...newThresholds
  };
}

/**
 * Update notification configuration
 * @param {Object} config - New notification configuration
 */
function updateNotificationConfig(config) {
  alertState.notificationConfig = {
    ...alertState.notificationConfig,
    ...config
  };
}

/**
 * Subscribe to alert events
 * @param {Function} callback - Event handler
 * @returns {Function} - Unsubscribe function
 */
function subscribeToAlerts(callback) {
  alertEmitter.on('alert', callback);
  return () => alertEmitter.off('alert', callback);
}

/**
 * Get current alert configuration
 * @returns {Object} - Current alert configuration
 */
function getAlertConfig() {
  return {
    thresholds: { ...alertState.thresholds },
    notificationConfig: { ...alertState.notificationConfig }
  };
}

// Start alert monitoring in production by default
if (process.env.NODE_ENV === 'production') {
  startAlertMonitoring();
}

module.exports = {
  startAlertMonitoring,
  stopAlertMonitoring,
  updateAlertThresholds,
  updateNotificationConfig,
  subscribeToAlerts,
  getAlertConfig,
  triggerAlert // Exposed for manual alerts
};