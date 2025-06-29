#!/usr/bin/env node

/**
 * BMMT数据导入脚本
 * 将提取的JSON文件导入到数据库
 */

const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'knowledge.db');
const EXTRACTED_DIR = path.join(__dirname, 'bmmt-extracted');

// 导入单个年份的数据
async function importYear(year) {
  const jsonFile = path.join(EXTRACTED_DIR, String(year), `bmmt-${year}-complete.json`);
  
  if (!fs.existsSync(jsonFile)) {
    console.log(`未找到文件: ${jsonFile}`);
    return;
  }
  
  console.log(`\n导入 BMMT ${year}...`);
  
  const data = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
  const db = new sqlite3.Database(DB_PATH);
  
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // 开始事务
      db.run('BEGIN TRANSACTION');
      
      try {
        // 1. 插入考试记录
        db.run(
          `INSERT OR REPLACE INTO exam_official 
           (id, competition_id, year, paper_type, duration_minutes, metadata) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            data.exam.id,
            data.exam.competition_id,
            data.exam.year,
            data.exam.paper_type,
            data.exam.duration_minutes,
            JSON.stringify(data.exam.metadata)
          ],
          function(err) {
            if (err) {
              console.error('插入考试记录失败:', err);
              throw err;
            }
            console.log(`✓ 插入考试记录: ${data.exam.id}`);
          }
        );
        
        // 2. 插入考试详情（多语言）
        data.exam_details.forEach(detail => {
          db.run(
            `INSERT OR REPLACE INTO exam_details 
             (exam_id, exam_type, language, title, description) 
             VALUES (?, ?, ?, ?, ?)`,
            [
              detail.exam_id,
              detail.exam_type,
              detail.language,
              detail.title,
              detail.description
            ],
            function(err) {
              if (err) {
                console.error('插入考试详情失败:', err);
                throw err;
              }
            }
          );
        });
        console.log(`✓ 插入考试详情`);
        
        // 3. 插入题目
        let totalProblems = 0;
        let questionOrder = 1;
        
        Object.entries(data.problems).forEach(([roundType, problems]) => {
          console.log(`\n处理 ${roundType} 题目...`);
          
          problems.forEach((problem, index) => {
            // 插入题目
            db.run(
              `INSERT OR REPLACE INTO problems 
               (id, content, metadata, knowledge_tags, difficulty_level, category) 
               VALUES (?, ?, ?, ?, ?, ?)`,
              [
                problem.id,
                JSON.stringify(problem.content),
                JSON.stringify(problem.metadata),
                JSON.stringify(problem.knowledge_tags),
                problem.metadata.difficulty_level,
                problem.category
              ],
              function(err) {
                if (err) {
                  console.error(`插入题目失败 ${problem.id}:`, err);
                  throw err;
                }
              }
            );
            
            // 关联题目到考试
            db.run(
              `INSERT OR REPLACE INTO exam_problems 
               (exam_id, exam_type, problem_id, question_order, section) 
               VALUES (?, ?, ?, ?, ?)`,
              [
                data.exam.id,
                'official',
                problem.id,
                questionOrder++,
                roundType.charAt(0).toUpperCase() + roundType.slice(1)
              ],
              function(err) {
                if (err) {
                  console.error(`关联题目失败 ${problem.id}:`, err);
                  throw err;
                }
              }
            );
            
            totalProblems++;
          });
          
          console.log(`✓ 导入 ${problems.length} 道 ${roundType} 题目`);
        });
        
        // 提交事务
        db.run('COMMIT', (err) => {
          if (err) {
            console.error('提交事务失败:', err);
            db.run('ROLLBACK');
            reject(err);
          } else {
            console.log(`\n✅ 成功导入 BMMT ${year}: 共 ${totalProblems} 道题目`);
            resolve();
          }
          db.close();
        });
        
      } catch (error) {
        console.error('导入过程中出错:', error);
        db.run('ROLLBACK');
        db.close();
        reject(error);
      }
    });
  });
}

// 检查数据库连接
async function checkDatabase() {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DB_PATH);
    
    // 检查BmMT竞赛是否存在
    db.get(
      "SELECT * FROM competitions WHERE abbreviation = 'BmMT'",
      (err, row) => {
        if (err) {
          console.error('查询竞赛失败:', err);
          reject(err);
        } else if (!row) {
          console.error('未找到BmMT竞赛记录，请先添加');
          reject(new Error('Competition not found'));
        } else {
          console.log('✓ 找到BmMT竞赛记录:', row);
          resolve();
        }
        db.close();
      }
    );
  });
}

// 显示导入统计
async function showStatistics() {
  return new Promise((resolve) => {
    const db = new sqlite3.Database(DB_PATH);
    
    db.all(
      `SELECT 
        eo.year,
        COUNT(DISTINCT ep.problem_id) as problem_count,
        ed.title
      FROM exam_official eo
      JOIN exam_problems ep ON eo.id = ep.exam_id
      JOIN exam_details ed ON eo.id = ed.exam_id AND ed.language = 'zh'
      WHERE eo.competition_id = 12
      GROUP BY eo.year
      ORDER BY eo.year DESC`,
      (err, rows) => {
        if (err) {
          console.error('查询统计失败:', err);
        } else {
          console.log('\n📊 BMMT题目统计:');
          console.log('年份 | 题目数 | 标题');
          console.log('-'.repeat(40));
          rows.forEach(row => {
            console.log(`${row.year} | ${row.problem_count.toString().padStart(6)} | ${row.title}`);
          });
        }
        db.close();
        resolve();
      }
    );
  });
}

// 主函数
async function main() {
  console.log('BMMT数据导入工具');
  console.log('='.repeat(50));
  
  try {
    // 检查数据库
    await checkDatabase();
    
    // 导入年份
    const years = [2024, 2023, 2022, 2021];
    
    for (const year of years) {
      try {
        await importYear(year);
      } catch (error) {
        console.error(`导入 ${year} 失败:`, error.message);
      }
    }
    
    // 显示统计
    await showStatistics();
    
    console.log('\n✅ 导入完成！');
    console.log('\n下一步：');
    console.log('1. 在管理界面检查导入的题目');
    console.log('2. 手动补充答案和解析');
    console.log('3. 调整数学公式格式');
    
  } catch (error) {
    console.error('导入失败:', error);
    process.exit(1);
  }
}

// 运行主函数
if (require.main === module) {
  main();
}