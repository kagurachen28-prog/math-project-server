/**
 * 考试模块种子数据生成脚本
 * 
 * 此脚本负责生成三种类型的考试数据:
 * 1. 官方考试数据 (type = 'official')
 * 2. 模拟考试数据 (type = 'mock')
 * 3. AI生成考试数据 (type = 'ai_generated')
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { bulkInsertWithValidation, importWithTransaction } = require('../utils/import-validator');

// 数据库路径配置
const DB_PATH = path.join(__dirname, '../../knowledge.db');

// 获取logger
const logger = console;

/**
 * 创建考试相关数据表
 * @param {sqlite3.Database} db 数据库连接
 * @param {boolean} dropExisting 是否删除已存在的表
 */
async function createExamTables(db, dropExisting = false) {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // 开始事务
      db.run('BEGIN TRANSACTION');

      if (dropExisting) {
        console.log('🔄 删除现有考试表...');
        db.run('DROP TABLE IF EXISTS exams');
        db.run('DROP TABLE IF EXISTS exam_details');
        db.run('DROP TABLE IF EXISTS exam_sections');
        db.run('DROP TABLE IF EXISTS exam_problems');
        db.run('DROP TABLE IF EXISTS exam_official');
      }

      // 创建主考试表
      db.run(`CREATE TABLE IF NOT EXISTS exams (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        competition_id INTEGER,
        year INTEGER,
        month INTEGER DEFAULT 1,
        day INTEGER DEFAULT 1,
        level TEXT,
        type TEXT NOT NULL CHECK(type IN ('official', 'mock', 'ai_generated')),
        duration_minutes INTEGER NOT NULL,
        creator_id TEXT,
        base_exam_id INTEGER,
        model_name TEXT,
        difficulty INTEGER,
        is_public BOOLEAN DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (competition_id) REFERENCES competitions (id) ON DELETE SET NULL,
        FOREIGN KEY (creator_id) REFERENCES users (id) ON DELETE SET NULL,
        FOREIGN KEY (base_exam_id) REFERENCES exams (id) ON DELETE SET NULL
      )`, function(err) {
        if (err) {
          console.error('❌ 创建exams表失败:', err);
          return reject(err);
        }
        console.log('✅ exams表创建成功');
      });

      // 创建考试多语言详情表
      db.run(`CREATE TABLE IF NOT EXISTS exam_details (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id INTEGER NOT NULL,
        language TEXT NOT NULL DEFAULT 'en',
        title TEXT NOT NULL,
        description TEXT,
        prompt TEXT,
        metadata TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (exam_id) REFERENCES exams (id) ON DELETE CASCADE,
        UNIQUE (exam_id, language)
      )`, function(err) {
        if (err) {
          console.error('❌ 创建exam_details表失败:', err);
          return reject(err);
        }
        console.log('✅ exam_details表创建成功');
      });

      // 创建考试部分表
      db.run(`CREATE TABLE IF NOT EXISTS exam_sections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        order_num INTEGER NOT NULL,
        max_score INTEGER,
        duration_minutes INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (exam_id) REFERENCES exams (id) ON DELETE CASCADE
      )`, function(err) {
        if (err) {
          console.error('❌ 创建exam_sections表失败:', err);
          return reject(err);
        }
        console.log('✅ exam_sections表创建成功');
      });

      // 创建考试题目表
      db.run(`CREATE TABLE IF NOT EXISTS exam_problems (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        section_id INTEGER NOT NULL,
        problem_id INTEGER NOT NULL,
        order_num INTEGER NOT NULL,
        points INTEGER NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (section_id) REFERENCES exam_sections (id) ON DELETE CASCADE,
        FOREIGN KEY (problem_id) REFERENCES problems (id) ON DELETE CASCADE
      )`, function(err) {
        if (err) {
          console.error('❌ 创建exam_problems表失败:', err);
          return reject(err);
        }
        console.log('✅ exam_problems表创建成功');
      });

      // 创建官方考试表（基于Schema）
      db.run(`CREATE TABLE IF NOT EXISTS exam_official (
        id TEXT PRIMARY KEY,  -- UUID格式
        competition_id INTEGER NOT NULL,
        year INTEGER NOT NULL CHECK(year BETWEEN 2000 AND 2100),
        paper_type TEXT NOT NULL CHECK(paper_type IN ('A', 'B', 'Final')),
        duration_minutes INTEGER CHECK(duration_minutes > 0),  -- 考试时长（分钟）
        is_archived BOOLEAN DEFAULT FALSE,
        metadata JSONB,  -- 扩展元数据
        FOREIGN KEY (competition_id) REFERENCES competitions(id),
        UNIQUE(competition_id, year, paper_type)  -- 防止重复考试
      )`, function(err) {
        if (err) {
          console.error('❌ 创建exam_official表失败:', err);
          return reject(err);
        }
        console.log('✅ exam_official表创建成功');
      });

      // 提交事务
      db.run('COMMIT', function(err) {
        if (err) {
          console.error('❌ 提交事务失败:', err);
          db.run('ROLLBACK');
          return reject(err);
        }
        console.log('✅ 所有考试表创建完成');
        resolve();
      });
    });
  });
}

