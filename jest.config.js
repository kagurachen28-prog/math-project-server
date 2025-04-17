module.exports = {
  // 指定测试环境
  testEnvironment: 'node',
  
  // 测试文件模式
  testMatch: [
    '**/__tests__/**/*.test.js',
    '**/?(*.)+(spec|test).js'
  ],
  
  // 在控制台显示测试过程
  verbose: true,
  
  // 测试超时时间(毫秒)
  testTimeout: 10000,
  
  // 允许使用babel
  transform: {},
  
  // 覆盖率收集
  collectCoverage: process.env.COVERAGE === 'true',
  collectCoverageFrom: [
    'middleware/**/*.js',
    'router/**/*.js',
    '!**/__tests__/**',
    '!**/node_modules/**'
  ],
  coverageDirectory: 'coverage',
  
  // 自动清除每个测试之间的模拟
  clearMocks: true,
  
  // 在并行工作器之间执行测试
  // 可以更快地运行测试，但可能会干扰需要数据库连接的测试
  // 如果测试之间有交互，建议设置为false
  maxWorkers: '50%',
  
  // 在CI环境运行时禁用多个工作器
  ...(process.env.CI && {
    maxWorkers: 1
  })
}; 