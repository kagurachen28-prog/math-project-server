/**
 * Knowledge Points API Performance Monitoring
 * 
 * This script measures database query performance and API response times
 * for the internationalized knowledge points endpoints.
 */

const axios = require('axios');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

// Configuration
const config = {
  apiBaseUrl: 'http://localhost:8888/api',
  dbPath: '../data/knowledge.db',
  logDir: './logs',
  languages: ['en', 'cn'],
  sampleSize: 10, // Number of times to run each test for averaging
  endpoints: [
    { name: 'Get Categories', path: '/knowledge/categories' },
    { name: 'Get Subcategories (Algebra)', path: '/knowledge/subcategories/algebra' },
    { name: 'Get Knowledge Points (Algebra)', path: '/knowledge/knowledge-points/algebra' },
    { name: 'Get Knowledge Points (Algebra, Linear Equations)', path: '/knowledge/knowledge-points/algebra?subcategory=linear_equations' },
    { name: 'Get Single Knowledge Point', path: '/knowledge/knowledge-point/1' }
  ],
  dbQueries: [
    { 
      name: 'Categories Count', 
      query: 'SELECT COUNT(*) FROM knowledge_points' 
    },
    { 
      name: 'Subcategories by Category', 
      query: 'SELECT COUNT(DISTINCT subcategory_key) FROM knowledge_points WHERE category_key = ?',
      params: ['algebra']
    },
    { 
      name: 'Knowledge Points by Category', 
      query: 'SELECT COUNT(*) FROM knowledge_points WHERE category_key = ?',
      params: ['algebra']
    },
    { 
      name: 'Knowledge Points by Subcategory', 
      query: 'SELECT COUNT(*) FROM knowledge_points WHERE category_key = ? AND subcategory_key = ?',
      params: ['algebra', 'linear_equations']
    },
    { 
      name: 'Knowledge Points i18n Lookup', 
      query: `SELECT 
        kp.id, kp.category_key, kp.subcategory_key,
        i18n.title, i18n.description
        FROM knowledge_points kp
        JOIN knowledge_points_i18n i18n ON kp.id = i18n.knowledge_point_id
        WHERE kp.category_key = ? AND i18n.lang_code = ?
        LIMIT 5`,
      params: ['algebra', 'en']
    }
  ]
};

// Ensure log directory exists
if (!fs.existsSync(config.logDir)) {
  fs.mkdirSync(config.logDir, { recursive: true });
}

// Create a log file with timestamp
const timestamp = new Date().toISOString().replace(/:/g, '-').split('.')[0];
const logFile = path.join(config.logDir, `perf_log_${timestamp}.json`);

// Open the database
const db = new sqlite3.Database(config.dbPath, sqlite3.OPEN_READONLY, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  }
  console.log('Connected to the database');
});

/**
 * Run a database query and measure its execution time
 * @param {Object} queryInfo - Object containing query and params
 * @returns {Promise<Object>} Performance results
 */
const runDatabaseQuery = (queryInfo) => {
  return new Promise((resolve) => {
    const startTime = performance.now();
    
    const callback = (err, rows) => {
      const endTime = performance.now();
      const executionTime = endTime - startTime;
      
      if (err) {
        console.error(`Error running query "${queryInfo.name}":`, err.message);
        resolve({
          name: queryInfo.name,
          success: false,
          error: err.message,
          executionTime
        });
        return;
      }
      
      resolve({
        name: queryInfo.name,
        success: true,
        rowCount: Array.isArray(rows) ? rows.length : (rows && typeof rows === 'object' ? 1 : 0),
        executionTime
      });
    };
    
    if (queryInfo.params) {
      db.all(queryInfo.query, queryInfo.params, callback);
    } else {
      db.all(queryInfo.query, callback);
    }
  });
};

/**
 * Run an API request and measure its response time
 * @param {Object} endpointInfo - Object containing endpoint information
 * @param {string} language - Language code to test
 * @returns {Promise<Object>} Performance results
 */
