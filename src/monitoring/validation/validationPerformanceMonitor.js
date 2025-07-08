/**
 * Validation Performance Monitor
 * 
 * This module monitors the performance of schema validation operations
 * across the application, helping identify performance bottlenecks.
 */

const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const os = require('os');

class ValidationPerformanceMonitor {
  constructor(options = {}) {
    this.db = null;
    this.startTimes = new Map();
    this.options = {
      dbPath: options.dbPath || path.join(__dirname, '../../../data/knowledge.db'),
      logDir: options.logDir || path.join(__dirname, '../../../data/logs/validation'),
      tableName: options.tableName || 'validation_performance',
      sampleRate: options.sampleRate || 0.1, // Sample 10% of validation operations by default
      slowThreshold: options.slowThreshold || 50, // 50ms is considered slow
      ...options
    };

    // Ensure log directory exists
    if (!fs.existsSync(this.options.logDir)) {
      fs.mkdirSync(this.options.logDir, { recursive: true });
    }

    this.initializeDatabase();
  }

  /**
   * Initialize database connection and create performance table
   */
  async initializeDatabase() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.options.dbPath, sqlite3.OPEN_READWRITE, err => {
        if (err) {
          console.error('Error opening validation performance database:', err.message);
          return reject(err);
        }
        
        // Create validation performance table if it doesn't exist
        this.db.run(`CREATE TABLE IF NOT EXISTS ${this.options.tableName} (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          schema_name TEXT NOT NULL,
          operation TEXT NOT NULL,
          duration_ms INTEGER NOT NULL,
          endpoint TEXT,
          method TEXT,
          data_size INTEGER,
          success BOOLEAN,
          system_load TEXT,
          memory_usage_mb INTEGER,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, err => {
          if (err) {
            console.error(`Error creating ${this.options.tableName} table:`, err.message);
            return reject(err);
          }
          
          // Create index for faster querying
          this.db.run(`CREATE INDEX IF NOT EXISTS idx_validation_perf_schema_op 
            ON ${this.options.tableName} (schema_name, operation)`, err => {
            if (err) {
              console.error('Error creating performance index:', err.message);
              return reject(err);
            }
            resolve();
          });
        });
      });
    });
  }

  /**
   * Start timing a validation operation
   * @param {string} schemaName - Name of the schema being validated
   * @param {string} operation - Type of operation (validate, compile, etc.)
   * @returns {string} - Unique identifier for this timing operation
   */
  startTiming(schemaName, operation) {
    const id = `${schemaName}:${operation}:${Date.now()}:${Math.random().toString(36).substr(2, 9)}`;
    this.startTimes.set(id, {
      startTime: process.hrtime(),
      schemaName,
      operation
    });
    return id;
  }

  /**
   * End timing a validation operation and record metrics
   * @param {string} id - Timing identifier returned from startTiming
   * @param {Object} details - Additional details about the operation
   */
  async endTiming(id, details = {}) {
    if (!this.startTimes.has(id)) {
      return;
    }

    // Apply sampling if configured
    if (Math.random() > this.options.sampleRate) {
      this.startTimes.delete(id);
      return;
    }

    const timing = this.startTimes.get(id);
    const hrDuration = process.hrtime(timing.startTime);
    const durationMs = Math.round(hrDuration[0] * 1000 + hrDuration[1] / 1000000);
    
    this.startTimes.delete(id);

    // Combine timing info with details
    const record = {
      schemaName: timing.schemaName,
      operation: timing.operation,
      durationMs,
      endpoint: details.endpoint,
      method: details.method,
      dataSize: details.dataSize || 0,
      success: details.success !== undefined ? details.success : true,
      systemLoad: JSON.stringify(os.loadavg()),
      memoryUsageMb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024)
    };

    try {
      // Log to database
      await this.logToDatabase(record);
      
      // Log slow operations
      if (durationMs > this.options.slowThreshold) {
        this.logSlowOperation(record);
      }
    } catch (err) {
      console.error('Error recording validation performance:', err);
    }
  }

  /**
   * Log performance data to database
   * @param {Object} record - Performance record
   */
  async logToDatabase(record) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO ${this.options.tableName} 
        (schema_name, operation, duration_ms, endpoint, method, data_size, success, system_load, memory_usage_mb) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.schemaName,
          record.operation,
          record.durationMs,
          record.endpoint,
          record.method,
          record.dataSize,
          record.success ? 1 : 0,
          record.systemLoad,
          record.memoryUsageMb
        ],
        function(err) {
          if (err) {
            console.error('Error logging validation performance to database:', err.message);
            reject(err);
          } else {
            resolve(this.lastID);
          }
        }
      );
    });
  }

  /**
   * Log slow validation operations
   * @param {Object} record - Performance record
   */
  logSlowOperation(record) {
    const logFile = path.join(this.options.logDir, `slow_validations_${new Date().toISOString().split('T')[0]}.log`);
    const logEntry = {
      timestamp: new Date().toISOString(),
      ...record
    };
    
    fs.appendFileSync(logFile, JSON.stringify(logEntry) + '\n');
    
    // Also log to console in development
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`[SlowValidation] ${record.schemaName} ${record.operation}: ${record.durationMs}ms`);
    }
  }

  /**
   * Generate a validation performance middleware
   * This middleware times schema validation operations
   */
  getMiddleware() {
    return (req, res, next) => {
      // Store original validation function
      if (req.validate && typeof req.validate === 'function' && !req._monitoredValidation) {
        const originalValidate = req.validate;
        
        // Replace with monitored version
        req.validate = (data, schema) => {
          const schemaName = schema.title || schema.$id || 'unknown';
          const timingId = this.startTiming(schemaName, 'validate');
          
          try {
            const result = originalValidate(data, schema);
            
            this.endTiming(timingId, {
              endpoint: req.originalUrl,
              method: req.method,
              dataSize: JSON.stringify(data).length,
              success: result.valid
            });
            
            return result;
          } catch (err) {
            this.endTiming(timingId, {
              endpoint: req.originalUrl,
              method: req.method,
              dataSize: JSON.stringify(data).length,
              success: false
            });
            throw err;
          }
        };
        
        req._monitoredValidation = true;
      }
      
      next();
    };
  }

  /**
   * Get performance statistics for validation operations
   * @param {Object} filters - Optional filters (schema, operation, timeRange)
   * @returns {Object} - Statistics about validation performance
   */
  async getPerformanceStats(filters = {}) {
    const whereConditions = [];
    const params = [];
    
    if (filters.schemaName) {
      whereConditions.push('schema_name = ?');
      params.push(filters.schemaName);
    }
    
    if (filters.operation) {
      whereConditions.push('operation = ?');
      params.push(filters.operation);
    }
    
    if (filters.timeRange) {
      whereConditions.push('timestamp > datetime("now", ?)');
      params.push(`-${filters.timeRange}`);
    }
    
    const whereClause = whereConditions.length > 0
      ? `WHERE ${whereConditions.join(' AND ')}`
      : '';
    
    const query = `
      SELECT 
        schema_name, 
        operation,
        COUNT(*) as count,
        AVG(duration_ms) as avg_duration,
        MIN(duration_ms) as min_duration,
        MAX(duration_ms) as max_duration,
        SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as success_rate
      FROM ${this.options.tableName}
      ${whereClause}
      GROUP BY schema_name, operation
      ORDER BY avg_duration DESC
    `;
    
    return new Promise((resolve, reject) => {
      this.db.all(query, params, (err, rows) => {
        if (err) {
          console.error('Error getting validation performance stats:', err.message);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  /**
   * Get slow validation operations
   * @param {Object} filters - Optional filters
   * @returns {Array} - List of slow validation operations
   */
  async getSlowOperations(filters = {}) {
    const limit = filters.limit || 20;
    const threshold = filters.threshold || this.options.slowThreshold;
    
    const whereConditions = [`duration_ms > ${threshold}`];
    const params = [];
    
    if (filters.schemaName) {
      whereConditions.push('schema_name = ?');
      params.push(filters.schemaName);
    }
    
    if (filters.timeRange) {
      whereConditions.push('timestamp > datetime("now", ?)');
      params.push(`-${filters.timeRange}`);
    }
    
    const query = `
      SELECT * FROM ${this.options.tableName}
      WHERE ${whereConditions.join(' AND ')}
      ORDER BY duration_ms DESC
      LIMIT ${limit}
    `;
    
    return new Promise((resolve, reject) => {
      this.db.all(query, params, (err, rows) => {
        if (err) {
          console.error('Error getting slow validation operations:', err.message);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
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
   * Initialize the validation performance monitor
   * @param {Object} options - Configuration options
   */
  initialize: (options = {}) => {
    if (!instance) {
      instance = new ValidationPerformanceMonitor(options);
    }
    return instance;
  },
  
  /**
   * Get the validation performance middleware
   */
  getMiddleware: () => {
    if (!instance) {
      instance = new ValidationPerformanceMonitor();
    }
    return instance.getMiddleware();
  },
  
  /**
   * Start timing a validation operation
   * @param {string} schemaName - Name of the schema being validated
   * @param {string} operation - Type of operation (validate, compile, etc.)
   * @returns {string} - Unique identifier for this timing operation
   */
  startTiming: (schemaName, operation) => {
    if (!instance) {
      instance = new ValidationPerformanceMonitor();
    }
    return instance.startTiming(schemaName, operation);
  },
  
  /**
   * End timing a validation operation and record metrics
   * @param {string} id - Timing identifier returned from startTiming
   * @param {Object} details - Additional details about the operation
   */
  endTiming: (id, details = {}) => {
    if (!instance) {
      instance = new ValidationPerformanceMonitor();
    }
    return instance.endTiming(id, details);
  },
  
  /**
   * Get performance statistics for validation operations
   * @param {Object} filters - Optional filters (schema, operation, timeRange)
   * @returns {Object} - Statistics about validation performance
   */
  getPerformanceStats: (filters = {}) => {
    if (!instance) {
      instance = new ValidationPerformanceMonitor();
    }
    return instance.getPerformanceStats(filters);
  },
  
  /**
   * Get slow validation operations
   * @param {Object} filters - Optional filters
   * @returns {Array} - List of slow validation operations
   */
  getSlowOperations: (filters = {}) => {
    if (!instance) {
      instance = new ValidationPerformanceMonitor();
    }
    return instance.getSlowOperations(filters);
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