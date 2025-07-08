/**
 * Database connection module
 * 
 * This module provides a centralized database connection for the application.
 * It creates and exports a single SQLite database connection instance with
 * schema validation support.
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { validateData, validateBulkData } = require('../../data/utils/schema-validator');

// Create the database connection
const db = new sqlite3.Database(path.join(__dirname, '../../data/knowledge.db'), (err) => {
  if (err) {
    console.error('Error connecting to database:', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    
    // Enable foreign key constraints
    db.run('PRAGMA foreign_keys = ON', (err) => {
      if (err) {
        console.error('Error enabling foreign key constraints:', err.message);
      } else {
        console.log('Foreign key constraints enabled.');
      }
    });
  }
});

/**
 * 插入数据并进行Schema验证
 * @param {string} tableName 表名
 * @param {Object} data 待插入的数据
 * @returns {Promise<Object>} 包含lastID和changes的结果对象
 */
db.insertWithValidation = function(tableName, data) {
  return new Promise((resolve, reject) => {
    // 验证数据
    const validation = validateData(tableName, data);
    
    if (!validation.valid) {
      return reject({
        code: 'SCHEMA_VALIDATION_ERROR',
        errors: validation.errors,
        message: '数据验证失败'
      });
    }
    
    // 创建SQL占位符和值
    const columns = Object.keys(data);
    const placeholders = columns.map(() => '?').join(', ');
    const values = columns.map(col => data[col]);
    
    // 执行插入
    const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders})`;
    
    this.run(sql, values, function(err) {
      if (err) {
        return reject({
          code: 'DATABASE_ERROR',
          message: err.message,
          originalError: err
        });
      }
      
      resolve({
        id: this.lastID,
        changes: this.changes
      });
    });
  });
};

/**
 * 更新数据并进行Schema验证
 * @param {string} tableName 表名
 * @param {Object} data 待更新的数据
 * @param {string} whereClause WHERE子句
 * @param {Array} whereParams WHERE参数
 * @returns {Promise<Object>} 包含changes的结果对象
 */
db.updateWithValidation = function(tableName, data, whereClause, whereParams = []) {
  return new Promise((resolve, reject) => {
    // 获取现有数据以进行完整验证
    const getExistingSql = `SELECT * FROM ${tableName} WHERE ${whereClause} LIMIT 1`;
    
    this.get(getExistingSql, whereParams, (err, row) => {
      if (err) {
        return reject({
          code: 'DATABASE_ERROR',
          message: '获取现有数据失败: ' + err.message,
          originalError: err
        });
      }
      
      if (!row) {
        return reject({
          code: 'NOT_FOUND',
          message: '未找到要更新的记录'
        });
      }
      
      // 合并现有数据和更新数据进行完整验证
      const completeData = { ...row, ...data };
      
      // 验证完整数据
      const validation = validateData(tableName, completeData);
      
      if (!validation.valid) {
        return reject({
          code: 'SCHEMA_VALIDATION_ERROR',
          errors: validation.errors,
          message: '数据验证失败'
        });
      }
      
      // 创建SET子句
      const setClause = Object.keys(data)
        .map(column => `${column} = ?`)
        .join(', ');
      
      const values = [
        ...Object.keys(data).map(column => data[column]),
        ...whereParams
      ];
      
      // 执行更新
      const sql = `UPDATE ${tableName} SET ${setClause} WHERE ${whereClause}`;
      
      this.run(sql, values, function(err) {
        if (err) {
          return reject({
            code: 'DATABASE_ERROR',
            message: err.message,
            originalError: err
          });
        }
        
        resolve({
          changes: this.changes
        });
      });
    });
  });
};

/**
 * 批量插入数据并进行Schema验证
 * @param {string} tableName 表名
 * @param {Array<Object>} dataArray 待插入的数据数组
 * @param {Object} options 选项对象 {transaction: boolean}
 * @returns {Promise<Object>} 插入结果
 */
db.bulkInsertWithValidation = function(tableName, dataArray, options = { transaction: true }) {
  return new Promise((resolve, reject) => {
    if (!Array.isArray(dataArray) || dataArray.length === 0) {
      return reject({
        code: 'INVALID_INPUT',
        message: '数据必须是非空数组'
      });
    }
    
    // 批量验证数据
    const validation = validateBulkData(tableName, dataArray);
    
    if (!validation.valid) {
      return reject({
        code: 'SCHEMA_VALIDATION_ERROR',
        errors: validation.errors,
        message: '数据验证失败'
      });
    }
    
    const runInserts = () => {
      const results = [];
      let completed = 0;
      
      // 假设所有对象具有相同的键
      const firstItem = dataArray[0];
      const columns = Object.keys(firstItem);
      const placeholders = columns.map(() => '?').join(', ');
      const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders})`;
      
      // 准备语句
      const stmt = this.prepare(sql);
      
      // 为每条数据执行插入
      dataArray.forEach((item, index) => {
        const values = columns.map(col => item[col]);
        
        stmt.run(values, function(err) {
          if (err) {
            results[index] = {
              success: false,
              error: err.message
            };
          } else {
            results[index] = {
              success: true,
              id: this.lastID,
              changes: this.changes
            };
          }
          
          completed++;
          
          // 所有插入完成
          if (completed === dataArray.length) {
            stmt.finalize();
            
            if (options.transaction) {
              db.run('COMMIT', (err) => {
                if (err) {
                  return reject({
                    code: 'TRANSACTION_ERROR',
                    message: '提交事务失败: ' + err.message,
                    originalError: err
                  });
                }
                
                resolve({
                  success: true,
                  results
                });
              });
            } else {
              resolve({
                success: true,
                results
              });
            }
          }
        });
      });
    };
    
    if (options.transaction) {
      // 在事务中执行
      this.run('BEGIN TRANSACTION', (err) => {
        if (err) {
          return reject({
            code: 'TRANSACTION_ERROR',
            message: '开始事务失败: ' + err.message,
            originalError: err
          });
        }
        
        runInserts();
      });
    } else {
      // 不使用事务直接执行
      runInserts();
    }
  });
};

