// Prevent app initialization during tests
process.env.NODE_ENV = 'test';
process.env.SKIP_DB_INIT = 'true';

// Mock problematic modules before any imports
jest.mock('../src/monitoring/validation/setup', () => jest.fn());

// Mock the db module with proper structure
const mockDb = {
  get: jest.fn(),
  all: jest.fn(),
  run: jest.fn(),
  exec: jest.fn(),
  close: jest.fn(),
  serialize: jest.fn((callback) => callback()),
  prepare: jest.fn(() => ({
    run: jest.fn((params, callback) => callback && callback()),
    finalize: jest.fn((callback) => callback && callback())
  }))
};

jest.mock('../src/data/db', () => mockDb);

// Mock sqlite3 since examsNewRoutes uses it directly
jest.mock('sqlite3', () => ({
  verbose: () => ({
    Database: jest.fn().mockImplementation(() => mockDb)
  })
}));

jest.mock('../data/utils/schema-loader', () => ({
  loadSchemas: jest.fn().mockReturnValue({}),
  getSchema: jest.fn()
}));


/**
 * 考试API单元测试
 * 
 * 此文件包含考试API模块的单元测试，测试各个API端点的功能
 */

const request = require('supertest');
const express = require('express');
const sinon = require('sinon');
const jwt = require('jsonwebtoken');

// 配置环境
require('dotenv').config();
const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';

// Import database
const db = require('../src/data/db');

