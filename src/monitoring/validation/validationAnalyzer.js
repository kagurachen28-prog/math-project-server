/**
 * Validation Analyzer
 * 
 * This tool analyzes validation errors and performance data to provide insights
 * and recommendations for optimizing schema validation in the application.
 */

const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const exec = require('child_process').exec;

// Import validation tracking components
const errorTracker = require('./validationErrorTracker');
const performanceMonitor = require('./validationPerformanceMonitor');

class ValidationAnalyzer {
  constructor(options = {}) {
    this.options = {
      dbPath: options.dbPath || path.join(__dirname, '../../../data/knowledge.db'),
      outputDir: options.outputDir || path.join(__dirname, '../../../data/logs/validation/reports'),
      errorTableName: options.errorTableName || 'validation_errors',
      performanceTableName: options.performanceTableName || 'validation_performance',
      timeRanges: options.timeRanges || ['24 hours', '7 days', '30 days'],
      performanceThreshold: options.performanceThreshold || 50, // ms
      errorThreshold: options.errorThreshold || 10, // occurrences
      ...options
    };

    // Ensure output directory exists
    if (!fs.existsSync(this.options.outputDir)) {
      fs.mkdirSync(this.options.outputDir, { recursive: true });
    }

    this.db = new sqlite3.Database(this.options.dbPath, sqlite3.OPEN_READONLY);
  }

  /**
   * Run a complete analysis and generate a report
   */
  async runAnalysis() {
    console.log('Starting validation system analysis...');
    
    try {
      // Gather all analysis data
      const data = {
        timestamp: new Date().toISOString(),
        errorSummary: await this.getErrorSummary(),
        performanceSummary: await this.getPerformanceSummary(),
        errorTrends: await this.getErrorTrends(),
        performanceTrends: await this.getPerformanceTrends(),
        topErrorSchemas: await this.getTopErrorSchemas(),
        slowestSchemas: await this.getSlowestSchemas(),
        recommendations: await this.generateRecommendations()
      };
      
      // Generate and save report
      const reportPath = await this.generateReport(data);
      
      console.log(`Validation analysis complete. Report saved to: ${reportPath}`);
      return { success: true, reportPath };
    } catch (err) {
      console.error('Error running validation analysis:', err);
      return { success: false, error: err.message };
    }
  }

  /**
   * Get summary of validation errors
   */
  async getErrorSummary() {
    const summary = {};
    
    for (const timeRange of this.options.timeRanges) {
      const query = `
        SELECT 
          COUNT(*) as total_errors,
          COUNT(DISTINCT schema_name) as affected_schemas,
          COUNT(DISTINCT error_type) as error_types,
          COUNT(DISTINCT endpoint) as affected_endpoints
        FROM ${this.options.errorTableName}
        WHERE timestamp > datetime('now', '-${timeRange}')
      `;
      
      try {
        const result = await this.runQuery(query);
        summary[timeRange] = result[0] || { total_errors: 0 };
      } catch (err) {
        console.error(`Error getting error summary for ${timeRange}:`, err);
        summary[timeRange] = { total_errors: 0, error: err.message };
      }
    }
    
    return summary;
  }

  /**
   * Get summary of validation performance
   */
  async getPerformanceSummary() {
    const summary = {};
    
    for (const timeRange of this.options.timeRanges) {
      const query = `
        SELECT 
          COUNT(*) as total_operations,
          AVG(duration_ms) as avg_duration,
          MAX(duration_ms) as max_duration,
          SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as success_rate,
          COUNT(DISTINCT schema_name) as schema_count
        FROM ${this.options.performanceTableName}
        WHERE timestamp > datetime('now', '-${timeRange}')
      `;
      
      try {
        const result = await this.runQuery(query);
        summary[timeRange] = result[0] || { total_operations: 0 };
      } catch (err) {
        console.error(`Error getting performance summary for ${timeRange}:`, err);
        summary[timeRange] = { total_operations: 0, error: err.message };
      }
    }
    
    return summary;
  }

  /**
   * Get error trends over time
   */
  async getErrorTrends() {
    const timeWindows = {
      '24 hours': { interval: '1 hour', format: '%Y-%m-%d %H:00' },
      '7 days': { interval: '1 day', format: '%Y-%m-%d' },
      '30 days': { interval: '1 day', format: '%Y-%m-%d' }
    };
    
    const trends = {};
    
    for (const [timeRange, config] of Object.entries(timeWindows)) {
      const query = `
        SELECT 
          strftime('${config.format}', timestamp) as time_window,
          COUNT(*) as error_count
        FROM ${this.options.errorTableName}
        WHERE timestamp > datetime('now', '-${timeRange}')
        GROUP BY time_window
        ORDER BY time_window
      `;
      
      try {
        trends[timeRange] = await this.runQuery(query);
      } catch (err) {
        console.error(`Error getting error trends for ${timeRange}:`, err);
        trends[timeRange] = [];
      }
    }
    
    return trends;
  }