/**
 * 官方考试数据
 */
const officialExams = [
  {
    competition_id: 1, // AMC-10
    year: 2024,
    month: 2,
    day: 7,
    level: 'A',
    type: 'official',
    duration_minutes: 75,
    difficulty: 4,
    is_public: true,
    details: {
      en: {
        title: 'AMC 10A 2024',
        description: 'American Mathematics Competition 10A from February 2024'
      },
      zh: {
        title: '2024年美国数学竞赛10A',
        description: '2024年2月美国数学竞赛10年级A卷'
      }
    },
    sections: [
      {
        name: 'Multiple Choice',
        description: '25 multiple choice problems',
        order_num: 1,
        max_score: 150,
        problems: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(id => ({
          problem_id: id,
          points: 6
        }))
      }
    ],
    // 添加官方考试Schema数据
    official_data: {
      id: uuidv4(),
      competition_id: 1,
      year: 2024,
      paper_type: 'A',
      duration_minutes: 75,
      is_archived: false,
      metadata: {
        author: 'admin',
        cutoff_score: 100,
        notes: '包含2024年新题型'
      }
    }
  },
  {
    competition_id: 1, // AMC-10
    year: 2023,
    month: 11,
    day: 14,
    level: 'B',
    type: 'official',
    duration_minutes: 75,
    difficulty: 4,
    is_public: true,
    details: {
      en: {
        title: 'AMC 10B 2023',
        description: 'American Mathematics Competition 10B from November 2023'
      },
      zh: {
        title: '2023年美国数学竞赛10B',
        description: '2023年11月美国数学竞赛10年级B卷'
      }
    },
    sections: [
      {
        name: 'Multiple Choice',
        description: '25 multiple choice problems',
        order_num: 1,
        max_score: 150,
        problems: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(id => ({
          problem_id: id,
          points: 6
        }))
      }
    ],
    // 添加官方考试Schema数据
    official_data: {
      id: uuidv4(),
      competition_id: 1,
      year: 2023,
      paper_type: 'B',
      duration_minutes: 75,
      is_archived: false,
      metadata: {
        author: 'admin',
        cutoff_score: 100
      }
    }
  },
  {
    competition_id: 2, // AIME
    year: 2024,
    month: 3,
    day: 6,
    level: 'I',
    type: 'official',
    duration_minutes: 180,
    difficulty: 5,
    is_public: true,
    details: {
      en: {
        title: 'AIME I 2024',
        description: 'American Invitational Mathematics Examination I from March 2024'
      },
      zh: {
        title: '2024年美国数学邀请赛I',
        description: '2024年3月美国数学邀请赛第一场'
      }
    },
    sections: [
      {
        name: 'Short Answer',
        description: '15 short answer problems',
        order_num: 1,
        max_score: 150,
        problems: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30].map(id => ({
          problem_id: id,
          points: 10
        }))
      }
    ],
    // 添加官方考试Schema数据
    official_data: {
      id: uuidv4(),
      competition_id: 2,
      year: 2024,
      paper_type: 'Final',
      duration_minutes: 180,
      is_archived: false,
      metadata: {
        author: 'admin',
        cutoff_score: 120,
        notes: 'AIME决赛考卷'
      }
    }
  }
];

