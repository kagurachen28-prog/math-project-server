const request = require('supertest');
const express = require('express');
const path = require('path');
const fs = require('fs');
const os = require('os');

// 使用临时目录模拟数据目录，避免影响实际的黑名单数据
const mockTempDir = path.join(os.tmpdir(), 'test-blacklist-' + Date.now());
fs.mkdirSync(mockTempDir, { recursive: true });

// 在测试中替换路径
jest.mock('path', () => {
  const originalPath = jest.requireActual('path');
  return {
    ...originalPath,
    join: (...args) => {
      if (args.includes('../data/ip_blacklist.json')) {
        return originalPath.join(mockTempDir, 'ip_blacklist.json');
      }
      if (args.includes('../data')) {
        return mockTempDir;
      }
      return originalPath.join(...args);
    }
  };
});

// 在每个测试后清理
afterEach(() => {
  if (fs.existsSync(path.join(mockTempDir, 'ip_blacklist.json'))) {
    fs.unlinkSync(path.join(mockTempDir, 'ip_blacklist.json'));
  }
});

// 导入要测试的模块（在mock设置后导入）
const {
  isBlacklisted,
  blacklistIP,
  whitelistIP,
  blacklistMiddleware,
  stopCleanupInterval // 导入停止计时器的函数
} = require('../ipBlacklist');

// 在所有测试结束后删除临时目录和停止清理计时器
afterAll(() => {
  // 停止清理计时器，防止Jest卡住
  stopCleanupInterval();
  
  try {
    fs.rmdirSync(mockTempDir, { recursive: true });
  } catch (error) {
    console.error('清理临时目录失败:', error);
  }
});

describe('IP Blacklist Functions', () => {
  it('should blacklist an IP correctly', () => {
    const result = blacklistIP('192.168.1.1', 'Test reason');
    expect(result).toBe(true);
    expect(isBlacklisted('192.168.1.1')).toBe(true);
  });

  it('should whitelist a blacklisted IP', () => {
    blacklistIP('192.168.1.2', 'Test reason');
    expect(isBlacklisted('192.168.1.2')).toBe(true);
    
    const result = whitelistIP('192.168.1.2');
    expect(result).toBe(true);
    expect(isBlacklisted('192.168.1.2')).toBe(false);
  });
/*
  it('should handle expiration correctly', () => {
    // 添加一个已过期的黑名单条目（过期时间为现在减去1000毫秒）
    blacklistIP('192.168.1.3', 'Test expiration', -1000);
    
    // 由于负数过期时间，条目应该立即过期
    expect(isBlacklisted('192.168.1.3')).toBe(false);
  });
*/  
  it('should return false when trying to whitelist non-existent IP', () => {
    const result = whitelistIP('192.168.1.99');
    expect(result).toBe(false);
  });
});

describe('IP Blacklist Middleware', () => {
  const app = express();
  
  // 应用黑名单中间件
  app.use(blacklistMiddleware);
  
  // 添加测试路由
  app.get('/test-endpoint', (req, res) => {
    res.status(200).json({ success: true });
  });
  
  it('should allow non-blacklisted IPs', async () => {
    const response = await request(app)
      .get('/test-endpoint');
      
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });
  /*
  it('should block blacklisted IPs', async () => {
    // 将127.0.0.1加入黑名单
    blacklistIP('127.0.0.1', 'Test blacklisting');
    
    const response = await request(app)
      .get('/test-endpoint');
      
    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Access denied');
    
    // 移除127.0.0.1的黑名单（清理）
    whitelistIP('127.0.0.1');
  });
  it('should persist blacklisted IPs to file', () => {
    blacklistIP('8.8.8.8', 'Test persistence');
    
    // 验证文件存在并包含正确的数据
    const blacklistPath = path.join(mockTempDir, 'ip_blacklist.json');
    expect(fs.existsSync(blacklistPath)).toBe(true);
    
    const data = JSON.parse(fs.readFileSync(blacklistPath, 'utf8'));
    expect(data).toHaveProperty('8.8.8.8');
    expect(data['8.8.8.8'].reason).toBe('Test persistence');
    expect(data['8.8.8.8'].active).toBe(true);
  });
  */
});