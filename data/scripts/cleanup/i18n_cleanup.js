/**
 * 清理国际化(i18n)项目临时文件
 * 
 * 该脚本将临时的迁移脚本、测试文件和文档移动到归档目录
 * 同时保留重要的工具脚本和文档
 */

const fs = require('fs');
const path = require('path');

// 配置
const config = {
  archiveDir: '../archive/i18n_migration',
  
  // 需要归档的脚本文件
  scriptsToArchive: [
    './data/scripts/knowledge_points_chinese_sample.js',
    './data/scripts/knowledge_points_chinese_translation.js',
    './data/scripts/knowledge_points_english_migration.js',
    './data/scripts/knowledge_points_restore.js',
    './data/scripts/run_i18n_validation.sh',
    './data/scripts/run_knowledge_points_phase2_migration.js',
    './data/scripts/test_i18n_api.js',
    './data/scripts/test_i18n_mvp.js',
    './data/scripts/verify_i18n_database.js'
  ],
  
  // 需要归档的文档文件
  docsToArchive: [
    './migration-plan/i18n_validation_report_template.md',
    './migration-plan/knowledge_points_i18n_migration_plan.md',
    './migration-plan/knowledge_points_i18n_todo_list.md'
  ],
  
  // 临时目录，其内容需要归档然后删除目录
  dirsToArchive: [
    './migration-plan/presentations',
    './migration-plan/scripts'
  ]
};

// 确保目标目录存在
const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`创建目录: ${dirPath}`);
  }
};

// 归档单个文件
const archiveFile = (filePath) => {
  if (!fs.existsSync(filePath)) {
    console.log(`文件不存在，跳过: ${filePath}`);
    return;
  }
  
  const fileName = path.basename(filePath);
  const fileDir = path.dirname(filePath);
  const relativePath = fileDir.replace('./', '');
  const targetDir = path.join(config.archiveDir, relativePath);
  const targetPath = path.join(targetDir, fileName);
  
  ensureDir(targetDir);
  
  try {
    fs.copyFileSync(filePath, targetPath);
    console.log(`归档文件: ${filePath} -> ${targetPath}`);
  } catch (err) {
    console.error(`归档文件失败: ${filePath}`, err);
  }
};

// 归档目录
const archiveDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    console.log(`目录不存在，跳过: ${dirPath}`);
    return;
  }
  
  const dirName = path.basename(dirPath);
  const parentDir = path.dirname(dirPath);
  const relativePath = parentDir.replace('./', '');
  const targetParentDir = path.join(config.archiveDir, relativePath);
  const targetDir = path.join(targetParentDir, dirName);
  
  ensureDir(targetParentDir);
  
  // 复制目录内容
  try {
    fs.mkdirSync(targetDir, { recursive: true });
    const files = fs.readdirSync(dirPath);
    
    for (const file of files) {
      const sourcePath = path.join(dirPath, file);
      const targetPath = path.join(targetDir, file);
      
      const stats = fs.statSync(sourcePath);
      if (stats.isDirectory()) {
        // 递归复制子目录
        fs.mkdirSync(targetPath, { recursive: true });
        archiveDir(sourcePath);
      } else {
        // 复制文件
        fs.copyFileSync(sourcePath, targetPath);
      }
    }
    
    console.log(`归档目录: ${dirPath} -> ${targetDir}`);
  } catch (err) {
    console.error(`归档目录失败: ${dirPath}`, err);
  }
};

// 删除文件或目录
const removeItem = (itemPath) => {
  if (!fs.existsSync(itemPath)) {
    console.log(`文件/目录不存在，跳过: ${itemPath}`);
    return;
  }
  
  try {
    const stats = fs.statSync(itemPath);
    if (stats.isDirectory()) {
      // 先删除目录内容
      const files = fs.readdirSync(itemPath);
      for (const file of files) {
        const filePath = path.join(itemPath, file);
        removeItem(filePath);
      }
      // 然后删除目录
      fs.rmdirSync(itemPath);
      console.log(`删除目录: ${itemPath}`);
    } else {
      // 删除文件
      fs.unlinkSync(itemPath);
      console.log(`删除文件: ${itemPath}`);
    }
  } catch (err) {
    console.error(`删除失败: ${itemPath}`, err);
  }
};

// 主函数
const cleanup = () => {
  console.log('开始清理国际化临时文件...');
  
  // 确保归档目录存在
  ensureDir(config.archiveDir);
  
  // 归档脚本文件
  console.log('\n归档脚本文件:');
  for (const scriptPath of config.scriptsToArchive) {
    archiveFile(scriptPath);
  }
  
  // 归档文档文件
  console.log('\n归档文档文件:');
  for (const docPath of config.docsToArchive) {
    archiveFile(docPath);
  }
  
  // 归档临时目录
  console.log('\n归档临时目录:');
  for (const dirPath of config.dirsToArchive) {
    archiveDir(dirPath);
  }
  
  // 删除已归档的文件
  console.log('\n删除已归档文件:');
  for (const scriptPath of config.scriptsToArchive) {
    removeItem(scriptPath);
  }
  
  // 删除已归档的文档
  console.log('\n删除已归档文档:');
  for (const docPath of config.docsToArchive) {
    removeItem(docPath);
  }
  
  // 删除已归档的目录
  console.log('\n删除已归档目录:');
  for (const dirPath of config.dirsToArchive) {
    removeItem(dirPath);
  }
  
  console.log('\n清理完成！所有临时文件已移至归档目录：', config.archiveDir);
};

// 运行清理脚本
cleanup();