const runApiRequest = async (endpointInfo, language) => {
  const url = `${config.apiBaseUrl}${endpointInfo.path}${endpointInfo.path.includes('?') ? '&' : '?'}lang=${language}`;
  
  try {
    const startTime = performance.now();
    const response = await axios.get(url);
    const endTime = performance.now();
    const responseTime = endTime - startTime;
    
    return {
      name: `${endpointInfo.name} (${language})`,
      url,
      success: true,
      status: response.status,
      responseTime,
      dataSize: JSON.stringify(response.data).length
    };
  } catch (error) {
    const endTime = performance.now();
    const responseTime = endTime - startTime;
    
    return {
      name: `${endpointInfo.name} (${language})`,
      url,
      success: false,
      status: error.response ? error.response.status : 'N/A',
      error: error.message,
      responseTime
    };
  }
};

/**
 * Run multiple iterations of the same test to get average performance
 * @param {Function} testFn - Test function to run
 * @param {number} iterations - Number of iterations
 * @returns {Promise<Object>} Aggregated results
 */
const runTestWithIterations = async (testFn, iterations) => {
  const results = [];
  
  for (let i = 0; i < iterations; i++) {
    const result = await testFn();
    results.push(result);
  }
  
  // Calculate average time
  const successfulResults = results.filter(r => r.success);
  const avgTime = successfulResults.length > 0
    ? successfulResults.reduce((sum, r) => sum + (r.responseTime || r.executionTime), 0) / successfulResults.length
    : null;
  
  // Pick a sample result and add average time
  const sampleResult = results[0];
  return {
    ...sampleResult,
    iterations,
    successRate: `${successfulResults.length}/${iterations}`,
    averageTime: avgTime
  };
};

/**
 * Main function to run all performance tests
 */
const runPerformanceTests = async () => {
  console.log('Starting performance tests...');
  const startTime = new Date();
  
  const results = {
    timestamp: startTime.toISOString(),
    environment: {
      nodeVersion: process.version,
      platform: process.platform,
      dbPath: config.dbPath,
      apiBaseUrl: config.apiBaseUrl
    },
    database: {
      queries: []
    },
    api: {
      endpoints: []
    }
  };
  
  // Run database query tests
  console.log('\nRunning database query tests...');
  for (const queryInfo of config.dbQueries) {
    console.log(`Testing query: ${queryInfo.name}`);
    const queryResults = await runTestWithIterations(
      () => runDatabaseQuery(queryInfo),
      config.sampleSize
    );
    results.database.queries.push(queryResults);
  }
  
  // Run API endpoint tests
  console.log('\nRunning API endpoint tests...');
  for (const endpointInfo of config.endpoints) {
    for (const language of config.languages) {
      console.log(`Testing endpoint: ${endpointInfo.name} (${language})`);
      const apiResults = await runTestWithIterations(
        () => runApiRequest(endpointInfo, language),
        config.sampleSize
      );
      results.api.endpoints.push(apiResults);
    }
  }
  
  // Calculate overall stats
  const endTime = new Date();
  results.totalDuration = endTime - startTime;
  
  // Write results to log file
  fs.writeFileSync(logFile, JSON.stringify(results, null, 2));
  console.log(`\nPerformance test completed in ${results.totalDuration}ms`);
  console.log(`Results written to ${logFile}`);
  
  // Close the database
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err.message);
    }
    console.log('Database connection closed');
  });
  
  // Print summary
  console.log('\nPerformance Summary:');
  console.log('-------------------');
  
  console.log('\nDatabase Query Performance:');
  results.database.queries.forEach(query => {
    console.log(`${query.name}: ${query.averageTime.toFixed(2)}ms (${query.successRate} success)`);
  });
  
  console.log('\nAPI Endpoint Performance:');
  results.api.endpoints.forEach(endpoint => {
    console.log(`${endpoint.name}: ${endpoint.averageTime.toFixed(2)}ms (${endpoint.successRate} success)`);
  });
};

// Run the tests
runPerformanceTests().catch(err => {
  console.error('Error running performance tests:', err);
  db.close();
});