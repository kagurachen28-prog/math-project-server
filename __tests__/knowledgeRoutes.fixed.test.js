/**
 * 知识点API单元测试 - 修复版
 * 使用独立的Express实例和正确的模拟策略
 */

process.env.NODE_ENV = 'test';

const request = require('supertest');
const express = require('express');
const sinon = require('sinon');

// Mock the knowledge controller
const mockKnowledgeController = {
  getCategoryCount: sinon.stub(),
  getCategoryList: sinon.stub(),
  getSubcategoryCount: sinon.stub(),
  getSubcategoryList: sinon.stub(),
  getKnowledgePoints: sinon.stub(),
  getKnowledgePointsCount: sinon.stub(),
  getAggregateData: sinon.stub(),
  getFormulaCount: sinon.stub(),
  getFormulaList: sinon.stub()
};

// Mock the controller module
jest.mock('../src/controllers/knowledgeController', () => mockKnowledgeController);

// Mock knowledge data
const mockCategories = ['代数', '几何', '数论', '组合'];
const mockSubcategories = {
  '代数': ['方程', '函数', '多项式'],
  '几何': ['平面几何', '立体几何', '解析几何'],
  '数论': ['整数', '质数', '同余'],
  '组合': ['排列组合', '概率', '图论']
};

const mockKnowledgePoints = [
  {
    id: 1,
    category: '代数',
    subcategory: '方程',
    name: '一元二次方程',
    difficulty: 2
  },
  {
    id: 2,
    category: '几何',
    subcategory: '平面几何',
    name: '三角形',
    difficulty: 1
  }
];

