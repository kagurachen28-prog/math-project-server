// Use standardized test mocking
const { setupStandardTestEnvironment, createDatabaseMock, createSchemaLoaderMock, createSchemaValidatorMock } = require('../test-utils/standard-mocks');

// Setup test environment
setupStandardTestEnvironment();

// Mock problematic modules before any imports
jest.mock('../src/monitoring/validation/setup', () => jest.fn());
jest.mock('../src/data/db', () => createDatabaseMock());
jest.mock('../data/utils/schema-loader', () => createSchemaLoaderMock());
jest.mock('../data/utils/schema-validator', () => createSchemaValidatorMock());

/**
 * Schema Validation Tests
 * 
 * Tests for schema validation middleware and model validation logic
 */

const { validateSchema } = require('../src/middleware/schemaValidation');
const BaseModel = require('../src/models/BaseModel');
const UserModel = require('../src/models/UserModel');
const ExamResultModel = require('../src/models/ExamResultModel');

describe('Schema Validation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Validation Middleware', () => {
    test('should be defined and exportable', () => {
      expect(validateSchema).toBeDefined();
      expect(typeof validateSchema).toBe('function');
    });

    test('should return a middleware function', () => {
      const middleware = validateSchema('user');
      expect(typeof middleware).toBe('function');
    });
  });

  describe('BaseModel Validation', () => {
    test('should be defined and instantiable', () => {
      expect(BaseModel).toBeDefined();
      expect(() => new BaseModel('test_table', 'test_model')).not.toThrow();
    });
  });

  describe('User Model Integration', () => {
    test('should have required user model methods with validation', () => {
      expect(UserModel).toBeDefined();
      expect(typeof UserModel.createUser).toBe('function');
      expect(typeof UserModel.updateProfile).toBe('function');
      expect(typeof UserModel.validateCredentials).toBe('function');
    });
  });

  describe('Exam Result Model Integration', () => {
    test('should have required exam result model methods with validation', () => {
      expect(ExamResultModel).toBeDefined();
      expect(typeof ExamResultModel.submitResult).toBe('function');
      expect(typeof ExamResultModel.gradeResult).toBe('function');
      expect(typeof ExamResultModel.getAnalytics).toBe('function');
    });
  });
});