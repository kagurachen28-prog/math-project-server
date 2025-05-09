/**
 * 增强版模型入口
 * 
 * 此模块提供对所有增强版模型的统一访问，
 * 确保每个schema都有对应的模型，并标准化所有CRUD操作。
 * 
 * 使用示例:
 * const models = require('./models/enhanced');
 * const userModel = models.User;
 * const problemModel = models.Problem;
 * const examResultModel = models.ExamResult;
 * 
 * // 使用modelFor获取其他模型
 * const competitionModel = models.modelFor('competitions');
 */

const ModelFactory = require('./ModelFactory');

// 导出常用的特定模型，使用驼峰命名
module.exports = {
  // 直接导出常用的特定模型
  User: require('./EnhancedUserModel'),
  Problem: require('./EnhancedProblemModel'),
  ExamResult: require('./EnhancedExamResultModel'),
  
  // 提供获取任意模型的方法
  modelFor: (tableName) => ModelFactory.getModel(tableName),
  
  // 导出模型工厂，以便高级使用
  factory: ModelFactory
};