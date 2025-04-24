/**
 * Schema迁移工具
 * 
 * 此工具根据Schema定义创建和更新数据库表结构
 */

const path = require('path');
const fs = require('fs');
const { loadAllSchemas, getSchema, getAllSchemas } = require('./schema-loader');
const { generateCreateTableSql, generateAllTablesSql } = require('./schema-to-sql');
const db = require('../db');

/**
 * 获取表的当前结构
 * @param {string} tableName 表名
 * @returns {Promise<Array>} 表结构信息
 */
async function getTableInfo(tableName) {
  return new Promise((resolve, reject) => {
    db.all(`PRAGMA table_info(${tableName})`, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

/**
 * 检查表是否存在
 * @param {string} tableName 表名
 * @returns {Promise<boolean>} 表是否存在
 */
async function tableExists(tableName) {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT name FROM sqlite_master WHERE type='table' AND name=?`,
      [tableName],
      (err, row) => {
        if (err) return reject(err);
        resolve(!!row);
      }
    );
  });
}

/**
 * 创建表
 * @param {string} tableName 表名
 * @param {Object} schema Schema对象
 * @returns {Promise<Object>} 结果
 */
async function createTable(tableName, schema) {
  try {
    // 检查表是否已存在
    const exists = await tableExists(tableName);
    if (exists) {
      return {
        success: false,
        tableName,
        message: '表已存在'
      };
    }

    // 生成创建表的SQL
    const { createTable, indices } = generateCreateTableSql(tableName, schema);
    
    // 执行创建表操作
    await new Promise((resolve, reject) => {
      db.exec(createTable, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
    
    // 创建索引
    for (const indexSql of indices) {
      await new Promise((resolve, reject) => {
        db.exec(indexSql, (err) => {
          if (err) return reject(err);
          resolve();
        });
      });
    }
    
    return {
      success: true,
      tableName,
      sql: createTable,
      indices
    };
  } catch (error) {
    return {
      success: false,
      tableName,
      message: '创建表失败',
      error: error.message
    };
  }
}

/**
 * 备份表结构和数据
 * @param {string} tableName 表名
 * @returns {Promise<string>} 备份SQL
 */
async function backupTable(tableName) {
  try {
    // 检查表是否存在
    const exists = await tableExists(tableName);
    if (!exists) {
      return null;
    }

    // 获取表的创建语句
    const tableCreation = await new Promise((resolve, reject) => {
      db.get(
        `SELECT sql FROM sqlite_master WHERE type='table' AND name=?`,
        [tableName],
        (err, row) => {
          if (err) return reject(err);
          resolve(row ? row.sql : null);
        }
      );
    });

    if (!tableCreation) {
      return null;
    }

    // 备份表结构
    const backup = {
      creation: tableCreation,
      data: []
    };

    // 备份表数据
    const rows = await new Promise((resolve, reject) => {
      db.all(`SELECT * FROM ${tableName}`, (err, rows) => {
        if (err) return reject(err);
        resolve(rows || []);
      });
    });

    backup.data = rows;

    // 将备份保存到文件
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupDir = path.join(__dirname, '../../data/backup');
    
    // 确保备份目录存在
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    
    const backupPath = path.join(backupDir, `${tableName}_${timestamp}.json`);
    fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), 'utf8');

    return backupPath;
  } catch (error) {
    console.error(`备份表 ${tableName} 失败:`, error);
    return null;
  }
}

/**
 * 安全地重建表（包括数据迁移）
 * @param {string} tableName 表名
 * @param {Object} schema Schema对象
 * @returns {Promise<Object>} 结果
 */
async function rebuildTable(tableName, schema) {
  try {
    // 检查表是否存在
    const exists = await tableExists(tableName);
    if (!exists) {
      // 如果表不存在，直接创建
      return await createTable(tableName, schema);
    }

    // 备份表
    const backupPath = await backupTable(tableName);
    if (!backupPath) {
      return {
        success: false,
        tableName,
        message: '备份表失败'
      };
    }

    // 生成新表名
    const tempTableName = `${tableName}_new`;

    // 创建新表
    const { createTable: createTableSql, indices } = generateCreateTableSql(tempTableName, schema);
    
    await db.withTransaction(async (dbTransaction) => {
      // 创建新表
      await new Promise((resolve, reject) => {
        dbTransaction.exec(createTableSql, (err) => {
          if (err) return reject(err);
          resolve();
        });
      });
      
      // 获取原表列
      const oldColumns = await getTableInfo(tableName);
      // 获取新表列
      const newColumns = await getTableInfo(tempTableName);
      
      // 找出共同的列
      const commonColumns = oldColumns
        .map(col => col.name)
        .filter(colName => 
          newColumns.some(newCol => newCol.name === colName)
        );
      
      // 复制数据
      if (commonColumns.length > 0) {
        const columnList = commonColumns.join(', ');
        const copyDataSql = `INSERT INTO ${tempTableName} (${columnList}) 
                             SELECT ${columnList} FROM ${tableName}`;
        
        await new Promise((resolve, reject) => {
          dbTransaction.exec(copyDataSql, (err) => {
            if (err) return reject(err);
            resolve();
          });
        });
      }
      
      // 删除旧表
      await new Promise((resolve, reject) => {
        dbTransaction.exec(`DROP TABLE ${tableName}`, (err) => {
          if (err) return reject(err);
          resolve();
        });
      });
      
      // 重命名新表
      await new Promise((resolve, reject) => {
        dbTransaction.exec(`ALTER TABLE ${tempTableName} RENAME TO ${tableName}`, (err) => {
          if (err) return reject(err);
          resolve();
        });
      });
      
      // 创建索引
      for (const indexSql of indices) {
        const modifiedIndexSql = indexSql.replace(tempTableName, tableName);
        await new Promise((resolve, reject) => {
          dbTransaction.exec(modifiedIndexSql, (err) => {
            if (err) return reject(err);
            resolve();
          });
        });
      }
    });

    return {
      success: true,
      tableName,
      message: '表已重建',
      backupPath
    };
  } catch (error) {
    return {
      success: false,
      tableName,
      message: '重建表失败',
      error: error.message
    };
  }
}

/**
 * 从所有Schema创建表
 * @param {boolean} rebuildExisting 是否重建已存在的表
 * @returns {Promise<Object>} 创建结果
 */
async function createTablesFromSchemas(rebuildExisting = false) {
  // 确保Schema已加载
  loadAllSchemas();
  
  const schemas = getAllSchemas();
  const results = {
    created: [],
    rebuilt: [],
    skipped: [],
    failed: []
  };
  
  for (const tableName in schemas) {
    try {
      const exists = await tableExists(tableName);
      
      if (exists) {
        if (rebuildExisting) {
          // 重建表
          const result = await rebuildTable(tableName, schemas[tableName]);
          if (result.success) {
            results.rebuilt.push(result);
          } else {
            results.failed.push(result);
          }
        } else {
          // 跳过已存在的表
          results.skipped.push({
            tableName,
            message: '表已存在且不重建'
          });
        }
      } else {
        // 创建新表
        const result = await createTable(tableName, schemas[tableName]);
        if (result.success) {
          results.created.push(result);
        } else {
          results.failed.push(result);
        }
      }
    } catch (error) {
      results.failed.push({
        tableName,
        message: '处理表时出错',
        error: error.message
      });
    }
  }
  
  return results;
}

/**
 * 验证数据库表结构与Schema的一致性
 * @returns {Promise<Object>} 验证结果
 */
async function validateDatabaseStructure() {
  // 确保Schema已加载
  loadAllSchemas();
  
  const schemas = getAllSchemas();
  const results = {
    valid: [],
    invalid: [],
    missing: [],
    unknown: []
  };
  
  // 先检查数据库中存在哪些表
  const dbTables = await new Promise((resolve, reject) => {
    db.all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'", (err, rows) => {
      if (err) return reject(err);
      resolve(rows.map(row => row.name));
    });
  });
  
  // 检查Schema中的表
  for (const tableName in schemas) {
    if (!dbTables.includes(tableName)) {
      results.missing.push({
        tableName,
        message: '表在Schema中定义但数据库中不存在'
      });
      continue;
    }
    
    // 获取表结构
    const tableInfo = await getTableInfo(tableName);
    
    // 获取Schema定义的列
    const schema = schemas[tableName];
    const schemaProps = schema.jsonSchema.properties;
    
    // 比较列
    const mismatches = [];
    
    for (const colName in schemaProps) {
      const prop = schemaProps[colName];
      const dbCol = tableInfo.find(col => col.name === colName);
      
      if (!dbCol) {
        mismatches.push({
          column: colName,
          message: 'Schema中定义的列在数据库表中不存在'
        });
        continue;
      }
      
      // 可以进一步比较类型、约束等
      // 但SQLite的类型系统比较宽松，这里简单检查即可
    }
    
    // 检查数据库中的列是否都在Schema中定义
    tableInfo.forEach(col => {
      if (!schemaProps[col.name]) {
        mismatches.push({
          column: col.name,
          message: '数据库表中的列在Schema中未定义'
        });
      }
    });
    
    if (mismatches.length > 0) {
      results.invalid.push({
        tableName,
        mismatches
      });
    } else {
      results.valid.push({
        tableName,
        message: '表结构与Schema一致'
      });
    }
  }
  
  // 检查数据库中存在但Schema中未定义的表
  dbTables.forEach(tableName => {
    if (!schemas[tableName]) {
      results.unknown.push({
        tableName,
        message: '表在数据库中存在但Schema中未定义'
      });
    }
  });
  
  return results;
}

// 导出公共API
module.exports = {
  createTable,
  createTablesFromSchemas,
  rebuildTable,
  backupTable,
  validateDatabaseStructure,
  tableExists,
  getTableInfo
};