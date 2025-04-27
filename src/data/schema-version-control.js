/**
 * 模式版本控制管理器
 * 
 * 此模块负责处理数据库模式版本的管理和迁移。
 * 它跟踪每个模式的当前版本，并提供从一个版本升级到另一个版本的方法。
 */

const fs = require('fs').promises;
const path = require('path');
const semver = require('semver');
const db = require('./db');

// 模式类型常量
const SCHEMA_TYPES = {
  USER: 'user_schema',
  EXAM_RESULT: 'exam_result_schema',
  // 添加更多模式类型...
};

// 模式版本信息表
const SCHEMA_VERSION_TABLE = 'schema_versions';

// Schema备份目录
const SCHEMA_BACKUP_DIR = path.join(__dirname, 'schema', 'backups');

/**
 * 初始化模式版本控制系统
 * 创建用于跟踪模式版本的表（如果不存在）
 */
async function initSchemaVersionControl() {
  // 检查版本控制表是否存在，如果不存在则创建
  const tableExists = await db.get(
    `SELECT name FROM sqlite_master WHERE type='table' AND name=?`,
    [SCHEMA_VERSION_TABLE]
  );

  if (!tableExists) {
    console.log('Creating schema version control table...');
    await db.run(`
      CREATE TABLE ${SCHEMA_VERSION_TABLE} (
        schema_type TEXT PRIMARY KEY,
        current_version TEXT NOT NULL,
        last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('Schema version control table created.');
  }
}

/**
 * 获取指定模式类型的当前版本
 * @param {string} schemaType - 模式类型
 * @returns {Promise<string|null>} - 当前版本号，如果不存在则返回null
 */
async function getCurrentSchemaVersion(schemaType) {
  try {
    const result = await db.get(
      `SELECT current_version FROM ${SCHEMA_VERSION_TABLE} WHERE schema_type = ?`,
      [schemaType]
    );
    return result ? result.current_version : null;
  } catch (error) {
    console.error(`Error getting current schema version for ${schemaType}:`, error);
    throw error;
  }
}

/**
 * 更新指定模式类型的当前版本
 * @param {string} schemaType - 模式类型
 * @param {string} version - 新版本号
 */
async function updateSchemaVersion(schemaType, version) {
  try {
    const current = await getCurrentSchemaVersion(schemaType);
    
    if (current) {
      await db.run(
        `UPDATE ${SCHEMA_VERSION_TABLE} SET current_version = ?, last_updated = CURRENT_TIMESTAMP WHERE schema_type = ?`,
        [version, schemaType]
      );
    } else {
      await db.run(
        `INSERT INTO ${SCHEMA_VERSION_TABLE} (schema_type, current_version) VALUES (?, ?)`,
        [schemaType, version]
      );
    }
    
    console.log(`Updated ${schemaType} schema to version ${version}`);
  } catch (error) {
    console.error(`Error updating schema version for ${schemaType}:`, error);
    throw error;
  }
}

/**
 * 获取指定模式类型的所有可用版本
 * @param {string} schemaType - 模式类型
 * @returns {Promise<string[]>} - 按版本号排序的版本列表
 */
async function getAvailableSchemaVersions(schemaType) {
  try {
    const versionsDir = path.join(__dirname, 'schema', 'versions', schemaType);
    const files = await fs.readdir(versionsDir);
    
    // 从文件名中提取版本号（假设文件名格式为 v1.0.0.json）
    const versions = files
      .filter(file => file.endsWith('.json') && file.startsWith('v'))
      .map(file => file.replace('v', '').replace('.json', ''))
      .sort((a, b) => semver.compare(a, b));
    
    return versions;
  } catch (error) {
    console.error(`Error getting available versions for ${schemaType}:`, error);
    throw error;
  }
}

/**
 * 检查指定模式类型是否需要迁移
 * @param {string} schemaType - 模式类型
 * @returns {Promise<{needsMigration: boolean, currentVersion: string|null, latestVersion: string|null}>}
 */
async function checkSchemaMigrationNeeded(schemaType) {
  try {
    const currentVersion = await getCurrentSchemaVersion(schemaType);
    const availableVersions = await getAvailableSchemaVersions(schemaType);
    
    if (availableVersions.length === 0) {
      return { needsMigration: false, currentVersion, latestVersion: null };
    }
    
    const latestVersion = availableVersions[availableVersions.length - 1];
    
    if (!currentVersion) {
      return { needsMigration: true, currentVersion: null, latestVersion };
    }
    
    const needsMigration = semver.gt(latestVersion, currentVersion);
    return { needsMigration, currentVersion, latestVersion };
  } catch (error) {
    console.error(`Error checking migration need for ${schemaType}:`, error);
    throw error;
  }
}

/**
 * 获取指定版本的模式定义
 * @param {string} schemaType - 模式类型
 * @param {string} version - 版本号
 * @returns {Promise<Object>} - 模式定义
 */
async function getSchemaDefinition(schemaType, version) {
  try {
    const schemaPath = path.join(
      __dirname, 'schema', 'versions', schemaType, `v${version}.json`
    );
    const schemaData = await fs.readFile(schemaPath, 'utf8');
    return JSON.parse(schemaData);
  } catch (error) {
    console.error(`Error loading schema definition for ${schemaType} v${version}:`, error);
    throw error;
  }
}

/**
 * 迁移模式到最新版本
 * @param {string} schemaType - 模式类型
 * @returns {Promise<{success: boolean, fromVersion: string|null, toVersion: string}>}
 */
async function migrateSchemaToLatest(schemaType) {
  try {
    const { needsMigration, currentVersion, latestVersion } = 
      await checkSchemaMigrationNeeded(schemaType);
    
    if (!needsMigration) {
      console.log(`${schemaType} schema is already at the latest version (${currentVersion || 'none'})`);
      return { 
        success: true, 
        fromVersion: currentVersion, 
        toVersion: currentVersion || latestVersion 
      };
    }
    
    console.log(`Migrating ${schemaType} schema from ${currentVersion || 'none'} to ${latestVersion}...`);
    
    // 获取所有可用版本并按顺序排列
    const availableVersions = await getAvailableSchemaVersions(schemaType);
    
    // 找到需要应用的迁移（当前版本之后的所有版本）
    const versionsToApply = currentVersion 
      ? availableVersions.filter(v => semver.gt(v, currentVersion))
      : availableVersions;
    
    // 按顺序应用每个迁移
    for (const version of versionsToApply) {
      const schema = await getSchemaDefinition(schemaType, version);
      
      // 应用模式定义中的 SQL 变更，这应该包含必要的 ALTER TABLE 语句
      // 这里我们假设每个版本的模式都有完整的表定义，所以我们需要对比并计算差异
      
      if (currentVersion) {
        // 如果有当前版本，则执行迁移逻辑
        await applyMigration(schemaType, currentVersion, version);
      } else {
        // 如果没有当前版本，则使用模式的 SQL 创建表
        await createInitialSchema(schemaType, schema);
      }
      
      // 更新当前版本
      await updateSchemaVersion(schemaType, version);
      console.log(`Successfully migrated ${schemaType} schema to version ${version}`);
    }
    
    return { success: true, fromVersion: currentVersion, toVersion: latestVersion };
  } catch (error) {
    console.error(`Error migrating ${schemaType} schema:`, error);
    return { success: false, fromVersion: currentVersion, toVersion: latestVersion, error };
  }
}

/**
 * 创建初始模式
 * @param {string} schemaType - 模式类型
 * @param {Object} schema - 模式定义
 */
async function createInitialSchema(schemaType, schema) {
  try {
    // 获取 SQL 语句并执行
    const sql = schema.components.sql;
    await db.run(sql);
    console.log(`Created initial ${schemaType} schema (v${schema.version})`);
  } catch (error) {
    console.error(`Error creating initial ${schemaType} schema:`, error);
    throw error;
  }
}

/**
 * 应用从一个版本到另一个版本的迁移
 * @param {string} schemaType - 模式类型
 * @param {string} fromVersion - 起始版本
 * @param {string} toVersion - 目标版本
 */
async function applyMigration(schemaType, fromVersion, toVersion) {
  try {
    // 获取源版本和目标版本的模式定义
    const sourceSchema = await getSchemaDefinition(schemaType, fromVersion);
    const targetSchema = await getSchemaDefinition(schemaType, toVersion);
    
    // 寻找专用的迁移脚本
    const migrationScriptPath = path.join(
      __dirname, 'schema', 'migrations', 
      `${schemaType}_${fromVersion}_to_${toVersion}.js`
    );
    
    try {
      // 检查是否存在专用的迁移脚本
      await fs.access(migrationScriptPath);
      
      // 如果存在，则执行专用迁移脚本
      const migration = require(migrationScriptPath);
      await migration.execute(db, sourceSchema, targetSchema);
      console.log(`Applied custom migration from ${fromVersion} to ${toVersion} for ${schemaType}`);
    } catch (e) {
      // 如果没有专用迁移脚本，则生成并应用自动迁移
      console.log(`No custom migration script found for ${schemaType} ${fromVersion} to ${toVersion}, generating auto-migration...`);
      await generateAndApplyAutoMigration(schemaType, sourceSchema, targetSchema);
    }
  } catch (error) {
    console.error(`Error applying migration for ${schemaType} from ${fromVersion} to ${toVersion}:`, error);
    throw error;
  }
}

/**
 * 生成并应用自动迁移
 * @param {string} schemaType - 模式类型
 * @param {Object} sourceSchema - 源模式定义
 * @param {Object} targetSchema - 目标模式定义
 */
async function generateAndApplyAutoMigration(schemaType, sourceSchema, targetSchema) {
  try {
    // 计算模式变更并生成必要的 SQL 语句
    const tableName = getTableNameForSchemaType(schemaType);
    const migrations = generateSchemaMigrations(tableName, sourceSchema, targetSchema);
    
    // 执行迁移 SQL
    for (const sql of migrations) {
      console.log(`Executing migration SQL: ${sql}`);
      await db.run(sql);
    }
    
    console.log(`Successfully applied auto-migration for ${schemaType} from ${sourceSchema.version} to ${targetSchema.version}`);
  } catch (error) {
    console.error(`Error in auto-migration for ${schemaType}:`, error);
    throw error;
  }
}

/**
 * 根据模式类型获取表名
 * @param {string} schemaType - 模式类型
 * @returns {string} - 表名
 */
function getTableNameForSchemaType(schemaType) {
  switch (schemaType) {
    case SCHEMA_TYPES.USER:
      return 'users';
    case SCHEMA_TYPES.EXAM_RESULT:
      return 'exam_results';
    // 添加更多映射...
    default:
      throw new Error(`Unknown schema type: ${schemaType}`);
  }
}

/**
 * 生成从源模式到目标模式的迁移 SQL 语句
 * @param {string} tableName - 表名
 * @param {Object} sourceSchema - 源模式定义
 * @param {Object} targetSchema - 目标模式定义
 * @returns {string[]} - SQL 语句列表
 */
function generateSchemaMigrations(tableName, sourceSchema, targetSchema) {
  const migrations = [];
  
  // 解析源模式和目标模式的 SQL 定义以获取列信息
  const sourceColumns = parseCreateTableSQL(sourceSchema.components.sql);
  const targetColumns = parseCreateTableSQL(targetSchema.components.sql);
  
  // 找出新增的列
  for (const [colName, colDef] of Object.entries(targetColumns)) {
    if (!sourceColumns[colName]) {
      // 添加新列
      migrations.push(`ALTER TABLE ${tableName} ADD COLUMN ${colName} ${colDef};`);
    }
  }
  
  // 注意：SQLite 不支持直接删除或修改列的操作
  // 对于复杂的模式更改（如删除列或修改列类型），需要使用以下步骤：
  // 1. 创建带有新模式的临时表
  // 2. 将数据从旧表复制到临时表
  // 3. 删除旧表
  // 4. 将临时表重命名为原始表名
  
  // 检查是否有需要复杂迁移的情况
  const needsComplexMigration = checkIfNeedsComplexMigration(sourceColumns, targetColumns);
  
  if (needsComplexMigration) {
    // 生成复杂迁移的 SQL
    const complexMigrations = generateComplexMigration(
      tableName, sourceSchema.components.sql, targetSchema.components.sql, 
      sourceColumns, targetColumns
    );
    migrations.push(...complexMigrations);
  }
  
  return migrations;
}

/**
 * 检查是否需要复杂迁移（列删除或类型更改）
 * @param {Object} sourceColumns - 源模式的列定义
 * @param {Object} targetColumns - 目标模式的列定义
 * @returns {boolean} - 是否需要复杂迁移
 */
function checkIfNeedsComplexMigration(sourceColumns, targetColumns) {
  // 检查是否有被删除的列
  for (const colName of Object.keys(sourceColumns)) {
    if (!targetColumns[colName]) {
      return true;
    }
  }
  
  // TODO: 检查列类型更改
  
  return false;
}

/**
 * 生成复杂迁移的 SQL 语句（适用于 SQLite）
 * @param {string} tableName - 表名
 * @param {string} sourceSQL - 源 CREATE TABLE SQL
 * @param {string} targetSQL - 目标 CREATE TABLE SQL
 * @param {Object} sourceColumns - 源列定义
 * @param {Object} targetColumns - 目标列定义
 * @returns {string[]} - SQL 语句列表
 */
function generateComplexMigration(tableName, sourceSQL, targetSQL, sourceColumns, targetColumns) {
  const migrations = [];
  
  // 1. 创建临时表
  const tempTableName = `${tableName}_temp`;
  const createTempTableSQL = targetSQL.replace(
    new RegExp(`CREATE TABLE ${tableName}`, 'i'),
    `CREATE TABLE ${tempTableName}`
  );
  migrations.push(createTempTableSQL);
  
  // 2. 确定共同的列，用于数据复制
  const commonColumns = Object.keys(targetColumns).filter(col => sourceColumns[col]);
  const commonColumnsSQL = commonColumns.join(', ');
  
  // 3. 将数据从旧表复制到临时表
  migrations.push(`INSERT INTO ${tempTableName} (${commonColumnsSQL}) SELECT ${commonColumnsSQL} FROM ${tableName};`);
  
  // 4. 删除旧表
  migrations.push(`DROP TABLE ${tableName};`);
  
  // 5. 将临时表重命名为原始表名
  migrations.push(`ALTER TABLE ${tempTableName} RENAME TO ${tableName};`);
  
  return migrations;
}

/**
 * 从 CREATE TABLE SQL 解析列定义
 * @param {string} sql - CREATE TABLE SQL 语句
 * @returns {Object} - 列名到列定义的映射
 */
function parseCreateTableSQL(sql) {
  const columns = {};
  
  // 提取括号内的内容
  const match = sql.match(/CREATE TABLE \w+\s*\(([\s\S]*)\)/i);
  if (!match) return columns;
  
  const columnsText = match[1];
  
  // 分割每个列定义（简化处理，不处理括号嵌套）
  const columnDefs = columnsText.split(',')
    .map(col => col.trim())
    .filter(col => col && !col.startsWith('FOREIGN KEY') && !col.startsWith('PRIMARY KEY') && !col.startsWith('UNIQUE'));
  
  for (const colDef of columnDefs) {
    // 提取列名和定义
    const colMatch = colDef.match(/^(\w+)\s+(.*?)(?:\s+--.*)?$/);
    if (colMatch) {
      const [, colName, colType] = colMatch;
      columns[colName] = colType;
    }
  }
  
  return columns;
}

/**
 * 验证模式（根据 JSON Schema）
 * @param {Object} data - 要验证的数据
 * @param {Object} schema - JSON Schema 定义
 * @returns {boolean} - 是否有效
 */
function validateSchema(data, schema) {
  // 这里需要一个 JSON Schema 验证库，如 Ajv
  // 示例实现，实际使用时应替换为适当的验证库
  console.log('Schema validation not implemented yet');
  return true;
}

/**
 * 备份Schema
 * @param {string} schemaName - Schema名称
 * @param {Object} schema - Schema对象
 * @returns {Promise<string>} - 备份版本ID
 */
async function backupSchema(schemaName, schema) {
  try {
    // 确保备份目录存在
    const schemaBackupDir = path.join(SCHEMA_BACKUP_DIR, schemaName);
    await fs.mkdir(schemaBackupDir, { recursive: true });
    
    // 生成版本ID（使用时间戳）
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const versionId = `${timestamp}`;
    
    // 创建备份文件
    const backupPath = path.join(schemaBackupDir, `${versionId}.json`);
    await fs.writeFile(backupPath, JSON.stringify(schema, null, 2), 'utf8');
    
    console.log(`Schema "${schemaName}" backed up as version ${versionId}`);
    return versionId;
  } catch (error) {
    console.error(`Error backing up schema "${schemaName}":`, error);
    throw error;
  }
}

/**
 * 获取Schema变更历史
 * @param {string} schemaName - Schema名称
 * @returns {Promise<Array>} - 历史记录数组
 */
async function getSchemaHistory(schemaName) {
  try {
    const schemaBackupDir = path.join(SCHEMA_BACKUP_DIR, schemaName);
    
    try {
      await fs.access(schemaBackupDir);
    } catch (err) {
      // 目录不存在，返回空历史
      return [];
    }
    
    // 读取所有备份文件
    const files = await fs.readdir(schemaBackupDir);
    
    // 按时间排序（从新到旧）
    const history = files
      .filter(file => file.endsWith('.json'))
      .map(file => {
        const versionId = file.replace(/\.json$/, '');
        const timestamp = new Date(versionId.replace(/-/g, ':').replace('T', ' '));
        
        return {
          versionId,
          timestamp,
          path: path.join(schemaBackupDir, file)
        };
      })
      .sort((a, b) => b.timestamp - a.timestamp);
    
    return history.map(item => ({
      versionId: item.versionId,
      timestamp: item.timestamp.toISOString(),
      formattedDate: item.timestamp.toLocaleString()
    }));
  } catch (error) {
    console.error(`Error getting schema history for "${schemaName}":`, error);
    throw error;
  }
}

/**
 * 恢复Schema到历史版本
 * @param {string} schemaName - Schema名称
 * @param {string} versionId - 版本ID
 * @returns {Promise<boolean>} - 是否成功
 */
async function restoreSchema(schemaName, versionId) {
  try {
    const backupPath = path.join(SCHEMA_BACKUP_DIR, schemaName, `${versionId}.json`);
    
    try {
      await fs.access(backupPath);
    } catch (err) {
      console.error(`Backup version "${versionId}" not found for schema "${schemaName}"`);
      return false;
    }
    
    // 读取备份
    const backupData = await fs.readFile(backupPath, 'utf8');
    const schema = JSON.parse(backupData);
    
    // 恢复到当前Schema文件
    const schemaPath = path.join(__dirname, 'schema', `${schemaName}.json`);
    await fs.writeFile(schemaPath, JSON.stringify(schema, null, 2), 'utf8');
    
    console.log(`Schema "${schemaName}" restored to version ${versionId}`);
    return true;
  } catch (error) {
    console.error(`Error restoring schema "${schemaName}" to version ${versionId}:`, error);
    throw error;
  }
}

module.exports = {
  SCHEMA_TYPES,
  initSchemaVersionControl,
  getCurrentSchemaVersion,
  updateSchemaVersion,
  getAvailableSchemaVersions,
  checkSchemaMigrationNeeded,
  migrateSchemaToLatest,
  getSchemaDefinition,
  validateSchema,
  backupSchema,          // 添加的新函数
  getSchemaHistory,      // 添加的新函数
  restoreSchema          // 添加的新函数
};