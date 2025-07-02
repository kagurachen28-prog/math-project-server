/**
 * Validation Monitoring System Setup
 * 
 * This module initializes and configures the validation monitoring system.
 * It sets up middleware, database tables, and scheduled jobs.
 */

const fs = require('fs');
const path = require('path');
const cron = require('node-cron');
const { exec } = require('child_process');

// Import validation monitoring components
const errorTracker = require('./validationErrorTracker');
const performanceMonitor = require('./validationPerformanceMonitor');
const { runScheduledAnalysis } = require('./scheduledAnalysis');

/**
 * Setup the validation monitoring system
 * @param {Object} app - Express application instance
 * @param {Object} options - Configuration options
 */
function setupValidationMonitoring(app, options = {}) {
  // Skip validation monitoring setup during tests
  if (process.env.NODE_ENV === 'test') {
    console.log('Skipping validation monitoring setup in test environment');
    return;
  }

  // Default configuration
  const config = {
    enabled: process.env.ENABLE_VALIDATION_MONITORING !== 'false',
    errorTracking: {
      enabled: true,
      sampleRate: process.env.NODE_ENV === 'production' ? 0.2 : 1.0, // Sample 20% in production
      detailedLogging: process.env.NODE_ENV !== 'production'
    },
    performanceMonitoring: {
      enabled: true,
      sampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 0.5, // Sample 10% in production
      slowThreshold: 50 // ms
    },
    scheduledAnalysis: {
      enabled: true,
      dailyReport: true,
      dailyTime: '0 1 * * *', // 1:00 AM daily
      weeklyReport: true,
      weeklyTime: '0 2 * * 1' // 2:00 AM on Mondays
    },
    ...options
  };

  // If monitoring is disabled, return early
  if (!config.enabled) {
    console.log('Validation monitoring system is disabled');
    return {
      errorTracker,
      performanceMonitor,
      runAnalysis: runScheduledAnalysis
    };
  }

  console.log('Initializing validation monitoring system...');

  // Ensure log directories exist
  const logDirs = [
    path.join(__dirname, '../../../data/logs/validation'),
    path.join(__dirname, '../../../data/logs/validation/reports')
  ];

  for (const dir of logDirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  // Initialize error tracker
  if (config.errorTracking.enabled) {
    errorTracker.initialize({
      sampleRate: config.errorTracking.sampleRate,
      detailedLogging: config.errorTracking.detailedLogging
    });
    
    // Add error tracking middleware
    app.use(errorTracker.getMiddleware());
    console.log('Validation error tracking enabled');
  }

  // Initialize performance monitor
  if (config.performanceMonitoring.enabled) {
    performanceMonitor.initialize({
      sampleRate: config.performanceMonitoring.sampleRate,
      slowThreshold: config.performanceMonitoring.slowThreshold
    });
    
    // Add performance monitoring middleware
    app.use(performanceMonitor.getMiddleware());
    console.log('Validation performance monitoring enabled');
  }

  // Setup scheduled analysis jobs
  if (config.scheduledAnalysis.enabled) {
    // Run an initial analysis
    setTimeout(() => {
      console.log('Running initial validation analysis...');
      runScheduledAnalysis().catch(err => {
        console.error('Error running initial validation analysis:', err);
      });
    }, 10000); // Delay initial run by 10 seconds to allow server to start
    
    // Setup daily scheduled analysis
    if (config.scheduledAnalysis.dailyReport) {
      cron.schedule(config.scheduledAnalysis.dailyTime, () => {
        console.log('Running scheduled daily validation analysis');
        runScheduledAnalysis().catch(err => {
          console.error('Error running scheduled validation analysis:', err);
        });
      });
      console.log(`Daily validation analysis scheduled at: ${config.scheduledAnalysis.dailyTime}`);
    }
    
    // Setup weekly scheduled analysis
    if (config.scheduledAnalysis.weeklyReport) {
      cron.schedule(config.scheduledAnalysis.weeklyTime, () => {
        console.log('Running scheduled weekly validation analysis');
        runScheduledAnalysis().catch(err => {
          console.error('Error running scheduled validation analysis:', err);
        });
      });
      console.log(`Weekly validation analysis scheduled at: ${config.scheduledAnalysis.weeklyTime}`);
    }
  }

  // Setup cron job for cleanup (if not running in cron already)
  setupCleanupCron();

  console.log('Validation monitoring system initialized successfully');

  // Return the monitoring components for direct usage
  return {
    errorTracker,
    performanceMonitor,
    runAnalysis: runScheduledAnalysis
  };
}

/**
 * Setup cron job to clean up old reports and logs
 */
function setupCleanupCron() {
  const cronFilePath = path.join(__dirname, '../../../data/cron/validation_cleanup_cron');
  const cronDir = path.dirname(cronFilePath);
  
  // Create cron directory if it doesn't exist
  if (!fs.existsSync(cronDir)) {
    fs.mkdirSync(cronDir, { recursive: true });
  }
  
  // Create cron job file
  const cronContent = `#!/bin/bash
# Cleanup validation logs - runs weekly on Sunday at 3 AM
0 3 * * 0 node ${path.join(__dirname, 'scheduledAnalysis.js')} --cleanup-only >> ${path.join(__dirname, '../../../data/logs/validation/cleanup.log')} 2>&1
`;

  fs.writeFileSync(cronFilePath, cronContent);
  fs.chmodSync(cronFilePath, '755'); // Make executable
  
  // Try to install cron job (will only work on Linux/Mac)
  if (process.platform !== 'win32') {
    try {
      exec(`crontab -l | grep -v "${cronFilePath}" | { cat; cat ${cronFilePath}; } | crontab -`, 
        (error, stdout, stderr) => {
          if (error) {
            console.log('Note: Automatic cron job installation was skipped. Manual setup may be required.');
          } else {
            console.log('Validation cleanup cron job installed successfully');
          }
        }
      );
    } catch (err) {
      console.log('Note: Automatic cron job installation was skipped. Manual setup may be required.');
    }
  }
}

module.exports = setupValidationMonitoring;