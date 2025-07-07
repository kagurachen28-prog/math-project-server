module.exports = {
  // 指定测试环境
  testEnvironment: 'node',
  
  // 全局设置文件
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  
  // 测试文件模式
  testMatch: [
    '**/__tests__/**/*.test.js',
    '**/?(*.)+(spec|test).js',
    '**/src/**/__tests__/**/*.test.js'
  ],
  
  // 在控制台显示测试过程
  verbose: true,
  
  // 测试超时时间(毫秒)
  testTimeout: 10000,
  
  // 允许使用babel
  transform: {},
  
  // 覆盖率收集 - 扩展到所有源代码
  collectCoverage: process.env.COVERAGE === 'true',
  collectCoverageFrom: [
    'src/**/*.js',
    'middleware/**/*.js',
    'router/**/*.js',
    '!**/__tests__/**',
    '!**/node_modules/**',
    '!src/monitoring/**', // 暂时排除监控代码
    '!**/test-utils/**'
  ],
  coverageDirectory: 'coverage-reports/jest-coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary', 'json'],
  coverageThreshold: {
    global: {
      branches: 50,
      functions: 50,
      lines: 50,
      statements: 50
    }
  },
  
  // 自动清除每个测试之间的模拟
  clearMocks: true,
  resetMocks: true,
  restoreMocks: true,
  
  // 在并行工作器之间执行测试
  // 对于数据库测试，使用 --runInBand 标志
  maxWorkers: '50%',
  
  // 在CI环境运行时禁用多个工作器
  ...(process.env.CI && {
    maxWorkers: 1
  }),
  
  // 模块路径映射
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@test/(.*)$': '<rootDir>/test-utils/$1'
  },
  
  // 忽略的路径
  testPathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
    '/coverage/',
    'schemaFormGenerator\\.test\\.js'
  ]
}; 