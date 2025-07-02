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

// Mock the competition controller
jest.mock('../src/controllers/competitionController', () => ({
  getCompetitionsCount: jest.fn((req, res) => res.json({ count: 5 })),
  getCompetitionsList: jest.fn((req, res) => res.json([
    { id: 1, name: 'AMC 10', abbr: 'AMC10' },
    { id: 2, name: 'AMC 12', abbr: 'AMC12' }
  ])),
  getCompetitionDetail: jest.fn((req, res) => {
    const { abbr } = req.query;
    if (abbr === 'AMC10') {
      res.json({ id: 1, name: 'AMC 10', abbr: 'AMC10', description: 'Test competition' });
    } else if (abbr === 'INVALID') {
      res.status(404).json({ error: 'Competition not found' });
    } else {
      res.status(400).json({ error: 'Missing abbr parameter' });
    }
  }),
  createCompetition: jest.fn((req, res) => res.status(201).json({ id: 3 })),
  updateCompetition: jest.fn((req, res) => res.json({ id: req.params.id })),
  deleteCompetition: jest.fn((req, res) => res.status(204).send()),
  addCompetitionRule: jest.fn((req, res) => res.status(201).json({ id: 1 })),
  getCompetitionRules: jest.fn((req, res) => res.json([])),
  updateCompetitionRule: jest.fn((req, res) => res.json({ id: req.params.ruleId })),
  deleteCompetitionRule: jest.fn((req, res) => res.status(204).send())
}));


const request = require('supertest');
const express = require('express');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';

// 创建测试用的JWT令牌
function createTestToken(payload = { id: 999, email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

const TEST_USER_TOKEN = createTestToken();

describe('竞赛路由单元测试', () => {
  let app;
  
  beforeEach(() => {
    // 创建独立的Express应用
    app = express();
    app.use(express.json());
    
    // 模拟认证中间件
    app.use((req, res, next) => {
      const token = req.headers.authorization?.replace('Bearer ', '');
      if (token) {
        req.user = { id: 999, email: 'test@example.com' };
      }
      next();
    });
    
    // 加载竞赛路由
    const competitionRoutes = require('../src/router/competitionRoutes');
    app.use('/api', competitionRoutes);
  });
  describe('GET /api/competitions/list', () => {
    it('应返回竞赛列表', async () => {
      const response = await request(app)
        .get('/api/competitions/list')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('GET /api/competitions/detail', () => {
    it('应返回指定竞赛详情', async () => {
      const response = await request(app)
        .get('/api/competitions/detail?abbr=AMC10')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('abbr', 'AMC10');
    });

    it('当竞赛不存在时应返回404', async () => {
      const response = await request(app)
        .get('/api/competitions/detail?abbr=INVALID')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(404);
    });
  });
});
