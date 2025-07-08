/**
 * Schema Validation Error Tracker
 * 
 * This middleware tracks schema validation errors across the application.
 * It logs errors to a dedicated log file and a database table for analysis.
 */

const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

class ValidationErrorTracker {
  constructor(options = {}) {
    this.db = null;
    this.options = {
      dbPath: options.dbPath || path.join(__dirname, '../../../data/knowledge.db'),
      logDir: options.logDir || path.join(__dirname, '../../../data/logs/validation'),
      tableName: options.tableName || 'validation_errors',
      enableConsoleLogging: options.enableConsoleLogging || process.env.NODE_ENV !== 'production',
      sampleRate: options.sampleRate || 1.0, // Log 100% of errors by default
      detailedLogging: options.detailedLogging || process.env.NODE_ENV !== 'production',
      alertThreshold: options.alertThreshold || 10, // Alert after 10 errors of the same type in an hour
      ...options
    };

    // Ensure log directory exists
    if (!fs.existsSync(this.options.logDir)) {
      fs.mkdirSync(this.options.logDir, { recursive: true });
    }

    this.initializeDatabase();
  }

  /**
   * Initialize database connection and create errors table if needed
   */
  async initializeDatabase() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.options.dbPath, sqlite3.OPEN_READWRITE, err => {
        if (err) {
          console.error('Error opening validation tracking database:', err.message);
          return reject(err);
        }
        
        // Create validation errors table if it doesn't exist
        this.db.run(`CREATE TABLE IF NOT EXISTS ${this.options.tableName} (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          endpoint TEXT,
          method TEXT,
          schema_name TEXT,
          error_type TEXT,
          error_path TEXT,
          error_message TEXT,
          ip_address TEXT,
          user_agent TEXT,
          request_body TEXT,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, err => {
          if (err) {
            console.error(`Error creating ${this.options.tableName} table:`, err.message);
            return reject(err);
          }
          
          // Create index on schema_name and error_type for faster querying
          this.db.run(`CREATE INDEX IF NOT EXISTS idx_validation_errors_schema_type 
            ON ${this.options.tableName} (schema_name, error_type)`, err => {
            if (err) {
              console.error('Error creating index:', err.message);
              return reject(err);
            }
            resolve();
          });
        });
      });
    });
  }

  /**
   * Log a validation error
   * @param {Object} error - Error details
   */
  async logError(error) {
    // Apply sampling if configured
    if (Math.random() > this.options.sampleRate) {
      return;
    }

    const {
      endpoint,
      method,
      schemaName,
      errorType,
      errorPath,
      errorMessage,
      ipAddress,
      userAgent,
      requestBody
    } = error;

    try {
      // Log to file
      this.logToFile(error);
      
      // Log to database
      await this.logToDatabase(
        endpoint, 
        method, 
        schemaName, 
        errorType, 
        errorPath, 
        errorMessage, 
        ipAddress, 
        userAgent, 
        this.options.detailedLogging ? JSON.stringify(requestBody) : null
      );
      
      // Check if this error requires an alert
      await this.checkAlertThreshold(schemaName, errorType);

      // Log to console in development
      if (this.options.enableConsoleLogging) {
        console.error(`[ValidationError] ${schemaName}: ${errorType} at ${errorPath} - ${errorMessage}`);
      }
    } catch (err) {
      console.error('Error logging validation error:', err);
    }
  }

  /**
   * Log error to file
   * @param {Object} error - Error details
   */
  logToFile(error) {
    const timestamp = new Date().toISOString();
    const logFile = path.join(this.options.logDir, `validation_errors_${new Date().toISOString().split('T')[0]}.log`);
    
    const logEntry = {
      timestamp,
      ...error,
      requestBody: this.options.detailedLogging ? error.requestBody : undefined
    };
    
    fs.appendFileSync(logFile, JSON.stringify(logEntry) + '\n');
  }

  /**
   * Log error to database
   */
  async logToDatabase(endpoint, method, schemaName, errorType, errorPath, errorMessage, ipAddress, userAgent, requestBody) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO ${this.options.tableName} 
        (endpoint, method, schema_name, error_type, error_path, error_message, ip_address, user_agent, request_body) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [endpoint, method, schemaName, errorType, errorPath, errorMessage, ipAddress, userAgent, requestBody],
        function(err) {
          if (err) {
            console.error('Error logging validation error to database:', err.message);
            reject(err);
          } else {
            resolve(this.lastID);
          }
        }
      );
    });
  }

  /**
   * Check if error frequency exceeds alert threshold
   */
  async checkAlertThreshold(schemaName, errorType) {
    // Get the count of this error type in the last hour
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT COUNT(*) as count FROM ${this.options.tableName} 
        WHERE schema_name = ? AND error_type = ? AND timestamp > datetime('now', '-1 hour')`,
        [schemaName, errorType],
        (err, result) => {
          if (err) {
            console.error('Error checking alert threshold:', err.message);
            reject(err);
            return;
          }
          
          if (result && result.count >= this.options.alertThreshold) {
            this.triggerAlert(schemaName, errorType, result.count);
          }
          
          resolve(result);
        }
      );
    });
  }

  /**
   * Trigger an alert for high error frequency
   */
  triggerAlert(schemaName, errorType, count) {
    // Log the alert
    const alertMessage = `ALERT: High validation error frequency - ${schemaName} ${errorType} (${count} in the last hour)`;
    console.error(alertMessage);
    
    // In a production environment, this would integrate with your alerting system
    // e.g., send email, Slack notification, etc.
    const alertLog = path.join(this.options.logDir, 'validation_alerts.log');
    fs.appendFileSync(alertLog, `${new Date().toISOString()} - ${alertMessage}\n`);
  }

  /**
   * Get validation error middleware
   * This middleware captures validation errors and logs them
   */
  getErrorMiddleware() {
    return (err, req, res, next) => {
      // Only handle schema validation errors
      if (err && (err.code === 'SCHEMA_VALIDATION_ERROR' || err.validationErrors)) {
        // Extract validation errors
        const errors = err.errors || err.validationErrors || [];
        
        if (errors.length > 0) {
          // Log each validation error
          errors.forEach(error => {
            this.logError({
              endpoint: req.originalUrl,
              method: req.method,
              schemaName: err.schemaName || 'unknown',
              errorType: error.keyword || error.type || 'validation_error',
              errorPath: error.dataPath || error.path || '',
              errorMessage: error.message || 'Invalid data',
              ipAddress: req.ip,
              userAgent: req.get('user-agent'),
              requestBody: this.options.detailedLogging ? req.body : undefined
            });
          });
        } else {
          // Log generic validation error
          this.logError({
            endpoint: req.originalUrl,
            method: req.method,
            schemaName: err.schemaName || 'unknown',
            errorType: 'validation_error',
            errorPath: '',
            errorMessage: err.message || 'Schema validation failed',
            ipAddress: req.ip,
            userAgent: req.get('user-agent'),
            requestBody: this.options.detailedLogging ? req.body : undefined
          });
        }
      }
      
      // Continue to the next error handler
      next(err);
    };
  }

  /**
   * Close database connection
   */
  close() {
    if (this.db) {
      this.db.close();
    }
  }
}

// Create singleton instance
let instance = null;

module.exports = {
  /**
   * Initialize the validation error tracker
   * @param {Object} options - Configuration options
   */
  initialize: (options = {}) => {
    if (!instance) {
      instance = new ValidationErrorTracker(options);
    }
    return instance;
  },
  
  /**
   * Get the validation error middleware
   */
  getMiddleware: () => {
    if (!instance) {
      instance = new ValidationErrorTracker();
    }
    return instance.getErrorMiddleware();
  },
  
  /**
   * Log a validation error manually
   * @param {Object} error - Error details
   */
  logError: (error) => {
    if (!instance) {
      instance = new ValidationErrorTracker();
    }
    return instance.logError(error);
  },
  
  /**
   * Close the database connection
   */
  close: () => {
    if (instance) {
      instance.close();
      instance = null;
    }
  }
};