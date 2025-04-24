/**
 * Schema 到 SQL 转换工具
 * 
 * 此模块负责将 JSON Schema 转换为 SQLite 表结构语句，
 * 实现从 Schema 自动生成数据库表。
 */

const { getSchema, getAllSchemas } = require('./schema-loader');

/**
 * 从 JSON Schema 类型映射到 SQLite 类型
 * @param {string} jsonType JSON Schema 类型
 * @param {string} format 可选的格式
 * @param {Object} schemaProperty 完整的属性定义对象
 * @returns {string} SQLite 数据类型
 */
function mapJsonTypeToSqlType(jsonType, format, schemaProperty = {}) {
  // 处理不同的类型和格式
  switch (jsonType) {
    case 'string':
      if (format === 'date-time' || format === 'date') {
        return 'TIMESTAMP';
      } else if (format === 'uuid') {
        return 'TEXT';
      } else if (format === 'email') {
        return 'TEXT';
      } else if (format === 'uri') {
        return 'TEXT';
      } else {
        return 'TEXT';
      }
    case 'integer':
      return 'INTEGER';
    case 'number':
      return 'REAL';
    case 'boolean':
      return 'BOOLEAN';
    case 'object':
      return 'JSON'; // SQLite 没有原生 JSON 类型，但我们可以用文本存储并在应用层验证
    case 'array':
      return 'JSON'; // 同上，用文本存储数组
    default:
      return 'TEXT'; // 默认存储为文本
  }
}

/**
 * 生成列定义的约束部分
 * @param {string} columnName 列名
 * @param {Object} property Schema 属性
 * @returns {string} 约束语句
 */
function generateConstraints(columnName, property) {
  const constraints = [];
  
  // 非空约束
  if (property.required) {
    constraints.push('NOT NULL');
  }
  
  // 默认值
  if (property.default !== undefined) {
    if (property.type === 'string') {
      constraints.push(`DEFAULT '${property.default}'`);
    } else if (property.type === 'boolean') {
      constraints.push(`DEFAULT ${property.default ? 1 : 0}`);
    } else {
      constraints.push(`DEFAULT ${property.default}`);
    }
  }
  
  // 唯一约束
  if (property.unique) {
    constraints.push('UNIQUE');
  }
  
  // 检查约束
  const checks = [];
  
  // 枚举值检查
  if (property.enum) {
    const enumValues = property.enum.map(val => {
      if (typeof val === 'string') {
        return `'${val}'`;
      }
      return val;
    }).join(', ');
    checks.push(`${columnName} IN (${enumValues})`);
  }
  
  // 数值范围检查
  if (property.minimum !== undefined) {
    checks.push(`${columnName} >= ${property.minimum}`);
  }
  if (property.maximum !== undefined) {
    checks.push(`${columnName} <= ${property.maximum}`);
  }
  
  // 字符串长度检查
  if (property.minLength !== undefined) {
    checks.push(`length(${columnName}) >= ${property.minLength}`);
  }
  if (property.maxLength !== undefined) {
    checks.push(`length(${columnName}) <= ${property.maxLength}`);
  }
  
  // 添加CHECK语句
  if (checks.length > 0) {
    constraints.push(`CHECK(${checks.join(' AND ')})`);
  }
  
  return constraints.join(' ');
}

/**
 * 生成主键定义
 * @param {Object} schema JSON Schema 对象
 * @returns {string} 主键定义
 */
function generatePrimaryKey(schema) {
  // 查找标记为主键的属性
  for (const [propName, prop] of Object.entries(schema.properties)) {
    if (prop.primaryKey) {
      return `PRIMARY KEY (${propName})`;
    }
  }
  
  // 检查是否有 'id' 列，如果有则使用它作为主键
  if (schema.properties.id) {
    return 'PRIMARY KEY (id)';
  }
  
  return '';
}

/**
 * 生成唯一索引定义
 * @param {string} tableName 表名
 * @param {Object} schema JSON Schema 对象
 * @returns {Array} 唯一索引定义数组
 */
function generateUniqueIndices(tableName, schema) {
  const indices = [];
  
  // 处理复合唯一索引
  if (schema.uniqueItems && Array.isArray(schema.uniqueItems)) {
    schema.uniqueItems.forEach((columns, i) => {
      if (Array.isArray(columns) && columns.length > 0) {
        const indexName = `idx_${tableName}_unique_${i}`;
        const columnsStr = columns.join(', ');
        indices.push(`CREATE UNIQUE INDEX ${indexName} ON ${tableName} (${columnsStr});`);
      }
    });
  }
  
  return indices;
}

/**
 * 生成外键定义
 * @param {Object} schema JSON Schema 对象
 * @returns {Array} 外键定义数组
 */
function generateForeignKeys(schema) {
  const foreignKeys = [];
  
  // 处理属性中的外键定义
  for (const [propName, prop] of Object.entries(schema.properties)) {
    if (prop.foreignKey) {
      const { table, column, onDelete, onUpdate } = prop.foreignKey;
      
      let fkDefinition = `FOREIGN KEY (${propName}) REFERENCES ${table}(${column || 'id'})`;
      
      if (onDelete) {
        fkDefinition += ` ON DELETE ${onDelete}`;
      }
      
      if (onUpdate) {
        fkDefinition += ` ON UPDATE ${onUpdate}`;
      }
      
      foreignKeys.push(fkDefinition);
    }
  }
  
  return foreignKeys;
}