/**
 * 执行带参数的查询并获取结果
 * @param {string} sql SQL查询语句
 * @param {Array} params 参数数组
 * @returns {Promise<Array>} 结果数组
 */
db.queryAsync = function(sql, params = []) {
  return new Promise((resolve, reject) => {
    this.all(sql, params, (err, rows) => {
      if (err) {
        reject({
          code: 'DATABASE_ERROR',
          message: err.message,
          originalError: err
        });
      } else {
        resolve(rows);
      }
    });
  });
};

/**
 * 执行带事务的多语句操作
 * @param {Function} operations 在事务中执行的操作函数，接收db参数
 * @returns {Promise<any>} 操作结果
 */
db.withTransaction = async function(operations) {
  return new Promise((resolve, reject) => {
    this.run('BEGIN TRANSACTION', async (err) => {
      if (err) {
        return reject({
          code: 'TRANSACTION_ERROR',
          message: '开始事务失败: ' + err.message,
          originalError: err
        });
      }
      
      try {
        // 执行操作
        const result = await operations(this);
        
        // 提交事务
        this.run('COMMIT', (err) => {
          if (err) {
            return reject({
              code: 'TRANSACTION_ERROR',
              message: '提交事务失败: ' + err.message,
              originalError: err
            });
          }
          
          resolve(result);
        });
      } catch (error) {
        // 回滚事务
        this.run('ROLLBACK', (rollbackErr) => {
          if (rollbackErr) {
            console.error('事务回滚失败:', rollbackErr);
          }
          
          reject(error);
        });
      }
    });
  });
};

// Export the enhanced database connection
module.exports = db;