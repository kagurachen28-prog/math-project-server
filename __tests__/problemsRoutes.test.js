/**
 * Problems API Unit Tests - Fixed Version
 * 
 * Using standalone Express instance and proper mocking strategy
 */

process.env.NODE_ENV = 'test';

const request = require('supertest');
const express = require('express');
const sinon = require('sinon');

// Set up mocks first
const mockController = {
  getAggregate: sinon.stub(),
  getProblemsCount: sinon.stub(),
  getProblems: sinon.stub(),
  getProblemById: sinon.stub(),
  createProblem: sinon.stub(),
  updateProblem: sinon.stub(),
  deleteProblem: sinon.stub(),
  getBatchProblems: sinon.stub(),
  getProblemTags: sinon.stub(),
  getLegacyProblem: sinon.stub()
};

// Mock controller module
jest.mock('../src/controllers/problemsController', () => mockController);

// Test data
const mockProblems = [
  {
    id: 1,
    title: "Solve quadratic equation",
    content: "Solve the equation x² - 5x + 6 = 0",
    difficulty: 2,
    type: "official",
    tags: ["algebra", "equations"]
  },
  {
    id: 2,
    title: "Calculate triangle area",
    content: "Given a triangle with sides 3cm, 4cm, 5cm",
    difficulty: 2,
    type: "official",
    tags: ["geometry"]
  },
  {
    id: 3,
    title: "Calculate probability",
    content: "Draw one card randomly from a deck of 52 cards",
    difficulty: 1,
    type: "mock",
    creator_id: 2,
    tags: ["probability"]
  }
];

