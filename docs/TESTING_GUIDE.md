# Server-Side Testing Guide

This guide provides best practices and examples for writing tests in the math-project-server.

## Table of Contents
1. [Test Structure](#test-structure)
2. [Running Tests](#running-tests)
3. [Unit Testing](#unit-testing)
4. [Integration Testing](#integration-testing)
5. [Test Utilities](#test-utilities)
6. [Mocking Strategies](#mocking-strategies)
7. [Best Practices](#best-practices)
8. [Common Patterns](#common-patterns)

## Test Structure

```
__tests__/
├── unit/
│   ├── controllers/    # Controller unit tests
│   ├── services/       # Service unit tests
│   ├── middleware/     # Middleware unit tests
│   └── models/         # Model unit tests
├── integration/        # Integration tests
└── e2e/               # End-to-end tests
```

## Running Tests

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test types
npm run test:unit
npm run test:integration
npm run test:e2e

# Run tests for specific modules
npm run test:controllers
npm run test:services
npm run test:middleware

# Watch mode
npm run test:watch
```

## Unit Testing

Unit tests focus on testing individual components in isolation.

### Testing Controllers

```javascript
// __tests__/unit/controllers/exampleController.unit.test.js
const controller = require('../../../src/controllers/exampleController');
const service = require('../../../src/services/exampleService');
const { createMockRequest, createMockResponse } = require('../../../test-utils');

jest.mock('../../../src/services/exampleService');

describe('ExampleController', () => {
  let req, res;
  
  beforeEach(() => {
    jest.clearAllMocks();
    req = createMockRequest();
    res = createMockResponse();
  });
  
  describe('getExample', () => {
    it('should return data successfully', async () => {
      // Arrange
      const mockData = { id: 1, name: 'Test' };
      service.getById.mockResolvedValue(mockData);
      req.params = { id: '1' };
      
      // Act
      await controller.getExample(req, res);
      
      // Assert
      expect(service.getById).toHaveBeenCalledWith('1');
      expect(res.json).toHaveBeenCalledWith(mockData);
    });
    
    it('should handle errors', async () => {
      // Arrange
      service.getById.mockRejectedValue(new Error('Not found'));
      req.params = { id: '999' };
      
      // Act
      await controller.getExample(req, res);
      
      // Assert
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Not found' });
    });
  });
});
```

### Testing Services

```javascript
// __tests__/unit/services/exampleService.unit.test.js
const service = require('../../../src/services/exampleService');
const Repository = require('../../../src/data/repositories/ExampleRepository');

jest.mock('../../../src/data/repositories/ExampleRepository');

describe('ExampleService', () => {
  let mockRepository;
  
  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn()
    };
    Repository.mockImplementation(() => mockRepository);
  });
  
  describe('business logic', () => {
    it('should transform data correctly', async () => {
      // Arrange
      const rawData = { id: 1, name: 'test' };
      mockRepository.findById.mockResolvedValue(rawData);
      
      // Act
      const result = await service.getProcessedData(1);
      
      // Assert
      expect(result).toEqual({
        ...rawData,
        processed: true,
        timestamp: expect.any(Date)
      });
    });
  });
});
```

## Integration Testing

Integration tests verify that multiple components work together correctly.

### Example Integration Test

```javascript
// __tests__/integration/feature.integration.test.js
const request = require('supertest');
const { createTestApp } = require('../../test-utils');

describe('Feature Integration', () => {
  let app;
  
  beforeEach(() => {
    // Create isolated app instance
    app = createTestApp();
    
    // Add routes
    app.use('/api', require('../../src/router/featureRoutes'));
  });
  
  it('should complete a full user flow', async () => {
    // Step 1: Create resource
    const createResponse = await request(app)
      .post('/api/resources')
      .send({ name: 'Test Resource' });
    
    expect(createResponse.status).toBe(201);
    const { id } = createResponse.body;
    
    // Step 2: Retrieve resource
    const getResponse = await request(app)
      .get(`/api/resources/${id}`);
    
    expect(getResponse.status).toBe(200);
    expect(getResponse.body.name).toBe('Test Resource');
  });
});
```

## Test Utilities

The project provides several utilities in `test-utils/`:

### Express Helpers
```javascript
const { createTestApp, createAuthMiddleware } = require('./test-utils');

// Create isolated Express app
const app = createTestApp({
  middleware: [authMiddleware]
});
```

### Data Factories
```javascript
const { createTestProblem, createTestUser } = require('./test-utils');

// Generate test data
const problem = createTestProblem({
  difficulty: 3,
  type: 'official'
});
```

### Mock Services
```javascript
const { mockAuthService, resetAllMocks } = require('./test-utils');

// Use pre-configured mocks
mockAuthService.validateCredentials.mockResolvedValue({
  user: testUser,
  token: 'test-token'
});
```

## Mocking Strategies

### 1. Mock External Dependencies
```javascript
// Mock database
jest.mock('../src/data/db', () => ({
  db: mockDatabase,
  initDatabase: jest.fn()
}));

// Mock external APIs
jest.mock('openai', () => ({
  OpenAI: jest.fn(() => mockOpenAI)
}));
```

### 2. Use Dependency Injection
```javascript
// Service accepts repository as parameter
class ExampleService {
  constructor(repository = new Repository()) {
    this.repository = repository;
  }
}

// Easy to mock in tests
const mockRepo = { findAll: jest.fn() };
const service = new ExampleService(mockRepo);
```

### 3. Mock File System Operations
```javascript
jest.mock('fs/promises', () => ({
  readFile: jest.fn(),
  writeFile: jest.fn(),
  unlink: jest.fn()
}));
```

## Best Practices

### 1. Test Organization
- One test file per module
- Group related tests with `describe` blocks
- Use descriptive test names
- Follow AAA pattern: Arrange, Act, Assert

### 2. Test Independence
- Each test should be independent
- Use `beforeEach` to reset state
- Clean up after tests with `afterEach`
- Don't rely on test execution order

### 3. Mock Management
```javascript
beforeEach(() => {
  jest.clearAllMocks(); // Clear call history
  jest.resetAllMocks(); // Reset mock implementation
});
```

### 4. Assertions
```javascript
// Be specific with assertions
expect(response.status).toBe(200); // Not just truthy
expect(result).toEqual(expected); // Deep equality
expect(array).toHaveLength(5); // Specific length
expect(fn).toHaveBeenCalledWith(arg1, arg2); // Exact arguments
```

### 5. Error Testing
```javascript
// Test both success and failure cases
it('should handle database errors', async () => {
  mockDb.query.mockRejectedValue(new Error('Connection failed'));
  
  await expect(service.getData()).rejects.toThrow('Connection failed');
});
```

### 6. Async Testing
```javascript
// Always await async operations
it('should handle async operations', async () => {
  const promise = service.asyncOperation();
  
  await expect(promise).resolves.toBe('success');
  // or
  const result = await service.asyncOperation();
  expect(result).toBe('success');
});
```

## Common Patterns

### Testing Authentication
```javascript
// Create authenticated request
const token = createToken({ id: 1, roles: ['admin'] });

const response = await request(app)
  .get('/api/protected')
  .set('Authorization', `Bearer ${token}`);
```

### Testing Validation
```javascript
it('should validate input', async () => {
  const invalidData = { /* missing required fields */ };
  
  const response = await request(app)
    .post('/api/resources')
    .send(invalidData);
  
  expect(response.status).toBe(400);
  expect(response.body.errors).toBeDefined();
});
```

### Testing Database Transactions
```javascript
it('should rollback on error', async () => {
  mockDb.transaction.mockImplementation(async (callback) => {
    try {
      return await callback();
    } catch (error) {
      // Rollback behavior
      throw error;
    }
  });
  
  // Test transaction rollback
});
```

### Testing File Uploads
```javascript
const response = await request(app)
  .post('/api/upload')
  .attach('file', 'path/to/test/file.jpg')
  .field('description', 'Test file');
```

## Coverage Requirements

Aim for the following coverage targets:

- **Statements**: 80%+
- **Branches**: 75%+
- **Functions**: 80%+
- **Lines**: 80%+

Critical paths (authentication, payments, data integrity) should have >90% coverage.

## Continuous Integration

Tests run automatically on:
- Pull requests
- Commits to main branch
- Nightly builds

Failed tests block deployment to ensure quality.

## Debugging Tests

```bash
# Run specific test file
npm test -- auth.test.js

# Run tests matching pattern
npm test -- --testNamePattern="should login"

# Debug with Node inspector
node --inspect-brk node_modules/.bin/jest --runInBand

# Show console output
TEST_CONSOLE=true npm test
```

## Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Supertest Documentation](https://github.com/visionmedia/supertest)
- [Testing Best Practices](https://github.com/goldbergyoni/javascript-testing-best-practices)