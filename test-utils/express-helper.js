// Express test helper utilities
const express = require('express');
const jwt = require('jsonwebtoken');

/**
 * Creates a minimal Express app for testing
 * @param {Object} options - Configuration options
 * @returns {Express} Express app instance
 */
function createTestApp(options = {}) {
  const app = express();
  
  // Basic middleware
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  
  // Add test-specific middleware
  if (options.middleware) {
    options.middleware.forEach(mw => app.use(mw));
  }
  
  // Add error handler
  app.use((err, req, res, next) => {
    console.error('Test app error:', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
      ...(process.env.NODE_ENV === 'test' && { stack: err.stack })
    });
  });
  
  return app;
}

/**
 * Creates auth middleware for testing
 * @param {Object} options - Auth options
 * @returns {Function} Express middleware
 */
function createAuthMiddleware(options = {}) {
  return (req, res, next) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }
    
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded;
      next();
    } catch (error) {
      return res.status(401).json({ error: 'Invalid token' });
    }
  };
}

/**
 * Creates a mock controller for testing routes
 * @param {Object} methods - Controller methods to mock
 * @returns {Object} Mocked controller
 */
function createMockController(methods = {}) {
  const defaultMethods = {
    findAll: async (req, res) => res.json([]),
    findOne: async (req, res) => res.json({}),
    create: async (req, res) => res.status(201).json({ id: '123' }),
    update: async (req, res) => res.json({ updated: true }),
    delete: async (req, res) => res.status(204).send()
  };
  
  return { ...defaultMethods, ...methods };
}

/**
 * Creates mock request object
 * @param {Object} overrides - Properties to override
 * @returns {Object} Mock request
 */
function createMockRequest(overrides = {}) {
  return {
    params: {},
    query: {},
    body: {},
    headers: {},
    user: null,
    ...overrides
  };
}

/**
 * Creates mock response object
 * @returns {Object} Mock response with spy functions
 */
function createMockResponse() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    send: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    cookie: jest.fn().mockReturnThis(),
    clearCookie: jest.fn().mockReturnThis(),
    redirect: jest.fn().mockReturnThis(),
    locals: {}
  };
  return res;
}

/**
 * Wraps async route handlers for testing
 * @param {Function} handler - Async route handler
 * @returns {Function} Wrapped handler
 */
function asyncHandler(handler) {
  return async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (error) {
      next(error);
    }
  };
}

module.exports = {
  createTestApp,
  createAuthMiddleware,
  createMockController,
  createMockRequest,
  createMockResponse,
  asyncHandler
};