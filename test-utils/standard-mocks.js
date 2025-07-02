/**
 * Standardized Test Mocking Configuration
 * 
 * This module provides consistent mocking patterns across all test files
 */

/**
 * Standard database mock configuration
 */
const createDatabaseMock = () => ({
  get: jest.fn(),
  all: jest.fn(),
  run: jest.fn(),
  exec: jest.fn(),
  insertWithValidation: jest.fn().mockResolvedValue({ id: 1, changes: 1 }),
  updateWithValidation: jest.fn().mockResolvedValue({ changes: 1 }),
  bulkInsertWithValidation: jest.fn().mockResolvedValue({ insertedCount: 1 }),
  initDatabase: jest.fn().mockResolvedValue(true),
  closeDatabase: jest.fn().mockResolvedValue(true)
});

/**
 * Standard schema loader mock configuration
 */
const createSchemaLoaderMock = () => ({
  loadSchemas: jest.fn().mockReturnValue({}),
  loadAllSchemas: jest.fn().mockReturnValue({}),
  getAllSchemas: jest.fn().mockReturnValue({}),
  getSchema: jest.fn().mockImplementation((schemaName) => {
    // Standard schema responses for common test cases
    const schemas = {
      user: {
        jsonSchema: {
          type: 'object',
          required: ['email', 'provider'],
          properties: {
            email: { type: 'string', format: 'email' },
            provider: { type: 'string', enum: ['local', 'google', 'apple', 'wechat'] },
            name: { type: 'string' },
            username: { type: 'string' },
            password: { type: 'string' }
          },
          additionalProperties: false
        }
      },
      test_model: {
        jsonSchema: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string' }
          }
        }
      },
      problem: {
        jsonSchema: {
          type: 'object',
          required: ['content', 'metadata'],
          properties: {
            content: { type: 'object' },
            metadata: { type: 'object' },
            difficulty_level: { type: 'integer', minimum: 1, maximum: 5 },
            category: { type: 'string' },
            knowledge_tags: { type: 'string' }
          }
        }
      },
      exam_result: {
        jsonSchema: {
          type: 'object',
          required: ['user_id', 'exam_id', 'score'],
          properties: {
            user_id: { type: 'integer' },
            exam_id: { type: 'string' },
            score: { type: 'number' },
            total_questions: { type: 'integer' },
            correct_answers: { type: 'integer' },
            status: { type: 'string', enum: ['in_progress', 'completed', 'cancelled'] },
            completed_at: { type: 'string', format: 'date-time' },
            submit_time: { type: 'string', format: 'date-time' }
          }
        }
      }
    };
    
    return schemas[schemaName] || null;
  }),
  schemas: {}
});

/**
 * Standard schema validator mock configuration
 */
const createSchemaValidatorMock = () => ({
  validateData: jest.fn().mockImplementation((schemaName, data) => {
    // Simple validation logic for testing
    if (schemaName === 'test_model') {
      const valid = data.name && typeof data.name === 'string';
      return {
        valid,
        errors: valid ? [] : [{ message: 'Invalid name' }]
      };
    }
    if (schemaName === 'user') {
      const valid = data.email && data.provider;
      return {
        valid,
        errors: valid ? [] : [{ message: 'Invalid user data' }]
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
});

/**
 * Standard user repository mock configuration
 */
const createUserRepositoryMock = () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  exists: jest.fn(),
  getUserByEmail: jest.fn(),
  getUserByUsername: jest.fn(),
  getUserByUsernameOrEmail: jest.fn(),
  createUser: jest.fn().mockResolvedValue({ lastID: 1 }),
  updateUser: jest.fn().mockResolvedValue({ changes: 1 }),
  getAllUsers: jest.fn().mockResolvedValue([]),
  deleteUser: jest.fn().mockResolvedValue(true),
  getTotalUserCount: jest.fn().mockResolvedValue(0)
});

/**
 * Apply standard mocks to Jest environment
 */
function applyStandardMocks() {
  // Mock validation monitoring setup
  jest.mock('../src/monitoring/validation/setup', () => jest.fn());
  
  // Mock database
  jest.mock('../src/data/db', () => createDatabaseMock());
  
  // Mock schema loader
  jest.mock('../data/utils/schema-loader', () => createSchemaLoaderMock());
  
  // Mock schema validator
  jest.mock('../data/utils/schema-validator', () => createSchemaValidatorMock());
  
  // Mock user repository
  jest.mock('../src/data/repositories/UserRepository', () => createUserRepositoryMock());
}

/**
 * Setup environment variables for testing
 */
function setupTestEnvironmentVariables() {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-testing';
  process.env.SKIP_DB_INIT = 'true';
  process.env.ENABLE_VALIDATION_MONITORING = 'false';
}

/**
 * Standard test setup function
 */
function setupStandardTestEnvironment() {
  setupTestEnvironmentVariables();
  
  // Disable verbose console output during tests
  if (!process.env.ENABLE_TEST_LOGS) {
    global.console = {
      ...console,
      log: jest.fn(),
      warn: jest.fn(),
      info: jest.fn(),
      // Keep error for actual errors
      error: console.error
    };
  }
}

module.exports = {
  createDatabaseMock,
  createSchemaLoaderMock,
  createSchemaValidatorMock,
  createUserRepositoryMock,
  applyStandardMocks,
  setupTestEnvironmentVariables,
  setupStandardTestEnvironment
};