  /**
   * Get performance trends over time
   */
  async getPerformanceTrends() {
    const timeWindows = {
      '24 hours': { interval: '1 hour', format: '%Y-%m-%d %H:00' },
      '7 days': { interval: '1 day', format: '%Y-%m-%d' },
      '30 days': { interval: '1 day', format: '%Y-%m-%d' }
    };
    
    const trends = {};
    
    for (const [timeRange, config] of Object.entries(timeWindows)) {
      const query = `
        SELECT 
          strftime('${config.format}', timestamp) as time_window,
          AVG(duration_ms) as avg_duration,
          COUNT(*) as operation_count
        FROM ${this.options.performanceTableName}
        WHERE timestamp > datetime('now', '-${timeRange}')
        GROUP BY time_window
        ORDER BY time_window
      `;
      
      try {
        trends[timeRange] = await this.runQuery(query);
      } catch (err) {
        console.error(`Error getting performance trends for ${timeRange}:`, err);
        trends[timeRange] = [];
      }
    }
    
    return trends;
  }

  /**
   * Get schemas with the most validation errors
   */
  async getTopErrorSchemas(limit = 10) {
    const query = `
      SELECT 
        schema_name,
        COUNT(*) as error_count,
        COUNT(DISTINCT error_type) as error_type_count,
        COUNT(DISTINCT endpoint) as endpoint_count,
        MAX(timestamp) as last_occurrence
      FROM ${this.options.errorTableName}
      WHERE timestamp > datetime('now', '-7 days')
      GROUP BY schema_name
      ORDER BY error_count DESC
      LIMIT ${limit}
    `;
    
    try {
      const schemas = await this.runQuery(query);
      
      // For each schema, get the most common error types
      for (const schema of schemas) {
        const errorTypesQuery = `
          SELECT 
            error_type,
            COUNT(*) as count,
            MAX(timestamp) as last_occurrence
          FROM ${this.options.errorTableName}
          WHERE schema_name = ? AND timestamp > datetime('now', '-7 days')
          GROUP BY error_type
          ORDER BY count DESC
          LIMIT 5
        `;
        
        schema.top_errors = await this.runQuery(errorTypesQuery, [schema.schema_name]);
      }
      
      return schemas;
    } catch (err) {
      console.error('Error getting top error schemas:', err);
      return [];
    }
  }

  /**
   * Get schemas with the slowest validation performance
   */
  async getSlowestSchemas(limit = 10) {
    const query = `
      SELECT 
        schema_name,
        operation,
        AVG(duration_ms) as avg_duration,
        MAX(duration_ms) as max_duration,
        COUNT(*) as operation_count,
        SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as success_rate
      FROM ${this.options.performanceTableName}
      WHERE timestamp > datetime('now', '-7 days')
      GROUP BY schema_name, operation
      HAVING operation_count > 5
      ORDER BY avg_duration DESC
      LIMIT ${limit}
    `;
    
    try {
      return await this.runQuery(query);
    } catch (err) {
      console.error('Error getting slowest schemas:', err);
      return [];
    }
  }

