/**
 * 生产环境数据库迁移脚本
 * 
 * 此脚本用于在生产环境中执行数据库迁移，包括以下步骤：
 * 1. 备份数据库
 * 2. 执行表结构迁移
 * 3. 迁移数据
 * 4. 验证数据完整性
 * 5. 设置监控检查点
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');

// 脚本导入
const runCompetitionMigration = require('./competition_migration');
const runProblemsMigration = require('./problems_migration');
const runExamsMigration = require('./exams_migration');
const addExamForeignKeys = require('./add_exam_foreign_keys');
const dropLegacyTables = require('./drop_legacy_tables');

// 数据库路径配置
const DB_PATH = path.join(__dirname, '../../knowledge.db');
const BACKUP_DIR = path.join(__dirname, '../backup/production');

// 确保备份目录存在
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

// 创建全量备份
function createFullBackup() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(BACKUP_DIR, `knowledge_production_backup_${timestamp}.db`);
  
  console.log(`📦 创建生产环境全量备份到: ${backupPath}`);
  
  return new Promise((resolve, reject) => {
    const source = fs.createReadStream(DB_PATH);
    const destination = fs.createWriteStream(backupPath);
    
    source.on('error', err => {
      console.error('❌ 备份失败:', err);
      reject(err);
    });
    
    destination.on('error', err => {
      console.error('❌ 备份失败:', err);
      reject(err);
    });
    
    destination.on('finish', () => {
      console.log('✅ 全量备份完成');
      resolve(backupPath);
    });
    
    source.pipe(destination);
  });
}

// 执行完整迁移过程
async function runFullMigration() {
  console.log('🚀 开始生产环境数据库迁移...');
  
  try {
    // 步骤1: 创建全量备份
    const backupPath = await createFullBackup();
    console.log(`📝 备份保存在: ${backupPath}`);
    
    // 打开数据库连接
    const db = new sqlite3.Database(DB_PATH, sqlite3.OPEN_READWRITE, err => {
      if (err) {
        console.error('❌ 无法打开数据库:', err.message);
        process.exit(1);
      }
      console.log('✅ 数据库连接成功');
    });
    
    // 步骤2: 执行竞赛模块迁移
    console.log('⏳ 执行竞赛模块迁移...');
    await runCompetitionMigration();
    console.log('✅ 竞赛模块迁移完成');
    
    // 步骤3: 执行题目模块迁移
    console.log('⏳ 执行题目模块迁移...');
    await runProblemsMigration();
    console.log('✅ 题目模块迁移完成');
    
    // 步骤4: 执行考试模块迁移
    console.log('⏳ 执行考试模块迁移...');
    await runExamsMigration();
    console.log('✅ 考试模块迁移完成');
    
    // 步骤5: 添加外键约束
    console.log('⏳ 添加外键约束...');
    await addExamForeignKeys();
    console.log('✅ 外键约束添加完成');
    
    // 步骤6: 验证数据完整性
    console.log('🔍 验证数据完整性...');
    const integrity = await verifyDataIntegrity(db);
    if (!integrity.success) {
      throw new Error(`数据完整性验证失败: ${integrity.message}`);
    }
    console.log('✅ 数据完整性验证通过');
    
    // 步骤7: 删除旧表（可选，取消注释启用）
    // console.log('⏳ 删除旧表结构...');
    // await dropLegacyTables();
    // console.log('✅ 旧表删除完成');
    
    // 步骤8: 设置监控检查点
    console.log('⏳ 设置监控检查点...');
    await setupMonitoring(db);
    console.log('✅ 监控检查点设置完成');
    
    // 关闭数据库
    db.close(err => {
      if (err) {
        console.error('❌ 关闭数据库连接失败:', err.message);
      } else {
        console.log('👋 数据库连接已关闭');
      }
    });
    
    console.log('✨ 生产环境数据库迁移成功完成!');
    
  } catch (error) {
    console.error('❌ 迁移过程中出现错误:', error);
    console.log('⚠️ 请使用备份进行恢复');
    process.exit(1);
  }
}

// 验证数据完整性
async function verifyDataIntegrity(db) {
  return new Promise((resolve, reject) => {
    const checks = [
      // 检查表是否存在
      "SELECT count(*) as count FROM sqlite_master WHERE type='table' AND name IN ('competitions', 'competition_details', 'competition_rules', 'exam_official', 'exam_mock', 'exam_ai_generated', 'exam_problems')",
      
      // 检查competitions表中的数据
      "SELECT count(*) as count FROM competitions",
      
      // 检查exam_official表中的数据
      "SELECT count(*) as count FROM exam_official",
      
      // 检查exam_mock表中的数据
      "SELECT count(*) as count FROM exam_mock",
      
      // 检查exam_ai_generated表中的数据
      "SELECT count(*) as count FROM exam_ai_generated",
      
      // 检查考试问题关联
      "SELECT count(*) as count FROM exam_problems"
    ];
    
    // 并行执行所有检查
    let results = {};
    let completed = 0;
    
    checks.forEach((sql, index) => {
      db.get(sql, (err, row) => {
        if (err) {
          return reject(err);
        }
        
        results[`check_${index}`] = row.count;
        completed++;
        
        if (completed === checks.length) {
          // 检查必要的表是否存在
          if (results.check_0 < 7) {
            resolve({
              success: false,
              message: `缺少必要的表，仅找到 ${results.check_0} 个表，期望 7 个表`
            });
            return;
          }
          
          // 检查competitions表是否有数据
          if (results.check_1 === 0) {
            resolve({
              success: false,
              message: 'competitions表中没有数据'
            });
            return;
          }
          
          console.log('数据完整性检查结果:');
          console.log(`- 所需表数量: ${results.check_0}/7`);
          console.log(`- 竞赛数量: ${results.check_1}`);
          console.log(`- 官方考试数量: ${results.check_2}`);
          console.log(`- 模拟考试数量: ${results.check_3}`);
          console.log(`- AI生成考试数量: ${results.check_4}`);
          console.log(`- 考试问题关联数量: ${results.check_5}`);
          
          resolve({
            success: true,
            counts: results
          });
        }
      });
    });
  });
}

// 设置监控检查点
async function setupMonitoring(db) {
  return new Promise((resolve, reject) => {
    // 创建监控表，记录迁移状态和健康检查结果
    db.run(`CREATE TABLE IF NOT EXISTS system_health (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      check_name TEXT NOT NULL,
      status TEXT NOT NULL,
      details TEXT,
      checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`, function(err) {
      if (err) {
        return reject(err);
      }
      
      // 插入迁移完成的检查点
      db.run(`INSERT INTO system_health (check_name, status, details) 
              VALUES (?, ?, ?)`,
        ['database_migration', 'completed', JSON.stringify({
          migration_date: new Date().toISOString(),
          version: '1.0.0',
          tables_migrated: [
            'competitions', 
            'competition_details', 
            'competition_rules',
            'exam_official', 
            'exam_mock', 
            'exam_ai_generated',
            'exam_problems'
          ]
        })],
        function(err) {
          if (err) {
            return reject(err);
          }
          resolve();
        }
      );
    });
  });
}

// 如果直接运行脚本，则执行迁移
if (require.main === module) {
  // 确认提示
  console.log('\x1b[33m%s\x1b[0m', '⚠️  警告: 您即将在生产环境执行数据库迁移操作');
  console.log('\x1b[33m%s\x1b[0m', '⚠️  此操作将修改数据库结构，建议在执行前备份数据库');
  console.log('\x1b[33m%s\x1b[0m', '⚠️  取消操作请按 Ctrl+C，继续请等待 5 秒...');
  
  // 等待5秒让用户有机会取消
  setTimeout(() => {
    runFullMigration();
  }, 5000);
}

module.exports = runFullMigration;