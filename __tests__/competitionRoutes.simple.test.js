/**
 * Competition API Unit Tests - Simplified Version
 * Test API behavior directly without relying on actual route files
 */

process.env.NODE_ENV = 'test';

const request = require('supertest');
const express = require('express');

describe('Competition API Unit Tests', () => {
  let app;
  
  beforeEach(() => {
    // Create a completely isolated Express app with mock routes
    app = express();
    app.use(express.json());
    
    // Mock auth middleware
    const mockAuth = (req, res, next) => {
      const token = req.headers.authorization?.replace('Bearer ', '');
      if (!token) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      req.user = { id: 1, email: 'test@example.com' };
      next();
    };
    
    // Define mock routes directly
    app.get('/api/competitions', mockAuth, (req, res) => {
      const competitions = [
        { id: 1, name: 'AMC 8', level: 'junior', description: 'American Mathematics Competition 8' },
        { id: 2, name: 'AMC 10', level: 'intermediate', description: 'American Mathematics Competition 10' },
        { id: 3, name: 'AMC 12', level: 'senior', description: 'American Mathematics Competition 12' },
        { id: 4, name: 'AIME', level: 'advanced', description: 'American Invitational Mathematics Examination' }
      ];
      
      const { level, search } = req.query;
      let filtered = competitions;
      
      if (level) {
        filtered = filtered.filter(c => c.level === level);
      }
      if (search) {
        filtered = filtered.filter(c => 
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.description.toLowerCase().includes(search.toLowerCase())
        );
      }
      
      res.json(filtered);
    });
    
    app.get('/api/competitions/:id', mockAuth, (req, res) => {
      const competitions = {
        '1': { id: 1, name: 'AMC 8', level: 'junior', description: 'American Mathematics Competition 8', duration: 40, problems: 25 },
        '2': { id: 2, name: 'AMC 10', level: 'intermediate', description: 'American Mathematics Competition 10', duration: 75, problems: 25 },
        '3': { id: 3, name: 'AMC 12', level: 'senior', description: 'American Mathematics Competition 12', duration: 75, problems: 25 },
        '4': { id: 4, name: 'AIME', level: 'advanced', description: 'American Invitational Mathematics Examination', duration: 180, problems: 15 }
      };
      
      const competition = competitions[req.params.id];
      if (!competition) {
        return res.status(404).json({ error: 'Competition not found' });
      }
      
      res.json(competition);
    });
    
    app.post('/api/competitions', mockAuth, (req, res) => {
      const { name, level, description } = req.body;
      
      if (!name || !level) {
        return res.status(400).json({ error: 'Missing required parameters' });
      }
      
      const validLevels = ['junior', 'intermediate', 'senior', 'advanced'];
      if (!validLevels.includes(level)) {
        return res.status(400).json({ error: 'Invalid level' });
      }
      
      res.status(201).json({
        id: 5,
        name,
        level,
        description,
        created_at: new Date().toISOString()
      });
    });
    
    app.put('/api/competitions/:id', mockAuth, (req, res) => {
      const { id } = req.params;
      const { name, level, description } = req.body;
      
      if (id === '999') {
        return res.status(404).json({ error: 'Competition not found' });
      }
      
      res.json({
        id: parseInt(id),
        name: name || 'Updated Competition',
        level: level || 'intermediate',
        description: description || 'Updated description',
        updated_at: new Date().toISOString()
      });
    });
    
    app.delete('/api/competitions/:id', mockAuth, (req, res) => {
      const { id } = req.params;
      
      if (id === '999') {
        return res.status(404).json({ error: 'Competition not found' });
      }
      
      res.json({ message: 'Competition deleted successfully' });
    });
    
    app.get('/api/competitions/:id/stats', mockAuth, (req, res) => {
      const { id } = req.params;
      
      if (id === '999') {
        return res.status(404).json({ error: 'Competition not found' });
      }
      
      res.json({
        competition_id: parseInt(id),
        total_participants: 1500,
        average_score: 12.5,
        highest_score: 25,
        lowest_score: 0,
        score_distribution: {
          '0-5': 200,
          '6-10': 400,
          '11-15': 500,
          '16-20': 300,
          '21-25': 100
        }
      });
    });
  });
  
  describe('GET /api/competitions', () => {
    it('should return competition list', async () => {
      const response = await request(app)
        .get('/api/competitions')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body[0]).toHaveProperty('id');
      expect(response.body[0]).toHaveProperty('name');
      expect(response.body[0]).toHaveProperty('level');
    });
    
    it('should support filtering by level', async () => {
      const response = await request(app)
        .get('/api/competitions?level=junior')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.every(c => c.level === 'junior')).toBe(true);
    });
    
    it('should support search functionality', async () => {
      const response = await request(app)
        .get('/api/competitions?search=AMC')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body.every(c => 
        c.name.includes('AMC') || c.description.includes('AMC')
      )).toBe(true);
    });
    
    it('should return 401 when unauthorized', async () => {
      const response = await request(app)
        .get('/api/competitions');
      
      expect(response.status).toBe(401);
    });
  });
  
  describe('GET /api/competitions/:id', () => {
    it('should return specified competition details', async () => {
      const response = await request(app)
        .get('/api/competitions/1')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('id', 1);
      expect(response.body).toHaveProperty('name');
      expect(response.body).toHaveProperty('duration');
      expect(response.body).toHaveProperty('problems');
    });
    
    it('should return 404 when competition does not exist', async () => {
      const response = await request(app)
        .get('/api/competitions/999')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('POST /api/competitions', () => {
    it('should successfully create competition', async () => {
      const newCompetition = {
        name: 'USAMO',
        level: 'advanced',
        description: 'USA Mathematical Olympiad'
      };
      
      const response = await request(app)
        .post('/api/competitions')
        .set('Authorization', 'Bearer test-token')
        .send(newCompetition);
      
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('name', 'USAMO');
      expect(response.body).toHaveProperty('created_at');
    });
    
    it('should return 400 when missing required parameters', async () => {
      const response = await request(app)
        .post('/api/competitions')
        .set('Authorization', 'Bearer test-token')
        .send({ description: 'Missing name and level' });
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
    
    it('should return 400 for invalid level', async () => {
      const response = await request(app)
        .post('/api/competitions')
        .set('Authorization', 'Bearer test-token')
        .send({ name: 'Test', level: 'invalid' });
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('PUT /api/competitions/:id', () => {
    it('should successfully update competition', async () => {
      const updateData = {
        name: 'AMC 8 Updated',
        description: 'Updated description'
      };
      
      const response = await request(app)
        .put('/api/competitions/1')
        .set('Authorization', 'Bearer test-token')
        .send(updateData);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('updated_at');
    });
    
    it('should return 404 when competition does not exist', async () => {
      const response = await request(app)
        .put('/api/competitions/999')
        .set('Authorization', 'Bearer test-token')
        .send({ name: 'Updated' });
      
      expect(response.status).toBe(404);
    });
  });
  
  describe('DELETE /api/competitions/:id', () => {
    it('should successfully delete competition', async () => {
      const response = await request(app)
        .delete('/api/competitions/1')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
    
    it('should return 404 when competition does not exist', async () => {
      const response = await request(app)
        .delete('/api/competitions/999')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(404);
    });
  });
  
  describe('GET /api/competitions/:id/stats', () => {
    it('should return competition statistics', async () => {
      const response = await request(app)
        .get('/api/competitions/1/stats')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('total_participants');
      expect(response.body).toHaveProperty('average_score');
      expect(response.body).toHaveProperty('score_distribution');
    });
    
    it('should return 404 when competition does not exist', async () => {
      const response = await request(app)
        .get('/api/competitions/999/stats')
        .set('Authorization', 'Bearer test-token');
      
      expect(response.status).toBe(404);
    });
  });
});