  /**
   * Generate recommendations based on the analysis
   */
  async generateRecommendations() {
    const recommendations = [];
    
    // Identify schemas with frequent validation errors
    const highErrorSchemas = await this.runQuery(`
      SELECT 
        schema_name,
        COUNT(*) as error_count
      FROM ${this.options.errorTableName}
      WHERE timestamp > datetime('now', '-7 days')
      GROUP BY schema_name
      HAVING error_count > ${this.options.errorThreshold}
      ORDER BY error_count DESC
    `);
    
    for (const schema of highErrorSchemas) {
      // Get the most common error types for this schema
      const errorTypes = await this.runQuery(`
        SELECT 
          error_type,
          error_path,
          COUNT(*) as count
        FROM ${this.options.errorTableName}
        WHERE schema_name = ? AND timestamp > datetime('now', '-7 days')
        GROUP BY error_type, error_path
        ORDER BY count DESC
        LIMIT 3
      `, [schema.schema_name]);
      
      if (errorTypes.length > 0) {
        let recommendation = {
          type: 'error_reduction',
          schema: schema.schema_name,
          error_count: schema.error_count,
          description: `High validation error rate in schema "${schema.schema_name}" (${schema.error_count} errors in 7 days)`,
          suggestions: []
        };
        
        // Add targeted suggestions based on error types
        errorTypes.forEach(error => {
          let suggestion = `Fix ${error.error_type} errors`;
          
          if (error.error_path) {
            suggestion += ` at path "${error.error_path}"`;
          }
          
          // Add common fixes based on error type
          switch (error.error_type.toLowerCase()) {
            case 'required':
              suggestion += '. Ensure required fields are provided or make them optional in the schema.';
              break;
            case 'type':
              suggestion += '. Check data type conversion in client or modify schema to accept multiple types.';
              break;
            case 'format':
              suggestion += '. Consider adding client-side validation or more permissive format patterns.';
              break;
            case 'enum':
              suggestion += '. Review and update the allowed enum values in the schema.';
              break;
            case 'pattern':
              suggestion += '. Review the regex pattern for usability or provide better error messages.';
              break;
            default:
              suggestion += `. (${error.count} occurrences)`;
          }
          
          recommendation.suggestions.push(suggestion);
        });
        
        recommendations.push(recommendation);
      }
    }
    
    // Identify slow validation operations
    const slowSchemas = await this.runQuery(`
      SELECT 
        schema_name,
        operation,
        AVG(duration_ms) as avg_duration,
        COUNT(*) as count
      FROM ${this.options.performanceTableName}
      WHERE timestamp > datetime('now', '-7 days')
      GROUP BY schema_name, operation
      HAVING avg_duration > ${this.options.performanceThreshold} AND count > 5
      ORDER BY avg_duration DESC
      LIMIT 5
    `);
    
    for (const schema of slowSchemas) {
      recommendations.push({
        type: 'performance_improvement',
        schema: schema.schema_name,
        operation: schema.operation,
        avg_duration: schema.avg_duration,
        description: `Slow validation performance in schema "${schema.schema_name}" (avg: ${Math.round(schema.avg_duration)}ms)`,
        suggestions: [
          'Consider simplifying schema complexity, especially in deeply nested structures',
          'Review and optimize regular expression patterns which may cause backtracking',
          'For frequently used schemas, consider using schema compilation caching',
          'Split large schemas into smaller, more focused schemas',
          'For high-volume endpoints, consider reducing validation scope or sampling'
        ]
      });
    }
    
    // General recommendations if we haven't found specific issues
    if (recommendations.length === 0) {
      recommendations.push({
        type: 'general',
        description: 'No critical validation issues detected',
        suggestions: [
          'Continue monitoring validation performance and errors',
          'Consider implementing schema caching if not already using it',
          'Periodically review schema definitions for simplification opportunities',
          'Implement progressive validation in client applications for better user experience'
        ]
      });
    }
    
    return recommendations;
  }

  /**
   * Generate and save an analysis report
   */
  async generateReport(data) {
    // Create report filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const reportPath = path.join(this.options.outputDir, `validation_analysis_${timestamp}.json`);
    
    // Write report to file
    fs.writeFileSync(reportPath, JSON.stringify(data, null, 2));
    
    // Also generate an HTML report for easier reading
    const htmlReportPath = path.join(this.options.outputDir, `validation_analysis_${timestamp}.html`);
    await this.generateHtmlReport(data, htmlReportPath);
    
    return reportPath;
  }

