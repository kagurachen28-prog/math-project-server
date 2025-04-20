/**
 * 数据库健康监控脚本
 * 
 * 此脚本用于监控数据库健康状况，包括:
 * 1. 表结构完整性检查
 * 2. 外键关系验证
 * 3. 性能指标收集
 * 4. 潜在问题预警
 * 
 * 可通过cron任务定期执行，或在API服务启动时运行
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const os = require('os');

// 数据库路径配置
const DB_PATH = path.join(__dirname, '../../knowledge.db');
const LOG_DIR = path.join(__dirname, '../logs');

// 确保日志目录存在
if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

// 记录日志
function logMessage(level, message, details = null) {
  const timestamp = new Date().toISOString();
  const detailsStr = details ? JSON.stringify(details) : '';
  const logEntry = `[${timestamp}] [${level}] ${message} ${detailsStr}\n`;
  
  const logFile = path.join(LOG_DIR, `db_health_${new Date().toISOString().split('T')[0]}.log`);
  fs.appendFileSync(logFile, logEntry);
  
  // 同时输出到控制台
  if (level === 'ERROR') {
    console.error(logEntry);
  } else {
    console.log(logEntry);
  }
}

// 打开数据库连接
function openDatabase() {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DB_PATH, sqlite3.OPEN_READWRITE, err => {
      if (err) {
        reject(err);
        return;
      }
      resolve(db);
    });
  });
}

// 检查表完整性
async function checkTableIntegrity(db) {
  const requiredTables = [
    'competitions', 
    'competition_details', 
    'competition_rules',
    'exam_official', 
    'exam_mock', 
    'exam_ai_generated',
    'exam_problems'
  ];
  
  return new Promise((resolve, reject) => {
    db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, tables) => {
      if (err) {
        reject(err);
        return;
      }
      
      const tableNames = tables.map(t => t.name);
      const missingTables = requiredTables.filter(t => !tableNames.includes(t));
      
      if (missingTables.length > 0) {
        logMessage('ERROR', '缺少必要的表', { missingTables });
        resolve({
          status: 'failed',
          message: `缺少必要的表: ${missingTables.join(', ')}`
        });
        return;
      }
      
      logMessage('INFO', '表完整性检查通过', { tableCount: tableNames.length });
      resolve({
        status: 'passed',
        message: '所有必要的表都存在'
      });
    });
  });
}

// 检查数据一致性
async function checkDataConsistency(db) {
  const queries = [
    {
      name: 'competitions_count',
      sql: 'SELECT count(*) as count FROM competitions'
    },
    {
      name: 'official_exams_count',
      sql: 'SELECT count(*) as count FROM exam_official'
    },
    {
      name: 'mock_exams_count',
      sql: 'SELECT count(*) as count FROM exam_mock'
    },
    {
      name: 'ai_exams_count',
      sql: 'SELECT count(*) as count FROM exam_ai_generated'
    },
    {
      name: 'problems_count',
      sql: 'SELECT count(*) as count FROM exam_problems'
    },
    {
      name: 'orphaned_details',
      sql: `SELECT count(*) as count FROM exam_details WHERE 
            NOT EXISTS (SELECT 1 FROM exam_official WHERE exam_details.exam_id = exam_official.id AND exam_details.exam_type = 'official') AND
            NOT EXISTS (SELECT 1 FROM exam_mock WHERE exam_details.exam_id = exam_mock.id AND exam_details.exam_type = 'mock') AND
            NOT EXISTS (SELECT 1 FROM exam_ai_generated WHERE exam_details.exam_id = exam_ai_generated.id AND exam_details.exam_type = 'ai_generated')`
    }
  ];
  
  const results = {};
  
  for (const query of queries) {
    try {
      const result = await new Promise((resolve, reject) => {
        db.get(query.sql, (err, row) => {
          if (err) reject(err);
          else resolve(row);
        });
      });
      
      results[query.name] = result.count;
      
      // 特殊检查: 孤立的考试详情
      if (query.name === 'orphaned_details' && result.count > 0) {
        logMessage('WARNING', '发现孤立的考试详情记录', { count: result.count });
      }
    } catch (err) {
      logMessage('ERROR', `执行查询 ${query.name} 失败`, { error: err.message });
      results[query.name] = 'ERROR';
    }
  }
  
  logMessage('INFO', '数据一致性检查完成', results);
  
  // 检查总结
  const hasErrors = Object.values(results).some(r => r === 'ERROR');
  const orphanedRecords = results.orphaned_details > 0;
  
  if (hasErrors) {
    return {
      status: 'failed',
      message: '数据一致性检查失败，查询执行出错',
      details: results
    };
  } else if (orphanedRecords) {
    return {
      status: 'warning',
      message: '发现孤立记录，数据可能不完全一致',
      details: results
    };
  } else {
    return {
      status: 'passed',
      message: '数据一致性检查通过',
      details: results
    };
  }
}

// 检查数据库性能
async function checkDatabasePerformance(db) {
  const perfResults = {};
  
  // 检查索引使用情况
  try {
    const startTime = Date.now();
    await new Promise((resolve, reject) => {
      db.all("ANALYZE", err => {
        if (err) reject(err);
        else resolve();
      });
    });
    perfResults.analyze_time_ms = Date.now() - startTime;
    
    // 样本查询性能测试
    const queries = [
      {
        name: 'competitions_query',
        sql: 'SELECT * FROM competitions LIMIT 10'
      },
      {
        name: 'official_exams_query',
        sql: 'SELECT * FROM exam_official LIMIT 10'
      },
      {
        name: 'exam_problems_query',
        sql: 'SELECT * FROM exam_problems LIMIT 100'
      }
    ];
    
    for (const query of queries) {
      const queryStart = Date.now();
      await new Promise((resolve, reject) => {
        db.all(query.sql, (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        });
      });
      perfResults[`${query.name}_time_ms`] = Date.now() - queryStart;
    }
    
    // 收集系统资源信息
    perfResults.system_load = os.loadavg();
    perfResults.free_memory_mb = Math.round(os.freemem() / (1024 * 1024));
    perfResults.total_memory_mb = Math.round(os.totalmem() / (1024 * 1024));
    
    // 分析数据库大小
    const stats = fs.statSync(DB_PATH);
    perfResults.db_size_mb = Math.round(stats.size / (1024 * 1024) * 100) / 100;
    
    logMessage('INFO', '性能检查完成', perfResults);
    
    // 性能警告检查
    const warnings = [];
    if (perfResults.competitions_query_time_ms > 100) {
      warnings.push(`competitions查询速度较慢: ${perfResults.competitions_query_time_ms}ms`);
    }
    if (perfResults.official_exams_query_time_ms > 100) {
      warnings.push(`官方考试查询速度较慢: ${perfResults.official_exams_query_time_ms}ms`);
    }
    if (perfResults.exam_problems_query_time_ms > 200) {
      warnings.push(`考试题目查询速度较慢: ${perfResults.exam_problems_query_time_ms}ms`);
    }
    
    if (warnings.length > 0) {
      return {
        status: 'warning',
        message: '数据库性能检查发现潜在问题',
        details: {
          warnings,
          metrics: perfResults
        }
      };
    }
    
    return {
      status: 'passed',
      message: '数据库性能检查通过',
      details: perfResults
    };
    
  } catch (err) {
    logMessage('ERROR', '执行性能检查失败', { error: err.message });
    return {
      status: 'failed',
      message: '数据库性能检查失败',
      error: err.message
    };
  }
}

// 记录检查结果到数据库
async function recordHealthCheck(db, results) {
  return new Promise((resolve, reject) => {
    db.run(`CREATE TABLE IF NOT EXISTS system_health (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      check_name TEXT NOT NULL,
      status TEXT NOT NULL,
      details TEXT,
      checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`, err => {
      if (err) {
        reject(err);
        return;
      }
      
      // 为每个检查结果插入一条记录
      const stmt = db.prepare(`INSERT INTO system_health (check_name, status, details) VALUES (?, ?, ?)`);
      
      Object.entries(results).forEach(([check, result]) => {
        stmt.run(
          check,
          result.status,
          JSON.stringify(result),
          err => {
            if (err) {
              logMessage('ERROR', `记录健康检查结果失败: ${check}`, { error: err.message });
            }
          }
        );
      });
      
      stmt.finalize(err => {
        if (err) reject(err);
        else resolve();
      });
    });
  });
}

// 主运行函数
async function runHealthCheck() {
  logMessage('INFO', '开始数据库健康检查');
  
  let db;
  try {
    db = await openDatabase();
    
    // 运行所有检查
    const results = {
      table_integrity: await checkTableIntegrity(db),
      data_consistency: await checkDataConsistency(db),
      performance: await checkDatabasePerformance(db)
    };
    
    // 汇总结果
    const overallStatus = Object.values(results).some(r => r.status === 'failed') ? 'failed' :
                         Object.values(results).some(r => r.status === 'warning') ? 'warning' : 'passed';
    
    // 记录结果到数据库
    await recordHealthCheck(db, {
      ...results,
      overall: {
        status: overallStatus,
        message: `健康检查总体状态: ${overallStatus}`,
        timestamp: new Date().toISOString()
      }
    });
    
    // 输出总结
    logMessage('INFO', `健康检查完成，总体状态: ${overallStatus}`);
    
    if (overallStatus !== 'passed') {
      const issues = [];
      
      if (results.table_integrity.status !== 'passed') {
        issues.push(results.table_integrity.message);
      }
      if (results.data_consistency.status !== 'passed') {
        issues.push(results.data_consistency.message);
      }
      if (results.performance.status !== 'passed') {
        issues.push(results.performance.message);
      }
      
      logMessage('WARNING', `健康检查发现问题: ${issues.join('; ')}`);
    }
    
    return {
      status: overallStatus,
      results
    };
    
  } catch (err) {
    logMessage('ERROR', '健康检查执行失败', { error: err.message });
    return {
      status: 'error',
      error: err.message
    };
  } finally {
    if (db) {
      db.close(err => {
        if (err) {
          logMessage('ERROR', '关闭数据库连接失败', { error: err.message });
        }
      });
    }
  }
}

// 如果直接运行脚本，则执行健康检查
if (require.main === module) {
  runHealthCheck()
    .then(result => {
      if (result.status !== 'passed') {
        process.exit(1);
      }
    })
    .catch(err => {
      logMessage('ERROR', '健康检查脚本执行出错', { error: err.message });
      process.exit(1);
    });
}

module.exports = runHealthCheck;