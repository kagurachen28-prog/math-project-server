/**
 * 模型工厂 - 集中管理所有Enhanced模型
 * 
 * 此模块确保所有schema都有对应的模型，并提供统一的访问接口。
 */

// 导入已实现的增强模型
const UserModel = require('./EnhancedUserModel');
const ProblemModel = require('./EnhancedProblemModel');
const ExamResultModel = require('./EnhancedExamResultModel');

// 导入所有schema以检查覆盖情况
const schemas = require('../../data/schema');
const BaseModel = require('../BaseModel');

/**
 * 模型工厂类 - 确保每个schema都有对应的模型
 */
class ModelFactory {
  constructor() {
    this.models = {
      // 已实现的特定模型
      users: UserModel,
      problems: ProblemModel,
      exam_results: ExamResultModel,
      
      // 通用模型容器
      _genericModels: {}
    };
    
    // 初始化时检查并创建缺失的模型
    this._initializeModels();
  }
  
  /**
   * 获取模型实例
   * 
   * @param {string} modelName - 模型名称（通常与表名相同）
   * @returns {Object} 模型实例
   */
  getModel(modelName) {
    // 检查是否有特定实现
    if (this.models[modelName]) {
      return this.models[modelName];
    }
    
    // 检查是否有通用实现
    if (this.models._genericModels[modelName]) {
      return this.models._genericModels[modelName];
    }
    
    // 尝试动态创建
    return this._createGenericModel(modelName);
  }
  
  /**
   * 初始化所有模型，确保每个schema都有对应的模型
   * 
   * @private
   */
  _initializeModels() {
    // 处理基础schema
    this._ensureModelsForSchemaCategory('base');
    
    // 处理复合schema
    this._ensureModelsForSchemaCategory('composite');
    
    // 请求/响应schema通常不需要模型，因为它们是用于API验证
    // 但如果需要，也可以添加
    // this._ensureModelsForSchemaCategory('requestResponse');
    
    console.log(`模型工厂已初始化 ${Object.keys(this.models._genericModels).length} 个通用模型`);
  }
  
  /**
   * 为特定类别的schema确保存在对应的模型
   * 
   * @private
   * @param {string} category - schema类别 ('base', 'composite', 'requestResponse')
   */
  _ensureModelsForSchemaCategory(category) {
    if (!schemas[category]) return;
    
    Object.entries(schemas[category]).forEach(([schemaName, schema]) => {
      // 提取表名 (去除Schema后缀)
      const tableName = schemaName.replace(/Schema$/, '').toLowerCase();
      
      // 如果没有特定实现，创建通用模型
      if (!this.models[tableName]) {
        this.models._genericModels[tableName] = this._createGenericModel(tableName, schema);
      }
    });
  }
  
  /**
   * 为表创建通用模型
   * 
   * @private
   * @param {string} tableName - 表名
   * @param {Object} [schema] - schema对象（如果已知）
   * @returns {Object} 通用模型实例
   */
  _createGenericModel(tableName, schema) {
    console.log(`为表 ${tableName} 创建通用模型`);
    
    // 如果没有提供schema，尝试从schemas中查找
    if (!schema) {
      // 尝试在各个类别中查找
      const categories = ['base', 'composite'];
      for (const category of categories) {
        if (schemas[category]) {
          // 尝试找到匹配的schema（转换为camelCase并添加Schema后缀）
          const schemaName = tableName.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase()) + 'Schema';
          if (schemas[category][schemaName]) {
            schema = schemas[category][schemaName];
            break;
          }
        }
      }
    }
    
    // 创建一个继承BaseModel的匿名类
    const GenericModel = class extends BaseModel {
      constructor() {
        super(tableName, schema || tableName);
      }
      
      // 可以添加其他通用方法
      async findByField(fieldName, value) {
        return this.findAll(`${fieldName} = ?`, [value]);
      }
      
      async findOneByField(fieldName, value) {
        const results = await this.findAll(`${fieldName} = ? LIMIT 1`, [value]);
        return results.length > 0 ? results[0] : null;
      }
    };
    
    // 返回实例
    return new GenericModel();
  }
}

// 导出单例实例
module.exports = new ModelFactory();