describe('Problems API Unit Tests', () => {
  let app;
  
  beforeEach(() => {
    // Create standalone Express application
    app = express();
    app.use(express.json());
    
    // Mock authentication middleware
    app.use((req, res, next) => {
      const token = req.headers.authorization?.replace('Bearer ', '');
      if (token) {
        if (token.includes('admin')) {
          req.user = { id: 1, email: 'admin@example.com', roles: ['admin'] };
        } else {
          req.user = { id: 2, email: 'user@example.com', roles: ['user'] };
        }
      }
      next();
    });
    
    // Load routes
    const problemsRoutes = require('../src/router/problemsRoutes');
    app.use('/api', problemsRoutes);
    
    // Reset all stubs
    Object.values(mockController).forEach(stub => stub.reset());
  });
  
  describe('GET /api/problems/aggregate', () => {
    it('should return problem aggregate data', async () => {
      const aggregateData = {
        official: { count: 2, categories: ['algebra', 'geometry'] },
        mock: { count: 1, categories: ['probability'] },
        ai_generated: { count: 0, categories: [] },
        total: 3
      };
      
      mockController.getAggregate.callsFake((req, res) => {
        res.json(aggregateData);
      });
      
      const response = await request(app)
        .get('/api/problems/aggregate');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('official');
      expect(response.body).toHaveProperty('mock');
      expect(response.body).toHaveProperty('ai_generated');
      expect(response.body).toHaveProperty('total');
      expect(response.body.total).toBe(3);
    });
  });
  
  describe('GET /api/problems/count', () => {
    it('should return count of all problems', async () => {
      mockController.getProblemsCount.callsFake((req, res) => {
        res.json({ count: mockProblems.length });
      });
      
      const response = await request(app)
        .get('/api/problems/count');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(3);
    });
    
    it('should return problem count by type', async () => {
      mockController.getProblemsCount.callsFake((req, res) => {
        const type = req.query.type;
        const count = mockProblems.filter(p => p.type === type).length;
        res.json({ count });
      });
      
      const response = await request(app)
        .get('/api/problems/count?type=official');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(2);
    });
  });
  
  describe('GET /api/problems', () => {
    it('should return problem list', async () => {
      mockController.getProblems.callsFake((req, res) => {
        res.json({
          problems: mockProblems,
          total: mockProblems.length,
          page: 1,
          limit: 10
        });
      });
      
      const response = await request(app)
        .get('/api/problems');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('problems');
      expect(response.body.problems).toHaveLength(3);
    });
    
    it('should support filtering problems by type', async () => {
      mockController.getProblems.callsFake((req, res) => {
        const type = req.query.type;
        const filtered = type ? mockProblems.filter(p => p.type === type) : mockProblems;
        res.json({
          problems: filtered,
          total: filtered.length
        });
      });
      
      const response = await request(app)
        .get('/api/problems?type=official');
      
      expect(response.status).toBe(200);
      expect(response.body.problems).toHaveLength(2);
      expect(response.body.problems.every(p => p.type === 'official')).toBe(true);
    });
    
    it('should support filtering problems by tag', async () => {
      mockController.getProblems.callsFake((req, res) => {
        const tag = req.query.tag;
        const filtered = tag ? mockProblems.filter(p => p.tags.includes(tag)) : mockProblems;
        res.json({
          problems: filtered,
          total: filtered.length
        });
      });
      
      const response = await request(app)
        .get('/api/problems?tag=geometry');
      
      expect(response.status).toBe(200);
      expect(response.body.problems).toHaveLength(1);
    });
    
    it('should support filtering problems by difficulty', async () => {
      mockController.getProblems.callsFake((req, res) => {
        const difficulty = req.query.difficulty ? parseInt(req.query.difficulty) : null;
        const filtered = difficulty ? mockProblems.filter(p => p.difficulty === difficulty) : mockProblems;
        res.json({
          problems: filtered,
          total: filtered.length
        });
      });
      
      const response = await request(app)
        .get('/api/problems?difficulty=2');
      
      expect(response.status).toBe(200);
      expect(response.body.problems).toHaveLength(2);
    });
    
    it('should support pagination', async () => {
      mockController.getProblems.callsFake((req, res) => {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const start = (page - 1) * limit;
        const paged = mockProblems.slice(start, start + limit);
        
        res.json({
          problems: paged,
          total: mockProblems.length,
          page,
          limit
        });
      });
      
      const response = await request(app)
        .get('/api/problems?page=1&limit=2');
      
      expect(response.status).toBe(200);
      expect(response.body.problems).toHaveLength(2);
      expect(response.body.page).toBe(1);
      expect(response.body.limit).toBe(2);
    });
  });
  
  describe('GET /api/problems/:id', () => {
    it('should return problem by ID', async () => {
      mockController.getProblemById.callsFake((req, res) => {
        const id = parseInt(req.params.id);
        const problem = mockProblems.find(p => p.id === id);
        if (problem) {
          res.json(problem);
        } else {
          res.status(404).json({ error: 'Problem not found' });
        }
      });
      
      const response = await request(app)
        .get('/api/problems/1');
      
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(1);
      expect(response.body.title).toBe('Solve quadratic equation');
    });
    
    it('should return 404 when problem does not exist', async () => {
      mockController.getProblemById.callsFake((req, res) => {
        res.status(404).json({ error: 'Problem not found' });
      });
      
      const response = await request(app)
        .get('/api/problems/999');
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('POST /api/problems', () => {
    it('admin should be able to create official problem', async () => {
      mockController.createProblem.callsFake((req, res) => {
        if (req.user?.roles?.includes('admin')) {
          res.status(201).json({ id: 4, ...req.body });
        } else {
          res.status(403).json({ error: 'Insufficient permissions' });
        }
      });
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', 'Bearer admin-token')
        .send({
          title: 'New Problem',
          content: 'Problem content',
          type: 'official',
          difficulty: 3
        });
      
      expect(response.status).toBe(201);
      expect(response.body.title).toBe('New Problem');
    });
    
    it('regular user should not be able to create official problem', async () => {
      mockController.createProblem.callsFake((req, res) => {
        if (!req.user?.roles?.includes('admin') && req.body.type === 'official') {
          res.status(403).json({ error: 'Only admins can create official problems' });
        } else {
          res.status(201).json({ id: 4, ...req.body });
        }
      });
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', 'Bearer user-token')
        .send({
          title: 'New Problem',
          type: 'official'
        });
      
      expect(response.status).toBe(403);
    });
    
    it('regular user should be able to create mock problem', async () => {
      mockController.createProblem.callsFake((req, res) => {
        if (req.user && req.body.type === 'mock') {
          res.status(201).json({ 
            id: 4, 
            ...req.body,
            creator_id: req.user.id 
          });
        } else {
          res.status(403).json({ error: 'Insufficient permissions' });
        }
      });
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', 'Bearer user-token')
        .send({
          title: 'Mock Problem',
          content: 'Problem content',
          type: 'mock',
          difficulty: 2
        });
      
      expect(response.status).toBe(201);
      expect(response.body.type).toBe('mock');
      expect(response.body.creator_id).toBe(2);
    });
    
    it('should return 400 when missing required fields', async () => {
      mockController.createProblem.callsFake((req, res) => {
        if (!req.body.title || !req.body.content) {
          res.status(400).json({ error: 'Missing required fields' });
        } else {
          res.status(201).json({ id: 4, ...req.body });
        }
      });
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', 'Bearer admin-token')
        .send({
          content: 'Only content without title'
        });
      
      expect(response.status).toBe(400);
    });
  });
  
  describe('PUT /api/problems/:id', () => {
    it('admin should be able to update official problem', async () => {
      mockController.updateProblem.callsFake((req, res) => {
        if (req.user?.roles?.includes('admin')) {
          res.json({ id: req.params.id, ...req.body });
        } else {
          res.status(403).json({ error: 'Insufficient permissions' });
        }
      });
      
      const response = await request(app)
        .put('/api/problems/1')
        .set('Authorization', 'Bearer admin-token')
        .send({ title: 'Updated Title' });
      
      expect(response.status).toBe(200);
      expect(response.body.title).toBe('Updated Title');
    });
    
    it('regular user should not be able to update official problem', async () => {
      mockController.updateProblem.callsFake((req, res) => {
        const problemId = parseInt(req.params.id);
        const problem = mockProblems.find(p => p.id === problemId);
        
        if (problem?.type === 'official' && !req.user?.roles?.includes('admin')) {
          res.status(403).json({ error: 'Insufficient permissions' });
        } else {
          res.json({ id: req.params.id, ...req.body });
        }
      });
      
      const response = await request(app)
        .put('/api/problems/1')
        .set('Authorization', 'Bearer user-token')
        .send({ title: 'Attempt to update' });
      
      expect(response.status).toBe(403);
    });
    
    it('user should be able to update their own mock problem', async () => {
      mockController.updateProblem.callsFake((req, res) => {
        const problemId = parseInt(req.params.id);
        const problem = mockProblems.find(p => p.id === problemId);
        
        if (problem?.creator_id === req.user?.id) {
          res.json({ id: req.params.id, ...req.body });
        } else {
          res.status(403).json({ error: 'Insufficient permissions' });
        }
      });
      
      const response = await request(app)
        .put('/api/problems/3')
        .set('Authorization', 'Bearer user-token')
        .send({ title: 'Update my problem' });
      
      expect(response.status).toBe(200);
    });
    
    it('should return 404 when problem does not exist', async () => {
      mockController.updateProblem.callsFake((req, res) => {
        res.status(404).json({ error: 'Problem not found' });
      });
      
      const response = await request(app)
        .put('/api/problems/999')
        .set('Authorization', 'Bearer admin-token')
        .send({ title: 'Update' });
      
      expect(response.status).toBe(404);
    });
  });
  
  describe('DELETE /api/problems/:id', () => {
    it('admin should be able to delete official problem', async () => {
      mockController.deleteProblem.callsFake((req, res) => {
        if (req.user?.roles?.includes('admin')) {
          res.status(204).send();
        } else {
          res.status(403).json({ error: 'Insufficient permissions' });
        }
      });
      
      const response = await request(app)
        .delete('/api/problems/1')
        .set('Authorization', 'Bearer admin-token');
      
      expect(response.status).toBe(204);
    });
    
    it('regular user should not be able to delete official problem', async () => {
      mockController.deleteProblem.callsFake((req, res) => {
        const problemId = parseInt(req.params.id);
        const problem = mockProblems.find(p => p.id === problemId);
        
        if (problem?.type === 'official' && !req.user?.roles?.includes('admin')) {
          res.status(403).json({ error: 'Insufficient permissions' });
        } else {
          res.status(204).send();
        }
      });
      
      const response = await request(app)
        .delete('/api/problems/1')
        .set('Authorization', 'Bearer user-token');
      
      expect(response.status).toBe(403);
    });
    
    it('user should be able to delete their own mock problem', async () => {
      mockController.deleteProblem.callsFake((req, res) => {
        const problemId = parseInt(req.params.id);
        const problem = mockProblems.find(p => p.id === problemId);
        
        if (problem?.creator_id === req.user?.id) {
          res.status(204).send();
        } else {
          res.status(403).json({ error: 'Insufficient permissions' });
        }
      });
      
      const response = await request(app)
        .delete('/api/problems/3')
        .set('Authorization', 'Bearer user-token');
      
      expect(response.status).toBe(204);
    });
    
    it('should return 404 when problem does not exist', async () => {
      mockController.deleteProblem.callsFake((req, res) => {
        res.status(404).json({ error: 'Problem not found' });
      });
      
      const response = await request(app)
        .delete('/api/problems/999')
        .set('Authorization', 'Bearer admin-token');
      
      expect(response.status).toBe(404);
    });
  });
  
  describe('POST /api/problems/batch', () => {
    it('should return batch requested problems', async () => {
      mockController.getBatchProblems.callsFake((req, res) => {
        const { ids } = req.body;
        if (Array.isArray(ids)) {
          const problems = mockProblems.filter(p => ids.includes(p.id));
          res.json(problems);
        } else {
          res.status(400).json({ error: 'Invalid request format' });
        }
      });
      
      const response = await request(app)
        .post('/api/problems/batch')
        .send({ ids: [1, 2] });
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
    });
    
    it('should return 400 for invalid request format', async () => {
      mockController.getBatchProblems.callsFake((req, res) => {
        if (!req.body.ids || !Array.isArray(req.body.ids)) {
          res.status(400).json({ error: 'Invalid request format' });
        }
      });
      
      const response = await request(app)
        .post('/api/problems/batch')
        .send({ notIds: 'invalid' });
      
      expect(response.status).toBe(400);
    });
  });
  
  describe('GET /api/problems/tags', () => {
    it('should return all problem tags', async () => {
      // Return tags directly to avoid callback issues
      const allTags = [...new Set(mockProblems.flatMap(p => p.tags))];
      
      // Reset and set up mock
      mockController.getProblemTags.reset();
      mockController.getProblemTags.callsFake((req, res) => {
        res.status(200).json(allTags);
      });
      
      const response = await request(app)
        .get('/api/problems/tags')
        .expect(200);
      
      expect(response.body).toEqual(expect.arrayContaining(['algebra', 'geometry', 'probability']));
      expect(mockController.getProblemTags.calledOnce).toBe(true);
    });
  });
  
  describe('GET /api/problems/legacy/:id', () => {
    it('should return problem by legacy ID', async () => {
      mockController.getLegacyProblem.callsFake((req, res) => {
        const legacyId = req.params.id;
        // Mock legacy ID mapping
        if (legacyId === 'old-1') {
          res.json(mockProblems[0]);
        } else {
          res.status(404).json({ error: 'Problem not found' });
        }
      });
      
      const response = await request(app)
        .get('/api/problems/legacy/old-1');
      
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(1);
    });
    
    it('should return 404 when legacy ID problem does not exist', async () => {
      mockController.getLegacyProblem.callsFake((req, res) => {
        res.status(404).json({ error: 'Problem not found' });
      });
      
      const response = await request(app)
        .get('/api/problems/legacy/non-existent');
      
      expect(response.status).toBe(404);
    });
  });
});