/**
 * Validation Performance Analyzer
 * 
 * This module analyzes validation performance data to identify bottlenecks,
 * suggest optimizations, and help improve overall validation efficiency.
 */

const fs = require('fs').promises;
const path = require('path');
const { getMetrics } = require('../validation-metrics');

// Performance analyzer configuration
const config = {
  // Thresholds for performance analysis (in milliseconds)
  thresholds: {
    fast: 10,       // Validations under 10ms are considered fast
    acceptable: 50,  // Validations under 50ms are considered acceptable
    slow: 200,       // Validations over 200ms are considered slow
    critical: 500    // Validations over 500ms are considered critical issues
  },
  
  // Analysis configuration
  analysis: {
    sampleSize: 1000,         // Number of validations to sample for detailed analysis
    minSamplesForAnalysis: 50, // Minimum number of samples required for analysis
    highUsageThreshold: 100    // Number of validations to consider a schema "high usage"
  }
};

/**
 * Analyze overall validation performance
 * @returns {Object} Performance analysis results
 */
function analyzePerformance() {
  const metrics = getMetrics();
  const { summary, schemaErrorRates, rawData } = metrics;
  
  // Overall performance metrics
  const performanceMetrics = {
    avgTimeMs: summary.avgValidationTime,
    p95TimeMs: calculatePercentile(getAllValidationTimes(rawData), 95),
    p99TimeMs: calculatePercentile(getAllValidationTimes(rawData), 99),
    throughput: calculateThroughput(rawData),
    performanceCategory: categorizePerformance(summary.avgValidationTime),
    validationsPerSchema: Object.fromEntries(
      Object.entries(rawData.schemaStats).map(([schema, stats]) => [
        schema, 
        { count: stats.validations, avgTimeMs: stats.timeAvg }
      ])
    )
  };
  
  // Schema-specific performance analysis
  const schemaPerformance = analyzeSchemaPerformance(rawData.schemaStats);
  
  // Endpoint performance analysis
  const endpointPerformance = analyzeEndpointPerformance(rawData.endpointStats);
  
  // Performance recommendations
  const recommendations = generateRecommendations(
    performanceMetrics, 
    schemaPerformance,
    endpointPerformance,
    rawData
  );
  
  return {
    timestamp: new Date().toISOString(),
    overallPerformance: performanceMetrics,
    schemaPerformance,
    endpointPerformance,
    recommendations
  };
}

/**
 * Get all validation times from metrics data
 * @param {Object} rawData - Raw metrics data
 * @returns {Array} - Array of validation times
 */
function getAllValidationTimes(rawData) {
  const times = [];
  
  // This is a simplified version since we don't store individual validation times
  // In a real implementation, you might store recent validation times in an array
  // For now, we'll use the average times per schema as an approximation
  Object.values(rawData.schemaStats).forEach(stats => {
    // Add the average time for each validation
    for (let i = 0; i < stats.validations; i++) {
      times.push(stats.timeAvg);
    }
  });
  
  return times;
}

/**
 * Calculate a percentile value from an array of numbers
 * @param {Array} values - Array of numeric values
 * @param {number} percentile - Percentile to calculate (0-100)
 * @returns {number} - The calculated percentile value
 */
function calculatePercentile(values, percentile) {
  if (values.length === 0) return 0;
  
  // Sort values
  const sorted = [...values].sort((a, b) => a - b);
  
  // Calculate index
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, index))];
}

/**
 * Calculate the throughput (validations per second)
 * @param {Object} rawData - Raw metrics data
 * @returns {number} - Validations per second
 */
function calculateThroughput(rawData) {
  const totalValidations = rawData.totalValidations;
  const uptimeMs = Date.now() - rawData.startTime;
  
  if (uptimeMs === 0) return 0;
  
  return (totalValidations / uptimeMs) * 1000;
}

/**
 * Categorize performance based on average validation time
 * @param {number} avgTimeMs - Average validation time in milliseconds
 * @returns {string} - Performance category
 */
function categorizePerformance(avgTimeMs) {
  const { fast, acceptable, slow, critical } = config.thresholds;
  
  if (avgTimeMs <= fast) return 'excellent';
  if (avgTimeMs <= acceptable) return 'good';
  if (avgTimeMs <= slow) return 'needs-improvement';
  if (avgTimeMs <= critical) return 'poor';
  return 'critical';
}

/**
 * Analyze performance of each schema
 * @param {Object} schemaStats - Schema statistics from metrics
 * @returns {Array} - Schema performance analysis
 */
function analyzeSchemaPerformance(schemaStats) {
  return Object.entries(schemaStats)
    .map(([schema, stats]) => ({
      schema,
      validations: stats.validations,
      avgTimeMs: stats.timeAvg,
      category: categorizePerformance(stats.timeAvg),
      isHighUsage: stats.validations >= config.analysis.highUsageThreshold
    }))
    .sort((a, b) => b.avgTimeMs - a.avgTimeMs); // Sort by average time (slowest first)
}

