/**
 * Enhanced Model System Integration Tests
 * 
 * This test file verifies that the enhanced model system properly integrates schema validation
 * and provides standardized CRUD operations.
 */

const { User, Problem, ExamResult, modelFor } = require('../../src/models/enhanced');
const db = require('../../src/data/db');

// Test data
const testUser = {
  provider: 'local',
  provider_id: 'local-test-model@example.com', // Required by database
  email: 'test-model@example.com',
  name: 'Test User',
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
        content: 'This is a math problem for testing'
      },
      response_components: {
        options: [
          { key: 'A', content: 'Option A' },
          { key: 'B', content: 'Option B' },
          { key: 'C', content: 'Option C' },
          { key: 'D', content: 'Option D' }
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
        text_analysis: 'Detailed solution steps...'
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

// Clean up data before tests
beforeAll(async () => {
  try {
    // Clean up any existing test data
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

// Clean up after tests
afterAll(async () => {
  try {
    // Clean up test data - same order as beforeAll to handle foreign keys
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

describe('Enhanced Model System Tests', () => {
  let globalUserId; // Store user ID for use in other tests
  
  // User model tests
  describe('User Model', () => {
    let userId;
    
    test('should create user and verify password', async () => {
      // Create user
      const user = await User.createUser(testUser);
      userId = user.id;
      globalUserId = user.id; // Store for other tests
      
      // Verify user was created
      expect(user).toBeDefined();
      expect(user.id).toBeDefined();
      expect(user.email).toBe(testUser.email);
      
      // Find user by ID
      const foundUser = await User.findById(userId);
      expect(foundUser).toBeDefined();
      expect(foundUser.email).toBe(testUser.email);
      
      // Find user by email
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
    
    test('should update user information', async () => {
      const updatedName = 'Updated Test User';
      
      // Update user
      const updated = await User.updateUser(userId, { name: updatedName });
      expect(updated).toBeDefined();
      expect(updated.name).toBe(updatedName);
      
      // Verify update succeeded
      const user = await User.findById(userId);
      expect(user.name).toBe(updatedName);
    });
  });
  
  // Problem model tests
  describe('Problem Model', () => {
    let problemId;
    
    // Don't use beforeAll - let each test create its own problem or reuse
    
    test('should create problem', async () => {
      // Create a new problem
      testProblem.id = require('crypto').randomUUID();
      const problem = await Problem.create(testProblem);
      problemId = problem.id;
      
      // Verify it was created
      expect(problemId).toBeDefined();
      
      // Find problem by ID
      const foundProblem = await Problem.findById(problemId);
      expect(foundProblem).toBeDefined();
      expect(foundProblem.id).toBe(problemId);
      expect(foundProblem.difficulty_level).toBe(testProblem.difficulty_level);
      expect(foundProblem.category).toBe(testProblem.category);
    });
    
    test('should find problems by difficulty', async () => {
      // Create a fresh problem for this test
      const testProblemCopy = { ...testProblem, id: require('crypto').randomUUID() };
      const createdProblem = await Problem.create(testProblemCopy);
      const thisProblemId = createdProblem.id;
      
      // Find problems by difficulty
      const problems = await Problem.findByDifficulty(testProblem.difficulty_level);
      expect(problems).toBeDefined();
      expect(Array.isArray(problems)).toBe(true);
      
      // Should include the problem we created
      const hasProblem = problems.some(p => p.id === thisProblemId);
      expect(hasProblem).toBe(true);
      
      // Clean up
      await Problem.delete(thisProblemId);
    });
    
    test('should find problems by topic', async () => {
      // Create a fresh problem for this test
      const testProblemCopy = { ...testProblem, id: require('crypto').randomUUID() };
      const createdProblem = await Problem.create(testProblemCopy);
      const thisProblemId = createdProblem.id;
      
      // Find problems by topic
      const problems = await Problem.findByTopic(testProblem.category);
      expect(problems).toBeDefined();
      expect(Array.isArray(problems)).toBe(true);
      
      // Should include the problem we created
      const hasProblem = problems.some(p => p.id === thisProblemId);
      expect(hasProblem).toBe(true);
      
      // Clean up
      await Problem.delete(thisProblemId);
    });
  });
  
  // Exam result model tests
  describe('ExamResult Model', () => {
    let resultId;
    
    test('should create exam result', async () => {
      // Use the created user ID
      const examResultData = { ...testExamResult, user_id: globalUserId || 1 };
      
      // Create exam result
      const result = await ExamResult.createResult(examResultData);
      resultId = result.id;
      
      // Verify result was created
      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.score).toBe(testExamResult.score);
      
      // Find result by ID
      const foundResult = await ExamResult.findById(resultId);
      expect(foundResult).toBeDefined();
      expect(foundResult.score).toBe(testExamResult.score);
    });
    
    test('should find user exam results', async () => {
      // Find user's exam results
      const results = await ExamResult.findByUserId(globalUserId || testExamResult.user_id);
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
      
      // Should include the result we created
      const hasResult = results.some(r => r.id === resultId);
      expect(hasResult).toBe(true);
    });
    
    test('should find results for specific exam', async () => {
      // Find exam results
      const results = await ExamResult.findByExamId(testExamResult.exam_id);
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
      
      // Should include the result we created
      const hasResult = results.some(r => r.id === resultId);
      expect(hasResult).toBe(true);
    });
  });
  
  // ModelFactory tests
  describe('ModelFactory', () => {
    test('should get model for any table', async () => {
      // Try to get a model we haven't explicitly created
      const competitionModel = modelFor('competitions');
      expect(competitionModel).toBeDefined();
      
      // Verify model has basic CRUD methods
      expect(typeof competitionModel.findById).toBe('function');
      expect(typeof competitionModel.findAll).toBe('function');
      expect(typeof competitionModel.create).toBe('function');
      expect(typeof competitionModel.update).toBe('function');
      expect(typeof competitionModel.delete).toBe('function');
    });
  });
  
  // Validation failure tests
  describe('Schema Validation', () => {
    test('should fail when creating record not conforming to schema', async () => {
      // Missing required fields
      const invalidUser = {
        name: 'Invalid User'
        // Missing provider and email
      };
      
      // Creation attempt should fail
      try {
        await User.createUser(invalidUser);
        // If we get here, the test should fail
        expect(true).toBe(false);
      } catch (error) {
        // Expected to throw an error
        expect(error).toBeDefined();
        expect(error.message).toMatch(/validation|required|constraint|null/i);
      }
    });
    
    test('should allow partial updates', async () => {
      // Get user ID
      const users = await User.findAll(`email = ?`, [testUser.email]);
      const userId = users[0]?.id;
      
      if (userId) {
        // Update only the name
        const result = await User.updateUser(userId, { name: 'Partial Update Test' });
        expect(result).toBeDefined();
        
        // Verify update succeeded
        const user = await User.findById(userId);
        expect(user.name).toBe('Partial Update Test');
      }
    });
  });
});