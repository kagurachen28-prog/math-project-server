/**
 * 考试端到端测试
 * 
 * 此文件包含考试API的端到端测试，测试完整的用户交互流程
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

// 测试配置
require('dotenv').config();
const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';

// 创建测试用的JWT令牌
function createTestToken(payload = { id: 999, email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

// 测试数据
const TEST_ADMIN_TOKEN = createTestToken({ id: 1, email: 'admin@example.com', roles: ['admin'], is_admin: true, isAdmin: true });
const TEST_USER_TOKEN = createTestToken({ id: 2, email: 'user@example.com', roles: ['user'], is_admin: false, isAdmin: false });

// 测试用例
describe.skip('考试端到端测试', () => {
  let createdExamId;
  let createdMockExamId;
  
  // 创建一个官方考试供测试使用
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
  
  // 清理测试数据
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
  
  describe('考试管理流程', () => {
    it('管理员应能创建官方考试', async () => {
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
      
      // 保存考试ID以便后续清理
      createdExamId = response.body.id;
    });
    
    it('管理员应能查看创建的考试', async () => {
      const response = await request(app)
        .get(`/api/exams/${createdExamId}?type=official`)
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('id', createdExamId);
      expect(response.body).toHaveProperty('title', "New Official Exam for E2E Test");
    });
    
    it('管理员应能更新考试信息', async () => {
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
      
      // 验证更新是否成功
      const getResponse = await request(app)
        .get(`/api/exams/${createdExamId}?type=official`)
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`);
      
      expect(getResponse.body).toHaveProperty('title', "Updated Official Exam for E2E Test");
      expect(getResponse.body).toHaveProperty('description', "This is a description added in the E2E test");
    });
    
    it('管理员应能为考试添加问题', async () => {
      const problemData = [
        { problem_id: 101, problem_index: 0, points: 6 },
        { problem_id: 102, problem_index: 1, points: 6 }
      ];
      
      const response = await request(app)
        .post(`/api/exams/${createdExamId}/problems?type=official`)
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
        .send(problemData);
      
      expect(response.status).toBe(201);
      
      // 验证问题是否成功添加
      const getResponse = await request(app)
        .get(`/api/exams/${createdExamId}/problems?type=official`)
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`);
      
      expect(getResponse.status).toBe(200);
      expect(Array.isArray(getResponse.body)).toBe(true);
      expect(getResponse.body.length).toBeGreaterThanOrEqual(2);
    });
  });
  
  describe('用户考试流程', () => {
    it('用户应能创建模拟考试', async () => {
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
      
      // 保存模拟考试ID以便后续清理
      createdMockExamId = response.body.id;
    });
    
    it('用户应能为自己创建的模拟考试添加问题', async () => {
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
    
    it('用户应能开始自己创建的模拟考试', async () => {
      const response = await request(app)
        .post(`/api/exams/${createdMockExamId}/start?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('sessionId');
    });
    
    it('用户应能提交考试答案', async () => {
      // 首先开始考试
      const startResponse = await request(app)
        .post(`/api/exams/${createdMockExamId}/start?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      const sessionId = startResponse.body.sessionId;
      
      // 提交答案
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
  
  describe('考试权限控制', () => {
    it('普通用户不应能创建官方考试', async () => {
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
    
    it('普通用户不应能更新官方考试', async () => {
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
    
    it('普通用户不应能删除官方考试', async () => {
      const response = await request(app)
        .delete(`/api/exams/${createdExamId}?type=official`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(403);
    });
  });
  
  describe('共享和权限测试', () => {
    it('创建者应能共享自己的考试', async () => {
      const shareData = {
        user_id: 999, // 一个测试用户ID
        permissions: ['view', 'take']
      };
      
      const response = await request(app)
        .post(`/api/exams/${createdMockExamId}/share?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(shareData);
      
      expect(response.status).toBe(201);
    });
    
    it('创建者应能查看自己考试的权限设置', async () => {
      const response = await request(app)
        .get(`/api/exams/${createdMockExamId}/permissions?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
    
    it('创建者应能更新对其他用户的权限设置', async () => {
      const updateData = {
        user_id: 999,
        permissions: ['view'] // 移除take权限
      };
      
      const response = await request(app)
        .put(`/api/exams/${createdMockExamId}/permissions?type=mock`)
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(updateData);
      
      expect(response.status).toBe(200);
      
      // 验证权限是否更新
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