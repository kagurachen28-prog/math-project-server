/**
 * 添加考试表外键关系的迁移脚本
 * 
 * 此脚本负责为考试相关表添加外键约束，以确保数据完整性：
 * 1. exam_official/mock/ai_generated 表 -> competitions 表
 * 2. exam_problems 表 -> problems 表
 * 3. exam_problems 表 -> exam_official/mock/ai_generated 表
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
  const backupPath = path.join(BACKUP_DIR, `knowledge_backup_foreign_keys_${timestamp}.db`);
  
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

// 添加外键关系
async function addForeignKeyRelationships(db) {
  console.log('🔄 开始添加外键关系...');
  
  return new Promise((resolve, reject) => {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      
      -- 开始事务
      BEGIN TRANSACTION;
      
      -- 临时表和数据迁移：exam_official
      CREATE TABLE temp_exam_official AS SELECT * FROM exam_official;
      DROP TABLE exam_official;
      CREATE TABLE exam_official (
        id TEXT PRIMARY KEY, 
        competition_id INTEGER NOT NULL,
        year INTEGER NOT NULL CHECK(year BETWEEN 2000 AND 2100),
        paper_type TEXT NOT NULL,
        duration_minutes INTEGER CHECK(duration_minutes > 0),
        total_score INTEGER DEFAULT 100,
        pass_score INTEGER,
        is_archived BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (competition_id) REFERENCES competitions(id)
      );
      INSERT INTO exam_official SELECT * FROM temp_exam_official;
      DROP TABLE temp_exam_official;
      
      -- 临时表和数据迁移：exam_mock
      CREATE TABLE temp_exam_mock AS SELECT * FROM exam_mock;
      DROP TABLE exam_mock;
      CREATE TABLE exam_mock (
        id TEXT PRIMARY KEY,
        competition_id INTEGER NOT NULL,
        year INTEGER NOT NULL CHECK(year BETWEEN 2000 AND 2100),
        paper_type TEXT NOT NULL,
        duration_minutes INTEGER CHECK(duration_minutes > 0),
        total_score INTEGER DEFAULT 100,
        pass_score INTEGER,
        user_id INTEGER,
        is_public BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (competition_id) REFERENCES competitions(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      );
      INSERT INTO exam_mock SELECT * FROM temp_exam_mock;
      DROP TABLE temp_exam_mock;
      
      -- 临时表和数据迁移：exam_ai_generated
      CREATE TABLE temp_exam_ai_generated AS SELECT * FROM exam_ai_generated;
      DROP TABLE exam_ai_generated;
      CREATE TABLE exam_ai_generated (
        id TEXT PRIMARY KEY,
        competition_id INTEGER NOT NULL,
        year INTEGER NOT NULL CHECK(year BETWEEN 2000 AND 2100),
        paper_type TEXT NOT NULL,
        duration_minutes INTEGER CHECK(duration_minutes > 0),
        total_score INTEGER DEFAULT 100,
        pass_score INTEGER,
        prompt TEXT,
        model_version TEXT,
        user_id INTEGER,
        is_public BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (competition_id) REFERENCES competitions(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      );
      INSERT INTO exam_ai_generated SELECT * FROM temp_exam_ai_generated;
      DROP TABLE temp_exam_ai_generated;
      
      -- 临时表和数据迁移：exam_problems
      CREATE TABLE temp_exam_problems AS SELECT * FROM exam_problems;
      DROP TABLE exam_problems;
      CREATE TABLE exam_problems (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id TEXT NOT NULL,
        exam_type TEXT NOT NULL CHECK(exam_type IN ('official', 'mock', 'ai_generated')),
        section_id INTEGER,
        problem_id INTEGER NOT NULL,
        problem_index INTEGER NOT NULL,
        points INTEGER NOT NULL DEFAULT 1,
        is_bonus BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(exam_id, exam_type, problem_index),
        FOREIGN KEY(problem_id) REFERENCES problems(id),
        FOREIGN KEY(section_id) REFERENCES exam_sections(id),
        -- 根据exam_type动态引用不同的考试表
        CHECK (
          (exam_type = 'official' AND EXISTS(SELECT 1 FROM exam_official WHERE id = exam_id)) OR
          (exam_type = 'mock' AND EXISTS(SELECT 1 FROM exam_mock WHERE id = exam_id)) OR
          (exam_type = 'ai_generated' AND EXISTS(SELECT 1 FROM exam_ai_generated WHERE id = exam_id))
        )
      );
      INSERT INTO exam_problems SELECT * FROM temp_exam_problems;
      DROP TABLE temp_exam_problems;
      
      -- 提交事务
      COMMIT;
      
      -- 重新启用外键约束
      PRAGMA foreign_keys = ON;
    `, err => {
      if (err) {
        console.error('❌ 添加外键关系失败:', err);
        return reject(err);
      }
      
      console.log('✅ 外键关系添加成功');
      resolve();
    });
  });
}

// 验证外键关系
async function validateForeignKeys(db) {
  console.log('🔍 验证外键关系...');
  
  return new Promise((resolve, reject) => {
    db.all(`PRAGMA foreign_key_list(exam_official)`, (err, officialKeys) => {
      if (err) {
        console.error('❌ 验证exam_official外键失败:', err);
        return reject(err);
      }
      
      db.all(`PRAGMA foreign_key_list(exam_mock)`, (err, mockKeys) => {
        if (err) {
          console.error('❌ 验证exam_mock外键失败:', err);
          return reject(err);
        }
        
        db.all(`PRAGMA foreign_key_list(exam_ai_generated)`, (err, aiKeys) => {
          if (err) {
            console.error('❌ 验证exam_ai_generated外键失败:', err);
            return reject(err);
          }
          
          db.all(`PRAGMA foreign_key_list(exam_problems)`, (err, problemKeys) => {
            if (err) {
              console.error('❌ 验证exam_problems外键失败:', err);
              return reject(err);
            }
            
            console.log(`✅ exam_official外键: ${officialKeys.length}个`);
            console.log(`✅ exam_mock外键: ${mockKeys.length}个`);
            console.log(`✅ exam_ai_generated外键: ${aiKeys.length}个`);
            console.log(`✅ exam_problems外键: ${problemKeys.length}个`);
            
            // 验证外键是否指向正确的表
            const hasOfficialCompetitionFK = officialKeys.some(k => 
              k.table === 'competitions' && k.from === 'competition_id' && k.to === 'id');
            
            const hasMockCompetitionFK = mockKeys.some(k => 
              k.table === 'competitions' && k.from === 'competition_id' && k.to === 'id');
            
            const hasMockUserFK = mockKeys.some(k => 
              k.table === 'users' && k.from === 'user_id' && k.to === 'id');
              
            const hasAICompetitionFK = aiKeys.some(k => 
              k.table === 'competitions' && k.from === 'competition_id' && k.to === 'id');
              
            const hasAIUserFK = aiKeys.some(k => 
              k.table === 'users' && k.from === 'user_id' && k.to === 'id');
              
            const hasProblemFK = problemKeys.some(k => 
              k.table === 'problems' && k.from === 'problem_id' && k.to === 'id');
              
            const hasSectionFK = problemKeys.some(k => 
              k.table === 'exam_sections' && k.from === 'section_id' && k.to === 'id');
            
            // 检查所有必要的外键是否存在
            if (!hasOfficialCompetitionFK) {
              console.error('❌ exam_official没有指向competitions的外键');
              return reject(new Error('Missing foreign key in exam_official'));
            }
            
            if (!hasMockCompetitionFK || !hasMockUserFK) {
              console.error('❌ exam_mock外键不完整');
              return reject(new Error('Missing foreign keys in exam_mock'));
            }
            
            if (!hasAICompetitionFK || !hasAIUserFK) {
              console.error('❌ exam_ai_generated外键不完整');
              return reject(new Error('Missing foreign keys in exam_ai_generated'));
            }
            
            if (!hasProblemFK || !hasSectionFK) {
              console.error('❌ exam_problems外键不完整');
              return reject(new Error('Missing foreign keys in exam_problems'));
            }
            
            console.log('✅ 所有外键关系验证通过');
            resolve();
          });
        });
      });
    });
  });
}

// 主函数
async function addForeignKeys() {
  console.log('🚀 开始为考试表添加外键约束');
  
  try {
    // 备份数据库
    await backupDatabase();
    
    // 打开数据库连接
    const db = new sqlite3.Database(DB_PATH, sqlite3.OPEN_READWRITE, err => {
      if (err) {
        console.error('❌ 无法打开数据库:', err.message);
        process.exit(1);
      }
      console.log('✅ 数据库连接成功');
    });
    
    // 添加外键关系
    await addForeignKeyRelationships(db);
    
    // 验证外键关系
    await validateForeignKeys(db);
    
    // 关闭数据库连接
    db.close(err => {
      if (err) {
        console.error('❌ 关闭数据库连接失败:', err.message);
        process.exit(1);
      }
      console.log('👋 数据库连接已关闭');
    });
    
    console.log('✨ 外键约束添加完成!');
  } catch (error) {
    console.error('❌ 添加外键约束过程中出错:', error);
    process.exit(1);
  }
}

// 如果直接运行脚本，则执行功能
if (require.main === module) {
  addForeignKeys();
}

module.exports = addForeignKeys;