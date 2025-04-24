/**
 * 数据导入验证工具
 * 
 * 此模块提供与Schema验证集成的数据导入工具，
 * 确保导入数据符合Schema定义，并提供事务支持。
 */

const { validateData, validateBulkData, formatErrors } = require('./schema-validator');

/**
 * 带验证的插入函数
 * @param {Object} db 数据库连接对象
 * @param {string} tableName 表名
 * @param {Object} data 要插入的数据
 * @param {Object} options 配置选项
 * @returns {Promise<Object>} 插入结果
 */
function insertWithValidation(db, tableName, data, options = {}) {
  return new Promise((resolve, reject) => {
    // 验证数据
    const validation = validateData(tableName, data);
    
    if (!validation.valid) {
      const formattedErrors = formatErrors(validation.errors);
      return reject({
        code: 'SCHEMA_VALIDATION_ERROR',
        message: `验证失败: ${tableName}`,
        table: tableName,
        errors: formattedErrors
      });
    }
    
    // 创建 SQL 占位符和值
    const columns = Object.keys(data);
    const placeholders = columns.map(() => '?').join(', ');
    const values = columns.map(col => {
      // 如果值是对象或数组，转换为JSON字符串
      if (typeof data[col] === 'object' && data[col] !== null) {
        return JSON.stringify(data[col]);
      }
      return data[col];
    });
    
    // 执行插入
    const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders})`;
    
    db.run(sql, values, function(err) {
      if (err) return reject(err);
      resolve({
        id: this.lastID,
        changes: this.changes
      });
    });
  });
}

/**
 * 带验证的批量插入函数
 * @param {Object} db 数据库连接对象
 * @param {string} tableName 表名
 * @param {Array} dataArray 要插入的数据数组
 * @param {Object} options 配置选项
 * @returns {Promise<Array>} 插入结果数组
 */
function bulkInsertWithValidation(db, tableName, dataArray, options = {}) {
  return new Promise((resolve, reject) => {
    if (!Array.isArray(dataArray) || dataArray.length === 0) {
      return reject(new Error('数据数组为空或无效'));
    }
    
    // 批量验证所有数据
    const validation = validateBulkData(tableName, dataArray);
    
    if (!validation.valid) {
      return reject({
        code: 'SCHEMA_VALIDATION_ERROR',
        message: `批量验证失败: ${tableName}，${validation.errors.length} 条记录有错误`,
        table: tableName,
        errors: validation.errors
      });
    }
    
    // 创建事务处理
    const results = [];
    let hasError = false;
    let errorMsg = null;
    
    db.serialize(() => {
      // 开始事务
      db.run('BEGIN TRANSACTION');
      
      for (const data of dataArray) {
        const columns = Object.keys(data);
        const placeholders = columns.map(() => '?').join(', ');
        const values = columns.map(col => {
          // 如果值是对象或数组，转换为JSON字符串
          if (typeof data[col] === 'object' && data[col] !== null) {
            return JSON.stringify(data[col]);
          }
          return data[col];
        });
        
        const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders})`;
        
        db.run(sql, values, function(err) {
          if (err) {
            hasError = true;
            errorMsg = err;
            if (options.logger) {
              options.logger.error(`批量插入错误 [${tableName}]:`, err);
            }
            
            // 如果配置为出错时停止，则中断循环
            if (options.stopOnError) {
              return;
            }
          } else {
            results.push({
              id: this.lastID,
              changes: this.changes,
              data: data
            });
          }
        });
        
        if (hasError && options.stopOnError) break;
      }
      
      // 如果有错误，回滚事务
      if (hasError && options.rollbackOnError !== false) {
        db.run('ROLLBACK', [], () => {
          reject({
            code: 'INSERT_ERROR',
            message: `批量插入失败: ${tableName}`,
            error: errorMsg
          });
        });
      } else {
        // 否则提交事务
        db.run('COMMIT', [], () => {
          resolve({
            success: !hasError,
            results: results,
            count: results.length,
            errors: hasError ? errorMsg : null
          });
        });
      }
    });
  });
}

/**
 * 带验证的多表事务导入函数
 * @param {Object} db 数据库连接对象
 * @param {Array} operations 导入操作数组，每个操作包含table、data和options
 * @param {Object} globalOptions 全局配置选项
 * @returns {Promise<Object>} 导入结果
 */