/**
 * 模拟考试数据
 */
const mockExams = [
  {
    type: 'mock',
    competition_id: 1, // AMC-10
    year: 2024,
    month: 4,
    day: 1,
    level: 'Practice',
    duration_minutes: 75,
    creator_id: '1', // 需要确保users表中存在此ID
    difficulty: 3,
    is_public: true,
    details: {
      en: {
        title: 'AMC 10 Practice Exam',
        description: 'Practice exam based on past AMC 10 problems'
      },
      zh: {
        title: 'AMC 10模拟考试',
        description: '基于历年AMC 10真题的模拟练习'
      }
    },
    sections: [
      {
        name: 'Multiple Choice',
        description: '25 multiple choice problems',
        order_num: 1,
        max_score: 150,
        problems: [1, 11, 3, 13, 5, 15, 7, 17, 9, 19].map(id => ({
          problem_id: id,
          points: 6
        }))
      }
    ]
  },
  {
    type: 'mock',
    competition_id: 2, // AIME
    year: 2024,
    month: 4,
    day: 2,
    level: 'Practice',
    duration_minutes: 180,
    creator_id: '1', // 需要确保users表中存在此ID
    difficulty: 4,
    is_public: true,
    details: {
      en: {
        title: 'AIME Practice Exam',
        description: 'Practice exam based on past AIME problems'
      },
      zh: {
        title: 'AIME模拟考试',
        description: '基于历年AIME真题的模拟练习'
      }
    },
    sections: [
      {
        name: 'Short Answer',
        description: '15 short answer problems',
        order_num: 1,
        max_score: 150,
        problems: [21, 23, 25, 27, 29, 22, 24, 26, 28, 30].map(id => ({
          problem_id: id,
          points: 10
        }))
      }
    ]
  }
];

/**
 * AI生成的考试数据
 */
const aiGeneratedExams = [
  {
    type: 'ai_generated',
    competition_id: 1, // AMC-10
    year: 2024,
    month: 4,
    day: 3,
    level: 'AI Generated',
    duration_minutes: 75,
    base_exam_id: 1, // 将替换为实际的第一个官方考试ID
    model_name: 'gpt-4',
    difficulty: 3,
    is_public: true,
    details: {
      en: {
        title: 'AI Generated AMC 10 Practice',
        description: 'A practice exam generated by AI based on AMC 10 format',
        prompt: 'Generate a set of 25 multiple choice problems in the style of AMC 10'
      },
      zh: {
        title: 'AI生成的AMC 10练习',
        description: '基于AMC 10格式由AI生成的练习题',
        prompt: '生成25道AMC 10风格的选择题'
      }
    },
    sections: [
      {
        name: 'Multiple Choice',
        description: '25 multiple choice problems',
        order_num: 1,
        max_score: 150,
        problems: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20].map(id => ({
          problem_id: id,
          points: 6
        }))
      }
    ]
  },
  {
    type: 'ai_generated',
    competition_id: 2, // AIME
    year: 2024,
    month: 4,
    day: 4,
    level: 'AI Generated',
    duration_minutes: 180,
    base_exam_id: 3, // 将替换为实际的第三个官方考试ID
    model_name: 'gpt-4',
    difficulty: 5,
    is_public: true,
    details: {
      en: {
        title: 'AI Generated AIME Practice',
        description: 'A practice exam generated by AI based on AIME format',
        prompt: 'Generate a set of 15 problems in the style of AIME'
      },
      zh: {
        title: 'AI生成的AIME练习',
        description: '基于AIME格式由AI生成的练习题',
        prompt: '生成15道AIME风格的题目'
      }
    },
    sections: [
      {
        name: 'Short Answer',
        description: '15 short answer problems',
        order_num: 1,
        max_score: 150,
        problems: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19].map(id => ({
          problem_id: id,
          points: 10
        }))
      }
    ]
  }
];

/**
 * 插入所有考试数据
 * @param {sqlite3.Database} db 数据库连接
 * @param {boolean} dropTables 是否删除并重建表
 */
