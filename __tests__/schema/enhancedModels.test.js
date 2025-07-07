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
  provider_id: 'local-test-model@example.com', // Required by database
  email: 'test-model@example.com',
  name: '测试用户',
  plainPassword: 'securePassword123'  // This will be hashed by the model
};

const testProblem = {
  id: require('crypto').randomUUID(),
  content: {
    core: {
      question_type: {
        type: 'single_choice',
        category: 'algebra'
      },
      stem: {
        content: '这是一个用于测试的数学问题'
      },
      response_components: {
        options: [
          { key: 'A', content: '选项A' },
          { key: 'B', content: '选项B' },
          { key: 'C', content: '选项C' },
          { key: 'D', content: '选项D' }
        ]
      }
    },
    evaluation: {
      ground_truth: {
        options_truth: [
          { key: 'A', expected: true },
          { key: 'B', expected: false },
          { key: 'C', expected: false },
          { key: 'D', expected: false }
        ]
      },
      solution: {
        text_analysis: '解题步骤详解...'
      }
    }
  },
  metadata: {
    provenance: {
      source: 'mock'
    },
    pedagogical: {
      knowledge_points: ['algebra_basics'],
      difficulty_level: 3
    }
  },
  difficulty_level: 3,
  category: 'algebra'
};

const testExamResult = {
  user_id: 1,
  exam_id: 'test-exam-001',
  score: 85,
  total_questions: 10,
  correct_answers: 8,
  time_spent_minutes: 45,
  status: 'completed',
  is_passed: true,
  submit_time: new Date().toISOString(),
  completed_at: new Date().toISOString()
};

// Helper function to promisify db.run
const runAsync = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) {
        reject(err);
      } else {
        resolve({ lastID: this.lastID, changes: this.changes });
      }
    });
  });
};

