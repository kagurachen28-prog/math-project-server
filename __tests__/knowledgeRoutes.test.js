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
      expect(response.body.count).toBe(3); // mockCategoriesAndSubcategories has 3 categories
    });
    
    it('should return 500 when service throws error', async () => {
      // Modify stub to throw error
      knowledgeServiceStub.getCategoriesAndSubcategories.rejects(new Error('Test error'));
      
      const response = await request(app)
        .get('/api/knowledge/category/count')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(500);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/knowledge/category/list', () => {
    it('should return category list', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/list')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toContain('Algebra');
      expect(response.body).toContain('Geometry');
      expect(response.body).toContain('Number Theory');
    });
  });
  
  describe('GET /api/knowledge/category/subcategory/count', () => {
    it('should return subcategory count', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count?category=Algebra')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(3); // Algebra category has 3 subcategories
    });
    
    it('should return 400 when category parameter is missing', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
    
    it('should return 404 when category does not exist', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/count?category=NonExistentCategory')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/knowledge/category/subcategory/list', () => {
    it('should return subcategory list', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/list?category=Geometry')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toContain('Plane Geometry');
      expect(response.body).toContain('Solid Geometry');
      expect(response.body).toContain('Analytic Geometry');
    });
    
    it('should return 400 when category parameter is missing', async () => {
      const response = await request(app)
        .get('/api/knowledge/category/subcategory/list')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/knowledge/points', () => {
    it('should return knowledge point list', async () => {
      const response = await request(app)
        .get('/api/knowledge/points')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(3); // mockKnowledgePoints has 3 knowledge points
    });
    
    it('should support filtering knowledge points by category', async () => {
      // Modify getKnowledgePoints stub to return filtered results for filters
      knowledgeServiceStub.getKnowledgePoints.withArgs(sinon.match({ category: 'Geometry' }))
        .resolves(mockKnowledgePoints.filter(p => p.category === 'Geometry'));
      
      const response = await request(app)
        .get('/api/knowledge/points?category=Geometry')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      // Geometry category has 2 knowledge points
      expect(response.body.length).toBe(2);
      expect(response.body[0].category).toBe('Geometry');
      expect(response.body[1].category).toBe('Geometry');
    });
    
    it('should support filtering knowledge points by subcategory', async () => {
      // Modify getKnowledgePoints stub to return filtered results for filters
      knowledgeServiceStub.getKnowledgePoints.withArgs(sinon.match({ category: 'Geometry', subcategory: 'Plane Geometry' }))
        .resolves(mockKnowledgePoints.filter(p => p.category === 'Geometry' && p.subcategory === 'Plane Geometry'));
      
      const response = await request(app)
        .get('/api/knowledge/points?category=Geometry&subcategory=Plane%20Geometry')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      // Geometry category's Plane Geometry subcategory has 2 knowledge points
      expect(response.body.length).toBe(2);
      expect(response.body[0].subcategory).toBe('Plane Geometry');
      expect(response.body[1].subcategory).toBe('Plane Geometry');
    });
  });
  
  describe('GET /api/knowledge/points/count', () => {
    it('should return knowledge point count', async () => {
      const response = await request(app)
        .get('/api/knowledge/points/count')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(3); // mockKnowledgePoints has 3 knowledge points
    });
    
    it('should support filtering knowledge point count by category', async () => {
      // Modify getKnowledgePoints stub to return filtered results for filters
      knowledgeServiceStub.getKnowledgePoints.withArgs(sinon.match({ category: 'Geometry' }))
        .resolves(mockKnowledgePoints.filter(p => p.category === 'Geometry'));
      
      const response = await request(app)
        .get('/api/knowledge/points/count?category=Geometry')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(2); // Geometry category has 2 knowledge points
    });
  });
  
  describe('GET /api/knowledge/aggregate', () => {
    it('should return aggregated data', async () => {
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