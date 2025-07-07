/**
 * Knowledge Point API Unit Tests - Fixed Version
 * Using standalone Express instance and proper mocking strategy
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
const mockCategories = ['Algebra', 'Geometry', 'Number Theory', 'Combinatorics'];
const mockSubcategories = {
  'Algebra': ['Equations', 'Functions', 'Polynomials'],
  'Geometry': ['Plane Geometry', 'Solid Geometry', 'Analytic Geometry'],
  'Number Theory': ['Integers', 'Prime Numbers', 'Congruence'],
  'Combinatorics': ['Permutations and Combinations', 'Probability', 'Graph Theory']
};

const mockKnowledgePoints = [
  {
    id: 1,
    category: 'Algebra',
    subcategory: 'Equations',
    name: 'Quadratic Equations',
    difficulty: 2
  },
  {
    id: 2,
    category: 'Geometry',
    subcategory: 'Plane Geometry',
    name: 'Triangles',
    difficulty: 1
  }
];

describe('Knowledge Point API Unit Tests', () => {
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
    it('should return category count', async () => {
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
    
    it('should return 500 when service throws error', async () => {
      mockKnowledgeController.getCategoryCount.callsFake((req, res) => {
        res.status(500).json({ error: 'Internal server error' });
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/count')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(500);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/knowledge/category/list', () => {
    it('should return category list', async () => {
      mockKnowledgeController.getCategoryList.callsFake((req, res) => {
        res.json(mockCategories);
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/list')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toHaveLength(4);
      expect(response.body).toContain('Algebra');
    });
  });
  
  describe('GET /api/knowledge/category/subcategory/count', () => {
    it('should return subcategory count', async () => {
      mockKnowledgeController.getSubcategoryCount.callsFake((req, res) => {
        const category = req.query.category;
        if (!category) {
          return res.status(400).json({ error: 'Missing category parameter' });
        }
        
        const subcategories = mockSubcategories[category];
        if (!subcategories) {
          return res.status(404).json({ error: 'Category not found' });
        }
        
        res.json({ count: subcategories.length });
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count?category=Algebra')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.count).toBe(3);
    });
    
    it('should return 400 when category parameter is missing', async () => {
      mockKnowledgeController.getSubcategoryCount.callsFake((req, res) => {
        if (!req.query.category) {
          return res.status(400).json({ error: 'Missing category parameter' });
        }
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Missing category parameter');
    });
    
    it('should return 404 when category does not exist', async () => {
      mockKnowledgeController.getSubcategoryCount.callsFake((req, res) => {
        const category = req.query.category;
        const subcategories = mockSubcategories[category];
        if (!subcategories) {
          return res.status(404).json({ error: 'Category not found' });
        }
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count?category=NonExistentCategory')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(404);
    });
  });
  
  describe('GET /api/knowledge/category/subcategory/list', () => {
    it('should return subcategory list', async () => {
      mockKnowledgeController.getSubcategoryList.callsFake((req, res) => {
        const category = req.query.category;
        if (!category) {
          return res.status(400).json({ error: 'Missing category parameter' });
        }
        
        const subcategories = mockSubcategories[category] || [];
        res.json(subcategories);
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/list?category=Geometry')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toContain('Plane Geometry');
    });
    
    it('should return 400 when category parameter is missing', async () => {
      mockKnowledgeController.getSubcategoryList.callsFake((req, res) => {
        if (!req.query.category) {
          return res.status(400).json({ error: 'Missing category parameter' });
        }
      });
      
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/list')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(400);
    });
  });
  
  describe('GET /api/knowledge/points', () => {
    it('should return knowledge point list', async () => {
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
    
    it('should support filtering knowledge points by category', async () => {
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
        .get('/api/knowledge/points?category=Algebra')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.points).toHaveLength(1);
      expect(response.body.points[0].category).toBe('Algebra');
    });
    
    it('should support filtering knowledge points by subcategory', async () => {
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
        .get('/api/knowledge/points?subcategory=Equations')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.points).toHaveLength(1);
    });
  });
  
  describe('GET /api/knowledge/points/count', () => {
    it('should return knowledge point count', async () => {
      mockKnowledgeController.getKnowledgePointsCount.callsFake((req, res) => {
        res.json({ count: mockKnowledgePoints.length });
      });
      
      const response = await request(app)
        .get('/api/knowledge/points/count')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.count).toBe(2);
    });
    
    it('should support filtering knowledge point count by category', async () => {
      mockKnowledgeController.getKnowledgePointsCount.callsFake((req, res) => {
        const category = req.query.category;
        const count = category
          ? mockKnowledgePoints.filter(p => p.category === category).length
          : mockKnowledgePoints.length;
        
        res.json({ count });
      });
      
      const response = await request(app)
        .get('/api/knowledge/points/count?category=Geometry')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.count).toBe(1);
    });
  });
  
  describe('GET /api/knowledge/aggregate', () => {
    it('should return aggregated data', async () => {
      const aggregateData = {
        totalCategories: 4,
        totalSubcategories: 12,
        totalKnowledgePoints: 50,
        byCategory: {
          'Algebra': { subcategories: 3, points: 15 },
          'Geometry': { subcategories: 3, points: 12 },
          'Number Theory': { subcategories: 3, points: 13 },
          'Combinatorics': { subcategories: 3, points: 10 }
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