async function seedExams(db, dropTables = false) {
  console.log('🚀 开始生成考试种子数据');
  
  try {
    // 创建表结构
    await createExamTables(db, dropTables);
    
    // 合并所有考试数据
    const allExams = [
      ...officialExams,
      ...mockExams,
      ...aiGeneratedExams
    ];
    
    // 提取官方考试数据进行Schema验证
    const officialExamData = allExams
      .filter(exam => exam.type === 'official' && exam.official_data)
      .map(exam => exam.official_data);
      
    // 使用带验证的批量插入官方考试数据
    if (officialExamData.length > 0) {
      try {
        console.log('🔄 验证并插入官方考试数据...');
        const result = await bulkInsertWithValidation(db, 'exam_official', officialExamData, {
          stopOnError: true,
          rollbackOnError: true,
          logger
        });
        console.log(`✅ 成功插入 ${result.count} 条官方考试记录`);
      } catch (error) {
        if (error.code === 'SCHEMA_VALIDATION_ERROR') {
          console.error('❌ 官方考试数据验证失败:', error.message);
          console.error('❌ 验证错误详情:', JSON.stringify(error.errors, null, 2));
          throw new Error('官方考试数据验证失败，导入终止');
        } else {
          console.error('❌ 插入官方考试数据失败:', error);
          throw error;
        }
      }
    }
    
    // 开始事务
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // 考试ID映射，用于存储插入后的真实ID
        const examIds = {};
        const sectionIds = {};
        
        // 插入考试基本信息
        console.log('🔄 插入考试基本信息...');
        const examStmt = db.prepare(`
          INSERT INTO exams (
            competition_id, year, month, day, level, type, duration_minutes,
            creator_id, base_exam_id, model_name, difficulty, is_public
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        
        let examIndex = 0;
        allExams.forEach((exam, index) => {
          const baseExamId = exam.base_exam_id ? examIds[exam.base_exam_id] || null : null;
          
          examStmt.run(
            exam.competition_id,
            exam.year,
            exam.month,
            exam.day,
            exam.level,
            exam.type,
            exam.duration_minutes,
            exam.creator_id || null,
            baseExamId,
            exam.model_name || null,
            exam.difficulty || null,
            exam.is_public ? 1 : 0,
            function(err) {
              if (err) {
                console.error(`❌ 插入考试 ${index+1} 失败:`, err);
              } else {
                // 存储插入的ID，用于关联
                examIds[index + 1] = this.lastID;
                examIndex = index + 1;
              }
            }
          );
        });
        
        examStmt.finalize(err => {
          if (err) {
            console.error('❌ 完成考试基本信息插入失败:', err);
            db.run('ROLLBACK');
            return reject(err);
          }
          
          console.log(`✅ 成功插入 ${examIndex} 条考试记录`);
          
          // 插入考试详情
          console.log('🔄 插入考试详情...');
          const detailsStmt = db.prepare(`
            INSERT INTO exam_details (
              exam_id, language, title, description, prompt, metadata
            ) VALUES (?, ?, ?, ?, ?, ?)
          `);
          
          let detailsCount = 0;
          
          allExams.forEach((exam, index) => {
            const examId = examIds[index + 1];
            if (!examId) return;
            
            // 插入各语言版本的详情
            Object.entries(exam.details).forEach(([lang, detail]) => {
              detailsStmt.run(
                examId,
                lang,
                detail.title,
                detail.description,
                detail.prompt || null,
                detail.metadata ? JSON.stringify(detail.metadata) : null,
                function(err) {
                  if (err) {
                    console.error(`❌ 插入考试 ${examId} ${lang} 详情失败:`, err);
                  } else {
                    detailsCount++;
                  }
                }
              );
            });
          });
          
          detailsStmt.finalize(err => {
            if (err) {
              console.error('❌ 完成考试详情插入失败:', err);
              db.run('ROLLBACK');
              return reject(err);
            }
            
            console.log(`✅ 成功插入 ${detailsCount} 条考试详情`);
            
            // 插入考试部分
            console.log('🔄 插入考试部分...');
            const sectionStmt = db.prepare(`
              INSERT INTO exam_sections (
                exam_id, name, description, order_num, max_score, duration_minutes
              ) VALUES (?, ?, ?, ?, ?, ?)
            `);
            
            let sectionCount = 0;
            
            allExams.forEach((exam, examIndex) => {
              const examId = examIds[examIndex + 1];
              if (!examId) return;
              
              exam.sections.forEach((section, sectionIndex) => {
                sectionStmt.run(
                  examId,
                  section.name,
                  section.description,
                  section.order_num,
                  section.max_score,
                  section.duration_minutes || null,
                  function(err) {
                    if (err) {
                      console.error(`❌ 插入考试 ${examId} 部分 ${sectionIndex+1} 失败:`, err);
                    } else {
                      // 存储插入的部分ID
                      sectionIds[`${examIndex+1}_${sectionIndex+1}`] = this.lastID;
                      sectionCount++;
                    }
                  }
                );
              });
            });
            
            sectionStmt.finalize(err => {
              if (err) {
                console.error('❌ 完成考试部分插入失败:', err);
                db.run('ROLLBACK');
                return reject(err);
              }
              
              console.log(`✅ 成功插入 ${sectionCount} 条考试部分`);
              
              // 确保有真实的problem_ids可用
              db.all(`SELECT id FROM problems LIMIT 30`, (err, rows) => {
                if (err) {
                  console.error('❌ 获取题目ID失败:', err);
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                const realProblemIds = rows.map(row => row.id);
                
                // 如果没有足够的题目，使用模拟ID
                if (realProblemIds.length === 0) {
                  console.warn('⚠️ 未找到真实题目，使用模拟ID');
                  for (let i = 1; i <= 30; i++) {
                    realProblemIds.push(i);
                  }
                }
                
                // 创建问题ID映射
                const problemIdMap = {};
                for (let i = 1; i <= 30 && i <= realProblemIds.length; i++) {
                  problemIdMap[i] = realProblemIds[i-1];
                }
                
                // 插入考试题目
                console.log('🔄 插入考试题目...');
                const problemStmt = db.prepare(`
                  INSERT INTO exam_problems (
                    section_id, problem_id, order_num, points
                  ) VALUES (?, ?, ?, ?)
                `);
                
                let problemCount = 0;
                
                allExams.forEach((exam, examIndex) => {
                  exam.sections.forEach((section, sectionIndex) => {
                    const sectionId = sectionIds[`${examIndex+1}_${sectionIndex+1}`];
                    if (!sectionId) return;
                    
                    section.problems.forEach((problem, problemIndex) => {
                      const realProblemId = problemIdMap[problem.problem_id] || problem.problem_id;
                      
                      problemStmt.run(
                        sectionId,
                        realProblemId,
                        problemIndex + 1,
                        problem.points,
                        function(err) {
                          if (err) {
                            console.error(`❌ 插入题目 ${problemIndex+1} 到部分 ${sectionId} 失败:`, err);
                          } else {
                            problemCount++;
                          }
                        }
                      );
                    });
                  });
                });
                
                problemStmt.finalize(err => {
                  if (err) {
                    console.error('❌ 完成考试题目插入失败:', err);
                    db.run('ROLLBACK');
                    return reject(err);
                  }
                  
                  console.log(`✅ 成功插入 ${problemCount} 条考试题目`);
                  
                  // 提交事务
                  db.run('COMMIT', err => {
                    if (err) {
                      console.error('❌ 提交事务失败:', err);
                      db.run('ROLLBACK');
                      return reject(err);
                    }
                    
                    console.log('✅ 考试种子数据插入成功');
                    resolve({
                      exams: examIndex,
                      details: detailsCount,
                      sections: sectionCount,
                      problems: problemCount,
                      official_exams: officialExamData.length
                    });
                  });
                });
              });
            });
          });
        });
      });
    });
  } catch (error) {
    console.error('❌ 生成考试种子数据过程中出错:', error);
    throw error;
  }
}

// 如果直接运行脚本，则执行功能
if (require.main === module) {
  const db = new sqlite3.Database(DB_PATH);
  seedExams(db, true)
    .then(stats => {
      console.log('✨ 考试种子数据生成完成!', stats);
      db.close();
    })
    .catch(err => {
      console.error('❌ 考试种子数据生成失败:', err);
      db.close();
      process.exit(1);
    });
}

module.exports = seedExams;