/**
 * Test App Setup Utility
 * 
 * Provides utilities for properly setting up the Express app in test environments
 */

/**
 * Setup the app for integration testing
 * @returns {Promise<Object>} The initialized Express app
 */
async function setupTestApp() {
  // Ensure test environment is set
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-integration-tests';
  
  // Clear require cache to ensure fresh app instance
  const appPath = require.resolve('../src/index');
  if (require.cache[appPath]) {
    delete require.cache[appPath];
  }
  
  // Import and initialize app
  const app = require('../src/index');
  
  // Wait for app to fully initialize
  // This gives time for database connections, schema loading, etc.
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  return app;
}

/**
 * Cleanup app after testing
 * @param {Object} app - The Express app instance
 */
async function teardownTestApp(app) {
  if (app && typeof app.close === 'function') {
    await new Promise(resolve => {
      app.close(resolve);
    });
  }
}

/**
 * Create a standardized test environment setup
 */
function setupTestEnvironment() {
  // Set required environment variables
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-integration-tests';
  process.env.SKIP_DB_INIT = 'false'; // We want DB for integration tests
  process.env.ENABLE_VALIDATION_MONITORING = 'false'; // Disable monitoring in tests
  
  // Disable console logs during tests unless explicitly enabled
  if (!process.env.ENABLE_TEST_LOGS) {
    const originalConsoleLog = console.log;
    const originalConsoleError = console.error;
    
    console.log = jest.fn();
    console.error = (...args) => {
      // Only show actual errors, not routine messages
      if (args.some(arg => 
        typeof arg === 'string' && 
        (arg.includes('Error') || arg.includes('Failed') || arg.includes('error'))
      )) {
        originalConsoleError(...args);
      }
    };
    
    // Restore console on process exit
    process.on('exit', () => {
      console.log = originalConsoleLog;
      console.error = originalConsoleError;
    });
  }
}

module.exports = {
  setupTestApp,
  teardownTestApp,
  setupTestEnvironment
};