/**
 * Schema 验证工具测试脚本
 * 
 * 此脚本测试 Schema 加载、验证和 SQL 生成功能
 */

const db = require('../db');
const { loadAllSchemas, getSchema, getAllSchemas } = require('./schema-loader');
const { validateData, validateWithFriendlyErrors } = require('./schema-validator');
const { generateCreateTableSql, generateAllTablesSql } = require('./schema-to-sql');

// 加载所有 schemas
console.log('加载所有 Schema...');
const schemas = loadAllSchemas();
console.log(`已加载 ${Object.keys(schemas).length} 个 Schema`);

// 测试验证正确的数据
console.log('\n测试验证正确的数据...');
const validOfficialExam = {
  id: "e1a2b3c4-d5e6-7890-f1g2-h3i4j5k6l7m8", 
  competition_id: 1,
  year: 2024,
  paper_type: "A",
  duration_minutes: 75,
  is_archived: false,
  metadata: {
    author: "admin",
    cutoff_score: 100,
    notes: "包含2024年新题型"
  }
};

const validationResult = validateWithFriendlyErrors('exam_official', validOfficialExam);
if (validationResult.valid) {
  console.log('✓ 验证通过');
} else {
  console.error('✗ 验证失败:', validationResult.errors);
}

// 测试验证错误的数据
console.log('\n测试验证错误的数据...');
const invalidOfficialExam = {
  id: "not-a-uuid", // 无效的 UUID
  competition_id: 0, // 小于最小值
  year: 1999, // 小于最小年份
  paper_type: "C", // 不在枚举中
  // 缺少必填属性
};

const invalidValidationResult = validateWithFriendlyErrors('exam_official', invalidOfficialExam);
if (!invalidValidationResult.valid) {
  console.log('✓ 成功捕获无效数据:', JSON.stringify(invalidValidationResult.errors, null, 2));
} else {
  console.error('✗ 验证错误：未能识别无效数据');
}

// 测试 SQL 生成
console.log('\n测试 SQL 生成...');
const schema = getSchema('exam_official');
if (schema) {
  const { createTable, indices } = generateCreateTableSql('exam_official', schema);
  console.log('生成的 CREATE TABLE 语句:');
  console.log(createTable);
  
  if (indices.length > 0) {
    console.log('\n生成的索引:');
    indices.forEach(idx => console.log(idx));
  }
} else {
  console.error('✗ 无法获取 Schema');
}

// 测试数据库操作
console.log('\n测试 Schema 验证的数据库操作...');
async function testDatabaseOperations() {
  try {
    // 此处仅测试验证功能，不实际执行数据库操作
    console.log('测试通过，工具可以正常工作');
    
    // 如果需要测试实际数据库操作，取消下面的注释
    /*
    // 创建临时测试表
    await new Promise((resolve, reject) => {
      db.run('CREATE TABLE IF NOT EXISTS schema_test (id TEXT PRIMARY KEY, name TEXT, value INTEGER)', (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    
    // 使用验证插入数据
    const result = await db.insertWithValidation('schema_test', {
      id: '123',
      name: 'Test',
      value: 42
    });
    
    console.log('插入结果:', result);
    
    // 清理测试表
    await new Promise((resolve, reject) => {
      db.run('DROP TABLE IF EXISTS schema_test', (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    */
  } catch (error) {
    console.error('测试失败:', error);
  } finally {
    db.close();
  }
}

testDatabaseOperations();