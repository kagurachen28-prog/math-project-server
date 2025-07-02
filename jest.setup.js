// Global test setup for Jest
// This file is run once before all tests

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_testing';
process.env.PORT = 0; // Use random port for tests

// Silence console logs during tests unless explicitly needed
if (process.env.TEST_CONSOLE !== 'true') {
  global.console = {
    ...console,
    log: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
  };
}

// Set test timeouts
jest.setTimeout(10000); // 10 seconds for async operations

// Clean up after all tests
afterAll(() => {
  jest.clearAllTimers();
});

// Global test utilities
global.testUtils = {
  // Create test JWT token
  createToken: (payload = {}) => {
    const jwt = require('jsonwebtoken');
    const defaultPayload = {
      id: 1,
      email: 'test@example.com',
      roles: ['user'],
      ...payload
    };
    return jwt.sign(defaultPayload, process.env.JWT_SECRET, { expiresIn: '1h' });
  },

  // Create admin token
  createAdminToken: () => {
    return global.testUtils.createToken({
      id: 1,
      email: 'admin@example.com',
      roles: ['admin']
    });
  },

  // Create user token
  createUserToken: (userId = 2) => {
    return global.testUtils.createToken({
      id: userId,
      email: `user${userId}@example.com`,
      roles: ['user']
    });
  },

  // Wait for async operations
  wait: (ms) => new Promise(resolve => setTimeout(resolve, ms)),

  // Clean up database connections
  cleanupDatabase: async () => {
    // This will be implemented when we add database mocks
    return Promise.resolve();
  }
};