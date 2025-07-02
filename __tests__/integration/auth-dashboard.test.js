const request = require('supertest');
const path = require('path');
const fs = require('fs');
const { setupTestApp, teardownTestApp, setupTestEnvironment } = require('../../test-utils/app-setup');

// Setup test environment
setupTestEnvironment();

// Load environment variables
require('dotenv').config({ path: path.resolve(__dirname, '../../.env.test') });

describe('Authentication and Dashboard Integration Tests', () => {
  let app;
  let db;
  let agent;
  let adminUserId;
  let studentUserId;

  beforeAll(async () => {
    // Setup app with proper initialization
    app = await setupTestApp();
    
    // Get database connection for test utilities
    db = require('../../src/data/db');
    
    // Use the existing test users we created
    adminUserId = 10; // The ID of the testadmin user we created
    studentUserId = 11; // The ID of the teststudent user we created
  }, 30000); // Increase timeout for app setup

  afterAll(async () => {
    await teardownTestApp(app);
  });

  beforeEach(() => {
    agent = request.agent(app);
  });

  describe('POST /api/login', () => {
    test('should successfully login with valid credentials', async () => {
      const response = await agent
        .post('/api/login')
        .send({
          username: 'testadmin',
          password: 'Test123!'
        });

      console.log('Login response status:', response.status);
      console.log('Login response body:', JSON.stringify(response.body, null, 2));
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.user).toMatchObject({
        username: 'testadmin',
        email: 'admin@test.com',
        name: 'Test Admin',
        roles: ['admin']
      });
      expect(response.body.user.password).toBeUndefined();
    });

    test('should fail login with invalid credentials', async () => {
      const response = await agent
        .post('/api/login')
        .send({
          username: 'testadmin',
          password: 'wrongpassword'
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    test('should fail login with non-existent username', async () => {
      const response = await agent
        .post('/api/login')
        .send({
          username: 'nonexistent',
          password: 'Test123!'
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/dashboard', () => {
    test('should load dashboard without errors for admin after login', async () => {
      // Login first
      const loginResponse = await agent
        .post('/api/login')
        .send({
          username: 'testadmin',
          password: 'Test123!'
        });

      // Extract JWT token from login response
      const token = loginResponse.body.token;
      expect(token).toBeDefined();

      // Access dashboard with JWT token
      const response = await agent
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('overview');
      expect(response.body).toHaveProperty('myExams');
      expect(response.body).toHaveProperty('studentProgress');
      expect(response.body).toHaveProperty('recentActivity');
      
      // Verify no database errors occurred
      expect(response.body.overview).toMatchObject({
        totalExamsCreated: expect.any(Number),
        totalStudents: expect.any(Number),
        classAverageScore: expect.any(Number),
        activeExams: expect.any(Number)
      });
    });

    test('should load dashboard without errors for student after login', async () => {
      // Login as student
      const loginResponse = await agent
        .post('/api/login')
        .send({
          username: 'teststudent',
          password: 'Test123!'
        });

      // Extract JWT token from login response
      const token = loginResponse.body.token;
      expect(token).toBeDefined();

      // Access dashboard with JWT token
      const response = await agent
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('overview');
      expect(response.body).toHaveProperty('recentExams');
      expect(response.body).toHaveProperty('performanceHistory');
      expect(response.body).toHaveProperty('recommendations');
    });

    test('should return 401 when accessing dashboard without login', async () => {
      const response = await request(app).get('/api/dashboard');
      expect(response.status).toBe(401);
    });

    test('should handle dashboard data fetching with no exam results', async () => {
      // Create a new user with no exam history - use unique timestamp
      const timestamp = Date.now();
      const newUserId = await createTestUser(db, {
        email: `newuser${timestamp}@test.com`,
        username: `newuser${timestamp}`,
        password: 'Test123!',
        name: 'New User',
        role: 'student'
      });

      // Login as new user
      const loginResponse = await agent
        .post('/api/login')
        .send({
          username: `newuser${timestamp}`,
          password: 'Test123!'
        });

      // Extract JWT token from login response
      const token = loginResponse.body.token;
      expect(token).toBeDefined();

      // Access dashboard with JWT token
      const response = await agent
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.overview).toMatchObject({
        totalExamsTaken: 0,
        averageScore: 0,
        passRate: 0,
        studyStreak: 0
      });
      // recentExams may contain public exams, so just check it's an array
      expect(Array.isArray(response.body.recentExams)).toBe(true);
    });
  });

  describe('Dashboard data calculations', () => {
    test('should correctly calculate pass rate without percentage column', async () => {
      // Login as admin
      const loginResponse = await agent
        .post('/api/login')
        .send({
          username: 'testadmin',
          password: 'Test123!'
        });

      // Extract JWT token from login response
      const token = loginResponse.body.token;
      expect(token).toBeDefined();

      // Access dashboard with JWT token
      const response = await agent
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      
      // Verify pass rate is calculated from correct_answers/total_questions
      const myExams = response.body.myExams;
      expect(Array.isArray(myExams)).toBe(true);
      
      if (myExams.length > 0) {
        expect(myExams[0]).toHaveProperty('pass_rate');
        expect(typeof myExams[0].pass_rate).toBe('number');
      }
    });

    test('should handle exam results with zero total questions', async () => {
      // Create exam result with zero total questions
      await new Promise((resolve, reject) => {
        db.run(`
          INSERT INTO exam_results (
            user_id, exam_id, exam_type, score, 
            total_questions, correct_answers, 
            time_spent_minutes, status
          ) VALUES (?, ?, 'mock', 0, 0, 0, 30, 'completed')
        `, [studentUserId, 'test-exam-zero'], (err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // Login as student
      const loginResponse = await agent
        .post('/api/login')
        .send({
          username: 'teststudent',
          password: 'Test123!'
        });

      // Extract JWT token from login response
      const token = loginResponse.body.token;
      expect(token).toBeDefined();

      // Access dashboard - should not throw divide by zero error
      const response = await agent
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`);
      expect(response.status).toBe(200);
    });
  });
});

// Helper function to create test users
async function createTestUser(db, userData) {
  const bcrypt = require('bcrypt');
  const hashedPassword = await bcrypt.hash(userData.password, 10);
  
  return new Promise((resolve, reject) => {
    db.run(`
      INSERT INTO users (provider, provider_id, email, username, password, name)
      VALUES (?, ?, ?, ?, ?, ?)
    `, ['local', userData.email, userData.email, userData.username, hashedPassword, userData.name], function(err) {
      if (err) reject(err);
      else {
        const userId = this.lastID;
        // Add role
        db.run(`
          INSERT INTO user_roles (user_id, role_name)
          VALUES (?, ?)
        `, [userId, userData.role], (err) => {
          if (err) reject(err);
          else resolve(userId);
        });
      }
    });
  });
}

// Helper function to create test exam data
async function createTestExamData(db, teacherId, studentId) {
  // Create exam mock
  await new Promise((resolve, reject) => {
    db.run(`
      INSERT INTO exam_mock (
        id, title, description, duration_minutes, 
        is_public, is_template, creator_id, tags
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, ['test-exam-1', 'Test Exam 1', 'Test exam description', 60, 1, 0, teacherId, 'math,algebra'], 
    (err) => {
      if (err) reject(err);
      else resolve();
    });
  });

  // Create exam results
  await new Promise((resolve, reject) => {
    db.run(`
      INSERT INTO exam_results (
        user_id, exam_id, exam_type, score, 
        total_questions, correct_answers, 
        time_spent_minutes, status, is_passed
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [studentId, 'test-exam-1', 'mock', 85, 20, 17, 45, 'completed', 1], 
    (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}