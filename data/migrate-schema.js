/**
 * Schema迁移命令行工具
 * 
 * 用法:
 * node migrate-schema.js validate - 验证表结构
 * node migrate-schema.js create - 创建缺失的表
 * node migrate-schema.js rebuild - 重建所有表
 */

const migrator = require('./utils/schema-migrator');

// 获取命令行参数
const command = process.argv[2] || 'validate';

async function main() {
  try {
    console.log(`执行操作: ${command}`);
    
    switch (command) {
      case 'validate':
        // 验证数据库表结构
        const validationResults = await migrator.validateDatabaseStructure();
        
        console.log('\n数据库结构验证结果:');
        console.log('-----------------');
        
        if (validationResults.valid.length > 0) {
          console.log('\n✅ 结构正确的表:');
          validationResults.valid.forEach(item => {
            console.log(`- ${item.tableName}: ${item.message}`);
          });
        }
        
        if (validationResults.invalid.length > 0) {
          console.log('\n❌ 结构不匹配的表:');
          validationResults.invalid.forEach(item => {
            console.log(`- ${item.tableName}:`);
            item.mismatches.forEach(mismatch => {
              console.log(`  • ${mismatch.column}: ${mismatch.message}`);
            });
          });
        }
        
        if (validationResults.missing.length > 0) {
          console.log('\n⚠️ 缺失的表:');
          validationResults.missing.forEach(item => {
            console.log(`- ${item.tableName}: ${item.message}`);
          });
        }
        
        if (validationResults.unknown.length > 0) {
          console.log('\nℹ️ 未定义Schema的表:');
          validationResults.unknown.forEach(item => {
            console.log(`- ${item.tableName}: ${item.message}`);
          });
        }
        
        // 提供建议
        if (validationResults.missing.length > 0) {
          console.log('\n建议: 运行 `node migrate-schema.js create` 创建缺失的表');
        }
        
        if (validationResults.invalid.length > 0) {
          console.log('\n建议: 运行 `node migrate-schema.js rebuild` 重建不匹配的表（注意：这将备份并重建表）');
        }
        break;
        
      case 'create':
        // 只创建缺失的表
        console.log('创建缺失的表...');
        const createResults = await migrator.createTablesFromSchemas(false);
        
        console.log('\n表创建结果:');
        console.log('-----------');
        
        if (createResults.created.length > 0) {
          console.log('\n✅ 已创建的表:');
          createResults.created.forEach(item => {
            console.log(`- ${item.tableName}`);
          });
        }
        
        if (createResults.skipped.length > 0) {
          console.log('\nℹ️ 已跳过的表:');
          createResults.skipped.forEach(item => {
            console.log(`- ${item.tableName}: ${item.message}`);
          });
        }
        
        if (createResults.failed.length > 0) {
          console.log('\n❌ 创建失败的表:');
          createResults.failed.forEach(item => {
            console.log(`- ${item.tableName}: ${item.message}`);
            if (item.error) console.log(`  错误: ${item.error}`);
          });
        }
        break;
        
      case 'rebuild':
        // 重建所有表
        console.log('⚠️ 警告: 即将重建所有表，会进行备份但可能有数据丢失风险');
        console.log('继续操作...');
        
        const rebuildResults = await migrator.createTablesFromSchemas(true);
        
        console.log('\n表重建结果:');
        console.log('-----------');
        
        if (rebuildResults.created.length > 0) {
          console.log('\n✅ 已创建的表:');
          rebuildResults.created.forEach(item => {
            console.log(`- ${item.tableName}`);
          });
        }
        
        if (rebuildResults.rebuilt.length > 0) {
          console.log('\n✅ 已重建的表:');
          rebuildResults.rebuilt.forEach(item => {
            console.log(`- ${item.tableName}`);
            if (item.backupPath) console.log(`  备份: ${item.backupPath}`);
          });
        }
        
        if (rebuildResults.failed.length > 0) {
          console.log('\n❌ 操作失败的表:');
          rebuildResults.failed.forEach(item => {
            console.log(`- ${item.tableName}: ${item.message}`);
            if (item.error) console.log(`  错误: ${item.error}`);
          });
        }
        break;
        
      default:
        console.log('未知命令。可用命令: validate, create, rebuild');
        break;
    }
  } catch (error) {
    console.error('执行命令时出错:', error);
  } finally {
    // 关闭数据库连接
    const db = require('./db');
    db.close();
  }
}

main();