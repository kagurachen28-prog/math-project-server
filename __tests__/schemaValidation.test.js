// Prevent app initialization during tests
process.env.NODE_ENV = 'test';
process.env.SKIP_DB_INIT = 'true';

// Mock problematic modules before any imports
jest.mock('../src/monitoring/validation/setup', () => jest.fn());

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

// Define mockUserSchema first
const mockUserSchema = {
  jsonSchema: {
    type: 'object',
    required: ['email', 'provider'],
    properties: {
      email: { type: 'string', format: 'email' },
      provider: { type: 'string', enum: ['local', 'google', 'apple', 'wechat'] },
      name: { type: 'string' }
    }
  }
};

// Mock the schema validator
jest.mock('../data/utils/schema-validator', () => ({
  validateData: jest.fn().mockImplementation((schemaName, data) => {
    // Simple validation logic for testing
    if (schemaName === 'test_model') {
      const valid = data.name && typeof data.name === 'string';
      return {
        valid,
        errors: valid ? [] : [{ message: 'Invalid name' }]
      };
    }
    return { valid: true, errors: [] };
  }),
  validateWithFriendlyErrors: jest.fn().mockImplementation((schemaName, data) => {
    // Simple validation logic for testing
    if (schemaName === 'test_model') {
      const valid = data.name && typeof data.name === 'string';
      return {
        valid,
        errors: valid ? [] : [{ field: 'name', message: 'Invalid name' }]
      };
    }
    return { valid: true, errors: [] };
  })
}));

jest.mock('../data/utils/schema-loader', () => ({
  loadSchemas: jest.fn().mockReturnValue({}),
  loadAllSchemas: jest.fn().mockReturnValue({}),
  getAllSchemas: jest.fn().mockReturnValue({}),
  getSchema: jest.fn().mockImplementation((schemaName) => {
    if (schemaName === 'user') {
      return {
        jsonSchema: {
          type: 'object',
          required: ['email', 'provider'],
          properties: {
            email: { type: 'string', format: 'email' },
            provider: { type: 'string', enum: ['local', 'google', 'apple', 'wechat'] },
            name: { type: 'string' }
          }
        }
      };
    }
    return null;
  }),
  schemas: {}
}));


/**
 * Schema Validation Tests
 * 
 * Tests for schema validation middleware and model validation logic
 */

const { validateSchema } = require('../src/middleware/schemaValidation');
const BaseModel = require('../src/models/BaseModel');
const UserModel = require('../src/models/UserModel');
const ExamResultModel = require('../src/models/ExamResultModel');
const { ValidationError } = require('../src/middleware/errors/errorClasses');

// Mock Express req, res, next objects
const mockRequest = (body = {}) => ({ body });
const mockResponse = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};
const mockNext = jest.fn();

describe('Schema Validation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Validation Middleware', () => {
    // The schema-loader mock is already set up at the top of the file

    test('should pass validation with valid data', () => {
      const middleware = validateSchema('user');
      const req = mockRequest({
        email: 'test@example.com',
        provider: 'local',
        name: 'Test User'
      });
      const res = mockResponse();

      try {
        middleware(req, res, mockNext);
      } catch (error) {
        console.error('Middleware error:', error);
      }

      // Check if it returned a 500 error
      if (res.status.mock.calls.length > 0) {
        console.log('Response status:', res.status.mock.calls[0][0]);
        console.log('Response json:', res.json.mock.calls[0][0]);
      }

      expect(mockNext).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });

    test('should return 400 for invalid data', () => {
      const middleware = validateSchema('user');
      const req = mockRequest({
        // Missing required 'provider' field
        email: 'test@example.com'
      });
      const res = mockResponse();

      middleware(req, res, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        status: 'error',
        code: 'VALIDATION_ERROR'
      }));
    });

    test('should validate email format', () => {
      const middleware = validateSchema('user');
      const req = mockRequest({
        email: 'not-an-email',
        provider: 'local'
      });
      const res = mockResponse();

      middleware(req, res, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          details: expect.arrayContaining([
            expect.objectContaining({ field: 'email' })
          ])
        })
      );
    });

    test('should validate enum values', () => {
      const middleware = validateSchema('user');
      const req = mockRequest({
        email: 'test@example.com',
        provider: 'invalid-provider'
      });
      const res = mockResponse();

      middleware(req, res, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          details: expect.arrayContaining([
            expect.objectContaining({ field: 'provider' })
          ])
        })
      );
    });
  });

  describe('BaseModel Validation', () => {
    // Import the mocked db module
    const db = require('../src/data/db');
    
    test('should validate data before creation', async () => {
      const model = new BaseModel('test_table', 'test_model');
      
      // Valid data should pass
      await expect(model.create({ name: 'Test' }))
        .resolves.toEqual(expect.objectContaining({ id: 1, name: 'Test' }));
      
      // Invalid data should throw ValidationError
      await expect(model.create({ name: 123 }))
        .rejects.toEqual(expect.objectContaining({ 
          code: 'SCHEMA_VALIDATION_ERROR' 
        }));
    });

    test('should validate data before update', async () => {
      const model = new BaseModel('test_table', 'test_model');
      
      // Valid data should pass
      await expect(model.update(1, { name: 'Updated' }))
        .resolves.toEqual(expect.objectContaining({ id: 1, name: 'Updated' }));
      
      // Invalid data should throw ValidationError
      await expect(model.update(1, { name: null }))
        .rejects.toEqual(expect.objectContaining({ 
          code: 'SCHEMA_VALIDATION_ERROR' 
        }));
    });
  });

  describe('User Model Integration', () => {
    // This test requires more extensive mocking
    // For simplicity, we'll just verify the model exists with expected methods
    test('should have required user model methods with validation', () => {
      expect(UserModel).toBeDefined();
      expect(typeof UserModel.createUser).toBe('function');
      expect(typeof UserModel.updateProfile).toBe('function');
      expect(typeof UserModel.validateCredentials).toBe('function');
    });
  });

  describe('Exam Result Model Integration', () => {
    // Verify the exam result model has expected methods
    test('should have required exam result model methods with validation', () => {
      expect(ExamResultModel).toBeDefined();
      expect(typeof ExamResultModel.submitResult).toBe('function');
      expect(typeof ExamResultModel.gradeResult).toBe('function');
      expect(typeof ExamResultModel.getAnalytics).toBe('function');
    });
  });
});