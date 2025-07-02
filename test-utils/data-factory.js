// Test data factory for generating consistent test data

/**
 * Generates a test problem
 * @param {Object} overrides - Properties to override
 * @returns {Object} Problem object
 */
function createTestProblem(overrides = {}) {
  const id = overrides.id || Math.random().toString(36).substr(2, 9);
  return {
    id,
    competition_id: 1,
    title: `Test Problem ${id}`,
    content: 'Test problem content with mathematical expression: $x^2 + y^2 = z^2$',
    difficulty: 2,
    difficulty_level: 2,
    answer: '42',
    solution: 'Step 1: Apply theorem\nStep 2: Solve\nStep 3: Verify',
    author: 'testuser',
    type: 'official',
    category: 'algebra',
    tags: ['algebra', 'equations'],
    knowledge_tags: ['quadratic-equations', 'factoring'],
    source: 'Test Competition 2024',
    year: 2024,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides
  };
}

/**
 * Generates a test user
 * @param {Object} overrides - Properties to override
 * @returns {Object} User object
 */
function createTestUser(overrides = {}) {
  const id = overrides.id || Math.floor(Math.random() * 10000);
  return {
    id,
    email: `user${id}@test.com`,
    username: `testuser${id}`,
    password: '$2b$10$YourHashedPasswordHere', // bcrypt hash
    roles: ['user'],
    status: 'active',
    profile: {
      firstName: 'Test',
      lastName: `User${id}`,
      avatar: null
    },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides
  };
}

/**
 * Generates a test exam
 * @param {Object} overrides - Properties to override
 * @returns {Object} Exam object
 */
function createTestExam(overrides = {}) {
  const id = overrides.id || Math.random().toString(36).substr(2, 9);
  return {
    id,
    title: `Test Exam ${id}`,
    description: 'A test exam for unit testing',
    type: 'official',
    category: 'practice',
    difficulty: 3,
    duration: 120, // minutes
    total_points: 100,
    passing_score: 60,
    problems: [
      createTestProblem({ id: `${id}-1` }),
      createTestProblem({ id: `${id}-2` }),
      createTestProblem({ id: `${id}-3` })
    ],
    instructions: 'Complete all problems within the time limit',
    status: 'published',
    created_by: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides
  };
}

/**
 * Generates a test competition
 * @param {Object} overrides - Properties to override
 * @returns {Object} Competition object
 */
function createTestCompetition(overrides = {}) {
  const id = overrides.id || Math.floor(Math.random() * 1000);
  return {
    id,
    name: `Test Competition ${id}`,
    description: 'A test competition for unit testing',
    type: 'individual',
    status: 'upcoming',
    start_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 1 week from now
    end_date: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString(), // 8 days from now
    registration_deadline: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString(),
    max_participants: 100,
    rules: {
      duration: 180,
      problems_count: 5,
      scoring_system: 'standard'
    },
    created_by: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides
  };
}

/**
 * Generates test exam results
 * @param {Object} overrides - Properties to override
 * @returns {Object} Exam result object
 */
function createTestExamResult(overrides = {}) {
  const id = overrides.id || Math.random().toString(36).substr(2, 9);
  return {
    id,
    exam_id: overrides.exam_id || 'exam123',
    user_id: overrides.user_id || 1,
    score: 85,
    total_points: 100,
    percentage: 85,
    status: 'completed',
    started_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
    completed_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(), // 30 minutes ago
    time_spent: 90, // minutes
    answers: [
      { problem_id: '1', answer: '42', correct: true, points: 20 },
      { problem_id: '2', answer: 'x=3', correct: true, points: 30 },
      { problem_id: '3', answer: '15', correct: false, points: 0 }
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides
  };
}

/**
 * Generates test knowledge point
 * @param {Object} overrides - Properties to override
 * @returns {Object} Knowledge point object
 */
function createTestKnowledgePoint(overrides = {}) {
  const id = overrides.id || Math.random().toString(36).substr(2, 9);
  return {
    id,
    name: `Knowledge Point ${id}`,
    category: 'algebra',
    subcategory: 'equations',
    description: 'Test knowledge point description',
    difficulty_level: 2,
    prerequisites: [],
    learning_objectives: [
      'Understand the concept',
      'Apply to problems',
      'Solve complex scenarios'
    ],
    resources: [
      { type: 'video', url: 'https://example.com/video' },
      { type: 'article', url: 'https://example.com/article' }
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides
  };
}

/**
 * Creates multiple test items
 * @param {Function} factory - Factory function to use
 * @param {Number} count - Number of items to create
 * @param {Function} customizer - Optional function to customize each item
 * @returns {Array} Array of test items
 */
function createMany(factory, count, customizer = null) {
  const items = [];
  for (let i = 0; i < count; i++) {
    const item = factory({ id: i + 1 });
    items.push(customizer ? customizer(item, i) : item);
  }
  return items;
}

module.exports = {
  createTestProblem,
  createTestUser,
  createTestExam,
  createTestCompetition,
  createTestExamResult,
  createTestKnowledgePoint,
  createMany,
  
  // Convenience methods
  createAdminUser: (overrides = {}) => createTestUser({
    roles: ['admin'],
    email: 'admin@test.com',
    username: 'admin',
    ...overrides
  }),
  
  createMockProblem: (overrides = {}) => createTestProblem({
    type: 'mock',
    creator_id: 2,
    ...overrides
  }),
  
  createAIProblem: (overrides = {}) => createTestProblem({
    type: 'ai_generated',
    ai_model: 'gpt-4',
    prompt_used: 'Generate a calculus problem',
    ...overrides
  })
};