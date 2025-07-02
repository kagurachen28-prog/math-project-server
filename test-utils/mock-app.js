/**
 * Mock app module to prevent full app initialization during tests
 * This replaces the actual app import in tests
 */

const express = require('express');

// Create a simple Express app without database initialization
const createMockApp = () => {
  const app = express();
  
  // Basic middleware
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  
  // Mock auth middleware
  app.use((req, res, next) => {
    // Extract user from token if present
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '');
      // Simple mock user based on token content
      if (token.includes('admin')) {
        req.user = { id: 1, email: 'admin@example.com', roles: ['admin'] };
      } else if (token.includes('user')) {
        req.user = { id: 2, email: 'user@example.com', roles: ['user'] };
      }
    }
    next();
  });
  
  return app;
};

// Mock the app module
jest.mock('../src/index', () => createMockApp());
jest.mock('../index', () => createMockApp());

// Also mock the database to prevent connections
jest.mock('../src/data/db', () => ({
  db: {
    get: jest.fn(),
    all: jest.fn(),
    run: jest.fn(),
    exec: jest.fn()
  },
  initDatabase: jest.fn().mockResolvedValue(true),
  closeDatabase: jest.fn().mockResolvedValue(true)
}));

// Mock schema loader to prevent file system access
jest.mock('../data/utils/schema-loader', () => ({
  loadSchemas: jest.fn().mockReturnValue({}),
  getSchema: jest.fn().mockReturnValue(null)
}));

// Mock monitoring setup
jest.mock('../src/monitoring/validation/setup', () => ({
  setupValidationMonitoring: jest.fn(),
  setupMonitoring: jest.fn()
}));

module.exports = {
  createMockApp
};