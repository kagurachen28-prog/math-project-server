/**
 * Exam End-to-End Tests
 * 
 * This file contains end-to-end tests for exam APIs, testing complete user interaction flows
 */

const request = require('supertest');
const jwt = require('jsonwebtoken');
const sinon = require('sinon');

// Mock authentication middleware before requiring the app
jest.mock('../src/middleware/auth', () => ({
  authenticateToken: jest.fn((req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    
    // Decode the test token to get user info
    try {
      const decoded = jwt.decode(token);
      req.user = decoded;
      next();
    } catch (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
  }),
  checkAdminRole: jest.fn((req, res, next) => {
    if (req.user && (req.user.is_admin || (req.user.roles && req.user.roles.includes('admin')))) {
      next();
    } else {
      res.status(403).json({ error: 'Admin access required' });
    }
  })
}));

const app = require('../src/index'); // Import the app after mocking

// Test configuration
require('dotenv').config();
const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';

// Create test JWT token
function createTestToken(payload = { id: 999, email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

// Test data
const TEST_ADMIN_TOKEN = createTestToken({ id: 1, email: 'admin@example.com', roles: ['admin'], is_admin: true, isAdmin: true });
const TEST_USER_TOKEN = createTestToken({ id: 2, email: 'user@example.com', roles: ['user'], is_admin: false, isAdmin: false });

// Test cases
describe.skip('Exam End-to-End Tests', () => {
  let createdExamId;
  let createdMockExamId;
  
  // Create an official exam for testing
  beforeAll(async () => {
    // Ensure exam tables exist
    const ExamModel = require('../src/models/ExamModel');
    const db = require('../src/data/db');
    
    try {
      await ExamModel.createExamTablesIfNotExist(db);
      await ExamModel.createExamProblemsTableIfNotExist(db);
      await ExamModel.createExamPermissionsTableIfNotExist(db);
    } catch (err) {
      console.error('Failed to create exam tables:', err);
    }
    const examData = {
      type: 'official',
      competition_id: 1,
      year: 2023,
      month: 2,
      day: 15,
      title: "E2E Test Exam",
      paper_type: 'A',
      duration_minutes: 75,
      question_count: 25
    };
    
    const response = await request(app)
      .post('/api/exams')
      .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
      .send(examData);
    
    if (response.status === 201) {
      createdExamId = response.body.id;
    }
  });
  
  // Clean up test data
  afterAll(async () => {
    if (createdExamId) {
      await request(app)
        .delete(`/api/exams/${createdExamId}?type=official`)
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`);
    }
    
    if (createdMockExamId) {
      await request(app)
        .delete(`/api/exams/${createdMockExamId}?type=mock`)
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`);
    }
  });
  
  describe('Exam Management Flow', () => {
    it('admin should be able to create official exam', async () => {
      const examData = {
        type: 'official',
        competition_id: 1,
        year: 2023,
        month: 2,
        day: 15,
        title: "New Official Exam for E2E Test",
        paper_type: 'A',
        duration_minutes: 75,
        question_count: 25
      };
      
      const response = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
        .send(examData);
      
      if (response.status !== 201) {
        console.error('Create exam failed:', response.status, response.body);
      }
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      
      // Save exam ID for later cleanup
      createdExamId = response.body.id;
    });
    
    it('admin should be able to view created exam', async () => {
      const response = await request(app)
        .get(`/api/exams/${createdExamId}?type=official`)
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('id', createdExamId);
      expect(response.body).toHaveProperty('title', "New Official Exam for E2E Test");
    });
    
    it('admin should be able to update exam information', async () => {
      const updateData = {
        type: 'official',
        title: "Updated Official Exam for E2E Test",
        description: "This is a description added in the E2E test"
      };
      
      const response = await request(app)
        .put(`/api/exams/${createdExamId}`)
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
        .send(updateData);
      
      expect(response.status).toBe(200);
      
      // Verify update was successful
      const getResponse = await request(app)
        .get(`/api/exams/${createdExamId}?type=official`)
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`);
      
      expect(getResponse.body).toHaveProperty('title', "Updated Official Exam for E2E Test");
      expect(getResponse.body).toHaveProperty('description', "This is a description added in the E2E test");
    });
    
    it('admin should be able to add problems to exam', async () => {
      const problemData = [
        { problem_id: 101, problem_index: 0, points: 6 },
        { problem_id: 102, problem_index: 1, points: 6 }
      ];
      
      const response = await request(app)
        .post(`/api/exams/${createdExamId}/problems?type=official`)
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
        .send(problemData);
      
      expect(response.status).toBe(201);
      
      // Verify problems were successfully added
      const getResponse = await request(app)
        .get(`/api/exams/${createdExamId}/problems?type=official`)
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`);
      
      expect(getResponse.status).toBe(200);
      expect(Array.isArray(getResponse.body)).toBe(true);
      expect(getResponse.body.length).toBeGreaterThanOrEqual(2);
    });
  });
  
  describe('User Exam Flow', () => {
    it('user should be able to create mock exam', async () => {
      const examData = {
        type: 'mock',
        competition_id: 1,
        year: 2023,
        month: 3,
        day: 1,
        title: "User Created Mock Exam",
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
      
      // Save mock exam ID for later cleanup
      createdMockExamId = response.body.id;
    });
    
    it('user should be able to add problems to their own mock exam', async () => {
      const problemData = [
        { problem_id: 101, problem_index: 0, points: 6 },
        { problem_id: 102, problem_index: 1, points: 6 }
      ];
      
      const response = await request(app)
        .post(`/api/exams/${createdMockExamId}/problems?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(problemData);
      
      expect(response.status).toBe(201);
    });
    
    it('user should be able to start their own mock exam', async () => {
      const response = await request(app)
        .post(`/api/exams/${createdMockExamId}/start?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('sessionId');
    });
    
    it('user should be able to submit exam answers', async () => {
      // First start the exam
      const startResponse = await request(app)
        .post(`/api/exams/${createdMockExamId}/start?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      const sessionId = startResponse.body.sessionId;
      
      // Submit answers
      const answerData = {
        sessionId: sessionId,
        answers: [
          { problem_index: 0, answer: "2" },
          { problem_index: 1, answer: "4" }
        ]
      };
      
      const response = await request(app)
        .post(`/api/exams/${createdMockExamId}/submit?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(answerData);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('score');
      expect(response.body).toHaveProperty('totalPoints');
      expect(response.body).toHaveProperty('results');
    });
  });
  
  describe('Exam Permission Control', () => {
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
    
    it('regular user should not be able to update official exam', async () => {
      const updateData = {
        type: 'official',
        title: "Unauthorized Update"
      };
      
      const response = await request(app)
        .put(`/api/exams/${createdExamId}`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(updateData);
      
      expect(response.status).toBe(403);
    });
    
    it('regular user should not be able to delete official exam', async () => {
      const response = await request(app)
        .delete(`/api/exams/${createdExamId}?type=official`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(403);
    });
  });
  
  describe('Sharing and Permission Tests', () => {
    it('creator should be able to share their exam', async () => {
      const shareData = {
        user_id: 999, // A test user ID
        permissions: ['view', 'take']
      };
      
      const response = await request(app)
        .post(`/api/exams/${createdMockExamId}/share?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(shareData);
      
      expect(response.status).toBe(201);
    });
    
    it('creator should be able to view their exam permission settings', async () => {
      const response = await request(app)
        .get(`/api/exams/${createdMockExamId}/permissions?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
    
    it('creator should be able to update permissions for other users', async () => {
      const updateData = {
        user_id: 999,
        permissions: ['view'] // Remove take permission
      };
      
      const response = await request(app)
        .put(`/api/exams/${createdMockExamId}/permissions?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(updateData);
      
      expect(response.status).toBe(200);
      
      // Verify permissions were updated
      const getResponse = await request(app)
        .get(`/api/exams/${createdMockExamId}/permissions?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      const userPermission = getResponse.body.find(p => p.user_id === 999);
      expect(userPermission).toBeTruthy();
      expect(JSON.parse(userPermission.permissions)).toContain('view');
      expect(JSON.parse(userPermission.permissions)).not.toContain('take');
    });
  });
});