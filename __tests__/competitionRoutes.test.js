const request = require('supertest');
const app = require('../index');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';

// 创建测试用的JWT令牌
function createTestToken(payload = { id: 999, email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

const TEST_USER_TOKEN = createTestToken();

describe('竞赛相关路由单元测试', () => {
  describe('GET /api/competitions', () => {
    it('应返回竞赛列表', async () => {
      const response = await request(app)
        .get('/api/competitions')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('GET /api/competitions/:id', () => {
    it('应返回指定竞赛详情', async () => {
      const response = await request(app)
        .get('/api/competitions/1')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('id', 1);
    });

    it('当竞赛不存在时应返回404', async () => {
      const response = await request(app)
        .get('/api/competitions/999')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(404);
    });
  });
});

创建此文件：

<write_to_file>
<path>math-project-server/__tests__/competitionRoutes.test.js</path>
<content>
const request = require('supertest');
const app = require('../index');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';

// 创建测试用的JWT令牌
function createTestToken(payload = { id: 999, email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

const TEST_USER_TOKEN = createTestToken();

describe('竞赛路由单元测试', () => {
  describe('GET /api/competitions', () => {
    it('应返回竞赛列表', async () => {
      const response = await request(app)
        .get('/api/competitions')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('GET /api/competitions/:id', () => {
    it('应返回指定竞赛详情', async () => {
      const response = await request(app)
        .get('/api/competitions/1')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('id', 1);
    });

    it('当竞赛不存在时应返回404', async () => {
      const response = await request(app)
        .get('/api/competitions/999')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);

      expect(response.status).toBe(404);
    });
  });
});