/**
 * Analyze performance of each endpoint
 * @param {Object} endpointStats - Endpoint statistics from metrics
 * @returns {Array} - Endpoint performance analysis
 */
function analyzeEndpointPerformance(endpointStats) {
  return Object.entries(endpointStats)
    .map(([endpoint, stats]) => ({
      endpoint,
      validations: stats.validations,
      avgTimeMs: stats.timeAvg,
      category: categorizePerformance(stats.timeAvg),
      isHighUsage: stats.validations >= config.analysis.highUsageThreshold
    }))
    .sort((a, b) => b.avgTimeMs - a.avgTimeMs); // Sort by average time (slowest first)
}

/**
 * Generate performance optimization recommendations
 * @param {Object} performance - Overall performance metrics
 * @param {Array} schemaPerformance - Schema performance analysis
 * @param {Array} endpointPerformance - Endpoint performance analysis
 * @param {Object} rawData - Raw metrics data
 * @returns {Array} - List of recommendations
 */
function generateRecommendations(performance, schemaPerformance, endpointPerformance, rawData) {
  const recommendations = [];
  
  // Only generate recommendations if we have enough data
  if (rawData.totalValidations < config.analysis.minSamplesForAnalysis) {
    recommendations.push({
      type: 'insufficient-data',
      priority: 'info',
      message: 'Insufficient data for detailed performance analysis',
      details: `Need at least ${config.analysis.minSamplesForAnalysis} validations for reliable recommendations`
    });
    return recommendations;
  }
  
  // 1. Identify slow schemas
  const slowSchemas = schemaPerformance
    .filter(schema => 
      schema.category === 'poor' || schema.category === 'critical'
    )
    .sort((a, b) => b.validations - a.validations); // Prioritize by usage
  
  if (slowSchemas.length > 0) {
    slowSchemas.forEach(schema => {
      recommendations.push({
        type: 'slow-schema',
        priority: schema.isHighUsage ? 'high' : 'medium',
        message: `Optimize validation for schema ${schema.schema}`,
        details: `Average validation time: ${schema.avgTimeMs.toFixed(2)}ms with ${schema.validations} validations`,
        actions: [
          'Consider simplifying complex validation rules',
          'Check for nested object validations that could be optimized',
          'Analyze if schema can be split into smaller sub-schemas',
          'Consider using precompiled schema validation'
        ]
      });
    });
  }
  
  // 2. Check for high validation times at p99
  if (performance.p99TimeMs > config.thresholds.critical) {
    recommendations.push({
      type: 'high-p99',
      priority: 'high',
      message: 'High p99 validation times detected',
      details: `p99 validation time: ${performance.p99TimeMs.toFixed(2)}ms`,
      actions: [
        'Identify and optimize the slowest validations',
        'Consider adding caching for common validation patterns',
        'Review regular expression patterns that might be expensive',
        'Add monitoring for outlier validation times'
      ]
    });
  }
  
  // 3. Check for specific endpoints with validation issues
  const problematicEndpoints = endpointPerformance
    .filter(endpoint => 
      endpoint.category === 'poor' || endpoint.category === 'critical'
    )
    .sort((a, b) => b.validations - a.validations); // Prioritize by usage
  
  if (problematicEndpoints.length > 0) {
    problematicEndpoints.forEach(endpoint => {
      recommendations.push({
        type: 'slow-endpoint',
        priority: endpoint.isHighUsage ? 'high' : 'medium',
        message: `Validation bottleneck at endpoint ${endpoint.endpoint}`,
        details: `Average validation time: ${endpoint.avgTimeMs.toFixed(2)}ms with ${endpoint.validations} validations`,
        actions: [
          'Review data size and complexity for this endpoint',
          'Consider partial validation for large request bodies',
          'Analyze if the endpoint can use more specific schemas'
        ]
      });
    });
  }
  
  // 4. General recommendations
  if (performance.performanceCategory === 'needs-improvement' ||
      performance.performanceCategory === 'poor' ||
      performance.performanceCategory === 'critical') {
    
    recommendations.push({
      type: 'general-optimization',
      priority: 'medium',
      message: 'General validation performance optimization recommended',
      details: `Overall performance category: ${performance.performanceCategory}`,
      actions: [
        'Review schema validation configuration',
        'Ensure schemas are optimized and not unnecessarily complex',
        'Consider implementing schema validation caching',
        'Use compiled validators where possible',
        'Consider lazy validation for non-critical fields'
      ]
    });
  }
  
  // 5. Check for potential memory issues with large schemas
  if (Object.keys(rawData.schemaStats).length > 0) {
    const complexSchemas = schemaPerformance
      .filter(schema => schema.avgTimeMs > config.thresholds.acceptable)
      .sort((a, b) => b.avgTimeMs - a.avgTimeMs);
    
    if (complexSchemas.length > 0) {
      recommendations.push({
        type: 'complex-schemas',
        priority: 'medium',
        message: 'Complex schemas detected',
        details: `${complexSchemas.length} schemas with validation times above threshold`,
        actions: [
          'Review schema complexity and depth',
          'Consider splitting large schemas into smaller components',
          'Optimize validation keywords and patterns',
          'Review custom validators for performance issues'
        ]
      });
    }
  }
  
  return recommendations;
}

