/**
 * Schema 加载工具
 * 
 * 此模块负责从schema目录加载所有JSON Schema文件，
 * 并提供访问方法供验证使用。
 */

const fs = require('fs');
const path = require('path');

// Schema目录路径
const SCHEMA_DIR = path.join(__dirname, '../../src/data/schema/current');
// Schema版本存储文件
const SCHEMA_VERSION_FILE = path.join(__dirname, '../../src/data/schema/.schema_versions.json');

// 保存所有加载的schema
const schemas = {};
// 保存schema版本信息
let schemaVersions = {};

/**
 * 计算schema的哈希值，用于版本控制
 * @param {Object} schema Schema对象
 * @returns {string} 哈希值
 */
function calculateSchemaHash(schema) {
  return require('crypto')
    .createHash('md5')
    .update(JSON.stringify(schema))
    .digest('hex')
    .substring(0, 8);
}

/**
 * 加载schema版本信息
 */
function loadSchemaVersions() {
  try {
    if (fs.existsSync(SCHEMA_VERSION_FILE)) {
      const versionsData = fs.readFileSync(SCHEMA_VERSION_FILE, 'utf8');
      schemaVersions = JSON.parse(versionsData);
    } else {
      schemaVersions = {};
    }
  } catch (error) {
    console.error('Failed to load schema version information:', error);
    schemaVersions = {};
  }
}

/**
 * 保存schema版本信息
 */
function saveSchemaVersions() {
  try {
    fs.writeFileSync(
      SCHEMA_VERSION_FILE,
      JSON.stringify(schemaVersions, null, 2),
      'utf8'
    );
  } catch (error) {
    console.error('Failed to save schema version information:', error);
  }
}

/**
 * 从schema目录加载所有schema文件
 * @returns {Object} 包含所有加载的schema
 */
function loadAllSchemas() {
  try {
    if (!fs.existsSync(SCHEMA_DIR)) {
      console.error(`Schema directory does not exist: ${SCHEMA_DIR}`);
      return {};
    }

    // 加载现有版本信息
    loadSchemaVersions();
    
    // 读取schema目录结构 (base, composite, request_response)
    const schemaCategories = ['base', 'composite', 'request_response'];
    let schemaFiles = [];
    
    // 遍历每个类别目录
    schemaCategories.forEach(category => {
      const categoryDir = path.join(SCHEMA_DIR, category);
      
      if (fs.existsSync(categoryDir)) {
        // 获取该类别下的所有schema文件
        const categoryFiles = fs.readdirSync(categoryDir)
          .filter(file => file.endsWith('.schema.json') && !file.startsWith('index'));
        
        // 记录文件及其类别
        categoryFiles.forEach(file => {
          schemaFiles.push({
            category,
            file,
            path: path.join(categoryDir, file)
          });
        });
      }
    });
    
    if (schemaFiles.length === 0) {
      console.warn('No schema files found');
      return {};
    }
    
    // 清空现有的schemas对象
    Object.keys(schemas).forEach(key => delete schemas[key]);
    
    // 加载每个schema文件
    schemaFiles.forEach(schemaInfo => {
      try {
        // 从文件加载schema JSON内容
        const content = fs.readFileSync(schemaInfo.path, 'utf8');
        const schema = JSON.parse(content);
        
        // 从文件名提取表名
        const tableName = schemaInfo.file.replace('.schema.json', '');
        
        // 计算schema哈希值
        const schemaHash = calculateSchemaHash(schema);
        
        // 检查是否有版本变更
        const hasChanged = schemaVersions[tableName] !== schemaHash;
        
        // 更新版本信息
        schemaVersions[tableName] = schemaHash;
        
        // 保存schema
        schemas[tableName] = {
          raw: schema,
          jsonSchema: schema.components?.jsonSchema || schema,
          sqlSchema: schema.components?.sql,
          examples: schema.components?.examples || [],
          hash: schemaHash,
          hasChanged,
          category: schemaInfo.category,
          loadedAt: new Date().toISOString()
        };
        
        console.log(`Loaded schema: ${tableName}${hasChanged ? ' (updated)' : ''}`);
      } catch (error) {
        console.error(`Failed to load schema file: ${schemaInfo.path}`, error);
      }
    });
    
    // 保存更新后的版本信息
    saveSchemaVersions();
    
    return schemas;
  } catch (error) {
    console.error('Failed to load schemas:', error);
    return {};
  }
}

/**
 * 获取指定表的schema
 * @param {string} tableName 表名
 * @returns {Object|null} schema对象或null
 */
function getSchema(tableName) {
  return schemas[tableName] || null;
}

/**
 * 获取所有表的schema
 * @returns {Object} 所有schema
 */
function getAllSchemas() {
  return { ...schemas };
}

/**
 * 获取版本变更的schema列表
 * @returns {Array} 变更的schema表名列表
 */
function getChangedSchemas() {
  return Object.keys(schemas).filter(tableName => schemas[tableName].hasChanged);
}

// 初始加载所有schema
loadAllSchemas();

// 导出公共API
module.exports = {
  loadAllSchemas,
  getSchema,
  getAllSchemas,
  getChangedSchemas,
  schemas
};