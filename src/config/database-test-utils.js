// Test database configuration
const path = require('path');

// Mock database class for testing
class MockDatabase {
  constructor() {
    this.data = new Map();
    this.connected = false;
  }

  async connect() {
    this.connected = true;
    return this;
  }

  async disconnect() {
    this.connected = false;
    this.data.clear();
  }

  // Mock SQLite methods
  async get(query, params) {
    // Simple mock implementation
    return null;
  }

  async all(query, params) {
    // Simple mock implementation
    return [];
  }

  async run(query, params) {
    // Simple mock implementation
    return { lastID: 1, changes: 1 };
  }

  async exec(query) {
    // Simple mock implementation
    return true;
  }

  // Mock transaction support
  async serialize(callback) {
    if (callback) callback();
  }

  async parallelize(callback) {
    if (callback) callback();
  }
}

// Create singleton instance
let mockDb = null;

const getTestDatabase = () => {
  if (!mockDb) {
    mockDb = new MockDatabase();
  }
  return mockDb;
};

// Mock the actual database module
jest.mock('../data/db', () => ({
  db: getTestDatabase(),
  initDatabase: jest.fn().mockResolvedValue(true),
  closeDatabase: jest.fn().mockResolvedValue(true)
}));

// Mock repository base class to use mock database
jest.mock('../data/repositories/BaseRepository', () => {
  const mockDb = getTestDatabase();
  
  return class BaseRepository {
    constructor(tableName) {
      this.tableName = tableName;
      this.db = mockDb;
    }

    async findAll(conditions = {}) {
      return [];
    }

    async findOne(conditions) {
      return null;
    }

    async findById(id) {
      return null;
    }

    async create(data) {
      return { id: Math.random().toString(36), ...data };
    }

    async update(id, data) {
      return { id, ...data };
    }

    async delete(id) {
      return true;
    }

    async count(conditions = {}) {
      return 0;
    }

    async exists(conditions) {
      return false;
    }
  };
});

// Export test database utilities
module.exports = {
  getTestDatabase,
  MockDatabase,
  
  // Setup test database
  setupTestDatabase: async () => {
    const sqlite3 = require('sqlite3').verbose();
    const db = new sqlite3.Database(':memory:');
    
    // Read and execute the consolidated schema
    const fs = require('fs');
    const schemaPath = path.join(__dirname, '../../migrations/000_consolidated_schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    // Read the missing tables migration
    const missingTablesMigrationPath = path.join(__dirname, '../../migrations/001_add_missing_tables.sql');
    const missingTablesMigration = fs.readFileSync(missingTablesMigrationPath, 'utf8');
    
    return new Promise((resolve, reject) => {
      // Execute schema first
      db.exec(schema, (err) => {
        if (err) {
          reject(err);
          return;
        }
        
        // Then execute missing tables migration
        db.exec(missingTablesMigration, (err) => {
          if (err) reject(err);
          else resolve({ db });
        });
      });
    });
  },
  
  // Teardown test database
  teardownTestDatabase: async (db) => {
    if (db) {
      return new Promise((resolve) => {
        db.close((err) => {
          if (err) console.error('Error closing test database:', err);
          resolve();
        });
      });
    }
  },
  
  // Helper to reset database between tests
  resetTestDatabase: async () => {
    const db = getTestDatabase();
    await db.disconnect();
    await db.connect();
  },
  
  // Helper to seed test data
  seedTestData: async (data) => {
    const db = getTestDatabase();
    // Implement seeding logic as needed
    return true;
  },
  
  // Mock data generators
  generateMockProblem: (overrides = {}) => ({
    id: Math.random().toString(36),
    title: 'Test Problem',
    content: 'Test content',
    difficulty: 2,
    type: 'official',
    tags: ['algebra'],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides
  }),
  
  generateMockUser: (overrides = {}) => ({
    id: Math.random().toString(36),
    email: `test${Date.now()}@example.com`,
    username: `testuser${Date.now()}`,
    password: 'hashed_password',
    roles: ['user'],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides
  }),
  
  generateMockExam: (overrides = {}) => ({
    id: Math.random().toString(36),
    title: 'Test Exam',
    type: 'official',
    problems: [],
    duration: 120,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides
  })
};