/**
 * Get detailed optimization recommendations for a specific schema
 * @param {string} schemaName - Name of the schema to analyze
 * @returns {Object} - Detailed optimization recommendations
 */
function getSchemaOptimizationDetails(schemaName) {
  const metrics = getMetrics();
  const { rawData } = metrics;
  
  const schemaStats = rawData.schemaStats[schemaName];
  if (!schemaStats || schemaStats.validations < config.analysis.minSamplesForAnalysis) {
    return {
      schema: schemaName,
      hasSufficientData: false,
      message: 'Insufficient data for detailed analysis',
      validations: schemaStats ? schemaStats.validations : 0,
      requiredSamples: config.analysis.minSamplesForAnalysis
    };
  }
  
  // In a real implementation, you would do deeper analysis such as:
  // - Examining the schema structure
  // - Identifying expensive validation rules
  // - Analyzing error patterns to find bottlenecks
  // - Profiling actual validation operations
  
  // For now, we'll provide generic optimization advice based on the schema's performance
  const performanceCategory = categorizePerformance(schemaStats.timeAvg);
  
  const optimizationDetails = {
    schema: schemaName,
    hasSufficientData: true,
    validations: schemaStats.validations,
    avgTimeMs: schemaStats.timeAvg,
    performanceCategory,
    potentialIssues: [],
    optimizationSuggestions: []
  };
  
  // Add generic optimization suggestions based on performance category
  if (performanceCategory === 'excellent' || performanceCategory === 'good') {
    optimizationDetails.optimizationSuggestions.push(
      'No immediate optimization needed, performance is good'
    );
  } else {
    optimizationDetails.potentialIssues.push('Schema validation is slower than recommended threshold');
    optimizationDetails.optimizationSuggestions = [
      'Review schema for overly complex validation rules',
      'Look for nested object validations that could be simplified',
      'Check for expensive regular expressions',
      'Consider precompiling validators for frequently used schemas',
      'Analyze if custom validators are causing performance issues',
      'Consider implementing validation result caching if appropriate',
      'Check if the schema contains many conditional validations (if/then/else)'
    ];
  }
  
  return optimizationDetails;
}

/**
 * Generate an optimization report for all schemas
 * @returns {Object} - Complete optimization report
 */
async function generateOptimizationReport() {
  const performance = analyzePerformance();
  const metrics = getMetrics();
  
  // Generate schema-specific optimization details
  const schemaOptimizations = Object.keys(metrics.rawData.schemaStats)
    .map(schema => getSchemaOptimizationDetails(schema))
    .sort((a, b) => (b.avgTimeMs || 0) - (a.avgTimeMs || 0)); // Sort by avg time
  
  const report = {
    generatedAt: new Date().toISOString(),
    summary: {
      overallPerformance: performance.overallPerformance.performanceCategory,
      schemasAnalyzed: schemaOptimizations.length,
      highPriorityIssues: performance.recommendations.filter(r => r.priority === 'high').length,
      mediumPriorityIssues: performance.recommendations.filter(r => r.priority === 'medium').length
    },
    performance,
    schemaOptimizations
  };
  
  // Save the report
  try {
    const REPORTS_DIR = path.join(__dirname, '../../../data/logs/performance-reports');
    await fs.mkdir(REPORTS_DIR, { recursive: true });
    
    const timestamp = new Date().toISOString().replace(/[:\.]/g, '-');
    const reportPath = path.join(REPORTS_DIR, `validation-optimization-${timestamp}.json`);
    
    await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
    console.log(`Validation optimization report saved to ${reportPath}`);
    
    return { ...report, reportPath };
  } catch (err) {
    console.error('Error saving optimization report:', err);
    return report;
  }
}

/**
 * Update the performance analyzer configuration
 * @param {Object} newConfig - New configuration values
 * @returns {Object} - Updated configuration
 */
function updateConfig(newConfig) {
  if (newConfig.thresholds) {
    config.thresholds = {
      ...config.thresholds,
      ...newConfig.thresholds
    };
  }
  
  if (newConfig.analysis) {
    config.analysis = {
      ...config.analysis,
      ...newConfig.analysis
    };
  }
  
  return { ...config };
}

/**
 * Get the current performance analyzer configuration
 * @returns {Object} - Current configuration
 */
function getConfig() {
  return { ...config };
}

module.exports = {
  analyzePerformance,
  getSchemaOptimizationDetails,
  generateOptimizationReport,
  updateConfig,
  getConfig
};