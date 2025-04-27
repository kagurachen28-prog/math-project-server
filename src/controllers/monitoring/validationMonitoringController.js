/**
 * Validation Monitoring Controller
 * 
 * Provides API endpoints to access validation error and performance metrics.
 * These endpoints are intended for administrators and monitoring dashboards.
 */

const path = require('path');
const fs = require('fs');

// Import validation monitoring components
const errorTracker = require('../../monitoring/validation/validationErrorTracker');
const performanceMonitor = require('../../monitoring/validation/validationPerformanceMonitor');
const { runAnalysis } = require('../../monitoring/validation/validationAnalyzer');

// Configuration
const config = {
  reportsDir: path.join(__dirname, '../../data/logs/validation/reports'),
  accessRoles: ['admin', 'developer'] // Roles allowed to access monitoring data
};

/**
 * Check if user has access to monitoring data
 */
function hasMonitoringAccess(req) {
  // In development, allow all access
  if (process.env.NODE_ENV !== 'production') {
    return true;
  }
  
  // In production, check user roles
  if (req.user && req.user.roles) {
    return req.user.roles.some(role => config.accessRoles.includes(role));
  }
  
  return false;
}

/**
 * Get validation error statistics
 */
exports.getErrorStats = async (req, res) => {
  if (!hasMonitoringAccess(req)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  try {
    // Connect to the database and get stats
    const db = require('../../data/db');
    
    // Get time range from query params
    const timeRange = req.query.timeRange || '7 days';
    const allowedRanges = ['24 hours', '7 days', '30 days', '90 days'];
    
    if (!allowedRanges.includes(timeRange)) {
      return res.status(400).json({ error: 'Invalid time range' });
    }
    
    // Query total errors
    const totalQuery = `
      SELECT COUNT(*) as total_errors
      FROM validation_errors
      WHERE timestamp > datetime('now', '-${timeRange}')
    `;
    
    // Query errors by schema
    const schemaQuery = `
      SELECT 
        schema_name,
        COUNT(*) as error_count,
        COUNT(DISTINCT error_type) as error_type_count
      FROM validation_errors
      WHERE timestamp > datetime('now', '-${timeRange}')
      GROUP BY schema_name
      ORDER BY error_count DESC
    `;
    
    // Query errors by endpoint
    const endpointQuery = `
      SELECT 
        endpoint,
        method,
        COUNT(*) as error_count
      FROM validation_errors
      WHERE timestamp > datetime('now', '-${timeRange}')
      GROUP BY endpoint, method
      ORDER BY error_count DESC
    `;
    
    // Query errors by type
    const typeQuery = `
      SELECT 
        error_type,
        COUNT(*) as error_count
      FROM validation_errors
      WHERE timestamp > datetime('now', '-${timeRange}')
      GROUP BY error_type
      ORDER BY error_count DESC
    `;
    
    // Execute queries
    const [totalResult, schemaResult, endpointResult, typeResult] = await Promise.all([
      db.get(totalQuery),
      db.all(schemaQuery),
      db.all(endpointQuery),
      db.all(typeQuery)
    ]);
    
    res.json({
      timeRange,
      totalErrors: totalResult ? totalResult.total_errors : 0,
      bySchema: schemaResult || [],
      byEndpoint: endpointResult || [],
      byType: typeResult || []
    });
  } catch (err) {
    console.error('Error getting validation error stats:', err);
    res.status(500).json({ error: 'Failed to retrieve validation error statistics' });
  }
};

/**
 * Get validation performance metrics
 */
exports.getPerformanceMetrics = async (req, res) => {
  if (!hasMonitoringAccess(req)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  try {
    // Get time range from query params
    const timeRange = req.query.timeRange || '7 days';
    const allowedRanges = ['24 hours', '7 days', '30 days', '90 days'];
    
    if (!allowedRanges.includes(timeRange)) {
      return res.status(400).json({ error: 'Invalid time range' });
    }
    
    // Get filter for specific schema
    const schemaName = req.query.schema || null;
    
    // Use the performance monitor to get stats
    const stats = await performanceMonitor.getPerformanceStats({
      timeRange,
      schemaName
    });
    
    // Get slow operations
    const slowOps = await performanceMonitor.getSlowOperations({
      timeRange,
      threshold: parseInt(req.query.threshold) || 50,
      limit: parseInt(req.query.limit) || 20
    });
    
    res.json({
      timeRange,
      performanceStats: stats,
      slowOperations: slowOps
    });
  } catch (err) {
    console.error('Error getting validation performance metrics:', err);
    res.status(500).json({ error: 'Failed to retrieve validation performance metrics' });
  }
};

/**
 * Run a validation analysis and generate a report
 */
exports.runAnalysis = async (req, res) => {
  if (!hasMonitoringAccess(req)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  try {
    const result = await runAnalysis();
    
    if (result.success) {
      res.json({
        success: true,
        reportPath: result.reportPath,
        message: 'Analysis completed successfully'
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error || 'Analysis failed'
      });
    }
  } catch (err) {
    console.error('Error running validation analysis:', err);
    res.status(500).json({ error: 'Failed to run validation analysis' });
  }
};

/**
 * Get list of available validation reports
 */
exports.getReportsList = async (req, res) => {
  if (!hasMonitoringAccess(req)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  try {
    // Ensure reports directory exists
    if (!fs.existsSync(config.reportsDir)) {
      return res.json({ reports: [] });
    }
    
    // Read directory and find report files
    const files = fs.readdirSync(config.reportsDir);
    const reports = files
      .filter(file => 
        file.startsWith('validation_analysis_') && 
        (file.endsWith('.json') || file.endsWith('.html'))
      )
      .map(file => {
        const filePath = path.join(config.reportsDir, file);
        const stats = fs.statSync(filePath);
        
        return {
          filename: file,
          path: filePath,
          size: stats.size,
          created: stats.birthtime,
          type: file.endsWith('.json') ? 'json' : 'html'
        };
      })
      .sort((a, b) => b.created - a.created); // Sort newest first
    
    // Group JSON and HTML versions together
    const reportGroups = {};
    
    reports.forEach(report => {
      const baseName = report.filename.replace(/\.(json|html)$/, '');
      
      if (!reportGroups[baseName]) {
        reportGroups[baseName] = {
          baseName,
          created: report.created,
          formats: {}
        };
      }
      
      reportGroups[baseName].formats[report.type] = {
        path: report.path.replace(config.reportsDir, '/api/monitoring/validation/reports'),
        size: report.size
      };
    });
    
    res.json({
      reports: Object.values(reportGroups)
    });
  } catch (err) {
    console.error('Error listing validation reports:', err);
    res.status(500).json({ error: 'Failed to retrieve validation reports list' });
  }
};

/**
 * Get a specific validation report by filename
 */
exports.getReport = async (req, res) => {
  if (!hasMonitoringAccess(req)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  try {
    const reportFile = req.params.filename;
    
    // Validate filename for security
    if (!reportFile || reportFile.includes('..') || !reportFile.startsWith('validation_analysis_')) {
      return res.status(400).json({ error: 'Invalid report filename' });
    }
    
    const reportPath = path.join(config.reportsDir, reportFile);
    
    // Check if file exists
    if (!fs.existsSync(reportPath)) {
      return res.status(404).json({ error: 'Report not found' });
    }
    
    // Determine content type
    const contentType = reportFile.endsWith('.json') 
      ? 'application/json' 
      : reportFile.endsWith('.html') 
        ? 'text/html' 
        : 'application/octet-stream';
    
    // Stream the file
    res.setHeader('Content-Type', contentType);
    fs.createReadStream(reportPath).pipe(res);
  } catch (err) {
    console.error('Error retrieving validation report:', err);
    res.status(500).json({ error: 'Failed to retrieve validation report' });
  }
};

/**
 * Serve static validation report files
 */
exports.serveReportFile = (req, res) => {
  if (!hasMonitoringAccess(req)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const reportPath = path.join(config.reportsDir, req.params[0]);
  
  // Validate the path is within reports directory
  if (!path.resolve(reportPath).startsWith(path.resolve(config.reportsDir))) {
    return res.status(403).json({ error: 'Invalid report path' });
  }
  
  // Check if file exists
  if (!fs.existsSync(reportPath)) {
    return res.status(404).json({ error: 'Report not found' });
  }
  
  // Determine content type
  const ext = path.extname(reportPath).toLowerCase();
  const contentType = ext === '.json' 
    ? 'application/json' 
    : ext === '.html' 
      ? 'text/html' 
      : 'application/octet-stream';
  
  // Set headers and serve file
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `inline; filename="${path.basename(reportPath)}"`);
  
  // Stream the file
  fs.createReadStream(reportPath).pipe(res);
};