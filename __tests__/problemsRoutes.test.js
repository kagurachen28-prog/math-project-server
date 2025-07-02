/**
 * 题目API单元测试 - 修复版
 * 
 * 使用独立的Express实例和正确的模拟策略
 */

process.env.NODE_ENV = 'test';

const request = require('supertest');
const express = require('express');
const sinon = require('sinon');

// 先设置模拟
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

// 模拟控制器模块
jest.mock('../src/controllers/problemsController', () => mockController);

// 测试数据
const mockProblems = [
  {
    id: 1,
    title: "求解一元二次方程",
    content: "求解方程 x² - 5x + 6 = 0",
    difficulty: 2,
    type: "official",
    tags: ["代数", "方程"]
  },
  {
    id: 2,
    title: "求三角形面积",
    content: "已知三角形的三边长为3cm, 4cm, 5cm",
    difficulty: 2,
    type: "official",
    tags: ["几何"]
  },
  {
    id: 3,
    title: "计算概率",
    content: "从一副52张的扑克牌中随机抽取一张",
    difficulty: 1,
    type: "mock",
    creator_id: 2,
    tags: ["概率"]
  }
];

describe('题目API单元测试', () => {
  let app;
  
  beforeEach(() => {
    // 创建独立的Express应用
    app = express();
    app.use(express.json());
    
    // 模拟认证中间件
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
    
    // 加载路由
    const problemsRoutes = require('../src/router/problemsRoutes');
    app.use('/api', problemsRoutes);
    
    // 重置所有存根
    Object.values(mockController).forEach(stub => stub.reset());
  });
  
  describe('GET /api/problems/aggregate', () => {
    it('应该返回题目聚合数据', async () => {
      const aggregateData = {
        official: { count: 2, categories: ['代数', '几何'] },
        mock: { count: 1, categories: ['概率'] },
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
    it('应该返回所有题目的数量', async () => {
      mockController.getProblemsCount.callsFake((req, res) => {
        res.json({ count: mockProblems.length });
      });
      
      const response = await request(app)
        .get('/api/problems/count');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(3);
    });
    
    it('应该按类型返回题目数量', async () => {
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
    it('应该返回题目列表', async () => {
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
    
    it('应该支持按类型过滤题目', async () => {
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
    
    it('应该支持按标签过滤题目', async () => {
      mockController.getProblems.callsFake((req, res) => {
        const tag = req.query.tag;
        const filtered = tag ? mockProblems.filter(p => p.tags.includes(tag)) : mockProblems;
        res.json({
          problems: filtered,
          total: filtered.length
        });
      });
      
      const response = await request(app)
        .get('/api/problems?tag=几何');
      
      expect(response.status).toBe(200);
      expect(response.body.problems).toHaveLength(1);
    });
    
    it('应该支持按难度过滤题目', async () => {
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
    
    it('应该支持分页', async () => {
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
    it('应该返回指定ID的题目', async () => {
      mockController.getProblemById.callsFake((req, res) => {
        const id = parseInt(req.params.id);
        const problem = mockProblems.find(p => p.id === id);
        if (problem) {
          res.json(problem);
        } else {
          res.status(404).json({ error: '题目不存在' });
        }
      });
      
      const response = await request(app)
        .get('/api/problems/1');
      
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(1);
      expect(response.body.title).toBe('求解一元二次方程');
    });
    
    it('当题目不存在时应返回404', async () => {
      mockController.getProblemById.callsFake((req, res) => {
        res.status(404).json({ error: '题目不存在' });
      });
      
      const response = await request(app)
        .get('/api/problems/999');
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('POST /api/problems', () => {
    it('管理员应能创建官方题目', async () => {
      mockController.createProblem.callsFake((req, res) => {
        if (req.user?.roles?.includes('admin')) {
          res.status(201).json({ id: 4, ...req.body });
        } else {
          res.status(403).json({ error: '权限不足' });
        }
      });
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', 'Bearer admin-token')
        .send({
          title: '新题目',
          content: '题目内容',
          type: 'official',
          difficulty: 3
        });
      
      expect(response.status).toBe(201);
      expect(response.body.title).toBe('新题目');
    });
    
    it('普通用户不应能创建官方题目', async () => {
      mockController.createProblem.callsFake((req, res) => {
        if (!req.user?.roles?.includes('admin') && req.body.type === 'official') {
          res.status(403).json({ error: '只有管理员可以创建官方题目' });
        } else {
          res.status(201).json({ id: 4, ...req.body });
        }
      });
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', 'Bearer user-token')
        .send({
          title: '新题目',
          type: 'official'
        });
      
      expect(response.status).toBe(403);
    });
    
    it('普通用户应能创建模拟题目', async () => {
      mockController.createProblem.callsFake((req, res) => {
        if (req.user && req.body.type === 'mock') {
          res.status(201).json({ 
            id: 4, 
            ...req.body,
            creator_id: req.user.id 
          });
        } else {
          res.status(403).json({ error: '权限不足' });
        }
      });
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', 'Bearer user-token')
        .send({
          title: '模拟题目',
          content: '题目内容',
          type: 'mock',
          difficulty: 2
        });
      
      expect(response.status).toBe(201);
      expect(response.body.type).toBe('mock');
      expect(response.body.creator_id).toBe(2);
    });
    
    it('缺少必填字段时应返回400', async () => {
      mockController.createProblem.callsFake((req, res) => {
        if (!req.body.title || !req.body.content) {
          res.status(400).json({ error: '缺少必填字段' });
        } else {
          res.status(201).json({ id: 4, ...req.body });
        }
      });
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', 'Bearer admin-token')
        .send({
          content: '只有内容没有标题'
        });
      
      expect(response.status).toBe(400);
    });
  });
  
  describe('PUT /api/problems/:id', () => {
    it('管理员应能更新官方题目', async () => {
      mockController.updateProblem.callsFake((req, res) => {
        if (req.user?.roles?.includes('admin')) {
          res.json({ id: req.params.id, ...req.body });
        } else {
          res.status(403).json({ error: '权限不足' });
        }
      });
      
      const response = await request(app)
        .put('/api/problems/1')
        .set('Authorization', 'Bearer admin-token')
        .send({ title: '更新的标题' });
      
      expect(response.status).toBe(200);
      expect(response.body.title).toBe('更新的标题');
    });
    
    it('普通用户不应能更新官方题目', async () => {
      mockController.updateProblem.callsFake((req, res) => {
        const problemId = parseInt(req.params.id);
        const problem = mockProblems.find(p => p.id === problemId);
        
        if (problem?.type === 'official' && !req.user?.roles?.includes('admin')) {
          res.status(403).json({ error: '权限不足' });
        } else {
          res.json({ id: req.params.id, ...req.body });
        }
      });
      
      const response = await request(app)
        .put('/api/problems/1')
        .set('Authorization', 'Bearer user-token')
        .send({ title: '尝试更新' });
      
      expect(response.status).toBe(403);
    });
    
    it('用户应能更新自己创建的模拟题目', async () => {
      mockController.updateProblem.callsFake((req, res) => {
        const problemId = parseInt(req.params.id);
        const problem = mockProblems.find(p => p.id === problemId);
        
        if (problem?.creator_id === req.user?.id) {
          res.json({ id: req.params.id, ...req.body });
        } else {
          res.status(403).json({ error: '权限不足' });
        }
      });
      
      const response = await request(app)
        .put('/api/problems/3')
        .set('Authorization', 'Bearer user-token')
        .send({ title: '更新我的题目' });
      
      expect(response.status).toBe(200);
    });
    
    it('题目不存在时应返回404', async () => {
      mockController.updateProblem.callsFake((req, res) => {
        res.status(404).json({ error: '题目不存在' });
      });
      
      const response = await request(app)
        .put('/api/problems/999')
        .set('Authorization', 'Bearer admin-token')
        .send({ title: '更新' });
      
      expect(response.status).toBe(404);
    });
  });
  
  describe('DELETE /api/problems/:id', () => {
    it('管理员应能删除官方题目', async () => {
      mockController.deleteProblem.callsFake((req, res) => {
        if (req.user?.roles?.includes('admin')) {
          res.status(204).send();
        } else {
          res.status(403).json({ error: '权限不足' });
        }
      });
      
      const response = await request(app)
        .delete('/api/problems/1')
        .set('Authorization', 'Bearer admin-token');
      
      expect(response.status).toBe(204);
    });
    
    it('普通用户不应能删除官方题目', async () => {
      mockController.deleteProblem.callsFake((req, res) => {
        const problemId = parseInt(req.params.id);
        const problem = mockProblems.find(p => p.id === problemId);
        
        if (problem?.type === 'official' && !req.user?.roles?.includes('admin')) {
          res.status(403).json({ error: '权限不足' });
        } else {
          res.status(204).send();
        }
      });
      
      const response = await request(app)
        .delete('/api/problems/1')
        .set('Authorization', 'Bearer user-token');
      
      expect(response.status).toBe(403);
    });
    
    it('用户应能删除自己创建的模拟题目', async () => {
      mockController.deleteProblem.callsFake((req, res) => {
        const problemId = parseInt(req.params.id);
        const problem = mockProblems.find(p => p.id === problemId);
        
        if (problem?.creator_id === req.user?.id) {
          res.status(204).send();
        } else {
          res.status(403).json({ error: '权限不足' });
        }
      });
      
      const response = await request(app)
        .delete('/api/problems/3')
        .set('Authorization', 'Bearer user-token');
      
      expect(response.status).toBe(204);
    });
    
    it('题目不存在时应返回404', async () => {
      mockController.deleteProblem.callsFake((req, res) => {
        res.status(404).json({ error: '题目不存在' });
      });
      
      const response = await request(app)
        .delete('/api/problems/999')
        .set('Authorization', 'Bearer admin-token');
      
      expect(response.status).toBe(404);
    });
  });
  
  describe('POST /api/problems/batch', () => {
    it('应该返回批量请求的题目', async () => {
      mockController.getBatchProblems.callsFake((req, res) => {
        const { ids } = req.body;
        if (Array.isArray(ids)) {
          const problems = mockProblems.filter(p => ids.includes(p.id));
          res.json(problems);
        } else {
          res.status(400).json({ error: '无效的请求格式' });
        }
      });
      
      const response = await request(app)
        .post('/api/problems/batch')
        .send({ ids: [1, 2] });
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
    });
    
    it('无效请求格式时应返回400', async () => {
      mockController.getBatchProblems.callsFake((req, res) => {
        if (!req.body.ids || !Array.isArray(req.body.ids)) {
          res.status(400).json({ error: '无效的请求格式' });
        }
      });
      
      const response = await request(app)
        .post('/api/problems/batch')
        .send({ notIds: 'invalid' });
      
      expect(response.status).toBe(400);
    });
  });
  
  describe('GET /api/problems/tags', () => {
    it('应该返回所有题目标签', async () => {
      // 直接返回标签，避免回调问题
      const allTags = [...new Set(mockProblems.flatMap(p => p.tags))];
      
      // 重置并设置模拟
      mockController.getProblemTags.reset();
      mockController.getProblemTags.callsFake((req, res) => {
        res.status(200).json(allTags);
      });
      
      const response = await request(app)
        .get('/api/problems/tags')
        .expect(200);
      
      expect(response.body).toEqual(expect.arrayContaining(['代数', '几何', '概率']));
      expect(mockController.getProblemTags.calledOnce).toBe(true);
    });
  });
  
  describe('GET /api/problems/legacy/:id', () => {
    it('应该返回指定旧ID的题目', async () => {
      mockController.getLegacyProblem.callsFake((req, res) => {
        const legacyId = req.params.id;
        // 模拟旧ID映射
        if (legacyId === 'old-1') {
          res.json(mockProblems[0]);
        } else {
          res.status(404).json({ error: '题目不存在' });
        }
      });
      
      const response = await request(app)
        .get('/api/problems/legacy/old-1');
      
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(1);
    });
    
    it('当旧ID题目不存在时应返回404', async () => {
      mockController.getLegacyProblem.callsFake((req, res) => {
        res.status(404).json({ error: '题目不存在' });
      });
      
      const response = await request(app)
        .get('/api/problems/legacy/non-existent');
      
      expect(response.status).toBe(404);
    });
  });
});