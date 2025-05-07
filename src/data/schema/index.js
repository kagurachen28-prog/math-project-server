/**
 * Schema 主索引文件
 * 
 * 此文件自动生成，提供对所有 schema 的集中访问
 * 生成时间: 2025-05-07T12:52:36.330Z
 */

const baseSchemas = require('./current/base/index');
const compositeSchemas = require('./current/composite/index');

// 导出所有 schema
module.exports = {
  ...baseSchemas,
  ...compositeSchemas,
  
  // 提供按类别访问的方式
  base: baseSchemas,
  composite: compositeSchemas
};