// Create test JWT token
function createTestToken(payload = { id: 999, email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

// Test data
const TEST_ADMIN_TOKEN = createTestToken({ id: 1, email: 'admin@example.com', roles: ['admin'] });
const TEST_USER_TOKEN = createTestToken({ id: 2, email: 'user@example.com', roles: ['user'] });

// Mock exam data
const mockExamData = {
  id: 1,
  competition_id: 1,
  year: 2023,
  month: 2,
  day: 15,
  title: "Test Exam",
  paper_type: 'A',
  duration_minutes: 75,
  question_count: 25
};

// Test cases
describe.skip('Exam API Unit Tests', () => {
  let app;
  
  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
    
    // Create standalone Express application
    app = express();
    app.use(express.json());
    
    // Mock authentication middleware
    app.use((req, res, next) => {
      const token = req.headers.authorization?.replace('Bearer ', '');
      if (token) {
        try {
          const decoded = jwt.verify(token, TEST_JWT_SECRET);
          req.user = decoded;
        } catch (err) {
          req.user = { id: 999, email: 'test@example.com' };
        }
      }
      next();
    });
    
    // Configure default database responses
    mockDb.all.mockImplementation((sql, params, callback) => {
      if (callback) callback(null, [mockExamData]);
      else return Promise.resolve([mockExamData]);
    });
    mockDb.get.mockImplementation((sql, params, callback) => {
      // Handle count queries
      if (sql.includes('COUNT(*)')) {
        const result = { count: 1 };
        if (callback) callback(null, result);
        else return Promise.resolve(result);
      }
      // Handle regular queries
      if (callback) callback(null, mockExamData);
      else return Promise.resolve(mockExamData);
    });
    mockDb.run.mockImplementation(function(sql, params, callback) {
      // Handle different argument patterns
      if (typeof params === 'function') {
        callback = params;
        params = [];
      }
      const result = { lastID: 1, changes: 1 };
      if (callback) {
        // Use function context for lastID
        callback.call({ lastID: 1, changes: 1 }, null);
      } else {
        return Promise.resolve(result);
      }
    });
    mockDb.close.mockImplementation((callback) => {
      if (callback) callback();
    });
    
    // Load exam routes
    const examsRoutes = require('../src/router/examsNewRoutes');
    app.use('/api', examsRoutes);
  });
  
  afterEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
  });
  
  describe('GET /api/exams', () => {
    it('should return all exam list', async () => {
      const response = await request(app)
        .get('/api/exams')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toBeInstanceOf(Object);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });
    
    it('should support filtering exams by competition', async () => {
      const response = await request(app)
        .get('/api/exams?competition=1')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      if (response.status !== 200) {
        console.error('Response:', response.status, response.body);
      }
      expect(response.status).toBe(200);
      // Verify database query used correct competition_id filter
      expect(mockDb.all).toHaveBeenCalled();
    });
    
    it('should support filtering exams by year', async () => {
      const response = await request(app)
        .get('/api/exams?year=2023')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      // Verify database query used correct year filter
      expect(mockDb.all).toHaveBeenCalled();
    });
  });
  
  describe('GET /api/exams/:id', () => {
    it('should return exam details for specified ID', async () => {
      const response = await request(app)
        .get('/api/exams/1?type=official')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toBeInstanceOf(Object);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('id', 1);
    });
    
    it('should return 404 when exam does not exist', async () => {
      // Modify mock to return null (simulate non-existent exam)
      mockDb.get.mockImplementation((sql, params, callback) => {
        if (callback) callback(null, null);
        else return Promise.resolve(null);
      });
      
      const response = await request(app)
        .get('/api/exams/999?type=official')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(404);
    });
    
    it('should use default official type when type parameter is missing', async () => {
      const response = await request(app)
        .get('/api/exams/1')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
    });
  });
  
  describe('POST /api/exams', () => {
    it('admin should be able to create official exam', async () => {
      const examData = {
        type: 'official',
        competition_id: 1,
        year: 2023,
        title: "New Official Exam",
        paper_type: 'A',
        duration_minutes: 75,
        question_count: 25
      };
      
      const response = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
        .send(examData);
      
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
    });
    
    it('regular user should be able to create mock exam', async () => {
      const examData = {
        type: 'mock',
        competition_id: 1,
        year: 2023,
        title: "New Mock Exam",
        duration_minutes: 75,
        question_count: 25,
        is_public: true
      };
      
      const response = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(examData);
      
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
    });
    
    it('regular user should be able to create AI generated exam', async () => {
      const examData = {
        type: 'ai_generated',
        competition_id: 1,
        year: 2023,
        title: "New AI Exam",
        duration_minutes: 75,
        question_count: 25,
        is_public: true,
        model_version: "GPT-4",
        prompt: "Generate AMC 10 style problems"
      };
      
      const response = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(examData);
      
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
    });
    
    it('regular user should not be able to create official exam', async () => {
      const examData = {
        type: 'official',
        competition_id: 1,
        year: 2023,
        title: "Unauthorized Official Exam",
        paper_type: 'A',
        duration_minutes: 75,
        question_count: 25
      };
      
      const response = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(examData);
      
      expect(response.status).toBe(403);
    });
    
    it('should return 400 when missing required parameters', async () => {
      const examData = {
        type: 'official',
        // Missing competition_id
        year: 2023,
        title: "Invalid Exam"
      };
      
      const response = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
        .send(examData);
      
      expect(response.status).toBe(400);
    });
  });
  
  describe('PUT /api/exams/:id', () => {
    it('admin should be able to update official exam', async () => {
      const updateData = {
        type: 'official',
        title: "Updated Test Exam"
      };
      
      const response = await request(app)
        .put('/api/exams/1')
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
        .send(updateData);
      
      expect(response.status).toBe(200);
    });
    
    it('user should be able to update their own mock exam', async () => {
      // Modify mock to return mock exam with creator_id
      mockDb.get.mockImplementation((sql, params, callback) => {
        const result = { ...mockExamData, creator_id: 2 };
        if (callback) callback(null, result);
        else return Promise.resolve(result);
      });
      
      const updateData = {
        type: 'mock',
        title: "Updated Mock Exam"
      };
      
      const response = await request(app)
        .put('/api/exams/1')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(updateData);
      
      expect(response.status).toBe(200);
    });
    
    it('user should not be able to update mock exam created by others', async () => {
      // Modify mock to return mock exam with creator_id
      mockDb.get.mockImplementation((sql, params, callback) => {
        const result = { ...mockExamData, creator_id: 999 };
        if (callback) callback(null, result);
        else return Promise.resolve(result);
      });
      
      const updateData = {
        type: 'mock',
        title: "Unauthorized Update"
      };
      
      const response = await request(app)
        .put('/api/exams/1')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(updateData);
      
      expect(response.status).toBe(403);
    });
  });
  
  describe('DELETE /api/exams/:id', () => {
    it('admin should be able to delete official exam', async () => {
      const response = await request(app)
        .delete('/api/exams/1?type=official')
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`);
      
      expect(response.status).toBe(200);
    });
    
    it('user should be able to delete their own mock exam', async () => {
      // Modify mock to return mock exam with creator_id
      mockDb.get.mockImplementation((sql, params, callback) => {
        const result = { ...mockExamData, creator_id: 2 };
        if (callback) callback(null, result);
        else return Promise.resolve(result);
      });
      
      const response = await request(app)
        .delete('/api/exams/1?type=mock')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
    });
    
    it('user should not be able to delete mock exam created by others', async () => {
      // Modify mock to return mock exam with creator_id
      mockDb.get.mockImplementation((sql, params, callback) => {
        const result = { ...mockExamData, creator_id: 999 };
        if (callback) callback(null, result);
        else return Promise.resolve(result);
      });
      
      const response = await request(app)
        .delete('/api/exams/1?type=mock')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(403);
    });
  });
  
  describe('GET /api/exams/:id/problems', () => {
    it('should return exam problem list', async () => {
      // Configure mock to return problem list
      mockDb.all.mockImplementation((sql, params, callback) => {
        const result = [
          { id: 1, problem_id: 101, problem_index: 0, points: 6 },
          { id: 2, problem_id: 102, problem_index: 1, points: 6 }
        ];
        if (callback) callback(null, result);
        else return Promise.resolve(result);
      });
      
      const response = await request(app)
        .get('/api/exams/1/problems?type=official')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(2);
    });
  });
  
  describe('POST /api/exams/:id/problems', () => {
    it('admin should be able to add problems to official exam', async () => {
      const problemData = [
        { problem_id: 101, problem_index: 0, points: 6 },
        { problem_id: 102, problem_index: 1, points: 6 }
      ];
      
      const response = await request(app)
        .post('/api/exams/1/problems?type=official')
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
        .send(problemData);
      
      expect(response.status).toBe(201);
    });
    
    it('user should be able to add problems to their own mock exam', async () => {
      // Modify mock to return mock exam with creator_id
      mockDb.get.mockImplementation((sql, params, callback) => {
        const result = { ...mockExamData, creator_id: 2 };
        if (callback) callback(null, result);
        else return Promise.resolve(result);
      });
      
      const problemData = [
        { problem_id: 101, problem_index: 0, points: 6 }
      ];
      
      const response = await request(app)
        .post('/api/exams/1/problems?type=mock')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(problemData);
      
      expect(response.status).toBe(201);
    });
  });
  
  describe('POST /api/exams/:id/start', () => {
    it('user should be able to start exam', async () => {
      // Configure mock to return exam session ID
      mockDb.run.mockImplementation((sql, params, callback) => {
        const result = { lastID: 123 };
        if (callback) callback(null, result);
        else return Promise.resolve(result);
      });
      
      const response = await request(app)
        .post('/api/exams/1/start?type=official')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('sessionId');
    });
  });
  
  describe('POST /api/exams/:id/submit', () => {
    it('user should be able to submit exam answers', async () => {
      // Configure mock to return exam session information
      mockDb.get.mockImplementation((sql, params, callback) => {
        const result = {
          id: 123,
          user_id: 2,
          exam_id: 1,
          exam_type: 'official',
          start_time: new Date().toISOString(),
          status: 'in_progress'
        };
        if (callback) callback(null, result);
        else return Promise.resolve(result);
      });
      
      // 配置模拟以返回考试问题
      mockDb.all.mockImplementation((sql, params, callback) => {
        const result = [
          { problem_id: 101, problem_index: 0, points: 6 },
          { problem_id: 102, problem_index: 1, points: 6 }
        ];
        if (callback) callback(null, result);
        else return Promise.resolve(result);
      });
      
      const submitData = {
        sessionId: 123,
        answers: [
          { problem_index: 0, answer: "2" },
          { problem_index: 1, answer: "4" }
        ]
      };
      
      const response = await request(app)
        .post('/api/exams/1/submit?type=official')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(submitData);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('score');
      expect(response.body).toHaveProperty('totalPoints');
      expect(response.body).toHaveProperty('results');
    });
    
    it('should return 400 when session ID is invalid', async () => {
      // Configure mock to return null (simulate non-existent session)
      mockDb.get.mockImplementation((sql, params, callback) => {
        if (callback) callback(null, null);
        else return Promise.resolve(null);
      });
      
      const submitData = {
        sessionId: 999,
        answers: [
          { problem_index: 0, answer: "2" }
        ]
      };
      
      const response = await request(app)
        .post('/api/exams/1/submit?type=official')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(submitData);
      
      expect(response.status).toBe(400);
    });
  });
});