function importWithTransaction(db, operations, globalOptions = {}) {
  return new Promise((resolve, reject) => {
    if (!Array.isArray(operations) || operations.length === 0) {
      return reject(new Error('导入操作数组为空或无效'));
    }
    
    // 验证所有数据
    const validationErrors = [];
    
    for (const op of operations) {
      if (!op.table || !op.data) {
        validationErrors.push({
          code: 'INVALID_OPERATION',
          message: '导入操作必须包含table和data字段'
        });
        continue;
      }
      
      // 验证单条数据或批量数据
      const validation = Array.isArray(op.data)
        ? validateBulkData(op.table, op.data)
        : validateData(op.table, op.data);
      
      if (!validation.valid) {
        validationErrors.push({
          code: 'SCHEMA_VALIDATION_ERROR',
          table: op.table,
          errors: validation.errors
        });
      }
    }
    
    // 如果有验证错误，立即退出
    if (validationErrors.length > 0) {
      return reject({
        code: 'VALIDATION_FAILED',
        message: `${validationErrors.length} 个导入操作验证失败`,
        errors: validationErrors
      });
    }
    
    // 创建事务处理
    const results = [];
    let hasError = false;
    let errorMsg = null;
    
    db.serialize(() => {
      // 开始事务
      db.run('BEGIN TRANSACTION');
      
      for (const op of operations) {
        const { table, data, options = {} } = op;
        const combinedOptions = { ...globalOptions, ...options };
        
        if (Array.isArray(data)) {
          // 批量插入
          for (const item of data) {
            const columns = Object.keys(item);
            const placeholders = columns.map(() => '?').join(', ');
            const values = columns.map(col => {
              // 如果值是对象或数组，转换为JSON字符串
              if (typeof item[col] === 'object' && item[col] !== null) {
                return JSON.stringify(item[col]);
              }
              return item[col];
            });
            
            const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;
            
            db.run(sql, values, function(err) {
              if (err) {
                hasError = true;
                errorMsg = err;
                if (combinedOptions.logger) {
                  combinedOptions.logger.error(`导入错误 [${table}]:`, err);
                }
                
                // 如果配置为出错时停止，则中断循环
                if (combinedOptions.stopOnError) {
                  return;
                }
              } else {
                results.push({
                  table,
                  id: this.lastID,
                  changes: this.changes
                });
              }
            });
            
            if (hasError && combinedOptions.stopOnError) break;
          }
        } else {
          // 单条插入
          const columns = Object.keys(data);
          const placeholders = columns.map(() => '?').join(', ');
          const values = columns.map(col => {
            // 如果值是对象或数组，转换为JSON字符串
            if (typeof data[col] === 'object' && data[col] !== null) {
              return JSON.stringify(data[col]);
            }
            return data[col];
          });
          
          const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;
          
          db.run(sql, values, function(err) {
            if (err) {
              hasError = true;
              errorMsg = err;
              if (combinedOptions.logger) {
                combinedOptions.logger.error(`导入错误 [${table}]:`, err);
              }
            } else {
              results.push({
                table,
                id: this.lastID,
                changes: this.changes
              });
            }
          });
        }
        
        if (hasError && globalOptions.stopOnError) break;
      }
      
      // 如果有错误，回滚事务
      if (hasError && globalOptions.rollbackOnError !== false) {
        db.run('ROLLBACK', [], () => {
          reject({
            code: 'IMPORT_ERROR',
            message: '导入事务失败，已回滚',
            error: errorMsg
          });
        });
      } else {
        // 否则提交事务
        db.run('COMMIT', [], () => {
          resolve({
            success: !hasError,
            results: results,
            count: results.length,
            errors: hasError ? errorMsg : null
          });
        });
      }
    });
  });
}

/**
 * 创建带验证的事务管理器
 * @param {Object} db 数据库连接对象
 * @returns {Object} 事务管理器
 */
function createTransactionManager(db) {
  let isInTransaction = false;
  let operations = [];
  
  return {
    /**
     * 开始事务
     */
    begin() {
      if (isInTransaction) {
        throw new Error('事务已经开始');
      }
      
      return new Promise((resolve, reject) => {
        db.run('BEGIN TRANSACTION', err => {
          if (err) return reject(err);
          isInTransaction = true;
          operations = [];
          resolve();
        });
      });
    },
    
    /**
     * 添加插入操作到事务
     * @param {string} tableName 表名
     * @param {Object} data 要插入的数据
     */
    async insert(tableName, data) {
      if (!isInTransaction) {
        throw new Error('必须先调用begin()开始事务');
      }
      
      // 验证数据
      const validation = validateData(tableName, data);
      
      if (!validation.valid) {
        const formattedErrors = formatErrors(validation.errors);
        throw {
          code: 'SCHEMA_VALIDATION_ERROR',
          message: `验证失败: ${tableName}`,
          table: tableName,
          errors: formattedErrors
        };
      }
      
      operations.push({ type: 'insert', table: tableName, data });
      
      return true;
    },
    
    /**
     * 提交事务
     */
    commit() {
      if (!isInTransaction) {
        throw new Error('没有事务可提交');
      }
      
      return new Promise((resolve, reject) => {
        const results = [];
        let hasError = false;
        
        // 执行所有操作
        for (const op of operations) {
          if (op.type === 'insert') {
            const columns = Object.keys(op.data);
            const placeholders = columns.map(() => '?').join(', ');
            const values = columns.map(col => {
              if (typeof op.data[col] === 'object' && op.data[col] !== null) {
                return JSON.stringify(op.data[col]);
              }
              return op.data[col];
            });
            
            const sql = `INSERT INTO ${op.table} (${columns.join(', ')}) VALUES (${placeholders})`;
            
            db.run(sql, values, function(err) {
              if (err) {
                hasError = true;
                return;
              }
              
              results.push({
                table: op.table,
                id: this.lastID,
                changes: this.changes
              });
            });
            
            if (hasError) break;
          }
        }
        
        if (hasError) {
          db.run('ROLLBACK', err => {
            isInTransaction = false;
            operations = [];
            reject(new Error('事务执行失败，已回滚'));
          });
        } else {
          db.run('COMMIT', err => {
            if (err) {
              db.run('ROLLBACK');
              return reject(err);
            }
            
            isInTransaction = false;
            const completedOps = operations;
            operations = [];
            resolve({ success: true, operations: completedOps, results });
          });
        }
      });
    },
    
    /**
     * 回滚事务
     */
    rollback() {
      if (!isInTransaction) {
        throw new Error('没有事务可回滚');
      }
      
      return new Promise((resolve, reject) => {
        db.run('ROLLBACK', err => {
          isInTransaction = false;
          operations = [];
          
          if (err) return reject(err);
          resolve({ success: true, message: '事务已回滚' });
        });
      });
    }
  };
}

// 导出公共API
module.exports = {
  insertWithValidation,
  bulkInsertWithValidation,
  importWithTransaction,
  createTransactionManager
};