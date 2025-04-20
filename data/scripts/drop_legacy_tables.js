/**
 * drop_legacy_tables.js
 * 
 * 此脚本用于删除不在新设计中的旧表结构，包括：
 * - exam
 * - exam_details
 * - exam_sections
 * - paper_problems
 * - past_papers
 * - past_paper_problems
 * 
 * 使用前请确保已做好备份，此操作不可逆！
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// 数据库路径配置
const DB_PATH = path.join(__dirname, '../../knowledge.db');
const BACKUP_DIR = path.join(__dirname, '../backup');

// 确保备份目录存在
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

// 备份数据库
function backupDatabase() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(BACKUP_DIR, `knowledge_backup_before_drop_legacy_${timestamp}.db`);
  
  console.log(`📦 备份数据库到: ${backupPath}`);
  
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
      console.log('✅ 备份完成');
      resolve(backupPath);
    });
    
    source.pipe(destination);
  });
}

// 删除旧表
async function dropLegacyTables() {
  console.log('🚀 开始删除不在新设计中的旧表结构');
  
  try {
    // 先备份数据库
    await backupDatabase();
    
    // 打开数据库连接
    const db = new sqlite3.Database(DB_PATH, sqlite3.OPEN_READWRITE, err => {
      if (err) {
        console.error('❌ 无法打开数据库:', err.message);
        process.exit(1);
      }
      console.log('✅ 数据库连接成功');
    });
    
    // 要删除的表
    const tablesToDrop = [
      'exams',
      'exam_details',
      'exam_sections',
      'paper_problems',
      'past_papers',
      'past_paper_problems',
      'exam_history',
      'user_paper_attempts'
    ];
    
    // 开始事务
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      // 逐个删除表
      for (const table of tablesToDrop) {
        db.run(`DROP TABLE IF EXISTS ${table}`, err => {
          if (err) {
            console.error(`❌ 删除表 ${table} 失败:`, err.message);
          } else {
            console.log(`✅ 表 ${table} 已删除`);
          }
        });
      }
      
      // 提交事务
      db.run('COMMIT', err => {
        if (err) {
          console.error('❌ 提交事务失败:', err.message);
          db.run('ROLLBACK');
        } else {
          console.log('✅ 所有旧表已成功删除');
        }
        
        // 关闭数据库连接
        db.close(err => {
          if (err) {
            console.error('❌ 关闭数据库连接失败:', err.message);
          } else {
            console.log('👋 数据库连接已关闭');
          }
        });
      });
    });
  } catch (error) {
    console.error('❌ 删除旧表过程中出错:', error);
    process.exit(1);
  }
}

// 如果直接运行脚本，则执行功能
if (require.main === module) {
  dropLegacyTables();
}

module.exports = dropLegacyTables;