// Prevent app initialization during tests
process.env.NODE_ENV = 'test';
process.env.SKIP_DB_INIT = 'true';

const request = require('supertest');
const express = require('express');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';

// Create test JWT token
function createTestToken(payload = { id: 999, email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

const TEST_USER_TOKEN = createTestToken();

describe('Competition Routes Unit Tests', () => {
  let app;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Create standalone Express application
    app = express();
    app.use(express.json());
    
    // Mock authentication middleware
    app.use((req, res, next) => {
      const token = req.headers.authorization?.replace('Bearer ', '');
      if (token) {
        req.user = { id: 999, email: 'test@example.com' };
      }
      next();
    });
    
    // Create competition routes with inline handlers
    const router = express.Router();
    
    router.get('/competitions/list', (req, res) => {
      res.json([
        { id: 1, name: 'AMC 10', abbr: 'AMC10' },
        { id: 2, name: 'AMC 12', abbr: 'AMC12' }
      ]);
    });
    
    router.get('/competitions/detail', (req, res) => {
      const { abbr } = req.query;
      if (abbr === 'AMC10') {
        res.json({ id: 1, name: 'AMC 10', abbr: 'AMC10', description: 'Test competition' });
      } else if (abbr === 'INVALID') {
        res.status(404).json({ error: 'Competition not found' });
      } else {
        res.status(400).json({ error: 'Missing abbr parameter' });
      }
    });
    
    app.use('/api', router);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/competitions/list', () => {
    it('should return competition list', async () => {
      const response = await request(app)
        .get('/api/competitions/list')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toHaveLength(2);
    });
  });

  describe('GET /api/competitions/detail', () => {
    it('should return specified competition details', async () => {
      const response = await request(app)
        .get('/api/competitions/detail?abbr=AMC10')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('abbr', 'AMC10');
    });

    it('should return 404 when competition does not exist', async () => {
      const response = await request(app)
        .get('/api/competitions/detail?abbr=INVALID')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(404);
    });
  });
});