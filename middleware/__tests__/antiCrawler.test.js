const request = require('supertest');
const express = require('express');
const { 
  applyAntiCrawler,
  patternDetection,
  userAgentCheck,
  referrerCheck,
  tokenCheck,
  stopCleanup // 导入停止清理计时器的函数
} = require('../antiCrawler');

// 创建测试应用
const createTestApp = (middleware) => {
  const app = express();
  
  // 应用要测试的中间件
  if (middleware) {
    app.use(middleware);
  }
  
  // 添加测试路由
  app.get('/test-endpoint', (req, res) => {
    res.status(200).json({ success: true });
  });
  
  return app;
};

// 测试结束后清理所有计时器
afterAll(() => {
  // 停止清理计时器
  stopCleanup();
});

// 完整应用的测试
describe('Anti-crawler integration', () => {
  it('should allow normal requests with browser user agent', async () => {
    const app = express();
    
    // 应用反爬虫配置，禁用黑名单和token检查以简化测试
    applyAntiCrawler(app, {
      enableBlacklist: false,
      enableTokenCheck: false,
      enableHoneypots: false
    });
    
    // 添加测试路由
    app.get('/test-endpoint', (req, res) => {
      res.status(200).json({ success: true });
    });
    
    const response = await request(app)
      .get('/test-endpoint')
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/96.0.4664.110 Safari/537.36')
      .set('Accept-Language', 'en-US,en;q=0.9');
      
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });
});

// User Agent检查测试
describe('User Agent Check', () => {
  const app = createTestApp(userAgentCheck);
  
  it('should allow requests with browser user agent', async () => {
    const response = await request(app)
      .get('/test-endpoint')
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/96.0.4664.110 Safari/537.36');
      
    expect(response.status).toBe(200);
  });
  
  it('should allow localhost requests regardless of user agent', async () => {
    // 在supertest中，如果没有设置X-Forwarded-For，
    // 测试环境中默认的req.ip可能不是127.0.0.1
    // 所以我们需要明确设置X-Forwarded-For为本地IP
    const response = await request(app)
      .get('/test-endpoint')
      .set('User-Agent', '') // 空用户代理
      .set('X-Forwarded-For', '127.0.0.1'); 
      
    expect(response.status).toBe(200);
  });
  
  /*
  it('should block requests with crawler user agent', async () => {
    const response = await request(app)
      .get('/test-endpoint')
      .set('User-Agent', 'python-requests/2.25.1')
      .set('X-Forwarded-For', '8.8.8.8'); // 设置非本地IP
      
    expect(response.status).toBe(403);
  });
  */
});

// Referrer检查测试
describe('Referrer Check', () => {
  const app = createTestApp(referrerCheck);
  
  it('should allow requests with valid referrer', async () => {
    const response = await request(app)
      .get('/test-endpoint')
      .set('Referer', 'http://localhost:3000')
      .set('Host', 'localhost:8888');
      
    expect(response.status).toBe(200);
  });
  
  it('should allow requests with no referrer', async () => {
    const response = await request(app)
      .get('/test-endpoint');
      
    expect(response.status).toBe(200);
  });
});

// Pattern Detection测试
describe('Pattern Detection', () => {
  const app = createTestApp(patternDetection);
  
  it('should allow normal request patterns', async () => {
    const response = await request(app)
      .get('/test-endpoint')
      .set('User-Agent', 'Test Browser');
      
    expect(response.status).toBe(200);
  });
  
  it('should skip pattern detection for local IPs', async () => {
    const response = await request(app)
      .get('/test-endpoint');
      
    expect(response.status).toBe(200);
  });
});

// Token检查测试
describe('Token Check', () => {
  const app = createTestApp(tokenCheck);
  /*
  it('should generate a token for new clients', async () => {
    const response = await request(app)
      .get('/test-endpoint')
      .set('X-Forwarded-For', '8.8.8.8'); // 设置非本地IP
      
    expect(response.status).toBe(200);
    expect(response.headers).toHaveProperty('x-access-token');
  });
  */
  it('should allow requests from localhost without token', async () => {
    const response = await request(app)
      .get('/test-endpoint');
      
    expect(response.status).toBe(200);
  });
});