/**
 * 从 JSON Schema 生成 SQL CREATE TABLE 语句
 * @param {string} tableName 表名
 * @param {Object} schema JSON Schema 对象
 * @returns {string} SQL CREATE TABLE 语句
 */
function generateCreateTableSql(tableName, schemaObj) {
  if (!schemaObj || !schemaObj.jsonSchema) {
    throw new Error(`无效的 Schema 对象: ${tableName}`);
  }
  
  const schema = schemaObj.jsonSchema;
  const columns = [];
  const requiredProps = schema.required || [];
  
  // 处理每个属性，转换为列定义
  for (const [propName, prop] of Object.entries(schema.properties)) {
    // 设置必填属性
    const property = { ...prop };
    if (requiredProps.includes(propName)) {
      property.required = true;
    }
    
    // 获取列类型
    const sqlType = mapJsonTypeToSqlType(property.type, property.format, property);
    
    // 获取约束
    const constraints = generateConstraints(propName, property);
    
    // 添加列定义
    columns.push(`${propName} ${sqlType} ${constraints}`.trim());
  }
  
  // 添加主键
  const primaryKey = generatePrimaryKey(schema);
  if (primaryKey) {
    columns.push(primaryKey);
  }
  
  // 添加外键
  const foreignKeys = generateForeignKeys(schema);
  columns.push(...foreignKeys);
  
  // 生成 CREATE TABLE 语句
  let createTableSql = `CREATE TABLE IF NOT EXISTS ${tableName} (\n  `;
  createTableSql += columns.join(',\n  ');
  createTableSql += '\n);';
  
  // 生成索引语句
  const indices = generateUniqueIndices(tableName, schema);
  
  // 组合所有语句
  return {
    createTable: createTableSql,
    indices
  };
}

/**
 * 从 Schema 对象中获取 SQL 语句，如果有的话
 * @param {string} tableName 表名
 * @returns {string|null} SQL 语句或 null
 */
function getSqlFromSchema(tableName) {
  const schema = getSchema(tableName);
  if (!schema) {
    return null;
  }
  
  return schema.sqlSchema || null;
}

/**
 * 判断已有 SQL 语句是否需要更新
 * @param {string} tableName 表名
 * @param {string} generatedSql 生成的 SQL 语句
 * @returns {boolean} 是否需要更新
 */
function needsSqlUpdate(tableName, generatedSql) {
  const existingSql = getSqlFromSchema(tableName);
  if (!existingSql) {
    return true;
  }
  
  // 简化比较 - 移除所有空白字符后比较
  const simplifiedExisting = existingSql.replace(/\s+/g, ' ').trim();
  const simplifiedGenerated = generatedSql.replace(/\s+/g, ' ').trim();
  
  return simplifiedExisting !== simplifiedGenerated;
}

/**
 * 生成所有表的 SQL 创建语句
 * @returns {Object} 表名到 SQL 语句的映射
 */
function generateAllTablesSql() {
  const schemas = getAllSchemas();
  const result = {};
  
  for (const tableName in schemas) {
    try {
      const sqlStatements = generateCreateTableSql(tableName, schemas[tableName]);
      result[tableName] = sqlStatements;
    } catch (err) {
      console.error(`生成表 ${tableName} 的 SQL 失败:`, err);
      result[tableName] = { error: err.message };
    }
  }
  
  return result;
}

/**
 * 生成迁移脚本，将 schema 变化应用到数据库
 * @param {Object} db 数据库连接
 * @returns {Promise<Object>} 迁移结果
 */
async function generateMigration(db) {
  const sqlStatements = generateAllTablesSql();
  const result = {
    created: [],
    altered: [],
    errors: []
  };
  
  // 执行所有创建表语句
  for (const tableName in sqlStatements) {
    try {
      const { createTable, indices } = sqlStatements[tableName];
      
      // 检查表是否存在
      const tableExists = await new Promise((resolve, reject) => {
        db.get(
          `SELECT name FROM sqlite_master WHERE type='table' AND name=?`,
          [tableName],
          (err, row) => {
            if (err) return reject(err);
            resolve(!!row);
          }
        );
      });
      
      if (!tableExists) {
        // 创建新表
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
        
        result.created.push(tableName);
      } else {
        // 表已存在，需要进行比较和修改
        // 这里需要更复杂的逻辑来处理表结构变更
        // 暂时标记为已存在
        result.altered.push({
          table: tableName,
          status: 'exists',
          message: '表已存在，但暂不支持自动修改表结构'
        });
      }
    } catch (err) {
      result.errors.push({
        table: tableName,
        error: err.message
      });
    }
  }
  
  return result;
}

// 导出公共 API
module.exports = {
  generateCreateTableSql,
  generateAllTablesSql,
  generateMigration,
  mapJsonTypeToSqlType,
  getSqlFromSchema
};