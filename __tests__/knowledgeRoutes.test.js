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

jest.mock('../data/utils/schema-loader', () => ({
  loadSchemas: jest.fn().mockReturnValue({}),
  getSchema: jest.fn()
}));


/**
 * Knowledge Point API Unit Tests
 * 
 * This file contains unit tests for the knowledge point API module, testing the functionality of each API endpoint
 */

const request = require('supertest');
const sinon = require('sinon');
const jwt = require('jsonwebtoken');

// Import necessary modules
const express = require('express');
require('dotenv').config();
const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';

// Import services and routes
const knowledgeService = require('../src/services/knowledgeService');
const knowledgeRoutes = require('../src/router/knowledgeRoutes');

// Create JWT token for testing
function createTestToken(payload = { id: 999, email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

// Test data
const TEST_USER_TOKEN = createTestToken({ id: 2, email: 'user@example.com', roles: ['user'] });

// Mock knowledge point data
const mockCategoriesAndSubcategories = {
  'Algebra': ['Equations', 'Functions', 'Sequences'],
  'Geometry': ['Plane Geometry', 'Solid Geometry', 'Analytic Geometry'],
  'Number Theory': ['Prime Numbers', 'Congruence', 'Number Theoretic Functions']
};

const mockKnowledgePoints = [
  {
    id: 1,
    category: 'Algebra',
    subcategory: 'Equations',
    title: 'Quadratic Equations',
    content: 'The standard form of a quadratic equation is ax²+bx+c=0, where a≠0',
    difficulty: 2,
    importance: 3
  },
  {
    id: 2,
    category: 'Geometry',
    subcategory: 'Plane Geometry',
    title: 'Pythagorean Theorem',
    content: 'In a right triangle, the sum of squares of the two legs equals the square of the hypotenuse',
    difficulty: 2,
    importance: 5
  },
  {
    id: 3,
    category: 'Geometry',
    subcategory: 'Plane Geometry',
    title: 'Triangle Area Formula',
    content: 'S = 1/2 × base × height',
    difficulty: 1,
    importance: 4
  }
];

// Test cases
describe('Knowledge Point API Unit Tests', () => {
  let app;
  let knowledgeServiceStub;
  
  beforeEach(() => {
    // Create independent Express app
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
          // Invalid token, but continue anyway for testing
          req.user = { id: 999, email: 'test@example.com' };
        }
      }
      next();
    });
    
    // Add knowledge point routes
    app.use('/api', knowledgeRoutes);
    
    // Create knowledge point service stubs before each test
    knowledgeServiceStub = {
      getCategoriesAndSubcategories: sinon.stub(knowledgeService, 'getCategoriesAndSubcategories'),
      getKnowledgePoints: sinon.stub(knowledgeService, 'getKnowledgePoints'),
      getKnowledgePointById: sinon.stub(knowledgeService, 'getKnowledgePointById'),
      createKnowledgePoint: sinon.stub(knowledgeService, 'createKnowledgePoint'),
      updateKnowledgePoint: sinon.stub(knowledgeService, 'updateKnowledgePoint'),
      deleteKnowledgePoint: sinon.stub(knowledgeService, 'deleteKnowledgePoint'),
      searchKnowledgePoints: sinon.stub(knowledgeService, 'searchKnowledgePoints')
    };
    
    // Configure default responses
    knowledgeServiceStub.getCategoriesAndSubcategories.resolves(mockCategoriesAndSubcategories);
    knowledgeServiceStub.getKnowledgePoints.resolves(mockKnowledgePoints);
    knowledgeServiceStub.getKnowledgePointById.resolves(mockKnowledgePoints[0]);
    knowledgeServiceStub.createKnowledgePoint.resolves({ id: 4, ...mockKnowledgePoints[0], title: 'New Knowledge Point' });
    knowledgeServiceStub.updateKnowledgePoint.resolves({ ...mockKnowledgePoints[0], title: 'Updated Knowledge Point' });
    knowledgeServiceStub.deleteKnowledgePoint.resolves({ success: true });
    knowledgeServiceStub.searchKnowledgePoints.resolves([mockKnowledgePoints[0]]);
  });
  
  afterEach(() => {
    // Restore all stubs after each test
    sinon.restore();
  });
  
  describe('GET /api/knowledge/category/count', () => {
    it('should return category count', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/count')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(3); // mockCategoriesAndSubcategories 中有3个分类
    });
    
    it('当服务抛出错误时应返回500', async () => {
      // 修改存根以抛出错误
      knowledgeServiceStub.getCategoriesAndSubcategories.rejects(new Error('测试错误'));
      
      const response = await request(app)
        .get('/api/knowledge/category/count')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(500);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/knowledge/category/list', () => {
    it('应该返回分类列表', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/list')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toContain('代数');
      expect(response.body).toContain('几何');
      expect(response.body).toContain('数论');
    });
  });
  
  describe('GET /api/knowledge/category/subcategory/count', () => {
    it('应该返回子分类数量', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count?category=代数')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(3); // 代数分类下有3个子分类
    });
    
    it('缺少category参数时应返回400', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
    
    it('当分类不存在时应返回404', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count?category=不存在的分类')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/knowledge/category/subcategory/list', () => {
    it('应该返回子分类列表', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/list?category=几何')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toContain('平面几何');
      expect(response.body).toContain('空间几何');
      expect(response.body).toContain('解析几何');
    });
    
    it('缺少category参数时应返回400', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/list')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/knowledge/points', () => {
    it('应该返回知识点列表', async () => {
      const response = await request(app)
        .get('/api/knowledge/points')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(3); // mockKnowledgePoints 有3个知识点
    });
    
    it('应该支持按分类过滤知识点', async () => {
      // 修改 getKnowledgePoints 存根以针对过滤器返回过滤后的结果
      knowledgeServiceStub.getKnowledgePoints.withArgs(sinon.match({ category: '几何' }))
        .resolves(mockKnowledgePoints.filter(p => p.category === '几何'));
      
      const response = await request(app)
        .get('/api/knowledge/points?category=几何')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      // 几何分类下有2个知识点
      expect(response.body.length).toBe(2);
      expect(response.body[0].category).toBe('几何');
      expect(response.body[1].category).toBe('几何');
    });
    
    it('应该支持按子分类过滤知识点', async () => {
      // 修改 getKnowledgePoints 存根以针对过滤器返回过滤后的结果
      knowledgeServiceStub.getKnowledgePoints.withArgs(sinon.match({ category: '几何', subcategory: '平面几何' }))
        .resolves(mockKnowledgePoints.filter(p => p.category === '几何' && p.subcategory === '平面几何'));
      
      const response = await request(app)
        .get('/api/knowledge/points?category=几何&subcategory=平面几何')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      // 几何分类下平面几何子分类有2个知识点
      expect(response.body.length).toBe(2);
      expect(response.body[0].subcategory).toBe('平面几何');
      expect(response.body[1].subcategory).toBe('平面几何');
    });
  });
  
  describe('GET /api/knowledge/points/count', () => {
    it('应该返回知识点数量', async () => {
      const response = await request(app)
        .get('/api/knowledge/points/count')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(3); // mockKnowledgePoints 有3个知识点
    });
    
    it('应该支持按分类过滤知识点数量', async () => {
      // 修改 getKnowledgePoints 存根以针对过滤器返回过滤后的结果
      knowledgeServiceStub.getKnowledgePoints.withArgs(sinon.match({ category: '几何' }))
        .resolves(mockKnowledgePoints.filter(p => p.category === '几何'));
      
      const response = await request(app)
        .get('/api/knowledge/points/count?category=几何')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(2); // 几何分类下有2个知识点
    });
  });
  
  describe('GET /api/knowledge/aggregate', () => {
    it('应该返回聚合数据', async () => {
      const response = await request(app)
        .get('/api/knowledge/aggregate')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('categories');
      expect(response.body).toHaveProperty('subcategories');
      expect(response.body).toHaveProperty('totalKnowledgePoints');
      expect(response.body.categories).toHaveProperty('list');
      expect(response.body.categories).toHaveProperty('count');
      expect(response.body.categories).toHaveProperty('details');
    });
  });
});