describe('知识点API单元测试', () => {
  let app;
  
  beforeEach(() => {
    // Create isolated Express app
    app = express();
    app.use(express.json());
    
    // Simple auth middleware
    app.use((req, res, next) => {
      const token = req.headers.authorization?.replace('Bearer ', '');
      if (token) {
        req.user = { id: 1, email: 'test@example.com' };
      }
      next();
    });
    
    // Load routes
    const knowledgeRoutes = require('../src/router/knowledgeRoutes');
    app.use('/api', knowledgeRoutes);
    
    // Reset all stubs
    Object.values(mockKnowledgeController).forEach(stub => stub.reset());
  });
  
  describe('GET /api/knowledge/category/count', () => {
    it('应该返回分类数量', async () => {
      mockKnowledgeController.getCategoryCount.callsFake((req, res) => {
        res.json({ count: mockCategories.length });
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/count')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(4);
    });
    
    it('当服务抛出错误时应返回500', async () => {
      mockKnowledgeController.getCategoryCount.callsFake((req, res) => {
        res.status(500).json({ error: '内部服务器错误' });
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/count')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(500);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/knowledge/category/list', () => {
    it('应该返回分类列表', async () => {
      mockKnowledgeController.getCategoryList.callsFake((req, res) => {
        res.json(mockCategories);
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/list')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toHaveLength(4);
      expect(response.body).toContain('代数');
    });
  });
  
  describe('GET /api/knowledge/category/subcategory/count', () => {
    it('应该返回子分类数量', async () => {
      mockKnowledgeController.getSubcategoryCount.callsFake((req, res) => {
        const category = req.query.category;
        if (!category) {
          return res.status(400).json({ error: '缺少category参数' });
        }
        
        const subcategories = mockSubcategories[category];
        if (!subcategories) {
          return res.status(404).json({ error: '分类不存在' });
        }
        
        res.json({ count: subcategories.length });
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count?category=代数')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.count).toBe(3);
    });
    
    it('缺少category参数时应返回400', async () => {
      mockKnowledgeController.getSubcategoryCount.callsFake((req, res) => {
        if (!req.query.category) {
          return res.status(400).json({ error: '缺少category参数' });
        }
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(400);
      expect(response.body.error).toContain('缺少category参数');
    });
    
    it('当分类不存在时应返回404', async () => {
      mockKnowledgeController.getSubcategoryCount.callsFake((req, res) => {
        const category = req.query.category;
        const subcategories = mockSubcategories[category];
        if (!subcategories) {
          return res.status(404).json({ error: '分类不存在' });
        }
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count?category=不存在的分类')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(404);
    });
  });
  
  describe('GET /api/knowledge/category/subcategory/list', () => {
    it('应该返回子分类列表', async () => {
      mockKnowledgeController.getSubcategoryList.callsFake((req, res) => {
        const category = req.query.category;
        if (!category) {
          return res.status(400).json({ error: '缺少category参数' });
        }
        
        const subcategories = mockSubcategories[category] || [];
        res.json(subcategories);
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/list?category=几何')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toContain('平面几何');
    });
    
    it('缺少category参数时应返回400', async () => {
      mockKnowledgeController.getSubcategoryList.callsFake((req, res) => {
        if (!req.query.category) {
          return res.status(400).json({ error: '缺少category参数' });
        }
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/list')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(400);
    });
  });
  
  describe('GET /api/knowledge/points', () => {
    it('应该返回知识点列表', async () => {
      mockKnowledgeController.getKnowledgePoints.callsFake((req, res) => {
        res.json({
          points: mockKnowledgePoints,
          total: mockKnowledgePoints.length,
          page: 1,
          limit: 10
        });
      });
      
      const response = await request(app)
        .get('/api/knowledge/points')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('points');
      expect(response.body.points).toHaveLength(2);
    });
    
    it('应该支持按分类过滤知识点', async () => {
      mockKnowledgeController.getKnowledgePoints.callsFake((req, res) => {
        const category = req.query.category;
        const filtered = category 
          ? mockKnowledgePoints.filter(p => p.category === category)
          : mockKnowledgePoints;
        
        res.json({
          points: filtered,
          total: filtered.length
        });
      });
      
      const response = await request(app)
        .get('/api/knowledge/points?category=代数')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.points).toHaveLength(1);
      expect(response.body.points[0].category).toBe('代数');
    });
    
    it('应该支持按子分类过滤知识点', async () => {
      mockKnowledgeController.getKnowledgePoints.callsFake((req, res) => {
        const subcategory = req.query.subcategory;
        const filtered = subcategory
          ? mockKnowledgePoints.filter(p => p.subcategory === subcategory)
          : mockKnowledgePoints;
        
        res.json({
          points: filtered,
          total: filtered.length
        });
      });
      
      const response = await request(app)
        .get('/api/knowledge/points?subcategory=方程')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.points).toHaveLength(1);
    });
  });
  
  describe('GET /api/knowledge/points/count', () => {
    it('应该返回知识点数量', async () => {
      mockKnowledgeController.getKnowledgePointsCount.callsFake((req, res) => {
        res.json({ count: mockKnowledgePoints.length });
      });
      
      const response = await request(app)
        .get('/api/knowledge/points/count')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.count).toBe(2);
    });
    
    it('应该支持按分类过滤知识点数量', async () => {
      mockKnowledgeController.getKnowledgePointsCount.callsFake((req, res) => {
        const category = req.query.category;
        const count = category
          ? mockKnowledgePoints.filter(p => p.category === category).length
          : mockKnowledgePoints.length;
        
        res.json({ count });
      });
      
      const response = await request(app)
        .get('/api/knowledge/points/count?category=几何')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.count).toBe(1);
    });
  });
  
  describe('GET /api/knowledge/aggregate', () => {
    it('应该返回聚合数据', async () => {
      const aggregateData = {
        totalCategories: 4,
        totalSubcategories: 12,
        totalKnowledgePoints: 50,
        byCategory: {
          '代数': { subcategories: 3, points: 15 },
          '几何': { subcategories: 3, points: 12 },
          '数论': { subcategories: 3, points: 13 },
          '组合': { subcategories: 3, points: 10 }
        }
      };
      
      mockKnowledgeController.getAggregateData.callsFake((req, res) => {
        res.json(aggregateData);
      });
      
      const response = await request(app)
        .get('/api/knowledge/aggregate')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('totalCategories');
      expect(response.body).toHaveProperty('totalKnowledgePoints');
      expect(response.body).toHaveProperty('byCategory');
    });
  });
});