  /**
   * Generate an HTML report from the analysis data
   */
  async generateHtmlReport(data, outputPath) {
    // Basic HTML template for the report
    let html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Schema Validation Analysis Report</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; margin: 0; padding: 20px; color: #333; }
    .container { max-width: 1200px; margin: 0 auto; }
    h1, h2, h3 { color: #1a73e8; }
    .card { border: 1px solid #ddd; border-radius: 4px; padding: 15px; margin-bottom: 20px; }
    .warning { background-color: #fff3cd; border-color: #ffeeba; }
    .success { background-color: #d4edda; border-color: #c3e6cb; }
    .error { background-color: #f8d7da; border-color: #f5c6cb; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th, td { text-align: left; padding: 8px; border-bottom: 1px solid #ddd; }
    th { background-color: #f5f5f5; }
    .recommendation { margin-bottom: 10px; padding: 10px; border-left: 4px solid #1a73e8; background-color: #f8f9fa; }
    .code { font-family: monospace; background-color: #f5f5f5; padding: 2px 4px; border-radius: 3px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Schema Validation Analysis Report</h1>
    <p>Generated on: ${new Date(data.timestamp).toLocaleString()}</p>
    
    <div class="card">
      <h2>Summary</h2>
      <h3>Error Summary (Last 7 days)</h3>
      <table>
        <tr>
          <th>Time Range</th>
          <th>Total Errors</th>
          <th>Affected Schemas</th>
          <th>Error Types</th>
          <th>Affected Endpoints</th>
        </tr>
    `;
    
    // Add error summary rows
    for (const [timeRange, summary] of Object.entries(data.errorSummary)) {
      html += `
        <tr>
          <td>${timeRange}</td>
          <td>${summary.total_errors || 0}</td>
          <td>${summary.affected_schemas || 0}</td>
          <td>${summary.error_types || 0}</td>
          <td>${summary.affected_endpoints || 0}</td>
        </tr>
      `;
    }
    
    html += `
      </table>
      
      <h3>Performance Summary</h3>
      <table>
        <tr>
          <th>Time Range</th>
          <th>Operations</th>
          <th>Avg Duration (ms)</th>
          <th>Max Duration (ms)</th>
          <th>Success Rate</th>
        </tr>
    `;
    
    // Add performance summary rows
    for (const [timeRange, summary] of Object.entries(data.performanceSummary)) {
      html += `
        <tr>
          <td>${timeRange}</td>
          <td>${summary.total_operations || 0}</td>
          <td>${summary.avg_duration ? Math.round(summary.avg_duration) : 0}</td>
          <td>${summary.max_duration || 0}</td>
          <td>${summary.success_rate ? Math.round(summary.success_rate) + '%' : 'N/A'}</td>
        </tr>
      `;
    }
    
    html += `
      </table>
    </div>
    
    <div class="card">
      <h2>Top Problematic Schemas</h2>
      
      <h3>Schemas with Most Validation Errors</h3>
      <table>
        <tr>
          <th>Schema</th>
          <th>Error Count</th>
          <th>Error Types</th>
          <th>Most Common Error</th>
        </tr>
    `;
    
    // Add top error schemas
    for (const schema of data.topErrorSchemas) {
      const topError = schema.top_errors && schema.top_errors.length > 0 
        ? `${schema.top_errors[0].error_type} (${schema.top_errors[0].count})`
        : 'N/A';
        
      html += `
        <tr>
          <td>${schema.schema_name}</td>
          <td>${schema.error_count}</td>
          <td>${schema.error_type_count}</td>
          <td>${topError}</td>
        </tr>
      `;
    }
    
    html += `
      </table>
      
      <h3>Schemas with Slowest Validation</h3>
      <table>
        <tr>
          <th>Schema</th>
          <th>Operation</th>
          <th>Avg Duration (ms)</th>
          <th>Max Duration (ms)</th>
          <th>Count</th>
        </tr>
    `;
    
    // Add slowest schemas
    for (const schema of data.slowestSchemas) {
      html += `
        <tr>
          <td>${schema.schema_name}</td>
          <td>${schema.operation}</td>
          <td>${Math.round(schema.avg_duration)}</td>
          <td>${schema.max_duration}</td>
          <td>${schema.operation_count}</td>
        </tr>
      `;
    }
    
    html += `
      </table>
    </div>
    
    <div class="card">
      <h2>Recommendations</h2>
    `;
    
    // Add recommendations
    for (const rec of data.recommendations) {
      const cardClass = rec.type === 'error_reduction' ? 'warning' : 
                      rec.type === 'performance_improvement' ? 'error' : 'success';
                      
      html += `
        <div class="recommendation ${cardClass}">
          <h3>${rec.description}</h3>
          <ul>
      `;
      
      for (const suggestion of rec.suggestions) {
        html += `<li>${suggestion}</li>`;
      }
      
      html += `
          </ul>
        </div>
      `;
    }
    
    html += `
    </div>
  </div>
</body>
</html>
    `;
    
    // Write HTML report to file
    fs.writeFileSync(outputPath, html);
    
    return outputPath;
  }

  /**
   * Run a database query and return results
   */
  runQuery(query, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(query, params, (err, rows) => {
        if (err) {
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

/**
 * Run the validation analyzer from the command line
 */
async function runAnalyzer() {
  const analyzer = new ValidationAnalyzer();
  
  try {
    const result = await analyzer.runAnalysis();
    
    if (result.success) {
      console.log(`Analysis complete: ${result.reportPath}`);
      // Try to open the HTML report
      try {
        const htmlReportPath = result.reportPath.replace('.json', '.html');
        if (process.platform === 'darwin') {
          exec(`open "${htmlReportPath}"`);
        } else if (process.platform === 'win32') {
          exec(`start "" "${htmlReportPath}"`);
        } else {
          exec(`xdg-open "${htmlReportPath}"`);
        }
      } catch (err) {
        console.log('Could not automatically open report');
      }
    } else {
      console.error('Analysis failed:', result.error);
    }
  } catch (err) {
    console.error('Error running analyzer:', err);
  } finally {
    analyzer.close();
  }
}

// Run if executed directly
if (require.main === module) {
  runAnalyzer();
}

module.exports = {
  ValidationAnalyzer,
  runAnalysis: async (options = {}) => {
    const analyzer = new ValidationAnalyzer(options);
    try {
      return await analyzer.runAnalysis();
    } finally {
      analyzer.close();
    }
  }
};