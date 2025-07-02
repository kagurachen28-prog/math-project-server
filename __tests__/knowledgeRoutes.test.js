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
 * 知识点API单元测试
 * 
 * 此文件包含知识点API模块的单元测试，测试各个API端点的功能
 */

const request = require('supertest');
const sinon = require('sinon');
const jwt = require('jsonwebtoken');

// 导入必要的模块
const express = require('express');
require('dotenv').config();
const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';

// 导入服务和路由
const knowledgeService = require('../src/services/knowledgeService');
const knowledgeRoutes = require('../src/router/knowledgeRoutes');

// 创建测试用的JWT令牌
function createTestToken(payload = { id: 999, email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

// 测试数据
const TEST_USER_TOKEN = createTestToken({ id: 2, email: 'user@example.com', roles: ['user'] });

// 模拟知识点数据
const mockCategoriesAndSubcategories = {
  '代数': ['方程', '函数', '数列'],
  '几何': ['平面几何', '空间几何', '解析几何'],
  '数论': ['素数', '同余', '数论函数']
};

const mockKnowledgePoints = [
  {
    id: 1,
    category: '代数',
    subcategory: '方程',
    title: '一元二次方程',
    content: '一元二次方程的标准形式为ax²+bx+c=0，其中a≠0',
    difficulty: 2,
    importance: 3
  },
  {
    id: 2,
    category: '几何',
    subcategory: '平面几何',
    title: '勾股定理',
    content: '直角三角形中，两直角边的平方和等于斜边的平方',
    difficulty: 2,
    importance: 5
  },
  {
    id: 3,
    category: '几何',
    subcategory: '平面几何',
    title: '三角形面积公式',
    content: 'S = 1/2 × 底 × 高',
    difficulty: 1,
    importance: 4
  }
];

// 测试用例
describe('知识点API单元测试', () => {
  let app;
  let knowledgeServiceStub;
  
  beforeEach(() => {
    // 创建独立的Express应用
    app = express();
    app.use(express.json());
    
    // 模拟认证中间件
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
    
    // 添加知识点路由
    app.use('/api', knowledgeRoutes);
    
    // 在每个测试前创建知识点服务存根
    knowledgeServiceStub = {
      getCategoriesAndSubcategories: sinon.stub(knowledgeService, 'getCategoriesAndSubcategories'),
      getKnowledgePoints: sinon.stub(knowledgeService, 'getKnowledgePoints'),
      getKnowledgePointById: sinon.stub(knowledgeService, 'getKnowledgePointById'),
      createKnowledgePoint: sinon.stub(knowledgeService, 'createKnowledgePoint'),
      updateKnowledgePoint: sinon.stub(knowledgeService, 'updateKnowledgePoint'),
      deleteKnowledgePoint: sinon.stub(knowledgeService, 'deleteKnowledgePoint'),
      searchKnowledgePoints: sinon.stub(knowledgeService, 'searchKnowledgePoints')
    };
    
    // 配置默认响应
    knowledgeServiceStub.getCategoriesAndSubcategories.resolves(mockCategoriesAndSubcategories);
    knowledgeServiceStub.getKnowledgePoints.resolves(mockKnowledgePoints);
    knowledgeServiceStub.getKnowledgePointById.resolves(mockKnowledgePoints[0]);
    knowledgeServiceStub.createKnowledgePoint.resolves({ id: 4, ...mockKnowledgePoints[0], title: '新知识点' });
    knowledgeServiceStub.updateKnowledgePoint.resolves({ ...mockKnowledgePoints[0], title: '更新后的知识点' });
    knowledgeServiceStub.deleteKnowledgePoint.resolves({ success: true });
    knowledgeServiceStub.searchKnowledgePoints.resolves([mockKnowledgePoints[0]]);
  });
  
  afterEach(() => {
    // 在每个测试后恢复所有存根
    sinon.restore();
  });
  
  describe('GET /api/knowledge/category/count', () => {
    it('应该返回分类数量', async () => {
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