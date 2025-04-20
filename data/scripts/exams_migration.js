/**
 * 考试模块数据结构创建脚本
 * 
 * 功能：
 * 1. 创建三种类型的考试表（官方、模拟、AI生成）
 * 2. 创建关联表（考试详情、考试问题）
 * 3. 建立外键关联
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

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
  const backupPath = path.join(BACKUP_DIR, `knowledge_backup_${timestamp}.db`);
  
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

// 创建新表
async function createNewTables(db) {
  console.log('📝 创建新考试表...');
  
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // 官方考试表
      db.run(`CREATE TABLE IF NOT EXISTS exam_official (
        id TEXT PRIMARY KEY, 
        competition_id INTEGER NOT NULL,
        year INTEGER NOT NULL CHECK(year BETWEEN 2000 AND 2100),
        paper_type TEXT NOT NULL,
        duration_minutes INTEGER CHECK(duration_minutes > 0),
        question_count INTEGER NOT NULL,
        total_score INTEGER DEFAULT 100,
        pass_score INTEGER,
        is_archived BOOLEAN DEFAULT FALSE,
        metadata JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (competition_id) REFERENCES competitions(id),
        UNIQUE(competition_id, year, paper_type)
      )`, handleError);
      
      // 模拟考试表
      db.run(`CREATE TABLE IF NOT EXISTS exam_mock (
        id TEXT PRIMARY KEY,
        competition_id INTEGER NOT NULL,
        year INTEGER NOT NULL CHECK(year BETWEEN 2000 AND 2100),
        title TEXT NOT NULL,
        duration_minutes INTEGER CHECK(duration_minutes > 0),
        question_count INTEGER NOT NULL,
        total_score INTEGER DEFAULT 100,
        pass_score INTEGER,
        user_id INTEGER,
        is_public BOOLEAN DEFAULT FALSE,
        metadata JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (competition_id) REFERENCES competitions(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`, handleError);
      
      // AI生成考试表
      db.run(`CREATE TABLE IF NOT EXISTS exam_ai_generated (
        id TEXT PRIMARY KEY,
        competition_id INTEGER NOT NULL,
        year INTEGER NOT NULL CHECK(year BETWEEN 2000 AND 2100),
        title TEXT NOT NULL,
        duration_minutes INTEGER CHECK(duration_minutes > 0),
        question_count INTEGER NOT NULL,
        total_score INTEGER DEFAULT 100,
        pass_score INTEGER,
        prompt TEXT,
        model_version TEXT,
        user_id INTEGER,
        is_public BOOLEAN DEFAULT FALSE,
        metadata JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (competition_id) REFERENCES competitions(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`, handleError);
      
      // 考试详情表（多语言支持）
      db.run(`CREATE TABLE IF NOT EXISTS exam_details (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id TEXT NOT NULL,
        exam_type TEXT NOT NULL CHECK(exam_type IN ('official', 'mock', 'ai_generated')),
        language TEXT NOT NULL CHECK(language IN ('en', 'zh')),
        title TEXT NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(exam_id, exam_type, language)
      )`, handleError);
      
      // 考试段落表
      db.run(`CREATE TABLE IF NOT EXISTS exam_sections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id TEXT NOT NULL,
        exam_type TEXT NOT NULL CHECK(exam_type IN ('official', 'mock', 'ai_generated')),
        section_index INTEGER NOT NULL,
        title TEXT NOT NULL,
        instructions TEXT,
        max_score INTEGER NOT NULL,
        time_minutes INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(exam_id, exam_type, section_index)
      )`, handleError);
      
      // 考试题目关联表
      db.run(`CREATE TABLE IF NOT EXISTS exam_problems (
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
        FOREIGN KEY(section_id) REFERENCES exam_sections(id)
      )`, handleError);
      
      console.log('✅ 所有考试相关表创建完成');
      
      // 检查是否所有表都创建成功
      db.all(`SELECT name FROM sqlite_master WHERE type='table' AND 
              name IN ('exam_official', 'exam_mock', 'exam_ai_generated', 
                      'exam_details', 'exam_sections', 'exam_problems')`, 
        (err, tables) => {
          if (err) {
            console.error('❌ 验证表创建失败:', err);
            return reject(err);
          }
          
          if (tables.length === 6) {
            console.log('✅ 验证完成: 所有6个表已成功创建');
            resolve();
          } else {
            const created = tables.map(t => t.name);
            const missing = ['exam_official', 'exam_mock', 'exam_ai_generated', 
                           'exam_details', 'exam_sections', 'exam_problems']
                           .filter(t => !created.includes(t));
            
            console.error(`❌ 表创建不完整! 缺少: ${missing.join(', ')}`);
            reject(new Error(`表创建不完整: 缺少 ${missing.join(', ')}`));
          }
      });
    });
  });
}

// 创建初始种子数据
async function createSeedData(db) {
  console.log('🌱 创建考试表种子数据...');
  
  // 查找AMC10竞赛ID
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM competitions WHERE abbreviation = ?', ['AMC10'], (err, competition) => {
      if (err) {
        console.error('❌ 无法查找竞赛:', err);
        return reject(err);
      }
      
      if (!competition) {
        console.warn('⚠️ 未找到AMC10竞赛，使用默认ID 1');
        competition = { id: 1 };
      }
      
      const competitionId = competition.id;
      const currentYear = new Date().getFullYear();
      
      // 创建一个官方考试示例
      const officialExamId = uuidv4();
      
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // 创建官方考试
        db.run(`INSERT INTO exam_official 
                (id, competition_id, year, paper_type, duration_minutes, question_count, total_score) 
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [officialExamId, competitionId, currentYear, 'A', 75, 25, 25], function(err) {
            if (err) {
              console.error('❌ 创建官方考试示例失败:', err);
              db.run('ROLLBACK');
              return reject(err);
            }
            
            // 添加考试详情
            db.run(`INSERT INTO exam_details 
                   (exam_id, exam_type, language, title, description) 
                   VALUES (?, ?, ?, ?, ?)`,
              [officialExamId, 'official', 'en', `AMC 10A ${currentYear}`, 
               'American Mathematics Competition 10A'], function(err) {
                if (err) {
                  console.error('❌ 创建官方考试详情失败:', err);
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                // 添加中文详情
                db.run(`INSERT INTO exam_details 
                       (exam_id, exam_type, language, title, description) 
                       VALUES (?, ?, ?, ?, ?)`,
                  [officialExamId, 'official', 'zh', `AMC 10A ${currentYear}`, 
                   '美国数学竞赛10A'], function(err) {
                    if (err) {
                      console.error('❌ 创建官方考试中文详情失败:', err);
                      db.run('ROLLBACK');
                      return reject(err);
                    }
                    
                    // 添加考试段落
                    db.run(`INSERT INTO exam_sections
                          (exam_id, exam_type, section_index, title, instructions, max_score)
                          VALUES (?, ?, ?, ?, ?, ?)`,
                      [officialExamId, 'official', 1, 'Main Section', 
                       'Answer all 25 questions', 25], function(err) {
                        if (err) {
                          console.error('❌ 创建官方考试段落失败:', err);
                          db.run('ROLLBACK');
                          return reject(err);
                        }
                        
                        // 创建模拟考试示例
                        const mockExamId = uuidv4();
                        
                        db.run(`INSERT INTO exam_mock 
                                (id, competition_id, year, title, duration_minutes, question_count, total_score, user_id, is_public) 
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                          [mockExamId, competitionId, currentYear, 'Mock Exam', 75, 25, 25, 1, true], function(err) {
                            if (err) {
                              console.error('❌ 创建模拟考试示例失败:', err);
                              db.run('ROLLBACK');
                              return reject(err);
                            }
                            
                            // 添加模拟考试详情
                            db.run(`INSERT INTO exam_details 
                                  (exam_id, exam_type, language, title, description) 
                                  VALUES (?, ?, ?, ?, ?)`,
                              [mockExamId, 'mock', 'en', `AMC 10 Mock ${currentYear}`, 
                               'Practice exam for AMC 10'], function(err) {
                                if (err) {
                                  console.error('❌ 创建模拟考试详情失败:', err);
                                  db.run('ROLLBACK');
                                  return reject(err);
                                }
                                
                                // 完成所有种子数据创建
                                db.run('COMMIT', err => {
                                  if (err) {
                                    console.error('❌ 提交事务失败:', err);
                                    db.run('ROLLBACK');
                                    return reject(err);
                                  }
                                  
                                  console.log('✅ 种子数据创建成功');
                                  resolve();
                                });
                            });
                        });
                    });
                });
            });
        });
      });
    });
  });
}

// 辅助函数: 处理数据库错误
function handleError(err) {
  if (err) {
    console.error('❌ 数据库操作失败:', err.message);
    throw err;
  }
}

// 主函数
async function runMigration() {
  console.log('🚀 开始考试模块数据结构创建');
  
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
    
    // 创建新表
    await createNewTables(db);
    
    // 创建种子数据
    await createSeedData(db);
    
    // 关闭数据库连接
    db.close(err => {
      if (err) {
        console.error('❌ 关闭数据库连接失败:', err.message);
        process.exit(1);
      }
      console.log('👋 数据库连接已关闭');
    });
    
    console.log('✨ 考试数据结构创建完成!');
  } catch (error) {
    console.error('❌ 创建过程中出错:', error);
    process.exit(1);
  }
}

// 如果直接运行脚本，则执行迁移
if (require.main === module) {
  runMigration();
}

module.exports = runMigration;