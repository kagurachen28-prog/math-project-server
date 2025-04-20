/**
 * 简易竞赛规则导入脚本
 */
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DB_PATH = './knowledge.db';
const RAW_DATA_DIR = path.join(__dirname, 'data/raw_data');

console.log('开始导入竞赛规则...');

// 打开数据库
const db = new sqlite3.Database(DB_PATH);

// 读取文件
const files = fs.readdirSync(RAW_DATA_DIR).filter(file => file.startsWith('exam_data_') && file.endsWith('.json'));
console.log();
console.log(`找到 ${files.length} 个规则文件`);

let success = 0, failed = 0, skipped = 0;

db.serialize(() => {
  db.run("BEGIN TRANSACTION");

  // 处理每个文件
  files.forEach(file => {
    try {
      const filePath = path.join(RAW_DATA_DIR, file);
      console.log(`处理文件: ${file}`);
      const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
      // 验证必填字段
      if (!data.competition_id || !data.year || !data.question_scores) {
        console.log(`跳过文件 ${file}: 缺少必填字段`);
        skipped++;
        return;
      }
      const questionScores = JSON.stringify(data.question_scores);
      const metadata = data.metadata ? JSON.stringify(data.metadata) : null;
      db.run(
        "INSERT OR IGNORE INTO competition_rules (competition_id, year, question_scores, metadata) VALUES (?, ?, ?, ?)",
        [data.competition_id, data.year, questionScores, metadata],
        function(err) {
          if (err) {
            console.log(`导入失败 ${file}: ${err.message}`);
            failed++;
          } else {
            if (this.changes > 0) {
              console.log(`导入成功 ${file}`);
              success++;
            } else {
              console.log(`跳过重复 ${file}`);
              skipped++;
            }
          }
        }
      );
    } catch (err) {
      console.log(`处理失败 ${file}: ${err.message}`);
      failed++;
    }
  });

  // 提交事务
  setTimeout(() => {
    db.run("COMMIT", (err) => {
      if (err) {
        console.error("提交失败:", err);
        db.run("ROLLBACK");
      }
      console.log(`导入完成: 成功=${success}, 失败=${failed}, 跳过=${skipped}`);
      db.close();
    });
