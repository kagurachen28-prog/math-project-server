const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../index');
require('dotenv').config();

const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';

// 创建测试用的JWT令牌
function createTestToken(payload = { id: 999, email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

describe('认证路由单元测试', () => {
  describe('POST /api/auth/register', () => {
    it('用户应能成功注册', async () => {
      const userData = {
        email: 'newuser@example.com',
        password: 'password123'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
    });

    it('缺少必要参数时应返回400', async () => {
      const userData = {
        email: 'newuser@example.com'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData);

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('用户应能成功登录', async () => {
      const loginData = {
        email: 'existinguser@example.com',
        password: 'password123'
      };

      const response = await request(app)
        .post('/api/auth/login')
        .send(loginData);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('token');
    });

    it('密码错误时应返回401', async () => {
      const loginData = {
        email: 'existinguser@example.com',
        password: 'wrongpassword'
      };

      const response = await request(app)
        .post('/api/auth/login')
        .send(loginData);

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/auth/validate', () => {
    it('有效Token应返回200', async () => {
      const token = createTestToken();

      const response = await request(app)
        .get('/api/auth/validate')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
    });

    it('无效Token应返回401', async () => {
      const response = await request(app)
        .get('/api/auth/validate')
        .set('Authorization', 'Bearer invalidtoken');

      expect(response.status).toBe(401);
    });
  });
});
