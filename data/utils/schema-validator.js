/**
 * Schema 验证工具
 * 
 * 此模块负责使用ajv对数据进行JSON Schema验证，
 * 并提供易用的API进行数据验证。
 */

const Ajv = require('ajv');
const addFormats = require('ajv-formats');
const { getSchema, getAllSchemas, loadAllSchemas } = require('./schema-loader');

// 创建Ajv实例并配置
const ajv = new Ajv({
  allErrors: true,      // 返回所有错误而不是仅返回第一个
  verbose: true,        // 提供更详细的错误信息
  strict: false,        // 不要太严格，允许一些扩展
  strictSchema: false   // 允许一些不标准的schema
});

// 添加格式验证支持
addFormats(ajv);

// 保存编译后的验证器
const validators = {};

/**
 * 为指定的表编译验证器
 * @param {string} tableName 表名
 * @returns {Function|null} 验证函数或null
 */
function compileValidator(tableName) {
  try {
    const schema = getSchema(tableName);
    if (!schema) {
      console.error(`Schema not found for table ${tableName}`);
      return null;
    }

    if (!schema.jsonSchema) {
      console.error(`Schema for table ${tableName} is missing jsonSchema part`);
      return null;
    }

    // 尝试编译验证器
    const validator = ajv.compile(schema.jsonSchema);
    
    // 保存验证器引用
    validators[tableName] = validator;
    
    return validator;
  } catch (error) {
    console.error(`Failed to compile validator for table ${tableName}:`, error);
    return null;
  }
}

/**
 * 获取表的验证器，如果不存在则编译
 * @param {string} tableName 表名
 * @returns {Function|null} 验证函数或null
 */
function getValidator(tableName) {
  // 已有缓存的验证器，直接返回
  if (validators[tableName]) {
    return validators[tableName];
  }
  
  // 否则编译新的验证器
  return compileValidator(tableName);
}

/**
 * 验证数据是否符合指定表的schema
 * @param {string} tableName 表名
 * @param {Object} data 待验证的数据
 * @returns {Object} 验证结果: { valid: boolean, errors: Array }
 */
function validateData(tableName, data) {
  const validator = getValidator(tableName);
  
  if (!validator) {
    return {
      valid: false,
      errors: [{ message: `Unable to get validator for table ${tableName}` }]
    };
  }
  
  const valid = validator(data);
  
  if (!valid) {
    return {
      valid: false,
      errors: validator.errors
    };
  }
  
  return {
    valid: true,
    errors: null
  };
}

/**
 * 批量验证多条数据
 * @param {string} tableName 表名
 * @param {Array} dataArray 待验证的数据数组
 * @returns {Object} 验证结果: { valid: boolean, errors: Array }
 */
function validateBulkData(tableName, dataArray) {
  if (!Array.isArray(dataArray)) {
    return {
      valid: false,
      errors: [{ message: 'Input must be an array' }]
    };
  }
  
  const validator = getValidator(tableName);
  
  if (!validator) {
    return {
      valid: false,
      errors: [{ message: `Unable to get validator for table ${tableName}` }]
    };
  }
  
  const errors = [];
  let hasErrors = false;
  
  dataArray.forEach((item, index) => {
    const valid = validator(item);
    
    if (!valid) {
      hasErrors = true;
      errors.push({
        index,
        data: item,
        errors: validator.errors
      });
    }
  });
  
  return {
    valid: !hasErrors,
    errors: hasErrors ? errors : null
  };
}

/**
 * 验证数据并格式化错误信息为中文友好格式
 * @param {string} tableName 表名
 * @param {Object} data 待验证的数据
 * @returns {Object} 验证结果: { valid: boolean, errors: Array }
 */
function validateWithFriendlyErrors(tableName, data) {
  const result = validateData(tableName, data);
  
  if (!result.valid) {
    return {
      valid: false,
      errors: formatErrors(result.errors)
    };
  }
  
  return result;
}

/**
 * 将AJV错误转换为友好的中文错误消息
 * @param {Array} errors AJV错误数组
 * @returns {Array} 格式化的错误消息
 */
function formatErrors(errors) {
  if (!errors) return [];
  
  return errors.map(err => {
    const path = err.instancePath || '';
    let message = '';
    
    switch (err.keyword) {
      case 'required':
        message = `Missing required field: ${err.params.missingProperty}`;
        break;
      case 'type':
        message = `Field ${path} type error, should be: ${err.params.type}`;
        break;
      case 'format':
        message = `Field ${path} format error, should be: ${err.params.format}`;
        break;
      case 'enum':
        message = `Field ${path} value invalid, allowed values: ${err.params.allowedValues.join(', ')}`;
        break;
      case 'minimum':
        message = `Field ${path} value too small, minimum: ${err.params.limit}`;
        break;
      case 'maximum':
        message = `Field ${path} value too large, maximum: ${err.params.limit}`;
        break;
      case 'minLength':
        message = `Field ${path} length too short, minimum length: ${err.params.limit}`;
        break;
      case 'maxLength':
        message = `Field ${path} length too long, maximum length: ${err.params.limit}`;
        break;
      case 'pattern':
        message = `Field ${path} format does not match specified pattern`;
        break;
      default:
        message = err.message || 'Unknown error';
    }
    
    return {
      path,
      message,
      originalError: err
    };
  });
}

/**
 * 重新加载所有schema并编译验证器
 */
function reloadValidators() {
  // 清空现有验证器
  Object.keys(validators).forEach(key => delete validators[key]);
  
  // 重新加载schema
  loadAllSchemas();
  
  // 获取所有schema
  const schemas = getAllSchemas();
  
  // 编译所有验证器
  Object.keys(schemas).forEach(tableName => {
    compileValidator(tableName);
  });
  
  console.log(`Reloaded ${Object.keys(validators).length} table validators`);
}

// 初始化时编译所有验证器
reloadValidators();

// 导出公共API
module.exports = {
  validateData,
  validateBulkData,
  validateWithFriendlyErrors,
  formatErrors,
  reloadValidators,
  getValidator,
  validators
};