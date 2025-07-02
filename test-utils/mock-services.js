// Mock services for testing

const sinon = require('sinon');

/**
 * Creates a mock service with common methods
 * @param {Object} methods - Methods to include in the mock
 * @returns {Object} Mock service
 */
function createMockService(methods = {}) {
  const defaultMethods = {
    findAll: sinon.stub().resolves([]),
    findById: sinon.stub().resolves(null),
    create: sinon.stub().resolves({ id: '123' }),
    update: sinon.stub().resolves({ updated: true }),
    delete: sinon.stub().resolves(true),
    count: sinon.stub().resolves(0)
  };
  
  return { ...defaultMethods, ...methods };
}

/**
 * Mock authentication service
 */
const mockAuthService = {
  validateCredentials: sinon.stub(),
  generateToken: sinon.stub().returns('mock-jwt-token'),
  verifyToken: sinon.stub().resolves({ id: 1, email: 'test@example.com' }),
  hashPassword: sinon.stub().resolves('hashed-password'),
  comparePassword: sinon.stub().resolves(true),
  createUser: sinon.stub().resolves({ id: 1, email: 'test@example.com' }),
  findUserByEmail: sinon.stub().resolves(null),
  updatePassword: sinon.stub().resolves(true),
  logout: sinon.stub().resolves(true)
};

/**
 * Mock problem service
 */
const mockProblemService = {
  getAllProblems: sinon.stub().resolves([]),
  getProblemById: sinon.stub().resolves(null),
  createProblem: sinon.stub().resolves({ id: '123' }),
  updateProblem: sinon.stub().resolves({ updated: true }),
  deleteProblem: sinon.stub().resolves(true),
  searchProblems: sinon.stub().resolves([]),
  getProblemsCount: sinon.stub().resolves(0),
  getAggregate: sinon.stub().resolves({}),
  getProblemTags: sinon.stub().resolves([]),
  validateProblem: sinon.stub().resolves(true)
};

/**
 * Mock exam service
 */
const mockExamService = {
  getAllExams: sinon.stub().resolves([]),
  getExamById: sinon.stub().resolves(null),
  createExam: sinon.stub().resolves({ id: 'exam123' }),
  updateExam: sinon.stub().resolves({ updated: true }),
  deleteExam: sinon.stub().resolves(true),
  startExam: sinon.stub().resolves({ examId: 'exam123', startTime: new Date() }),
  submitExam: sinon.stub().resolves({ score: 85, passed: true }),
  getExamResults: sinon.stub().resolves([]),
  generateExamReport: sinon.stub().resolves({ report: 'data' })
};

/**
 * Mock AI service
 */
const mockAIService = {
  generateProblem: sinon.stub().resolves({
    title: 'AI Generated Problem',
    content: 'Problem content',
    answer: '42'
  }),
  generateExam: sinon.stub().resolves({
    title: 'AI Generated Exam',
    problems: []
  }),
  analyzeSolution: sinon.stub().resolves({
    correct: true,
    feedback: 'Good work!'
  }),
  generateHint: sinon.stub().resolves('Try using the quadratic formula')
};

/**
 * Mock email service
 */
const mockEmailService = {
  sendEmail: sinon.stub().resolves({ messageId: 'test-123' }),
  sendVerificationEmail: sinon.stub().resolves(true),
  sendPasswordResetEmail: sinon.stub().resolves(true),
  sendExamResultEmail: sinon.stub().resolves(true)
};

/**
 * Mock cache service
 */
const mockCacheService = {
  get: sinon.stub().resolves(null),
  set: sinon.stub().resolves(true),
  delete: sinon.stub().resolves(true),
  clear: sinon.stub().resolves(true),
  exists: sinon.stub().resolves(false)
};

/**
 * Reset all mocks
 */
function resetAllMocks() {
  Object.values(mockAuthService).forEach(stub => stub.reset());
  Object.values(mockProblemService).forEach(stub => stub.reset());
  Object.values(mockExamService).forEach(stub => stub.reset());
  Object.values(mockAIService).forEach(stub => stub.reset());
  Object.values(mockEmailService).forEach(stub => stub.reset());
  Object.values(mockCacheService).forEach(stub => stub.reset());
}

/**
 * Create mock repository
 */
function createMockRepository(name) {
  return {
    findAll: sinon.stub().resolves([]),
    findOne: sinon.stub().resolves(null),
    findById: sinon.stub().resolves(null),
    create: sinon.stub().resolves({ id: '123' }),
    update: sinon.stub().resolves({ changes: 1 }),
    delete: sinon.stub().resolves({ changes: 1 }),
    count: sinon.stub().resolves(0),
    exists: sinon.stub().resolves(false),
    transaction: sinon.stub().callsFake(async (callback) => {
      return callback();
    })
  };
}

module.exports = {
  createMockService,
  mockAuthService,
  mockProblemService,
  mockExamService,
  mockAIService,
  mockEmailService,
  mockCacheService,
  resetAllMocks,
  createMockRepository,
  
  // Convenience method to mock all services
  mockAllServices: () => ({
    authService: mockAuthService,
    problemService: mockProblemService,
    examService: mockExamService,
    aiService: mockAIService,
    emailService: mockEmailService,
    cacheService: mockCacheService
  })
};