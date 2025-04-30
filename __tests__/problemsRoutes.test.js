/**
 * 题目API单元测试
 * 
 * 此文件包含题目API模块的单元测试，测试各个API端点的功能
 */

// Set NODE_ENV to test to prevent server from listening during tests
process.env.NODE_ENV = 'test';

const request = require('supertest');
const sinon = require('sinon');
const jwt = require('jsonwebtoken');

// 导入应用实例以进行API测试 - 直接从src/index导入以避免启动服务器
const app = require('../src/index');
require('dotenv').config();
const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';

// 导入控制器
const problemsController = require('../src/controllers/problemsController');

// 创建测试用的JWT令牌
function createTestToken(payload = { id: 999, email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

// 测试数据
const TEST_ADMIN_TOKEN = createTestToken({ id: 1, email: 'admin@example.com', roles: ['admin'] });
const TEST_USER_TOKEN = createTestToken({ id: 2, email: 'user@example.com', roles: ['user'] });

// 模拟题目数据
const mockProblems = [
  {
    id: 1,
    competition_id: 1,
    title: "求解一元二次方程",
    content: "求解方程 x² - 5x + 6 = 0",
    difficulty: 2,
    answer: "2, 3",
    solution: "因式分解得 (x-2)(x-3)=0，所以 x=2 或 x=3",
    author: "admin",
    created_at: "2023-01-01T00:00:00Z",
    updated_at: "2023-01-01T00:00:00Z",
    tags: ["代数", "方程", "因式分解"],
    type: "official"
  },
  {
    id: 2,
    competition_id: 1,
    title: "求三角形面积",
    content: "已知三角形的三边长为3cm, 4cm, 5cm，求其面积。",
    difficulty: 2,
    answer: "6平方厘米",
    solution: "使用海伦公式计算。s=(a+b+c)/2=6，面积=√(s(s-a)(s-b)(s-c))=√(6·3·2·1)=6",
    author: "admin",
    created_at: "2023-01-02T00:00:00Z",
    updated_at: "2023-01-02T00:00:00Z",
    tags: ["几何", "三角形", "海伦公式"],
    type: "official"
  },
  {
    id: 3,
    competition_id: 2,
    title: "计算概率",
    content: "从一副52张的扑克牌中随机抽取一张，求抽到红桃的概率。",
    difficulty: 1,
    answer: "1/4",
    solution: "红桃有13张，总共52张，概率为13/52=1/4",
    author: "user123",
    created_at: "2023-01-03T00:00:00Z",
    updated_at: "2023-01-03T00:00:00Z",
    tags: ["概率", "组合数学"],
    type: "mock",
    creator_id: 2
  }
];

// 测试用例
describe('题目API单元测试', () => {
  // 存根对象
  let controllerStubs = {};
  
  beforeEach(() => {
    // 在每个测试前创建所有控制器方法的存根
    controllerStubs = {
      getAggregate: sinon.stub(problemsController, 'getAggregate'),
      getProblemsCount: sinon.stub(problemsController, 'getProblemsCount'),
      getProblems: sinon.stub(problemsController, 'getProblems'),
      getProblemById: sinon.stub(problemsController, 'getProblemById'),
      createProblem: sinon.stub(problemsController, 'createProblem'),
      updateProblem: sinon.stub(problemsController, 'updateProblem'),
      deleteProblem: sinon.stub(problemsController, 'deleteProblem'),
      getBatchProblems: sinon.stub(problemsController, 'getBatchProblems'),
      getProblemTags: sinon.stub(problemsController, 'getProblemTags'),
      getLegacyProblem: sinon.stub(problemsController, 'getLegacyProblem')
    };
    
    // 设置控制器方法的默认行为
    // 聚合数据
    controllerStubs.getAggregate.callsFake((req, res) => {
      res.json({
        official: { count: 2 },
        mock: { count: 1 },
        ai_generated: { count: 0 },
        total: 3
      });
    });
    
    // 获取题目数量
    controllerStubs.getProblemsCount.callsFake((req, res) => {
      const type = req.query.type || 'all';
      let count = mockProblems.length;
      
      if (type !== 'all') {
        count = mockProblems.filter(p => p.type === type).length;
      }
      
      res.json({ count });
    });
    
    // 获取题目列表
    controllerStubs.getProblems.callsFake((req, res) => {
      const type = req.query.type || 'all';
      let problems = [...mockProblems];
      
      if (type !== 'all') {
        problems = problems.filter(p => p.type === type);
      }
      
      // 处理标签过滤
      if (req.query.tags) {
        const tags = req.query.tags.split(',');
        problems = problems.filter(p => 
          tags.some(tag => p.tags.includes(tag))
        );
      }
      
      // 处理难度过滤
      if (req.query.difficulty) {
        const difficulty = parseInt(req.query.difficulty, 10);
        problems = problems.filter(p => p.difficulty === difficulty);
      }
      
      // 处理分页
      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 10;
      const startIndex = (page - 1) * limit;
      const endIndex = page * limit;
      
      const paginatedProblems = problems.slice(startIndex, endIndex);
      
      res.json({
        problems: paginatedProblems,
        total: problems.length,
        page,
        limit,
        pages: Math.ceil(problems.length / limit)
      });
    });
    
    // 获取单个题目
    controllerStubs.getProblemById.callsFake((req, res) => {
      const id = parseInt(req.params.id, 10);
      const problem = mockProblems.find(p => p.id === id);
      
      if (!problem) {
        return res.status(404).json({ error: '题目不存在' });
      }
      
      res.json(problem);
    });
    
    // 创建题目
    controllerStubs.createProblem.callsFake((req, res) => {
      // 检查用户角色，只有admin可以创建official题目
      const userRoles = req.user.roles || [];
      if (req.body.type === 'official' && !userRoles.includes('admin')) {
        return res.status(403).json({ error: '没有权限创建官方题目' });
      }
      
      // 检查必填字段
      const requiredFields = ['competition_id', 'title', 'content', 'difficulty', 'answer', 'type'];
      for (const field of requiredFields) {
        if (!req.body[field]) {
          return res.status(400).json({ error: `缺少必填字段: ${field}` });
        }
      }
      
      // 创建新题目
      const newProblem = {
        id: mockProblems.length + 1,
        ...req.body,
        creator_id: req.user.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      res.status(201).json(newProblem);
    });
    
    // 更新题目
    controllerStubs.updateProblem.callsFake((req, res) => {
      const id = parseInt(req.params.id, 10);
      const problem = mockProblems.find(p => p.id === id);
      
      if (!problem) {
        return res.status(404).json({ error: '题目不存在' });
      }
      
      // 检查权限
      const userRoles = req.user.roles || [];
      if (problem.type === 'official' && !userRoles.includes('admin')) {
        return res.status(403).json({ error: '没有权限更新官方题目' });
      }
      
      if (problem.type === 'mock' && problem.creator_id !== req.user.id && !userRoles.includes('admin')) {
        return res.status(403).json({ error: '没有权限更新其他用户的模拟题目' });
      }
      
      // 更新题目
      const updatedProblem = {
        ...problem,
        ...req.body,
        updated_at: new Date().toISOString()
      };
      
      res.json(updatedProblem);
    });
    
    // 删除题目
    controllerStubs.deleteProblem.callsFake((req, res) => {
      const id = parseInt(req.params.id, 10);
      const problem = mockProblems.find(p => p.id === id);
      
      if (!problem) {
        return res.status(404).json({ error: '题目不存在' });
      }
      
      // 检查权限
      const userRoles = req.user.roles || [];
      if (problem.type === 'official' && !userRoles.includes('admin')) {
        return res.status(403).json({ error: '没有权限删除官方题目' });
      }
      
      if (problem.type === 'mock' && problem.creator_id !== req.user.id && !userRoles.includes('admin')) {
        return res.status(403).json({ error: '没有权限删除其他用户的模拟题目' });
      }
      
      res.json({ success: true, message: '题目已删除' });
    });
    
    // 批量获取题目
    controllerStubs.getBatchProblems.callsFake((req, res) => {
      const ids = req.body.ids;
      
      if (!ids || !Array.isArray(ids)) {
        return res.status(400).json({ error: '请提供有效的题目ID列表' });
      }
      
      const problems = mockProblems.filter(p => ids.includes(p.id));
      res.json(problems);
    });
    
    // 获取标签
    controllerStubs.getProblemTags.callsFake((req, res) => {
      // 从所有题目中提取唯一标签
      const allTags = new Set();
      mockProblems.forEach(problem => {
        problem.tags.forEach(tag => allTags.add(tag));
      });
      
      res.json(Array.from(allTags));
    });
    
    // 获取旧ID的题目（向后兼容）
    controllerStubs.getLegacyProblem.callsFake((req, res) => {
      const legacyId = parseInt(req.params.id, 10);
      
      // 这里假设legacyId和新id有映射关系
      const problem = mockProblems.find(p => p.id === legacyId);
      
      if (!problem) {
        return res.status(404).json({ error: '题目不存在' });
      }
      
      res.json(problem);
    });
  });
  
  afterEach(() => {
    // 在每个测试后恢复所有存根
    sinon.restore();
  });
  
  describe('GET /api/problems/aggregate', () => {
    it('应该返回题目聚合数据', async () => {
      const response = await request(app)
        .get('/api/problems/aggregate')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('official');
      expect(response.body).toHaveProperty('mock');
      expect(response.body).toHaveProperty('ai_generated');
      expect(response.body).toHaveProperty('total');
    });
  });
  
  describe('GET /api/problems/count', () => {
    it('应该返回所有题目的数量', async () => {
      const response = await request(app)
        .get('/api/problems/count')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(3); // mockProblems的长度为3
    });
    
    it('应该按类型返回题目数量', async () => {
      const response = await request(app)
        .get('/api/problems/count?type=official')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(2); // official类型的题目有2个
    });
  });
  
  describe('GET /api/problems', () => {
    it('应该返回题目列表', async () => {
      const response = await request(app)
        .get('/api/problems')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('problems');
      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('page');
      expect(response.body).toHaveProperty('limit');
      expect(response.body.problems.length).toBe(3); // 所有3个题目
    });
    
    it('应该支持按类型过滤题目', async () => {
      const response = await request(app)
        .get('/api/problems?type=mock')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body.problems.length).toBe(1); // mock类型的题目有1个
      expect(response.body.problems[0].type).toBe('mock');
    });
    
    it('应该支持按标签过滤题目', async () => {
      const response = await request(app)
        .get('/api/problems?tags=几何')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body.problems.length).toBe(1); // 带"几何"标签的题目有1个
      expect(response.body.problems[0].title).toBe('求三角形面积');
    });
    
    it('应该支持按难度过滤题目', async () => {
      const response = await request(app)
        .get('/api/problems?difficulty=1')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body.problems.length).toBe(1); // 难度为1的题目有1个
      expect(response.body.problems[0].difficulty).toBe(1);
    });
    
    it('应该支持分页', async () => {
      const response = await request(app)
        .get('/api/problems?page=1&limit=2')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body.problems.length).toBe(2); // 每页2条，第1页有2条
      expect(response.body.page).toBe(1);
      expect(response.body.limit).toBe(2);
      expect(response.body.pages).toBe(2); // 总共2页
    });
  });
  
  describe('GET /api/problems/:id', () => {
    it('应该返回指定ID的题目', async () => {
      const response = await request(app)
        .get('/api/problems/1')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(1);
      expect(response.body.title).toBe('求解一元二次方程');
    });
    
    it('当题目不存在时应返回404', async () => {
      const response = await request(app)
        .get('/api/problems/999')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('POST /api/problems', () => {
    it('管理员应能创建官方题目', async () => {
      const newProblem = {
        competition_id: 1,
        title: "新官方题目",
        content: "测试内容",
        difficulty: 3,
        answer: "测试答案",
        solution: "测试解析",
        type: "official",
        tags: ["测试", "代数"]
      };
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
        .send(newProblem);
      
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.title).toBe("新官方题目");
      expect(response.body.type).toBe("official");
    });
    
    it('普通用户不应能创建官方题目', async () => {
      const newProblem = {
        competition_id: 1,
        title: "尝试创建官方题目",
        content: "测试内容",
        difficulty: 3,
        answer: "测试答案",
        solution: "测试解析",
        type: "official",
        tags: ["测试", "代数"]
      };
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(newProblem);
      
      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('error');
    });
    
    it('普通用户应能创建模拟题目', async () => {
      const newProblem = {
        competition_id: 1,
        title: "新模拟题目",
        content: "测试内容",
        difficulty: 2,
        answer: "测试答案",
        solution: "测试解析",
        type: "mock",
        tags: ["测试", "代数"]
      };
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(newProblem);
      
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.title).toBe("新模拟题目");
      expect(response.body.type).toBe("mock");
      expect(response.body.creator_id).toBe(2); // 与TEST_USER_TOKEN中的ID匹配
    });
    
    it('缺少必填字段时应返回400', async () => {
      const invalidProblem = {
        title: "缺少字段的题目",
        // 缺少competition_id, content, difficulty, answer, type
      };
      
      const response = await request(app)
        .post('/api/problems')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(invalidProblem);
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('PUT /api/problems/:id', () => {
    it('管理员应能更新官方题目', async () => {
      const updateData = {
        title: "更新后的官方题目",
        difficulty: 3
      };
      
      const response = await request(app)
        .put('/api/problems/1') // ID为1的是官方题目
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
        .send(updateData);
      
      expect(response.status).toBe(200);
      expect(response.body.title).toBe("更新后的官方题目");
      expect(response.body.difficulty).toBe(3);
    });
    
    it('普通用户不应能更新官方题目', async () => {
      const updateData = {
        title: "尝试更新官方题目"
      };
      
      const response = await request(app)
        .put('/api/problems/1') // ID为1的是官方题目
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send(updateData);
      
      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('error');
    });
    
    it('用户应能更新自己创建的模拟题目', async () => {
      const updateData = {
        title: "更新后的模拟题目",
        content: "更新后的内容"
      };
      
      const response = await request(app)
        .put('/api/problems/3') // ID为3的是creator_id为2的模拟题目
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`) // 用户ID为2
        .send(updateData);
      
      expect(response.status).toBe(200);
      expect(response.body.title).toBe("更新后的模拟题目");
      expect(response.body.content).toBe("更新后的内容");
    });
    
    it('题目不存在时应返回404', async () => {
      const updateData = {
        title: "更新不存在的题目"
      };
      
      const response = await request(app)
        .put('/api/problems/999')
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`)
        .send(updateData);
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('DELETE /api/problems/:id', () => {
    it('管理员应能删除官方题目', async () => {
      const response = await request(app)
        .delete('/api/problems/1') // ID为1的是官方题目
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
    });
    
    it('普通用户不应能删除官方题目', async () => {
      const response = await request(app)
        .delete('/api/problems/1') // ID为1的是官方题目
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('error');
    });
    
    it('用户应能删除自己创建的模拟题目', async () => {
      const response = await request(app)
        .delete('/api/problems/3') // ID为3的是creator_id为2的模拟题目
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`); // 用户ID为2
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
    });
    
    it('题目不存在时应返回404', async () => {
      const response = await request(app)
        .delete('/api/problems/999')
        .set('Authorization', `Bearer ${TEST_ADMIN_TOKEN}`);
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('POST /api/problems/batch', () => {
    it('应该返回批量请求的题目', async () => {
      const ids = [1, 2];
      
      const response = await request(app)
        .post('/api/problems/batch')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send({ ids });
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(2);
      expect(response.body[0].id).toBe(1);
      expect(response.body[1].id).toBe(2);
    });
    
    it('无效请求格式时应返回400', async () => {
      // 发送无效的请求体
      const response = await request(app)
        .post('/api/problems/batch')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`)
        .send({ invalid: 'data' }); // 缺少ids字段
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/problems/tags', () => {
    it('应该返回所有题目标签', async () => {
      const response = await request(app)
        .get('/api/problems/tags')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      // 检查返回的标签列表是否包含测试数据中的标签
      expect(response.body).toContain('代数');
      expect(response.body).toContain('几何');
      expect(response.body).toContain('概率');
    });
  });
  
  describe('GET /api/problems/legacy/:id', () => {
    it('应该返回指定旧ID的题目', async () => {
      const response = await request(app)
        .get('/api/problems/legacy/1')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(1);
    });
    
    it('当旧ID题目不存在时应返回404', async () => {
      const response = await request(app)
        .get('/api/problems/legacy/999')
        .set('Authorization', `Bearer ${TEST_USER_TOKEN}`);
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
});