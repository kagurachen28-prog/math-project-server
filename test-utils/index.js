// Central export for all test utilities

const expressHelper = require('./express-helper');
const dataFactory = require('./data-factory');
const mockServices = require('./mock-services');

module.exports = {
  // Express helpers
  ...expressHelper,
  
  // Data factories
  ...dataFactory,
  
  // Mock services
  ...mockServices,
  
  // Additional utilities
  waitFor: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
  
  // JWT token helpers (re-export from global test utils)
  createToken: global.testUtils?.createToken || (() => 'mock-token'),
  createAdminToken: global.testUtils?.createAdminToken || (() => 'mock-admin-token'),
  createUserToken: global.testUtils?.createUserToken || (() => 'mock-user-token'),
  
  // Database helpers
  resetDatabase: async () => {
    // Reset database state between tests
    const { resetTestDatabase } = require('../src/config/database-test-utils');
    return resetTestDatabase();
  },
  
  // Request helpers
  expectError: (response, statusCode, message) => {
    expect(response.status).toBe(statusCode);
    expect(response.body).toHaveProperty('error');
    if (message) {
      expect(response.body.error).toContain(message);
    }
  },
  
  expectSuccess: (response, statusCode = 200) => {
    expect(response.status).toBe(statusCode);
    expect(response.body).not.toHaveProperty('error');
  },
  
  // Validation helpers
  expectValidationError: (response, field) => {
    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('errors');
    if (field) {
      expect(response.body.errors).toHaveProperty(field);
    }
  }
};