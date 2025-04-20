/**
 * DB健康监控设置脚本
 * 
 * 此脚本用于设置数据库健康监控的cron任务，确保系统稳定运行
 */

const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const runHealthCheck = require('./db_health_monitor');

// 脚本路径
const MONITOR_SCRIPT_PATH = path.join(__dirname, 'db_health_monitor.js');
const CRON_DIR = path.join(__dirname, '../cron');
const CRON_FILENAME = 'db_health_check_cron';

// 确保cron目录存在
if (!fs.existsSync(CRON_DIR)) {
  fs.mkdirSync(CRON_DIR, { recursive: true });
}

// 创建cron任务文件
function createCronJob() {
  const cronContent = `#!/bin/bash
# 数据库健康检查 - 每天凌晨2点和每6小时运行一次
0 2,8,14,20 * * * node ${MONITOR_SCRIPT_PATH} >> ${path.join(__dirname, '../logs/cron_health_check.log')} 2>&1
`;

  const cronFilePath = path.join(CRON_DIR, CRON_FILENAME);
  fs.writeFileSync(cronFilePath, cronContent);
  fs.chmodSync(cronFilePath, '755'); // 确保文件可执行
  
  console.log(`✅ Cron任务文件已创建: ${cronFilePath}`);
  return cronFilePath;
}

// 安装cron任务（仅在Linux/Mac环境）
function installCronJob(cronFilePath) {
  // 检查系统类型
  const isWindows = process.platform === 'win32';
  
  if (isWindows) {
    console.log('⚠️ Windows环境不支持自动安装cron任务');
    console.log('请手动设置计划任务，执行脚本:', MONITOR_SCRIPT_PATH);
    return false;
  }
  
  return new Promise((resolve, reject) => {
    // 添加到当前用户的crontab
    exec(`crontab -l | grep -v "${MONITOR_SCRIPT_PATH}" | { cat; cat ${cronFilePath}; } | crontab -`, 
      (error, stdout, stderr) => {
        if (error) {
          console.error(`❌ 安装cron任务失败: ${error.message}`);
          console.error('请手动添加以下行到crontab:');
          console.error(fs.readFileSync(cronFilePath, 'utf8'));
          reject(error);
          return;
        }
        
        console.log('✅ Cron任务已成功安装');
        console.log('💡 数据库健康监控将在以下时间运行: 凌晨2点、上午8点、下午2点和晚上8点');
        resolve(true);
      }
    );
  });
}

// 执行一次健康检查
async function runInitialHealthCheck() {
  console.log('🔍 执行初始健康检查...');
  
  try {
    const result = await runHealthCheck();
    
    if (result.status === 'passed') {
      console.log('✅ 初始健康检查通过');
    } else if (result.status === 'warning') {
      console.log('⚠️ 初始健康检查发现警告:');
      if (result.results?.table_integrity?.status !== 'passed') {
        console.log('  - ' + result.results.table_integrity.message);
      }
      if (result.results?.data_consistency?.status !== 'passed') {
        console.log('  - ' + result.results.data_consistency.message);
      }
      if (result.results?.performance?.status !== 'passed') {
        console.log('  - ' + result.results.performance.message);
      }
    } else {
      console.error('❌ 初始健康检查失败:');
      console.error(result);
      return false;
    }
    
    return true;
  } catch (err) {
    console.error('❌ 执行健康检查出错:', err);
    return false;
  }
}

// 主函数
async function setupMonitoring() {
  console.log('🚀 开始设置数据库健康监控...');
  
  try {
    // 运行初始健康检查
    const initialCheckResult = await runInitialHealthCheck();
    if (!initialCheckResult) {
      console.log('⚠️ 初始健康检查未通过，请检查数据库状态后再继续');
      // 继续安装监控，但发出警告
    }
    
    // 创建cron任务文件
    const cronFilePath = createCronJob();
    
    // 尝试安装cron任务
    try {
      await installCronJob(cronFilePath);
    } catch (err) {
      console.log('⚠️ 自动安装cron任务失败，但已创建任务文件');
    }
    
    console.log('✨ 数据库监控设置完成');
    console.log('📊 健康检查日志将保存在:', path.join(__dirname, '../logs/'));
    
  } catch (error) {
    console.error('❌ 设置监控过程中出错:', error);
    process.exit(1);
  }
}

// 如果直接运行脚本，则执行设置
if (require.main === module) {
  setupMonitoring();
}

module.exports = setupMonitoring;