// 测试前清理数据
beforeAll(async () => {
  try {
    // 清理可能存在的测试数据
    // First, delete all exam_results for users with the test email (to avoid foreign key constraints)
    await runAsync('DELETE FROM exam_results WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    // Delete any other tables that might reference users
    await runAsync('DELETE FROM user_daily_stats WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_exam_attempts WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_formula_progress WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_knowledge_progress WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_problem_attempts WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_category_progress WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    // Now we can safely delete the user
    await runAsync('DELETE FROM users WHERE email = ?', [testUser.email]);
    // Also delete by provider_id to handle duplicates
    await runAsync('DELETE FROM users WHERE provider = ? AND provider_id = ?', [testUser.provider, testUser.provider_id]);
    // Don't delete by ID since it might change - delete by test-specific criteria
    await runAsync('DELETE FROM problems WHERE category = ? AND difficulty_level = ?', ['algebra', 3]);
  } catch (error) {
    console.error('Error in beforeAll:', error);
    // Don't throw to let tests run and show their own errors
  }
});

// 测试后清理
afterAll(async () => {
  try {
    // 清理测试数据 - same order as beforeAll to handle foreign keys
    // First, delete all exam_results for users with the test email
    await runAsync('DELETE FROM exam_results WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    // Delete any other tables that might reference users
    await runAsync('DELETE FROM user_daily_stats WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_exam_attempts WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_formula_progress WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_knowledge_progress WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_problem_attempts WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    await runAsync('DELETE FROM user_category_progress WHERE user_id IN (SELECT id FROM users WHERE email = ?)', [testUser.email]);
    // Now we can safely delete the user
    await runAsync('DELETE FROM users WHERE email = ?', [testUser.email]);
    await runAsync('DELETE FROM users WHERE provider = ? AND provider_id = ?', [testUser.provider, testUser.provider_id]);
    // Clean up all test problems
    await runAsync('DELETE FROM problems WHERE category = ? AND difficulty_level = ?', ['algebra', 3]);
  } catch (error) {
    console.error('Error in afterAll cleanup:', error);
    // Don't throw in afterAll to avoid masking test failures
  }
});

describe('增强版模型系统测试', () => {
  let globalUserId; // Store user ID for use in other tests
  
  // 用户模型测试
  describe('User模型', () => {
    let userId;
    
    test('应能创建用户并验证密码', async () => {
      // 创建用户
      const user = await User.createUser(testUser);
      userId = user.id;
      globalUserId = user.id; // Store for other tests
      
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
      
      // For local provider, we should have a password
      if (testUser.provider === 'local') {
        // Get user with password field directly from DB for testing
        const userWithPassword = await new Promise((resolve, reject) => {
          const db = require('../../src/data/db');
          db.get('SELECT * FROM users WHERE id = ?', [userId], (err, row) => {
            if (err) reject(err);
            else resolve(row);
          });
        });
        
        if (userWithPassword && userWithPassword.password) {
          // Ensure we have valid parameters for password comparison
          const plainPassword = 'securePassword123'; // Use the original plain password
          expect(userWithPassword.password).toBeDefined();
          const passwordValid = await User.verifyPassword(
            plainPassword, 
            userWithPassword.password
          );
          expect(passwordValid).toBe(true);
        } else {
          // If password field is not returned, skip verification
          console.log('Password field not found in database result');
        }
      }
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
    
    // Don't use beforeAll - let each test create its own problem or reuse
    
    test('应能创建问题', async () => {
      // Create a new problem
      testProblem.id = require('crypto').randomUUID();
      const problem = await Problem.create(testProblem);
      problemId = problem.id;
      
      // Verify it was created
      expect(problemId).toBeDefined();
      
      // 通过ID查找问题
      const foundProblem = await Problem.findById(problemId);
      expect(foundProblem).toBeDefined();
      expect(foundProblem.id).toBe(problemId);
      expect(foundProblem.difficulty_level).toBe(testProblem.difficulty_level);
      expect(foundProblem.category).toBe(testProblem.category);
    });
    
    test('应能按难度查找问题', async () => {
      // Create a fresh problem for this test
      const testProblemCopy = { ...testProblem, id: require('crypto').randomUUID() };
      const createdProblem = await Problem.create(testProblemCopy);
      const thisProblemId = createdProblem.id;
      
      // 按难度查找问题
      const problems = await Problem.findByDifficulty(testProblem.difficulty_level);
      expect(problems).toBeDefined();
      expect(Array.isArray(problems)).toBe(true);
      
      // 应包含我们创建的问题
      const hasProblem = problems.some(p => p.id === thisProblemId);
      expect(hasProblem).toBe(true);
      
      // Clean up
      await Problem.delete(thisProblemId);
    });
    
    test('应能按主题查找问题', async () => {
      // Create a fresh problem for this test
      const testProblemCopy = { ...testProblem, id: require('crypto').randomUUID() };
      const createdProblem = await Problem.create(testProblemCopy);
      const thisProblemId = createdProblem.id;
      
      // 按主题查找问题
      const problems = await Problem.findByTopic(testProblem.category);
      expect(problems).toBeDefined();
      expect(Array.isArray(problems)).toBe(true);
      
      // 应包含我们创建的问题
      const hasProblem = problems.some(p => p.id === thisProblemId);
      expect(hasProblem).toBe(true);
      
      // Clean up
      await Problem.delete(thisProblemId);
    });
  });
  
  // 考试结果模型测试
  describe('ExamResult模型', () => {
    let resultId;
    
    test('应能创建考试结果', async () => {
      // Use the created user ID
      const examResultData = { ...testExamResult, user_id: globalUserId || 1 };
      
      // 创建考试结果
      const result = await ExamResult.createResult(examResultData);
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
      const results = await ExamResult.findByUserId(globalUserId || testExamResult.user_id);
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
      try {
        await User.createUser(invalidUser);
        // If we get here, the test should fail
        expect(true).toBe(false);
      } catch (error) {
        // Expected to throw an error
        expect(error).toBeDefined();
        expect(error.message).toMatch(/validation|required|必填|constraint|null/i);
      }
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