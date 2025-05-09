/**
 * 增强版模型系统集成测试
 * 
 * 此测试文件验证增强版模型系统是否正确集成了schema验证，
 * 并提供了标准化的CRUD操作。
 */

const { User, Problem, ExamResult, modelFor } = require('../../src/models/enhanced');
const db = require('../../src/data/db');

// 测试数据
const testUser = {
  provider: 'local',
  email: 'test-model@example.com',
  name: '测试用户',
  plainPassword: 'securePassword123',
  role: 'student'
};

const testProblem = {
  title: '测试问题',
  content: '这是一个用于测试的数学问题',
  difficulty: 3,
  topic: 'algebra',
  solution: '解题步骤详解...'
};

const testExamResult = {
  user_id: 1,
  exam_id: 1,
  score: 85,
  completed: true,
  start_time: new Date().toISOString(),
  end_time: new Date().toISOString()
};

// 测试前清理数据
beforeAll(async () => {
  // 初始化测试数据库或清理测试数据
  // 这里可以使用db.run来执行SQL语句
});

// 测试后清理
afterAll(async () => {
  // 清理测试数据
  await db.run('DELETE FROM users WHERE email = ?', [testUser.email]);
  await db.run('DELETE FROM problems WHERE title = ?', [testProblem.title]);
  await db.run('DELETE FROM exam_results WHERE user_id = ? AND exam_id = ?', [
    testExamResult.user_id, testExamResult.exam_id
  ]);
});

describe('增强版模型系统测试', () => {
  // 用户模型测试
  describe('User模型', () => {
    let userId;
    
    test('应能创建用户并验证密码', async () => {
      // 创建用户
      const user = await User.createUser(testUser);
      userId = user.id;
      
      // 验证用户已创建
      expect(user).toBeDefined();
      expect(user.id).toBeDefined();
      expect(user.email).toBe(testUser.email);
      
      // 通过ID查找用户
      const foundUser = await User.findById(userId);
      expect(foundUser).toBeDefined();
      expect(foundUser.email).toBe(testUser.email);
      
      // 通过邮箱查找用户
      const userByEmail = await User.findByEmail(testUser.email);
      expect(userByEmail).toBeDefined();
      expect(userByEmail.id).toBe(userId);
      
      // 验证密码
      const passwordValid = await User.verifyPassword(
        testUser.plainPassword, 
        userByEmail.password
      );
      expect(passwordValid).toBe(true);
    });
    
    test('应能更新用户信息', async () => {
      const updatedName = '更新后的测试用户';
      
      // 更新用户
      const updated = await User.updateUser(userId, { name: updatedName });
      expect(updated).toBeDefined();
      expect(updated.name).toBe(updatedName);
      
      // 验证更新成功
      const user = await User.findById(userId);
      expect(user.name).toBe(updatedName);
    });
  });
  
  // 问题模型测试
  describe('Problem模型', () => {
    let problemId;
    
    test('应能创建问题', async () => {
      // 创建问题
      const problem = await Problem.create(testProblem);
      problemId = problem.id;
      
      // 验证问题已创建
      expect(problem).toBeDefined();
      expect(problem.id).toBeDefined();
      expect(problem.title).toBe(testProblem.title);
      
      // 通过ID查找问题
      const foundProblem = await Problem.findById(problemId);
      expect(foundProblem).toBeDefined();
      expect(foundProblem.title).toBe(testProblem.title);
    });
    
    test('应能按难度查找问题', async () => {
      // 按难度查找问题
      const problems = await Problem.findByDifficulty(testProblem.difficulty);
      expect(problems).toBeDefined();
      expect(Array.isArray(problems)).toBe(true);
      
      // 应包含我们创建的问题
      const hasProblem = problems.some(p => p.id === problemId);
      expect(hasProblem).toBe(true);
    });
    
    test('应能按主题查找问题', async () => {
      // 按主题查找问题
      const problems = await Problem.findByTopic(testProblem.topic);
      expect(problems).toBeDefined();
      expect(Array.isArray(problems)).toBe(true);
      
      // 应包含我们创建的问题
      const hasProblem = problems.some(p => p.id === problemId);
      expect(hasProblem).toBe(true);
    });
  });
  
  // 考试结果模型测试
  describe('ExamResult模型', () => {
    let resultId;
    
    test('应能创建考试结果', async () => {
      // 创建考试结果
      const result = await ExamResult.createResult(testExamResult);
      resultId = result.id;
      
      // 验证结果已创建
      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.score).toBe(testExamResult.score);
      
      // 通过ID查找结果
      const foundResult = await ExamResult.findById(resultId);
      expect(foundResult).toBeDefined();
      expect(foundResult.score).toBe(testExamResult.score);
    });
    
    test('应能查找用户的考试结果', async () => {
      // 查找用户的考试结果
      const results = await ExamResult.findByUserId(testExamResult.user_id);
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
      
      // 应包含我们创建的结果
      const hasResult = results.some(r => r.id === resultId);
      expect(hasResult).toBe(true);
    });
    
    test('应能查找特定考试的结果', async () => {
      // 查找考试的结果
      const results = await ExamResult.findByExamId(testExamResult.exam_id);
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
      
      // 应包含我们创建的结果
      const hasResult = results.some(r => r.id === resultId);
      expect(hasResult).toBe(true);
    });
  });
  
  // ModelFactory测试
  describe('ModelFactory', () => {
    test('应能获取任意表的模型', async () => {
      // 尝试获取一个我们尚未显式创建的模型
      const competitionModel = modelFor('competitions');
      expect(competitionModel).toBeDefined();
      
      // 验证模型具有基本的CRUD方法
      expect(typeof competitionModel.findById).toBe('function');
      expect(typeof competitionModel.findAll).toBe('function');
      expect(typeof competitionModel.create).toBe('function');
      expect(typeof competitionModel.update).toBe('function');
      expect(typeof competitionModel.delete).toBe('function');
    });
  });
  
  // 验证失败测试
  describe('Schema验证', () => {
    test('创建不符合schema的记录应该失败', async () => {
      // 缺少必填字段
      const invalidUser = {
        name: '无效用户'
        // 缺少provider和email
      };
      
      // 尝试创建应该失败
      await expect(User.createUser(invalidUser)).rejects.toThrow();
    });
    
    test('应该可以进行部分更新', async () => {
      // 获取用户ID
      const users = await User.findAll(`email = ?`, [testUser.email]);
      const userId = users[0]?.id;
      
      if (userId) {
        // 只更新名称
        const result = await User.updateUser(userId, { name: '部分更新测试' });
        expect(result).toBeDefined();
        
        // 验证更新成功
        const user = await User.findById(userId);
        expect(user.name).toBe('部分更新测试');
      }
    });
  });
});